import { MatchRecord } from '../../match-event-manager/models/match-event.model';
import { sortGoalsByTime } from '../../match-event-manager/utils/goal-time.util';

/**
 * The winner's (loser score + 1)th goal: after it, the other team never caught up.
 * Null when the goals don't match the saved score, because then we can't tell which goal it was.
 */
export function winningGoalPlayerId(match: MatchRecord): string | null {
  if (match.gameStatus === 'draw' || !match.winner) return null;
  const goals = sortGoalsByTime((match.goals ?? []).filter(goal => goal.teamKey));
  const winnerGoals = goals.filter(goal => goal.teamKey === match.winner);
  const loserGoalCount = goals.length - winnerGoals.length;

  const winnerScore = match.wonTeamScore ?? winnerGoals.length;
  const loserScore = match.loseTeamScore ?? loserGoalCount;
  const goalsMatchScore = winnerGoals.length === winnerScore && loserGoalCount === loserScore;
  if (!goalsMatchScore) return null;

  const decisiveGoal = winnerGoals[loserScore];
  return decisiveGoal?.type === 'player_goal' ? decisiveGoal.playerId ?? null : null;
}
