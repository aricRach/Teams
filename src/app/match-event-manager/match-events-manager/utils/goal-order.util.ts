import { MatchEventRecord } from '../../models/match-event.model';

// A typed goal time, nudged 1 ms past any other goal at the same time, so goals typed with the same (or no) time
// keep the order they were entered in - the winning goal depends on it. Times show in whole seconds, so it's not visible.
export function timerMsAfterSameTimeGoals(timerMs: number, otherGoals: MatchEventRecord[]): number {
  const usedTimes = new Set(otherGoals.map(goal => goal.payload?.['timerMs']));
  let nudged = timerMs;
  while (usedTimes.has(nudged)) nudged++;
  return nudged;
}
