import {computed, DestroyRef, inject, Injectable, signal} from '@angular/core';
import {toObservable, toSignal} from '@angular/core/rxjs-interop';
import {ActivatedRoute} from '@angular/router';
import {Auth} from '@angular/fire/auth';
import {catchError, of, startWith, switchMap} from 'rxjs';
import {PopupsService} from 'ui';
import {environment} from '../../../environments/environment';
import {Player} from '../../players/models/player.model';
import {PlayersService} from '../../players/players.service';
import {NavigationService} from '../../shared/navigation/navigation.service';
import {createMutation} from '../../shared/optimistic/run-optimistic';
import {filterPlayersByName} from '../../utils/player-name-search.util';
import {TeamDraftSession} from '../../team-draft/models/team-draft-session.model';
import {TeamDraftApiService} from '../../team-draft/services/team-draft-api.service';
import {buildPickOrder, draftProgressText} from '../../team-draft/utils/draft-board.util';
import {shuffleArray} from '../../utils/array-utils';
import {isValidEmail} from '../utils/captain-email.util';
import {buildNewDraftSession, DraftCaptain} from '../utils/new-draft-session.util';
import {teamSizeHint} from '../utils/team-size-hint.util';

const MAX_CAPTAINS = 4;

@Injectable()
export class CreateDraftSessionService {
  private auth = inject(Auth);
  private playersService = inject(PlayersService);
  private popupsService = inject(PopupsService);
  private navigationService = inject(NavigationService);
  private teamDraftApiService = inject(TeamDraftApiService);
  private readonly groupId: string = this.playersService.selectedGroup().id;

  // Draft in progress --------------------------------------------------------

  private readonly existingSession: TeamDraftSession | null = inject(ActivatedRoute).snapshot.data['existingSession'] ?? null;
  readonly activeSessionId = signal<string | null>(this.existingSession?.id ?? null);
  /**
   * Follows the draft live, so the card shows each pick. Undefined while a new draft loads (so the setup
   * page, and its Create button, are gone as soon as it's created), null once it's cancelled or used.
   */
  readonly session = toSignal(
    toObservable(this.activeSessionId).pipe(
      switchMap(sessionId => sessionId
        ? this.teamDraftApiService.watchSession(this.groupId, sessionId).pipe(startWith<TeamDraftSession | null | undefined>(undefined), catchError(() => of(null)))
        : of(null))),
    {initialValue: this.existingSession},
  );
  readonly hasSession = computed(() => this.session() !== null);
  readonly isSessionCompleted = computed(() => this.session()?.status === 'completed');
  readonly sessionHeading = computed(() => this.isSessionCompleted() ? 'Draft complete' : 'Draft in progress');
  readonly sessionStatus = computed(() => {
    const session = this.session();
    if (!session) return '';
    if (session.status === 'completed') return 'Draft complete. Open it to set the teams.';
    const picker = session.captainNames[session.currentTurn];
    return `${draftProgressText(session)} · ${picker} is picking`;
  });
  readonly sessionPickOrder = computed(() => {
    const session = this.session();
    return session ? buildPickOrder(session, -1) : [];
  });
  readonly draftRouterLink = computed(() => this.playersService.groupUrl('team-draft', this.session()?.id ?? ''));
  readonly draftLink = computed(() => `${environment.domain}/#${this.draftRouterLink()}`);

  copyLink(): void {
    navigator.clipboard.writeText(this.draftLink()).then(
      () => this.popupsService.addSuccessPopOut('Link copied'),
      () => this.popupsService.addErrorPopOut('Could not copy the link. Select it and copy it yourself.'),
    );
  }

