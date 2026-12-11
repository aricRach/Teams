import { MatchGoal } from '../models/match-event.model';

// When the goal happened, in ms since kickoff: the timer time, else its minute (0 = the first minute).
function goalTimeMs(goal: MatchGoal): number {
  return goal.timerMs ?? (goal.minute ?? 0) * 60_000;
}

/** Goals in match order. Two goals at the same time keep their order in the list (the sort is stable). */
export function sortGoalsByTime(goals: MatchGoal[]): MatchGoal[] {
  return [...goals].sort((first, second) => goalTimeMs(first) - goalTimeMs(second));
}
