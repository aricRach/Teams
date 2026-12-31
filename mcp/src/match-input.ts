import type { MatchGoal } from '../../src/app/match-event-manager/models/match-event.model';
import { goalsFor } from '../../src/app/match-event-manager/match-events-manager/utils/goal-result.util';
import { findLineupProblem } from '../../src/app/match-event-manager/match-events-manager/utils/lineup-problem.util';
import type { MatchLineups } from '../../src/app/match-event-manager/match-events-manager/utils/match-lineup.util';
import { sortGoalsByTime } from '../../src/app/match-event-manager/utils/goal-time.util';
import { defaultTeamLetter, teamDisplayName } from '../../src/app/utils/team-label.util';
import type { PlayerSummary } from './firestore';

/** A team as Claude gives it: its letter (A–D) or name, and who played, by name. */
export interface TeamInput {
  team: string;
  players: string[];
}

/** A goal as Claude gives it. An own goal's scorer is the player who put it in their own net. */
export interface GoalInput {
  scorer: string;
  ownGoal?: boolean;
  /** As the match page shows it: 1 is the first minute. */
  minute?: number;
}

/** Lineups, goals and the result worked out from the goals, the way the app's Add game form saves them. */
export interface MatchResult {
  /** Winner first; in a draw, the two teams in the order given. */
  teamKeys: [string, string];
  gameStatus: 'decided' | 'draw';
  lineups: MatchLineups;
  goals: MatchGoal[];
}

export const TEAM_KEYS = ['teamA', 'teamB', 'teamC', 'teamD'];

/** 'A', 'team b' or a team name (current or as saved that day) -> 'teamA'. */
export function resolveTeamKey(team: string, aliases: Record<string, string>): string {
  const wanted = team.trim().toLowerCase().replace(/^team\s*/, '');
  const byLetter = TEAM_KEYS.find(teamKey => defaultTeamLetter(teamKey).toLowerCase() === wanted);
  if (byLetter) return byLetter;
  const byName = TEAM_KEYS.find(teamKey => aliases[teamKey]?.trim().toLowerCase() === team.trim().toLowerCase());
  if (byName) return byName;
  throw new Error(`No team "${team}". Use a letter A–D or one of: ${TEAM_KEYS.map(teamKey => teamDisplayName(teamKey, aliases[teamKey])).join(', ')}.`);
}

/** The player with exactly this name (any case). Active players win over inactive ones with the same name. */
export function resolvePlayerId(name: string, players: PlayerSummary[]): string {
  const wanted = name.trim().toLowerCase();
  const matches = players.filter(player => player.name.toLowerCase() === wanted);
  const active = matches.filter(player => player.isActive);
  const candidates = active.length ? active : matches;
  if (candidates.length === 1) return candidates[0].id;
  if (candidates.length > 1) throw new Error(`More than one player is named "${name}".`);
  const similar = players.filter(player => player.name.toLowerCase().includes(wanted)).map(player => player.name);
  throw new Error(`No player named "${name}".${similar.length ? ` Did you mean: ${similar.join(', ')}?` : ' Add them in the app first.'}`);
}

/** The two teams' keys and lineups (player ids) from Claude's teams. */
export function resolveTeams(teams: TeamInput[], players: PlayerSummary[], aliases: Record<string, string>): { teamKeys: [string, string]; lineups: MatchLineups } {
  if (teams.length !== 2) throw new Error('A match has exactly two teams.');
  const [firstKey, secondKey] = teams.map(team => resolveTeamKey(team.team, aliases));
  if (firstKey === secondKey) throw new Error('The two teams must be different.');
  return {
    teamKeys: [firstKey, secondKey],
    lineups: {
      [firstKey]: teams[0].players.map(name => resolvePlayerId(name, players)),
      [secondKey]: teams[1].players.map(name => resolvePlayerId(name, players)),
    },
  };
}

/**
 * Claude's goals, in match order. A goal without a minute goes one second after the goal before it,
 * so the order (and so the winning goal) stays right. Each goal counts for its scorer's team, an own goal for the other.
 */
export function resolveGoals(goalInputs: GoalInput[], [firstKey, secondKey]: [string, string], lineups: MatchLineups, players: PlayerSummary[]): MatchGoal[] {
  const teamOfPlayer = new Map<string, string>();
  for (const [teamKey, playerIds] of Object.entries(lineups)) playerIds.forEach(playerId => teamOfPlayer.set(playerId, teamKey));

  let previousMs = -1000;
  return goalInputs.map((goalInput, index) => {
    const playerId = resolvePlayerId(goalInput.scorer, players);
    const scorerTeam = teamOfPlayer.get(playerId);
    if (!scorerTeam) throw new Error(`${goalInput.scorer} scored but is not in either lineup.`);
    const timerMs = goalInput.minute ? (goalInput.minute - 1) * 60_000 : previousMs + 1000;
    previousMs = timerMs;
    return {
      type: goalInput.ownGoal ? 'own_goal' : 'player_goal',
      playerId,
      teamKey: goalInput.ownGoal ? (scorerTeam === firstKey ? secondKey : firstKey) : scorerTeam,
      timerMs,
      recordedAt: Date.now() + index,
    };
  });
}

/** Checks the lineups against the goals (the app's own check), and works out the result from the goals. */
export function buildMatchResult(
  teamKeys: [string, string], lineups: MatchLineups, goals: MatchGoal[], players: PlayerSummary[], aliases: Record<string, string>,
): MatchResult {
  const nameOf = (playerId: string) => players.find(player => player.id === playerId)?.name ?? playerId;
  const problem = findLineupProblem(lineups, goals, true, teamKey => teamDisplayName(teamKey, aliases[teamKey]), nameOf);
  if (problem) throw new Error(problem);

  const [firstKey, secondKey] = teamKeys;
  const firstGoals = goalsFor(firstKey, goals);
  const secondGoals = goalsFor(secondKey, goals);
  return {
    teamKeys: secondGoals > firstGoals ? [secondKey, firstKey] : [firstKey, secondKey],
    gameStatus: firstGoals === secondGoals ? 'draw' : 'decided',
    lineups,
    goals: sortGoalsByTime(goals),
  };
}
