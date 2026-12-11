import { MatchGoal } from '../models/match-event.model';

/** Goals in match order. Two goals at the same time keep their order in the list (the sort is stable). */
export function sortGoalsByTime(goals: MatchGoal[]): MatchGoal[] {
  return [...goals].sort((first, second) => first.timerMs - second.timerMs);
}
