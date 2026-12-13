import { MatchGoal } from '../../../match-event-manager/models/match-event.model';

/** How many goals each player scored in these goals. Own goals don't count for the player who conceded them. */
export function countPlayerGoals(goals: MatchGoal[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const goal of goals) {
    if (goal.type === 'player_goal') counts.set(goal.playerId, (counts.get(goal.playerId) ?? 0) + 1);
  }
  return counts;
}
