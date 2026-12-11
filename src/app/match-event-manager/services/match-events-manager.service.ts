import { computed, inject, Injectable, signal } from '@angular/core';
import { Auth } from '@angular/fire/auth';
import { MatchEventsApiService } from './match-events-api.service';
import { PlayersService } from '../../players/players.service';
import { AuditTrailService } from '../../audit-trail/services/audit-trail.service';
import { formatDateToString } from '../../utils/date-utils';
import { PopupsService } from 'ui';
import { elapsedMsToGameMinute } from '../utils/timer-display';
import { MatchGoal, MatchRecord } from '../models/match-event.model';
import { sortGoalsByTime } from '../utils/goal-time.util';
import { Player } from '../../players/models/player.model';

export interface GameDetails {
  gameStatus: GameStatus | null;
  winner: string;
  loser: string;
  wonTeamScore: number;
  loseTeamScore: number;
}

export enum GameStatus {
  Draw = 'draw',
  Decided = 'decided',
}

export interface StartMatchOptions {
  mode?: 'single' | 'league';
  sessionId?: string;
  slot?: number;
  teamKeys?: string[];
}

export const SINGLE_SLOT = 1;

/** A match running on this device, with what the game page needs to show it again after a refresh. */
export interface LiveMatch {
  id: string;
  groupId: string;
  teamKeys: string[];
  startedAtMs: number;
  sessionId?: string;
}

@Injectable({
  providedIn: 'root'
})
export class MatchEventsManagerService {
  private matchEventsApiService = inject(MatchEventsApiService);
  private playersService = inject(PlayersService);
  private auth = inject(Auth);
  private auditTrailService = inject(AuditTrailService);
  private popupsService = inject(PopupsService);

  getActorId(): string {
    const user = this.auth.currentUser;
    return user?.email ?? user?.uid ?? '';
  }

  private readonly liveMatches = signal<Record<number, LiveMatch>>({});

  readonly liveMatchesBySlot = this.liveMatches.asReadonly();

  readonly liveMode = signal<'single' | 'league' | null>(null);

  readonly liveMatchId = computed(() => this.liveMatchIdFor(SINGLE_SLOT));

  readonly hasAnyLiveMatch = computed(() => Object.keys(this.liveMatches()).length > 0);

  // All live games belong to one group: opening another group stops tracking them.
  readonly liveGroupId = computed(() => Object.values(this.liveMatches())[0]?.groupId ?? null);

  constructor() {
    // Closing or refreshing the tab stops this device from tracking its live games, so the browser asks first.
    // This root service lives as long as the app, so the listener is never removed.
    window.addEventListener('beforeunload', (event) => {
      if (this.hasAnyLiveMatch()) event.preventDefault();
    });
  }

  /** This device stops tracking its live games. They stay live in the DB, so they can be resumed later. */
  stopTrackingLiveMatches(): void {
    this.liveMatches.set({});
    this.liveMode.set(null);
  }

  // The live league games all belong to the same session.
  readonly liveSessionId = computed(() =>
    Object.values(this.liveMatches()).find(liveMatch => liveMatch.sessionId)?.sessionId ?? null
  );

  liveMatchIdFor(slot = SINGLE_SLOT): string | null {
    return this.liveMatches()[slot]?.id ?? null;
  }

  liveSlots(): number[] {
    return Object.keys(this.liveMatches())
      .map(Number)
      .sort((a, b) => a - b);
  }

  private setLiveMatch(slot: number, liveMatch: LiveMatch | null): void {
    this.liveMatches.update(current => {
      const next = { ...current };
      if (liveMatch) {
        next[slot] = liveMatch;
      } else {
        delete next[slot];
      }
      return next;
    });
    if (!this.hasAnyLiveMatch()) {
      this.liveMode.set(null);
    }
  }

  async onTimerStartedForMatch(slotOrOptions: number | StartMatchOptions = SINGLE_SLOT): Promise<string | null> {
    const options: StartMatchOptions = typeof slotOrOptions === 'number'
      ? { slot: slotOrOptions }
      : slotOrOptions;
    const slot = options.slot ?? SINGLE_SLOT;
    const mode = options.mode ?? 'single';

    const selectedGroup = this.playersService.selectedGroup();
    if (!selectedGroup?.id || this.liveMatchIdFor(slot)) {
      return null;
    }

    try {
      const startedAt = new Date();
      const teamKeys = options.teamKeys ?? [];
      // mode, slot and teamKeys are saved for every match, so it can be resumed after a refresh.
      const matchDoc: Omit<MatchRecord, 'id'> = {
        status: 'live',
        startedAt,
        createdBy: this.getActorId(),
        teamAliasSnapshot: { ...this.playersService.teamAliases() },
        mode,
        slot,
        teamKeys
      };
      if (mode === 'league' && options.sessionId) matchDoc.sessionId = options.sessionId;

      const id = await this.matchEventsApiService.createMatch(selectedGroup.id, matchDoc);
      this.setLiveMatch(slot, { id, groupId: selectedGroup.id, teamKeys, startedAtMs: startedAt.getTime(), sessionId: matchDoc.sessionId });
      this.liveMode.set(mode);
      return id;
    } catch (e) {
      console.error('Failed to create live match:', e);
      this.popupsService.addErrorPopOut('Failed to start live match data sync.');
      return null;
    }
  }

  /** Marks matches that are live in the DB (e.g. after a page refresh) as running on this device again. */
  resumeLiveMatches(groupId: string, matches: MatchRecord[]): void {
    for (const match of matches) {
      if (!match.id || !match.slot || !match.teamKeys) continue;
      this.setLiveMatch(match.slot, {
        id: match.id,
        groupId,
        teamKeys: match.teamKeys,
        startedAtMs: match.startedAt.toMillis(),
        sessionId: match.sessionId
      });
    }
    if (this.hasAnyLiveMatch()) {
      this.liveMode.set(matches[0].mode ?? 'single');
    }
  }

