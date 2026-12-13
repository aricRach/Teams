import {MatchRecord} from '../../models/match-event.model';

/** Longer than this is a match ended or edited much later, not a real playing time. */
const MAX_REALISTIC_MINUTES = 180;

/**
 * Small facts shown under the score: "🕒 20:15", "⏱ 14 min" and "League" or "Single game".
 * The times are left out when they aren't real: games added afterwards start and end at the same moment.
 */
export function buildMatchInfo(match: MatchRecord): string[] {
  const info: string[] = [];
  const kickoff = kickoffTime(match);
  if (kickoff) info.push(`🕒 ${kickoff}`);
  const minutes = playedMinutes(match);
  if (minutes) info.push(`⏱ ${minutes} min`);
  info.push(match.mode === 'league' ? 'League' : 'Single game');
  return info;
}

/** When Start was pressed, e.g. "20:15". Also shown for a game still being played (no end yet). */
function kickoffTime(match: MatchRecord): string | null {
  const startedAt = toMillis(match.startedAt);
  if (startedAt === null || startedAt === toMillis(match.endedAt)) return null;
  return new Date(startedAt).toLocaleTimeString([], {hour: '2-digit', minute: '2-digit'});
}

function playedMinutes(match: MatchRecord): number | null {
  const startedAt = toMillis(match.startedAt);
  const endedAt = toMillis(match.endedAt);
  if (startedAt === null || endedAt === null) return null;
  const minutes = Math.round((endedAt - startedAt) / 60000);
  return minutes >= 1 && minutes <= MAX_REALISTIC_MINUTES ? minutes : null;
}

// Saved times come back as Firestore Timestamps; a match set up in this session may still hold a Date.
function toMillis(time: any): number | null {
  if (time instanceof Date) return time.getTime();
  if (typeof time?.seconds === 'number') return time.seconds * 1000;
  return null;
}