  shareOnWhatsApp(): void {
    const message = `Join the team draft\n${this.draftLink()}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(message)}`, '_blank');
  }

  readonly isCancelConfirmVisible = signal(false);
  readonly cancelMutation = createMutation({
    run: (sessionId: string) => this.teamDraftApiService.deleteSession(this.groupId, sessionId),
    onSuccess: () => this.activeSessionId.set(null),
    onError: () => this.popupsService.addErrorPopOut('Could not cancel the draft, so it is still running.'),
  });

  cancelDraft(): void {
    this.isCancelConfirmVisible.set(false);
    const sessionId = this.activeSessionId();
    if (sessionId) void this.cancelMutation.run(sessionId);
  }

  // Setup: who plays, and the captains ---------------------------------------

  private readonly allPlayers = computed(() => this.playersService.flattenPlayers(true, true));
  private readonly playerById = computed(() => new Map(this.allPlayers().map(player => [player.id, player])));
  /** The setup lists the group's players, so it waits for them; a running draft doesn't need them. */
  readonly isLoading = computed(() => this.playersService.isLoadingPlayers() && !this.hasSession());

  readonly search = signal('');
  readonly selectedIds = signal<ReadonlySet<string>>(new Set());
  readonly captainIds = signal<string[]>([]);
  /** Emails typed on this page, for captains with no email or a different one. */
  private readonly typedEmails = signal<Record<string, string>>({});
  readonly isSnakeMode = signal(false);

  private readonly captainIdSet = computed(() => new Set(this.captainIds()));
  private isCaptain(playerId: string): boolean {
    return this.captainIdSet().has(playerId);
  }
  readonly canAddCaptain = computed(() => this.captainIds().length < MAX_CAPTAINS);

  readonly benchPlayers = computed(() =>
    filterPlayersByName(this.allPlayers().filter(player => !player.isGuest), this.search()));
  readonly guestPlayers = computed(() =>
    filterPlayersByName(this.allPlayers().filter(player => player.isGuest), this.search()));

  /** The player lists as shown: each row says if it's picked for the draft or a captain. Empty sections are left out. */
  readonly playerSections = computed(() => {
    const selected = this.selectedIds();
    const captainIds = this.captainIdSet();
    const canAddCaptain = this.canAddCaptain();
    const toRow = (player: Player) => ({
      id: player.id,
      name: player.name,
      // Captains play too, so they show as selected; the filled C marks them as captain.
      isSelected: selected.has(player.id),
      isCaptain: captainIds.has(player.id),
      canToggleCaptain: captainIds.has(player.id) || canAddCaptain,
    });
    return [
      {title: 'Regulars', rows: this.benchPlayers().map(toRow)},
      {title: 'Guests', rows: this.guestPlayers().map(toRow)},
    ].filter(section => section.rows.length > 0);
  });
  readonly showNoMatch = computed(() =>
    this.search().trim() !== '' && this.benchPlayers().length === 0 && this.guestPlayers().length === 0);

  readonly captains = computed<(DraftCaptain & { hasValidEmail: boolean })[]>(() =>
    this.captainIds().map(id => {
      const player = this.playerById().get(id);
      const email = this.typedEmails()[id] ?? player?.email ?? '';
      return {id, name: player?.name ?? '', email, hasValidEmail: isValidEmail(email)};
    }));
  readonly captainsHeading = computed(() => `Captains ${this.captainIds().length}/${MAX_CAPTAINS}`);

  /** Players to be picked: everyone selected except the captains. */
  private readonly draftedPlayers = computed<Player[]>(() =>
    [...this.selectedIds()].filter(id => !this.isCaptain(id)).map(id => this.playerById().get(id)).filter((player): player is Player => !!player));
  readonly selectedCountText = computed(() => {
    const count = this.draftedPlayers().length;
    const captainCount = this.captainIds().length;
    const players = `${count} ${count === 1 ? 'player' : 'players'} selected`;
    return captainCount ? `${players} + ${captainCount} ${captainCount === 1 ? 'captain' : 'captains'}` : players;
  });
  readonly sizeHint = computed(() => teamSizeHint(this.draftedPlayers().length, this.captainIds().length));

  /** Why the draft can't start yet, or '' when it can. */
  readonly submitBlocker = computed(() => {
    const captainCount = this.captainIds().length;
    if (captainCount < 2) return 'Choose 2 to 4 captains: tap C next to a player.';
    if (this.captains().some(captain => !captain.hasValidEmail)) return 'Every captain needs an email to sign in with.';
    if (this.draftedPlayers().length < captainCount) return 'Choose at least one player for each team.';
    return '';
  });
  readonly canCreate = computed(() => this.submitBlocker() === '' && !this.createMutation.pending());

  togglePlayer(playerId: string): void {
    const selected = new Set(this.selectedIds());
    if (selected.has(playerId)) {
      selected.delete(playerId);
      this.captainIds.update(ids => ids.filter(id => id !== playerId));
    } else {
      selected.add(playerId);
    }
    this.setSelection(selected);
  }

  toggleCaptain(playerId: string): void {
    if (this.isCaptain(playerId)) {
      this.captainIds.update(ids => ids.filter(id => id !== playerId));
      return;
    }
    if (!this.canAddCaptain()) return;
    this.captainIds.update(ids => [...ids, playerId]);
    this.setSelection(new Set(this.selectedIds()).add(playerId));
  }

  /** Selects everyone shown (the search narrows it). */
  selectAll(): void {
    const selected = new Set(this.selectedIds());
    for (const player of [...this.benchPlayers(), ...this.guestPlayers()]) selected.add(player.id);
    this.setSelection(selected);
  }

  /** Unselects everyone but the captains (they are set up in Captains). */
  unselectAll(): void {
    this.setSelection(new Set(this.captainIds()));
  }

  // Changing a captain's email
  readonly editingEmailId = signal<string | null>(null);
  readonly emailDraft = signal('');

  startEditEmail(captain: DraftCaptain): void {
    this.editingEmailId.set(captain.id);
    this.emailDraft.set(captain.email);
  }

  saveEmail(playerId: string): void {
    this.typedEmails.update(emails => ({...emails, [playerId]: this.emailDraft().trim()}));
    this.editingEmailId.set(null);
  }

  cancelEditEmail(): void {
    this.editingEmailId.set(null);
  }

  // Leaving with players chosen asks first (exitFormGuard).
  private setSelection(selected: Set<string>): void {
    this.selectedIds.set(selected);
    if (selected.size > 0) {
      this.navigationService.lockNavigation();
    } else {
      this.navigationService.unlockNavigation();
    }
  }

  readonly createMutation = createMutation({
    run: () => {
      // The pick order is random.
      const captains: DraftCaptain[] = shuffleArray(this.captains().map(({id, name, email}) => ({id, name, email})));
      const session = buildNewDraftSession({
        captains,
        players: this.draftedPlayers(),
        isSnakeMode: this.isSnakeMode(),
        createdBy: this.auth.currentUser?.email ?? '',
        groupTeamColors: this.playersService.teamColors(),
      });
      return this.teamDraftApiService.createSession(this.groupId, session);
    },
    onSuccess: sessionId => {
      this.navigationService.unlockNavigation();
      this.activeSessionId.set(sessionId);
    },
    onError: () => this.popupsService.addErrorPopOut('Could not create the draft. Please try again.'),
  });

  createDraft(): void {
    if (!this.canCreate()) return;
    void this.createMutation.run();
  }

  constructor() {
    // Unlock when leaving through the guard's "leave page" too.
    inject(DestroyRef).onDestroy(() => this.navigationService.unlockNavigation());
  }
}
