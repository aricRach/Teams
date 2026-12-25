import type { FantasyMeta } from '../../src/app/fantasy/services/fantasy-api.service';
import {
  CAPTAIN_MULTIPLIER, CLEAN_SHEET_POINTS, DECISIVE_GOAL_POINTS, GOAL_POINTS, scorePicks, WIN_POINTS, type ScoringContext,
} from '../../src/app/fantasy/utils/fantasy-points.util';
import { buildLeaderboard, type ManagerScores } from '../../src/app/fantasy/utils/leaderboard.util';
import { findPlayedFantasyDates } from '../../src/app/fantasy/utils/played-dates.util';
import { buildStatsMap } from '../../src/app/statistics/utils/stats-map.util';
import { dateKeyToIsoDate, isoDateToDateKey, toIsraelDateKey } from './date-key';
import type { FantasyDay, GroupMatch, PlayerSummary } from './firestore';

export const FANTASY_SCORING = {
  goal: GOAL_POINTS,
  decisiveGoalBonus: DECISIVE_GOAL_POINTS,
  win: WIN_POINTS,
  cleanSheet: CLEAN_SHEET_POINTS,
  captainMultiplier: CAPTAIN_MULTIPLIER,
};

/** Managers by name only: their uid stays on the server. */
function leaderboardRows(managers: ManagerScores[]) {
  return buildLeaderboard(managers).map(row => ({ rank: row.rank, manager: row.userName, points: row.points, bestPick: row.bestPickLabel }));
}

/**
 * The app's Fantasy Leaderboard and Points pages: the all-time leaderboard over played days,
 * and one day's picks with points (the given date, or the latest played day).
 */
export function buildFantasyReport(
  days: FantasyDay[], meta: FantasyMeta | null, matches: GroupMatch[], players: PlayerSummary[], isoDate?: string,
) {
  const picksByDate = Object.fromEntries(days.map(day => [day.dateKey, { userPicks: day.picks }]));
  const context: ScoringContext = {
    numberOfPicks: meta?.numberOfPicks,
    statsMap: buildStatsMap(matches, toIsraelDateKey),
    playerNames: new Map(players.map(player => [player.id, player.name])),
  };
  const playedDates = findPlayedFantasyDates(picksByDate, context.statsMap);

  const scoreDay = (dateKey: string): ManagerScores[] => (picksByDate[dateKey]?.userPicks ?? []).map(pick => ({
    userId: pick.userId, userName: pick.userName, scores: scorePicks(pick, dateKey, context),
  }));

  const allDays = new Map<string, ManagerScores>();
  for (const dateKey of playedDates) {
    for (const dayScores of scoreDay(dateKey)) {
      const managerScores = allDays.get(dayScores.userId);
      if (managerScores) managerScores.scores.push(...dayScores.scores);
      else allDays.set(dayScores.userId, { ...dayScores, scores: [...dayScores.scores] });
    }
  }

  const dayKey = isoDate ? isoDateToDateKey(isoDate) : playedDates[playedDates.length - 1];
  const dayManagers = dayKey ? scoreDay(dayKey) : [];

  return {
    scoring: FANTASY_SCORING,
    numberOfPicks: meta?.numberOfPicks ?? null,
    nextDraftDate: meta?.nextDate ? dateKeyToIsoDate(meta.nextDate) : null,
    playedDays: playedDates.map(dateKeyToIsoDate),
    leaderboard: leaderboardRows([...allDays.values()]),
    day: dayKey ? {
      date: dateKeyToIsoDate(dayKey),
      played: playedDates.includes(dayKey),
      leaderboard: leaderboardRows(dayManagers),
      picks: dayManagers.map(manager => ({
        manager: manager.userName,
        picks: manager.scores.map(score => ({
          player: score.playerName, captain: score.isCaptain, played: score.played, goals: score.goals,
          decisiveGoals: score.decisiveGoals, wins: score.wins, cleanSheets: score.cleanSheets, points: score.points,
        })),
      })),
    } : null,
  };
}
