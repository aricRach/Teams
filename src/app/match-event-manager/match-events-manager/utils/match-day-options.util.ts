import { MatchRecord } from '../../models/match-event.model';
import { matchDayKey } from './match-day.util';

/** A day in the date picker. Matches without a date share the '' day, listed last. */
export interface MatchDayOption {
  dayKey: string;
  label: string;
}

// One option per day that has matches, in the order of the matches (newest first), with its match count.
export function buildMatchDayOptions(matches: MatchRecord[]): MatchDayOption[] {
  const countByDay = new Map<string, number>();
  for (const match of matches) {
    const dayKey = matchDayKey(match) ?? '';
    countByDay.set(dayKey, (countByDay.get(dayKey) ?? 0) + 1);
  }
  const days = [...countByDay.keys()].filter(dayKey => dayKey);
  if (countByDay.has('')) days.push('');
  return days.map(dayKey => {
    const count = countByDay.get(dayKey) ?? 0;
    const date = dayKey ? dayKey.replaceAll('-', '/') : 'No date';
    return { dayKey, label: `${date} (${count === 1 ? '1 match' : `${count} matches`})` };
  });
}

export function matchesOnDay(matches: MatchRecord[], dayKey: string): MatchRecord[] {
  return matches.filter(match => (matchDayKey(match) ?? '') === dayKey);
}
