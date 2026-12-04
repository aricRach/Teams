import {formatDateToString} from '../../../utils/date-utils';

export interface MatchListEntry {
  id: string;
  createdAtSeconds: number;
}

export interface MatchNeighbours {
  previousId: string | null;
  nextId: string | null;
  /** 1-based number of this match on its day, and how many matches that day had. */
  numberInDay: number;
  dayCount: number;
}

/**
 * The finished matches before and after this one on the same day (never crossing to another day),
 * and where it sits in that day. Null when the match isn't in the list.
 */
export function findMatchNeighbours(matches: MatchListEntry[], matchId: string): MatchNeighbours | null {
  const sorted = [...matches].sort((first, second) => first.createdAtSeconds - second.createdAtSeconds);
  const index = sorted.findIndex(match => match.id === matchId);
  if (index === -1) return null;
  const dayOf = (match: MatchListEntry) => formatDateToString(new Date(match.createdAtSeconds * 1000));
  const day = dayOf(sorted[index]);
  const dayMatches = sorted.filter(match => dayOf(match) === day);
  const indexInDay = dayMatches.findIndex(match => match.id === matchId);
  return {
    previousId: dayMatches[indexInDay - 1]?.id ?? null,
    nextId: dayMatches[indexInDay + 1]?.id ?? null,
    numberInDay: indexInDay + 1,
    dayCount: dayMatches.length,
  };
}
