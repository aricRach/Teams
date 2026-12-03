import { computed, inject, Injectable, signal } from '@angular/core';
import { PopupsService } from 'ui';
import { PlayersService } from '../../players/players.service';
import { MatchEventsApiService } from '../services/match-events-api.service';
import { MatchEventsManagerService } from '../services/match-events-manager.service';
import { MatchEventRecord, MatchRecord } from '../models/match-event.model';
import { createMutation } from '../../shared/optimistic/run-optimistic';
import { formatTeamLabel } from '../../utils/team-label.util';
import { buildAddedMatch, DaySettings, daySettings } from './utils/added-match.util';
import { latestLineupsOfDay, MatchLineups } from './utils/match-lineup.util';

// Adds a finished game to a day that already has matches: the result, who played and the goals.
// The page's edit form is reused for the goals and lineups, so this holds only what's new: the day and the two teams.
@Injectable()
export class AddMatchService {
  private playersService = inject(PlayersService);
  private matchEventsApi = inject(MatchEventsApiService);
  private matchEvents = inject(MatchEventsManagerService);
  private popupsService = inject(PopupsService);

  private readonly day = signal<DaySettings | null>(null);
  private readonly dayTeamKeys = signal<string[]>([]);
  // The winner and loser (the two teams in a draw), '' until picked.
  readonly teamSlots = signal<[string, string]>(['', '']);

  readonly isAdding = computed(() => !!this.day());
  readonly teamKeys = computed(() => this.teamSlots().filter(teamKey => teamKey));
  readonly hasBothTeams = computed(() => this.teamKeys().length === 2);

  // The board's playing teams, plus any team that played that day (e.g. a 4th team no longer on the board).
  private readonly teamOptions = computed(() => {
    const boardTeams = this.playersService.selectedTeamsKeys().filter(teamKey => teamKey !== this.playersService.allPlayersLabel);
    return [...new Set([...boardTeams, ...this.dayTeamKeys()])].sort();
  });

  // Each select leaves out the team picked in the other one.
  readonly teamAOptions = computed(() => this.teamOptions().filter(teamKey => teamKey !== this.teamSlots()[1]));
  readonly teamBOptions = computed(() => this.teamOptions().filter(teamKey => teamKey !== this.teamSlots()[0]));

  readonly teamLabelOf = (teamKey: string): string =>
    formatTeamLabel(teamKey, this.day()?.teamAliasSnapshot[teamKey] ?? this.playersService.teamAliases()[teamKey]);

  private readonly createMatch = createMutation({
    run: (groupId: string, match: Omit<MatchRecord, 'id'>, events: Omit<MatchEventRecord, 'id'>[], _onAdded: (matchId: string) => void) =>
      this.matchEventsApi.createFinishedMatch(groupId, match, events),
    // No success popup: the page shows the new match, which is the feedback.
    onSuccess: (matchId, _groupId, _match, _events, onAdded) => onAdded(matchId),
    onError: () => this.popupsService.addErrorPopOut('Could not add the game, so nothing was saved.'),
  });

  readonly saving = this.createMatch.pending;

  // Starts a game on the day of these matches. Returns the day's settings and the lineups the teams start with.
  start(dayMatches: MatchRecord[]): { day: DaySettings; lineups: MatchLineups } {
    const day = daySettings(dayMatches, this.playersService.teamAliases());
    this.day.set(day);
    this.dayTeamKeys.set(dayMatches.flatMap(match => [match.winner, match.loser, ...(match.teamKeys ?? [])])
      .filter((teamKey): teamKey is string => !!teamKey));
    this.teamSlots.set(['', '']);
    return { day, lineups: latestLineupsOfDay(dayMatches) };
  }

  setTeam(slot: 0 | 1, teamKey: string): void {
    this.teamSlots.update(slots => slot === 0 ? [teamKey, slots[1]] : [slots[0], teamKey]);
  }

  reset(): void {
    this.day.set(null);
    this.dayTeamKeys.set([]);
    this.teamSlots.set(['', '']);
  }

  save(mode: 'single' | 'league', gameStatus: 'decided' | 'draw', goalEvents: MatchEventRecord[], lineupFor: (teamKey: string) => string[], onAdded: (matchId: string) => void): void {
    const groupId = this.playersService.selectedGroup()?.id;
    const day = this.day();
    if (!groupId || !day || !this.hasBothTeams() || this.saving()) return;
    const teamKeys = this.teamKeys();
    const lineups = Object.fromEntries(teamKeys.map(teamKey => [teamKey, lineupFor(teamKey)]));
    const match = buildAddedMatch(day, mode, gameStatus, teamKeys, goalEvents, lineups, this.matchEvents.getActorId());
    const events = goalEvents.map(({ id, ...event }) => event);
    void this.createMatch.run(groupId, match, events, onAdded);
  }
}
