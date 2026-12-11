import { MatchGoal } from '../models/match-event.model';

/** Goals per team. An own goal's teamKey is the team it counts for, so it's counted the same way. */
export function computeGoalTally(goals: MatchGoal[], teamKeys?: string[]): Record<string, number> {
  const tally: Record<string, number> = {};
  if (teamKeys) for (const teamKey of teamKeys) tally[teamKey] = 0;
  for (const goal of goals) {
    if (!goal.teamKey) continue;
    if (teamKeys && !teamKeys.includes(goal.teamKey)) continue;
    tally[goal.teamKey] = (tally[goal.teamKey] ?? 0) + 1;
  }
  return tally;
}
