import {computed, inject, Injectable, linkedSignal, signal} from '@angular/core';
import {PlayersService} from '../../players/players.service';
import {FantasyApiService, FantasyMeta} from './fantasy-api.service';
import {Auth} from '@angular/fire/auth';
import {Player} from '../../players/models/player.model';
import {CdkDragDrop} from '@angular/cdk/drag-drop';
import {createMutation} from '../../shared/optimistic/run-optimistic';
import {PopupsService} from 'ui';
import {ActivatedRoute, Router} from '@angular/router';
import {splitIntoPitchRows} from '../../shared/pitch/pitch-rows.util';

@Injectable()
export class FantasyDraftService {

  playersService = inject(PlayersService);
  fantasyApiService = inject(FantasyApiService);
  popupsService = inject(PopupsService);
  router = inject(Router);
  private auth = inject(Auth);
  private route = inject(ActivatedRoute);
  isDraftDirty = signal(false);
  readonly saveDraft = createMutation({
    run: (groupId: string, nextDate: string, userId: string, playerIds: string[], captain: string, userName: string) =>
      this.fantasyApiService.saveFantasyDraft(groupId, nextDate, userId, playerIds, captain, userName),
    // Saved: leaving the page no longer asks about unsaved picks. Picks can't change while saving (isLocked).
    onSuccess: () => {
      this.isDraftDirty.set(false);
      this.popupsService.addSuccessPopOut('fantasy draft saved successfully.');
    },
    onError: () => this.popupsService.addErrorPopOut('can\'t save fantasy draft please try again later.'),
  });

  /** The pitch, pool and captain buttons are frozen while saving, so the saved picks are the ones on screen. */
  readonly isLocked = computed(() => this.saveDraft.pending());

  draftMetaData = signal<FantasyMeta>({} as FantasyMeta);
  heading = computed(() => `Pick Your Fantasy Team - ${this.draftMetaData().nextDate ?? ''}`);
  captain = signal('');
  /**
   * This week's players: everyone placed in a team (not on the bench).
   * Every active player while the teams hold too few to fill the picks (e.g. not built yet).
   */
  allPlayers = computed(() => {
    const activePlayers = this.playersService.flattenPlayers(true, false);
    const playersInTeams = activePlayers.filter((player) => player.team !== this.playersService.allPlayersLabel);
    return playersInTeams.length >= (this.draftMetaData().numberOfPicks ?? 0) && playersInTeams.length > 0
      ? playersInTeams
      : activePlayers;
  })

  allPoolPlayers = linkedSignal(() => {
    const fantasySlotIds = this.fantasySlots().map(p => p?.id).filter(Boolean)
    const fantasySlotsIdsSet = new Set(fantasySlotIds);
    return this.allPlayers().filter((p) => !fantasySlotsIdsSet.has(p.id))
  })

  slotIds = computed(() =>
    Array.from({ length: this.draftMetaData().numberOfPicks }, (_, i) => `slot-${i}`)
  );
  fantasySlots = signal<(Player | null)[]>([]);
  /** The slots laid out on the pitch, in draft order. */
  slotRows = computed(() => splitIntoPitchRows(this.fantasySlots().map((player, index) => ({player, index}))));

  readonly selectedPlayerIds = computed(() =>
    this.fantasySlots().filter(p => p !== null).map(p => p!.id)
  );

  readonly canSave = computed(() =>
    this.selectedPlayerIds().length === this.draftMetaData().numberOfPicks
  );

  /** Loads the meta the fantasy route resolved and the user's saved picks for the next date. */
  async load() {
    const meta: FantasyMeta | undefined = this.route.parent?.snapshot.data['fantasyMeta'];
    if (!meta) return;
    this.setMetaData(meta);
    if (meta.nextDate) await this.getUserPicks(meta.nextDate);
  }

  async getUserPicks(date: string) {
    const uid = this.auth.currentUser?.uid || '';
    const picks = await this.fantasyApiService.getUserFantasyPicksByDate(
      this.playersService.selectedGroup().id,
      date,
      uid
    );

    if (picks?.playerIds?.length) {
      // look up in all players (guests included) so a pick made before the player became a guest is kept
      const playersIncludingGuests = this.playersService.flattenPlayers(true, true);
      const selected = picks.playerIds.map(id =>
        playersIncludingGuests.find(p => p.id === id) || null
      );
      this.captain.set(picks.captain);
      const totalSlots = this.draftMetaData().numberOfPicks;
      const filledSlots = Array.from({ length: totalSlots }, (_, i) => selected[i] ?? null);
      this.fantasySlots.set(filledSlots);
    } else { // first time the user choose
      this.fantasySlots.set(Array(this.draftMetaData().numberOfPicks).fill(null));
    }
  }

  onDropToSlot(event: CdkDragDrop<any>, index: number) {
    const player: Player = event.item.data;

    if (this.isLocked() || this.selectedPlayerIds().includes(player.id)) return;

    this.isDraftDirty.set(true);
    const updated = [...this.fantasySlots()];
    updated[index] = player;
    this.fantasySlots.set(updated);
  }

  onDropToPool(event: CdkDragDrop<Player[]>) {
    const player: Player = event.item.data;
    // Also fires for a pool player dropped back in the pool: only a pick taken off the pitch is a change.
    if (this.isLocked() || !this.selectedPlayerIds().includes(player.id)) return;

    this.isDraftDirty.set(true);
    const updated = this.fantasySlots().map(p => (p?.id === player.id ? null : p));
    this.fantasySlots.set(updated);
    // A captain taken off the pitch is no longer the captain.
    if (this.captain() === player.id) this.captain.set('');
  }

  async save() {
    const groupId = this.playersService.selectedGroup().id
    const userId = this.auth.currentUser?.uid;
    const userName = this.auth.currentUser?.displayName || '';
    const playerIds = this.selectedPlayerIds();
    if (playerIds.length !== this.draftMetaData().numberOfPicks) return;
    if(!playerIds.includes(this.captain())) {
      this.popupsService.addErrorPopOut('Please select a captain');
      return;
    }
    await this.saveDraft.run(groupId, this.draftMetaData().nextDate, userId as string, playerIds, this.captain(), userName);
  }

  setCaptain(captainId: string) {
    if (this.isLocked()) return;
    this.isDraftDirty.set(true);
    this.captain.set(captainId);
  }

  setMetaData(draftMeta: FantasyMeta) {
      this.draftMetaData.set(draftMeta);
  }
}
