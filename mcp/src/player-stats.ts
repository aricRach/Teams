import { buildLeagueDays, countChampionships, leagueDaysOnDates } from '../../src/app/statistics/utils/championships.util';
import { totalsForDates } from '../../src/app/statistics/utils/player-totals.util';
import { buildStatsMap, datesWithActivity } from '../../src/app/statistics/utils/stats-map.util';
import { datesInRange, type StatsRange } from '../../src/app/statistics/utils/stats-range.util';
import { percentOf, ratio, roundTo } from '../../src/app/statistics/utils/stats-math.util';
import { dateKeyToIsoDate, toIsraelDateKey } from './date-key';
import type { GroupMatch, PlayerSummary } from './firestore';

export interface PlayerStatsRow {
  name: string;
  isGuest: boolean;
  isActive: boolean;
  gameDays: number;
  games: number;
  goals: number;
  goalsPerGame: number;
  wins: number;
  draws: number;
  losses: number;
  winPercent: number;
  avgPerformance: number;
  cleanSheets: number;
  /** Null when none of their matches had a saved score. */
  concededPerGame: number | null;
  ownGoals: number;
  winningGoals: number;
  /** Null when they played no league day in the range, so 0 means "played but did not win". */
  championships: number | null;
}

export interface PlayerStatsReport {
  range: StatsRange;
  gameDays: number;
  from: string | null;
  to: string | null;
  players: PlayerStatsRow[];
}

/**
 * The same numbers as the app's Player Stats page, worked out by the app's own utils:
 * the group's last N game days, with each match on its Israel-time day.
 */
export function buildPlayerStatsReport(matches: GroupMatch[], players: PlayerSummary[], range: StatsRange): PlayerStatsReport {
  const statsMap = buildStatsMap(matches, toIsraelDateKey);
  const dates = datesInRange(datesWithActivity(statsMap), range);
  const championships = countChampionships(leagueDaysOnDates(buildLeagueDays(matches, toIsraelDateKey), dates));

  const rows: PlayerStatsRow[] = [];
  for (const player of players) {
    const totals = totalsForDates(statsMap.get(player.id) ?? new Map(), dates);
    if (totals.games === 0) continue;
    const championshipRecord = championships.get(player.id);
    rows.push({
      name: player.name,
      isGuest: player.isGuest,
      isActive: player.isActive,
      gameDays: totals.gameDays,
      games: totals.games,
      goals: totals.goals,
      goalsPerGame: roundTo(ratio(totals.goals, totals.games), 2),
      wins: totals.wins,
      draws: totals.draws,
      losses: totals.loses,
      winPercent: percentOf(totals.wins, totals.games),
      avgPerformance: roundTo(totals.avgPerformance, 1),
      cleanSheets: totals.cleanSheets,
      concededPerGame: totals.scoredGames ? roundTo(ratio(totals.goalsConceded, totals.scoredGames), 1) : null,
      ownGoals: totals.ownGoals,
      winningGoals: totals.winningGoals,
      championships: championshipRecord?.leagueDays ? championshipRecord.championships : null,
    });
  }
  rows.sort((first, second) => second.avgPerformance - first.avgPerformance || second.goals - first.goals);

  return {
    range,
    gameDays: dates.length,
    from: dates.length ? dateKeyToIsoDate(dates[0]) : null,
    to: dates.length ? dateKeyToIsoDate(dates[dates.length - 1]) : null,
    players: rows,
  };
}

/** Players whose name is `name` (any case), or else contains it. Inactive players count too. */
export function findPlayersByName(players: PlayerSummary[], name: string): PlayerSummary[] {
  const wanted = name.trim().toLowerCase();
  const exact = players.filter(player => player.name.toLowerCase() === wanted);
  return exact.length ? exact : players.filter(player => player.name.toLowerCase().includes(wanted));
}
