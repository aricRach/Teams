import {computed, DestroyRef, inject, Injectable, linkedSignal, signal} from '@angular/core';
import {takeUntilDestroyed} from '@angular/core/rxjs-interop';
import {catchError, distinctUntilChanged, map, of, shareReplay, switchMap, tap} from 'rxjs';
import {Title} from '@angular/platform-browser';
import {ActivatedRoute, Router} from '@angular/router';
import {Auth} from '@angular/fire/auth';
import {ChatLocation, ChatMessage, PopupsService} from 'ui';
import {PlayersService} from '../../players/players.service';
import {MatchEventsManagerService} from '../../match-event-manager/services/match-events-manager.service';
import {createMutation} from '../../shared/optimistic/run-optimistic';
import {TeamDraftSession} from '../models/team-draft-session.model';
import {buildDraftTeamCards, buildPickOrder, draftProgressText} from '../utils/draft-board.util';
import {draftToGroupTeams} from '../utils/draft-to-group-teams.util';
import {applyPick} from '../utils/apply-pick.util';
import {TeamDraftApiService} from './team-draft-api.service';

@Injectable()
export class TeamDraftService {
  private auth = inject(Auth);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private title = inject(Title);
  private playersService = inject(PlayersService);
  private popupsService = inject(PopupsService);
  private matchEvents = inject(MatchEventsManagerService);
  private teamDraftApiService = inject(TeamDraftApiService);

  /**
   * The draft in the URL. Opening another draft link reuses this page, so it follows the route
   * instead of reading the id once.
   */
  private readonly draftRef = signal({groupId: '', sessionId: ''});
  private readonly myEmail = (this.auth.currentUser?.email ?? '').toLowerCase();
  private readonly pageTitle = this.title.getTitle();

  /** undefined while loading, null when it doesn't exist or this user can't open it. */
  readonly session = signal<TeamDraftSession | null | undefined>(undefined);
  readonly isLoading = computed(() => this.session() === undefined);
  readonly isMissing = computed(() => this.session() === null);
  readonly hasSession = computed(() => !!this.session());
  readonly messages = signal<ChatMessage[]>([]);
  /** The chat button sits in a dock at the bottom right (see .chat-dock), away from the header's admin button. */
  readonly chatPosition: ChatLocation = {normalScreen: {bottom: '0', right: '0'}, smallScreen: {bottom: '0', right: '0'}};
  readonly notify = signal(false);

  readonly isCompleted = computed(() => this.session()?.status === 'completed');
  readonly myTeamIndex = computed(() => this.session()?.members.indexOf(this.myEmail) ?? -1);
  readonly isCaptain = computed(() => this.myTeamIndex() !== -1);
  readonly isMyTurn = computed(() => {
    const session = this.session();
    return !!session && session.status === 'active' && session.members[session.currentTurn] === this.myEmail;
  });

  /** Someone else is picking: the page animates so it never looks stuck. */
  readonly isWaiting = computed(() => this.session()?.status === 'active' && !this.isMyTurn());

  readonly teamCards = computed(() => {
    const session = this.session();
    return session ? buildDraftTeamCards(session, this.myTeamIndex(), this.playerPhotos()) : [];
  });
  private readonly playerPhotos = computed(() =>
    new Map(this.playersService.flattenPlayers(false, true).map(player => [player.id, player.photoUrl])));
  readonly pickOrder = computed(() => {
    const session = this.session();
    return session ? buildPickOrder(session, this.myTeamIndex()) : [];
  });
  readonly progressText = computed(() => {
    const session = this.session();
    return session ? draftProgressText(session) : '';
  });
  readonly showPickOrder = computed(() => this.session()?.status === 'active');
  readonly showSnakeHint = computed(() => this.showPickOrder() && !!this.session()?.selectionMethod.isSnakeMode);
  readonly snakeHint = computed(() =>
    this.session()?.selectionMethod.isForward === false ? 'Snake order, going back ←' : 'Snake order, going forward →');

  readonly statusText = computed(() => {
    const session = this.session();
    if (session === undefined) return 'Loading the draft…';
    if (session === null) return 'Draft not found';
    if (session.status === 'completed') return 'Draft complete!';
    if (this.isMyTurn()) return 'Your turn: pick a player';
    const picker = session.captainNames[session.currentTurn];
    return this.isCaptain() ? `Waiting for ${picker}` : `${picker} is picking`;
  });

  readonly showPool = computed(() => this.showPickOrder());
  readonly poolHint = computed(() => this.isMyTurn() ? 'Tap a player, then confirm' : '');
  readonly pool = computed(() =>
    [...(this.session()?.unassignedPlayers ?? [])].sort((a, b) => a.name.localeCompare(b.name)));
  /** The pick that was just made, highlighted for a moment in its team. */
  readonly lastPickId = computed(() => this.session()?.lastPick?.playerId ?? '');

  // Picking takes two taps: choose a player, then confirm in the pick bar.
  // The choice clears whenever the pool changes (someone picked).
  readonly selectedPlayerId = linkedSignal<TeamDraftSession['unassignedPlayers'] | undefined, string | null>({
    source: () => this.session()?.unassignedPlayers,
    computation: () => null,
  });
  readonly selectedPlayer = computed(() => this.pool().find(player => player.id === this.selectedPlayerId()) ?? null);
  readonly showPickBar = computed(() => this.isMyTurn() && !!this.selectedPlayer());
  readonly pickButtonLabel = computed(() => `Pick ${this.selectedPlayer()?.name ?? ''}`);

