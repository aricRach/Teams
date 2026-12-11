import { LiveMatch } from '../services/match-events-manager.service';

/** Time played in a live match: from its start until now (or until it was paused), minus the time spent paused. */
export function liveMatchElapsedMs(liveMatch: LiveMatch, nowMs: number): number {
  const untilMs = liveMatch.pausedAtMs ?? nowMs;
  return Math.max(0, untilMs - liveMatch.startedAtMs - liveMatch.pausedMs);
}
