import { sortGoalsByTime } from '../../src/app/match-event-manager/utils/goal-time.util';
import { computeGoalTally } from '../../src/app/match-event-manager/utils/scoring.util';
import { displayMinute } from '../../src/app/match-event-manager/utils/timer-display';
import { defaultTeamLetter, teamDisplayName } from '../../src/app/utils/team-label.util';
import { toIsraelTime } from './date-key';
import type { GroupMatch, PlayerSummary } from './firestore';
import { LIVE_LINEUPS_FIELD, type LiveMatch } from './live-match';

/** One match as a tool returns it: names only, never emails or ratings. */
export interface MatchDescription {
  /** For edit_match. */
  matchId: string;
  kickoff: string | null;
  mode: 'single' | 'league';
  round?: number;
  /** `team` is the letter (A–D) add_match and edit_match take. */
  teams: { team: string; name: string; score: number; players: string[] }[];
  result: string;
  goals: { minute: number; scorer: string; team: string; ownGoal: boolean }[];
}

/** Player id -> name, for every player including inactive ones, so old matches still show names. */
export function playerNamesById(players: PlayerSummary[]): Map<string, string> {
  return new Map(players.map(player => [player.id, player.name]));
}

export function describeMatch(match: GroupMatch, playerNames: Map<string, string>, groupAliases: Record<string, string>): MatchDescription {
  const nameOf = (playerId: string) => playerNames.get(playerId) ?? 'Unknown player';
  const teamNameOf = (teamKey: string) => teamDisplayName(teamKey, match.teamAliasSnapshot?.[teamKey] ?? groupAliases[teamKey]);

  const teamKeys = match.winner && match.loser ? [match.winner, match.loser] : match.teamKeys ?? [];
  const goalTally = computeGoalTally(match.goals, teamKeys);
  // A finished match's saved score wins over its goals, the same as the app's match page.
  const savedScores: Record<string, number | undefined> = match.status === 'completed' && match.winner && match.loser
    ? { [match.winner]: match.wonTeamScore, [match.loser]: match.loseTeamScore }
    : {};
  // A live game started from the chat keeps its lineups in liveLineups until it ends.
  const lineups: Record<string, string[] | undefined> = match.winner && match.loser
    ? { [match.winner]: match.winnerPlayerIds, [match.loser]: match.loserPlayerIds }
    : (match as LiveMatch)[LIVE_LINEUPS_FIELD] ?? {};

  const teams = teamKeys.map(teamKey => ({
    team: defaultTeamLetter(teamKey),
    name: teamNameOf(teamKey),
    score: savedScores[teamKey] ?? goalTally[teamKey] ?? 0,
    players: (lineups[teamKey] ?? []).map(nameOf),
  }));

  let result = 'in progress';
  if (match.status === 'completed') {
    result = match.gameStatus === 'draw' ? 'draw' : `${teamNameOf(match.winner!)} won`;
  }

  return {
    matchId: match.id,
    kickoff: match.createdAt?.seconds ? toIsraelTime(new Date(match.createdAt.seconds * 1000)) : null,
    mode: match.mode ?? 'single',
    ...(match.mode === 'league' && match.round != null ? { round: match.round } : {}),
    teams,
    result,
    goals: sortGoalsByTime(match.goals).map(goal => ({
      minute: displayMinute(goal.timerMs ?? 0),
      scorer: nameOf(goal.playerId),
      team: teamNameOf(goal.teamKey),
      ownGoal: goal.type === 'own_goal',
    })),
  };
}