  choosePlayer(playerId: string): void {
    if (!this.isMyTurn()) return;
    this.selectedPlayerId.set(this.selectedPlayerId() === playerId ? null : playerId);
  }

  readonly pickMutation = createMutation({
    run: (playerId: string) => this.teamDraftApiService.updateSessionInTransaction(
      this.draftRef().groupId, this.draftRef().sessionId, session => applyPick(session, this.myEmail, playerId)),
    onError: () => this.popupsService.addErrorPopOut('Could not make that pick. Please try again.'),
  });

  confirmPick(): void {
    const player = this.selectedPlayer();
    if (!player || !this.isMyTurn() || this.pickMutation.pending()) return;
    void this.pickMutation.run(player.id);
  }

  // Finish: an admin turns the drafted teams into the group's teams.
  private readonly isGameRunning = computed(() => this.matchEvents.liveMode() !== null);
  readonly showUseTeams = computed(() => this.isCompleted() && this.playersService.isAdmin());
  readonly useTeamsHint = computed(() => this.isGameRunning()
    ? 'A game is running. You can set these teams once it ends.'
    : "Set these as the group's teams? You can still change them in the Team Builder.");
  readonly canUseTeams = computed(() =>
    this.showUseTeams() && !this.isGameRunning() && this.hasLoadedPlayers() && !this.useTeamsMutation.pending());
  // The drafted players are matched to the group's loaded players, so wait for them.
  private readonly hasLoadedPlayers = computed(() =>
    !this.playersService.isLoadingPlayers() && this.playersService.flattenPlayers().length > 0);

  readonly useTeamsMutation = createMutation({
    run: async (session: TeamDraftSession, groupId: string) => {
      const previousTeams = this.playersService.getTeams();
      const previousTeamCount = this.playersService.numberOfTeams();
      this.playersService.setTeams(draftToGroupTeams(previousTeams, session.teams));
      this.playersService.setNumberOfTeams(session.teamCount);
      // savePlayers shows its own error popup.
      if (!await this.playersService.savePlayers.run(undefined, true)) {
        this.playersService.setTeams(previousTeams);
        this.playersService.setNumberOfTeams(previousTeamCount);
        return false;
      }
      await this.teamDraftApiService.deleteSession(groupId, session.id);
      return true;
    },
    onSuccess: isSaved => {
      if (!isSaved) return;
      this.popupsService.addSuccessPopOut('The drafted teams are set.');
      void this.router.navigate([this.playersService.groupUrl('teams')]);
    },
    onError: () => this.popupsService.addErrorPopOut('The teams were set, but the draft could not be removed. Try again, or ask the admin who created it to cancel it.'),
  });

  useTeams(): void {
    const session = this.session();
    if (!session || !this.canUseTeams()) return;
    void this.useTeamsMutation.run(session, this.draftRef().groupId);
  }

  async sendMessage(text: string): Promise<void> {
    const {groupId, sessionId} = this.draftRef();
    await this.teamDraftApiService.sendMessage(
      groupId, sessionId, text, this.myEmail, this.auth.currentUser?.displayName ?? '');
  }

  constructor() {
    const destroyRef = inject(DestroyRef);
    const draftChanges = this.route.paramMap.pipe(
      map(params => params.get('sessionId') ?? ''),
      distinctUntilChanged(),
      map(sessionId => ({groupId: this.playersService.selectedGroup().id as string, sessionId})),
      // A new draft starts from a clean page: loading, no chat yet.
      tap(draftRef => {
        this.draftRef.set(draftRef);
        this.session.set(undefined);
        this.messages.set([]);
      }),
      takeUntilDestroyed(destroyRef),
      // Both watches below get the current draft, and the reset above runs once per change.
      shareReplay({bufferSize: 1, refCount: true}),
    );

    draftChanges.pipe(
      switchMap(({groupId, sessionId}) =>
        this.teamDraftApiService.watchSession(groupId, sessionId).pipe(catchError(() => of(null)))),
    ).subscribe(session => {
      // Use these teams deletes the draft before leaving: keep showing it instead of "Draft not found".
      if (session === null && this.useTeamsMutation.pending()) return;
      const wasLoaded = this.session() !== undefined;
      const wasMyTurn = this.isMyTurn();
      this.session.set(session);
      // A short buzz on phones when your turn starts (not when the page opens on your turn).
      if (wasLoaded && this.isMyTurn() && !wasMyTurn) navigator.vibrate?.(200);
      // Captains waiting on another tab see it's their turn from the tab title.
      this.title.setTitle(this.isMyTurn() ? `Your pick! · ${this.pageTitle}` : this.pageTitle);
    });

    draftChanges.pipe(
      switchMap(({groupId, sessionId}) =>
        this.teamDraftApiService.watchMessages(groupId, sessionId).pipe(catchError(() => of([])))),
    ).subscribe({
      next: messages => {
        const latest = messages[messages.length - 1];
        const isNewFromSomeoneElse = this.messages().length > 0 && messages.length > this.messages().length
          && latest?.senderId !== this.myEmail;
        if (isNewFromSomeoneElse) {
          this.notify.set(true);
          window.setTimeout(() => this.notify.set(false), 2000);
        }
        this.messages.set(messages);
      },
    });
    destroyRef.onDestroy(() => this.title.setTitle(this.pageTitle));
  }
}
