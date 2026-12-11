import { computed, inject, Injectable, resource, Signal, signal } from '@angular/core';
import { PlayersService } from '../../players/players.service';
import { MatchDetailsApiService } from '../match-details/match-details-api.service';
import { MatchGoal, MatchRecord } from '../models/match-event.model';
import { Player } from '../../players/models/player.model';
import { formatTeamLabel } from '../../utils/team-label.util';
import { boardLineup, MatchLineups, savedLineups } from './utils/match-lineup.util';
import { findLineupProblem } from './utils/lineup-problem.util';
import { buildLineupViews, LineupView } from './utils/lineup-view.util';
import { buildRosterPlayers, RosterPlayer } from './utils/lineup-roster.util';

// What the lineups depend on in the match being edited. The page owns the edited match, so it passes these in.
export interface LineupMatch {
  teamKeys: string[];
  goals: MatchGoal[];
  isCompleted: boolean;
}

// Who played in the match being edited.
@Injectable()
export class MatchLineupService {
  private playersService = inject(PlayersService);
  private matchDetailsApi = inject(MatchDetailsApiService);

  // Set once by the page with connect().
  private readonly editedMatch = signal<Signal<LineupMatch>>(signal({ teamKeys: [], goals: [], isCompleted: false }));
  private readonly isEditing = signal(false);

  private readonly lineups = signal<MatchLineups>({});
  // Taken from the match when editing starts. Match players are the saved lineups plus the goal scorers.
  private readonly matchPlayerIds = signal<Set<string>>(new Set());
  private readonly teamAliasSnapshot = signal<Record<string, string>>({});

  // Old matches can name players who were made inactive since. They come from the group's cached list; when no page
  // has loaded it yet, it's loaded here in the background (the page doesn't wait): until then they show as "Unknown player".
  private readonly inactivePlayersLoad = resource({
    params: () => this.playersService.getInactivePlayers() ? undefined : this.playersService.selectedGroup()?.id as string | undefined,
    loader: async ({ params: groupId }) => {
      const inactivePlayers = await this.matchDetailsApi.getInactivePlayers(groupId);
      // The load can't be cancelled: after a group switch the list belongs to the old group, so it isn't cached.
      if (this.playersService.selectedGroup()?.id === groupId) this.playersService.setInactivePlayers(inactivePlayers);
    },
  });

  // Active and inactive players, once each.
  private readonly allPlayers = computed(() => {
    const playersById = new Map<string, Player>();
    for (const player of this.playersService.getInactivePlayers() ?? []) playersById.set(player.id, player);
    for (const player of this.playersService.flattenPlayers(false, true)) playersById.set(player.id, player);
    return [...playersById.values()];
  });

  private readonly playerNames = computed(() => new Map(this.allPlayers().map(player => [player.id, player.name])));

  // Active players, plus anyone who played in or scored in this match even if they're inactive now (e.g. a cleared guest).
  private readonly addCandidates = computed(() =>
    this.allPlayers().filter(player => player.isActive || this.matchPlayerIds().has(player.id))
  );

  // Players are never deleted (only made inactive), so every scorer has a name.
  readonly playerNameOf = (playerId: string): string =>
    this.playerNames().get(playerId) ?? 'Unknown player';

  // The name the team had when the match was played, like the match picker shows.
  private readonly teamLabelOf = (teamKey: string): string =>
    formatTeamLabel(teamKey, this.teamAliasSnapshot()[teamKey] ?? this.playersService.teamAliases()[teamKey]);

  // The lineups of just the match's current teams, e.g. not the old winner after the winner was changed.
  private readonly currentLineups = computed<MatchLineups>(() =>
    Object.fromEntries(this.editedMatch()().teamKeys.map(teamKey => [teamKey, this.lineupFor(teamKey)])));

  readonly views = computed<LineupView[]>(() =>
    buildLineupViews(this.currentLineups(), this.addCandidates(), this.teamLabelOf, this.playerNameOf));

  // While editing, goals can be credited to the players in the lineups.
  readonly rosterPlayers = computed<RosterPlayer[]>(() => buildRosterPlayers(this.currentLineups(), this.playerNameOf));

  // Only a completed match saves its lineups, so they're edited (and checked) only then.
  readonly showLineups = computed(() => this.isEditing() && this.editedMatch()().isCompleted);

  // True when a lineup shown is only a guess from today's team board.
  readonly usesBoardLineup = computed(() =>
    this.showLineups() && this.editedMatch()().teamKeys.some(teamKey => !this.lineups()[teamKey]));

  readonly problem = computed(() => this.showLineups()
    ? findLineupProblem(this.currentLineups(), this.editedMatch()().goals, true, this.teamLabelOf, this.playerNameOf)
    : '');

  connect(editedMatch: Signal<LineupMatch>): void {
    this.editedMatch.set(editedMatch);
  }

  start(match: MatchRecord): void {
    this.startWith(savedLineups(match), match.goals, match.teamAliasSnapshot ?? {});
  }

  // A game added to a day starts from the lineups its teams played with that day.
  startNew(lineups: MatchLineups, teamAliasSnapshot: Record<string, string>): void {
    this.startWith(structuredClone(lineups), [], teamAliasSnapshot);
  }

  private startWith(lineups: MatchLineups, goals: MatchGoal[], teamAliasSnapshot: Record<string, string>): void {
    this.lineups.set(lineups);
    this.matchPlayerIds.set(new Set([
      ...Object.values(lineups).flat(),
      ...goals.map(goal => goal.playerId)
    ]));
    this.teamAliasSnapshot.set(teamAliasSnapshot);
    this.isEditing.set(true);
  }

  reset(): void {
    this.lineups.set({});
    this.matchPlayerIds.set(new Set());
    this.teamAliasSnapshot.set({});
    this.isEditing.set(false);
  }

  // A team with no saved lineup (live, reset or very old match, or a team newly picked as winner/loser)
  // starts from the team board until its lineup is edited.
  lineupFor(teamKey: string): string[] {
    const lineup = this.lineups()[teamKey];
    if (lineup) return lineup;
    // The board can differ from that day's lineups, so leave out players already in the other team of this match.
    const otherTeamPlayerIds = new Set(this.editedMatch()().teamKeys
      .filter(otherTeamKey => otherTeamKey !== teamKey)
      .flatMap(otherTeamKey => this.lineups()[otherTeamKey] ?? []));
    return boardLineup(this.playersService.flattenPlayers(true, true), teamKey)
      .filter(playerId => !otherTeamPlayerIds.has(playerId));
  }

  removeFromLineup(teamKey: string, playerId: string): void {
    const lineup = this.lineupFor(teamKey).filter(id => id !== playerId);
    this.lineups.update(lineups => ({ ...lineups, [teamKey]: lineup }));
  }

  addToLineup(teamKey: string, playerId: string): void {
    if (!playerId) return;
    const lineup = [...this.lineupFor(teamKey), playerId];
    this.lineups.update(lineups => ({ ...lineups, [teamKey]: lineup }));
  }
}
