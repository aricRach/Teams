import type { MatchRecord } from '../../src/app/match-event-manager/models/match-event.model';
import { savedLineups } from '../../src/app/match-event-manager/match-events-manager/utils/match-lineup.util';
import type { GroupMatch, PlayerSummary } from './firestore';
import { buildLiveGoalsPatch } from './live-match';
import { buildMatchResult, resolveGoals, resolveTeams, type GoalInput, type TeamInput } from './match-input';

export interface EditMatchInput {
  teams?: TeamInput[];
  goals?: GoalInput[];
  status?: 'completed' | 'voided';
}

/**
 * The fields to change, like the app's Edit form saves them. Anything left out keeps its saved value:
 * new goals with the saved lineups, new lineups with the saved goals. A completed match's score and
 * result come from its goals.
 */
export function buildMatchPatch(
  match: GroupMatch, input: EditMatchInput, players: PlayerSummary[], groupAliases: Record<string, string>,
): Partial<MatchRecord> {
  if (match.status === 'live') {
    if (input.teams || input.status || !input.goals) throw new Error('This game is still live: only its goals can be changed now. End it with end_match first.');
    return buildLiveGoalsPatch(match, input.goals, players);
  }
  if (match.status === 'abandoned') throw new Error('This match was abandoned and has no result to edit.');
  const status = input.status ?? match.status;
  // Restoring a voided match takes it out of its voided day, as in the app.
  const leavesVoidedDay = status !== match.status ? { voidedBy: null } : {};

  if (status === 'voided') return { status: 'voided', ...leavesVoidedDay };

  const aliases = { ...groupAliases, ...match.teamAliasSnapshot };
  let teamKeys: [string, string];
  let lineups;
  if (input.teams) {
    ({ teamKeys, lineups } = resolveTeams(input.teams, players, aliases));
  } else {
    if (!match.winner || !match.loser) throw new Error('This match has no saved teams, so give both teams with their players.');
    teamKeys = [match.winner, match.loser];
    lineups = savedLineups(match);
  }
  const goals = input.goals ? resolveGoals(input.goals, teamKeys, lineups, players) : match.goals;
  const result = buildMatchResult(teamKeys, lineups, goals, players, aliases);
  const [winner, loser] = result.teamKeys;

  return {
    status: 'completed',
    gameStatus: result.gameStatus,
    winner,
    loser,
    wonTeamScore: result.goals.filter(goal => goal.teamKey === winner).length,
    loseTeamScore: result.goals.filter(goal => goal.teamKey === loser).length,
    winnerPlayerIds: result.lineups[winner],
    loserPlayerIds: result.lineups[loser],
    ...(input.teams ? { teamKeys: result.teamKeys } : {}),
    goals: result.goals,
    ...(match.endedAt ? {} : { endedAt: new Date() }),
    ...leavesVoidedDay,
  };
}
