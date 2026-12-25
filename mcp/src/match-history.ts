import { compareDates } from '../../src/app/utils/date-utils';
import { dateKeyToIsoDate, isoDateToDateKey, toIsraelDateKey } from './date-key';
import type { GroupMatch, PlayerSummary } from './firestore';
import { describeMatch, playerNamesById, type MatchDescription } from './match-description';

/** How many game days the history covers when no dates are given. */
export const DEFAULT_GAME_DAYS = 10;

export interface MatchHistoryOptions {
  /** YYYY-MM-DD, inclusive. */
  from?: string;
  to?: string;
  /** The last N game days, when neither `from` nor `to` is given. */
  gameDays?: number;
}

export interface MatchHistory {
  from: string | null;
  to: string | null;
  gameDays: number;
  matches: (MatchDescription & { date: string })[];
}

/** Completed matches over a range of game days, oldest first, each on its Israel-time day. */
export function buildMatchHistory(
  matches: GroupMatch[], players: PlayerSummary[], groupAliases: Record<string, string>, options: MatchHistoryOptions,
): MatchHistory {
  const playerNames = playerNamesById(players);
  const dated = matches
    .filter(match => match.status === 'completed' && match.createdAt?.seconds)
    .map(match => ({ match, dateKey: toIsraelDateKey(new Date(match.createdAt.seconds * 1000)) }));

  const allDays = [...new Set(dated.map(({ dateKey }) => dateKey))].sort(compareDates);
  const fromKey = options.from ? isoDateToDateKey(options.from) : null;
  const toKey = options.to ? isoDateToDateKey(options.to) : null;
  const days = options.from || options.to
    ? allDays.filter(day => (!fromKey || compareDates(day, fromKey) >= 0) && (!toKey || compareDates(day, toKey) <= 0))
    : allDays.slice(-(options.gameDays ?? DEFAULT_GAME_DAYS));
  const daySet = new Set(days);

  return {
    from: days.length ? dateKeyToIsoDate(days[0]) : null,
    to: days.length ? dateKeyToIsoDate(days[days.length - 1]) : null,
    gameDays: days.length,
    matches: dated
      .filter(({ dateKey }) => daySet.has(dateKey))
      .sort((first, second) => first.match.createdAt.seconds - second.match.createdAt.seconds)
      .map(({ match, dateKey }) => ({ date: dateKeyToIsoDate(dateKey), ...describeMatch(match, playerNames, groupAliases) })),
  };
}
