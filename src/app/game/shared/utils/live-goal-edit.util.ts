import { MatchGoal } from '../../../match-event-manager/models/match-event.model';

// recordedAt keeps two goals by the same player at the same time apart.
function isSameGoal(first: MatchGoal, second: MatchGoal): boolean {
  return first.type === second.type
    && first.playerId === second.playerId
    && first.teamKey === second.teamKey
    && first.timerMs === second.timerMs
    && first.recordedAt === second.recordedAt;
}

/** The goals without `removed`, or null when it isn't there. Only the first match is removed, in case two goals are equal. */
export function withoutGoal(goals: MatchGoal[], removed: MatchGoal): MatchGoal[] | null {
  const index = goals.findIndex(goal => isSameGoal(goal, removed));
  return index === -1 ? null : goals.filter((_, goalIndex) => goalIndex !== index);
}

/** The goals with `changed` credited to `playerId`, or null when it isn't there. Its team, type and time stay the same. */
export function withScorer(goals: MatchGoal[], changed: MatchGoal, playerId: string): MatchGoal[] | null {
  const index = goals.findIndex(goal => isSameGoal(goal, changed));
  return index === -1 ? null : goals.map((goal, goalIndex) => goalIndex === index ? { ...goal, playerId } : goal);
}

/**
 * The team whose players can be picked as the goal's scorer: the scoring team for a goal,
 * and the team that conceded it for an own goal (its teamKey is the team it counts for).
 */
export function scorerTeamKey(goal: MatchGoal, slotTeamKeys: string[]): string | undefined {
  return goal.type === 'own_goal'
    ? slotTeamKeys.find(teamKey => teamKey !== goal.teamKey)
    : goal.teamKey;
}
