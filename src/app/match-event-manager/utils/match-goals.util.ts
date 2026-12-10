import { MatchEventRecord, MatchGoal } from '../models/match-event.model';
import { isScoringEvent } from './scoring.util';

/** A Firestore Timestamp or a Date, in ms. Infinity when missing (not saved yet), so new goals go last. */
function savedAtMs(value: any): number {
  if (value instanceof Date) return value.getTime();
  return value?.seconds != null ? value.seconds * 1000 + (value.nanoseconds ?? 0) / 1e6 : Infinity;
}

/**
 * The goals to save on the match: its scoring events that weren't deleted, in the order they were saved.
 * Empty fields are left out, because Firestore rejects undefined.
 */
export function buildMatchGoals(events: MatchEventRecord[]): MatchGoal[] {
  return events
    .filter(event => isScoringEvent(event))
    .sort((first, second) => savedAtMs(first.createdAt) - savedAtMs(second.createdAt))
    .map(event => {
      const goal: MatchGoal = { type: event.type as MatchGoal['type'] };
      if (event.playerId) goal.playerId = event.playerId;
      if (event.teamKey) goal.teamKey = event.teamKey;
      if (event.minute != null) goal.minute = event.minute;
      const timerMs = event.payload?.['timerMs'];
      if (typeof timerMs === 'number') goal.timerMs = timerMs;
      return goal;
    });
}

/** The saved goals as events, so the statistics read them like the match's own events. */
export function goalsAsEvents(goals: MatchGoal[]): MatchEventRecord[] {
  return goals.map(goal => ({
    type: goal.type,
    playerId: goal.playerId,
    teamKey: goal.teamKey,
    minute: goal.minute,
    payload: goal.timerMs != null ? { timerMs: goal.timerMs } : {},
    source: 'manual',
    createdBy: '',
  }));
}