  async abandonLiveMatchOnReset(slot = SINGLE_SLOT): Promise<void> {
    const selectedGroup = this.playersService.selectedGroup();
    const matchId = this.liveMatchIdFor(slot);
    // Clear immediately so a quick reset → start can create a new match without racing.
    this.setLiveMatch(slot, null);
    if (!selectedGroup?.id || !matchId) return;
    try {
      await this.abandonMatch(selectedGroup.id, matchId);
    } catch (e) {
      console.error('Failed to rollback abandoned match events:', e);
    }
  }


  /** Marks the match abandoned and clears its goals. */
  async abandonMatch(groupId: string, matchId: string): Promise<void> {
    await this.matchEventsApiService.updateMatch(groupId, matchId, {
      status: 'abandoned',
      goals: [],
      endedAt: new Date()
    });
  }

  recordPlayerGoalFromTimer(player: Player, teamKey: string, elapsedMs: number, slot = SINGLE_SLOT): Promise<void> {
    return this.recordLiveGoal({ type: 'player_goal', playerId: player.id, teamKey }, elapsedMs, slot);
  }

  // An own goal's teamKey is the team it counts for; its playerId is the player who conceded it.
  recordOwnGoalFromTimer(concedingPlayer: Player, beneficiaryTeamKey: string, elapsedMs: number, slot = SINGLE_SLOT): Promise<void> {
    return this.recordLiveGoal({ type: 'own_goal', playerId: concedingPlayer.id, teamKey: beneficiaryTeamKey }, elapsedMs, slot);
  }

  private async recordLiveGoal(goal: Pick<MatchGoal, 'type' | 'playerId' | 'teamKey'>, elapsedMs: number, slot: number): Promise<void> {
    const groupId = this.playersService.selectedGroup()?.id;
    const matchId = this.liveMatchIdFor(slot);
    if (!groupId || !matchId) {
      this.popupsService.addErrorPopOut('Start the match timer first.');
      return;
    }
    try {
      await this.matchEventsApiService.addGoal(groupId, matchId, {
        ...goal,
        minute: elapsedMsToGameMinute(elapsedMs),
        timerMs: elapsedMs
      });
    } catch (e) {
      console.error('Failed to save goal:', e);
      this.popupsService.addErrorPopOut(goal.type === 'own_goal' ? 'Could not save the own goal.' : 'Could not save the goal.');
    }
  }

  /** Saves the result of the live match on `slot`. Its goals are already on the match. */
  async endGameAndPersist(gameDetails: GameDetails, slot = SINGLE_SLOT): Promise<void> {
    const selectedGroup = this.playersService.selectedGroup();
    if (!selectedGroup?.id || !gameDetails.gameStatus) {
      return Promise.reject();
    }

    if (!this.getActorId()) {
      this.popupsService.addErrorPopOut('Sign in to save the match.');
      return Promise.reject();
    }

    const matchId = this.liveMatchIdFor(slot);
    if (!matchId) {
      console.warn(`endGameAndPersist called for slot ${slot} with no live match - ignoring.`);
      return;
    }

    const teams = this.playersService.getTeams();
    const winnerPlayerIds = (teams[gameDetails.winner]?.players || []).map((player: Player) => player.id);
    const loserPlayerIds = (teams[gameDetails.loser]?.players || []).map((player: Player) => player.id);

    await this.matchEventsApiService.updateMatch(selectedGroup.id, matchId, {
      status: 'completed',
      winner: gameDetails.winner,
      loser: gameDetails.loser,
      wonTeamScore: gameDetails.wonTeamScore,
      loseTeamScore: gameDetails.loseTeamScore,
      winnerPlayerIds,
      loserPlayerIds,
      gameStatus: gameDetails.gameStatus,
      endedAt: new Date()
    });
    this.setLiveMatch(slot, null);

    if (gameDetails.gameStatus === 'decided') {
      this.auditTrailService.addAuditTrail(`winner: ${gameDetails.winner} - loser: ${gameDetails.loser}`);
    } else {
      this.auditTrailService.addAuditTrail(`draw: ${gameDetails.winner} - ${gameDetails.loser}`);
    }
  }

  /** Saves a match edited on Match Events, with its goals in match order. */
  async saveEditedMatch(groupId: string, matchId: string, oldMatch: MatchRecord, newMatch: MatchRecord, goals: MatchGoal[]): Promise<void> {
    const fullPatch: Partial<MatchRecord> = {
      status: newMatch.status,
      winner: newMatch.winner,
      loser: newMatch.loser,
      wonTeamScore: newMatch.wonTeamScore,
      loseTeamScore: newMatch.loseTeamScore,
      winnerPlayerIds: newMatch.winnerPlayerIds,
      loserPlayerIds: newMatch.loserPlayerIds,
      gameStatus: newMatch.gameStatus,
      mode: newMatch.mode,
      goals: sortGoalsByTime(goals),
      endedAt: newMatch.endedAt || (newMatch.status === 'completed' ? new Date() : undefined),
      // A match whose status is changed here is no longer part of a voided day, so Restore day leaves it alone.
      ...(newMatch.status !== oldMatch.status ? { voidedBy: null } : {})
    };
    // Firestore rejects undefined values (e.g. no endedAt when a live match is voided), so leave those fields out.
    const matchPatch = Object.fromEntries(
      Object.entries(fullPatch).filter(([, value]) => value !== undefined)
    ) as Partial<MatchRecord>;
    await this.matchEventsApiService.updateMatch(groupId, matchId, matchPatch);
  }
}
