import { MatchRecord } from '../../match-event-manager/models/match-event.model';
import { Statistics } from '../../players/models/player.model';
import { compareDates, formatDateToString } from '../../utils/date-utils';
import { emptyStatistics } from './player-totals.util';
import { winningGoalPlayerId } from './winning-goal.util';

/** Player id -> date key (dd-mm-yyyy) -> that player's stats for the day. */
export type StatsMap = Map<string, Map<string, Statistics>>;

/** Goals conceded and clean sheet for one match. With no saved score neither is counted. */
function addConceded(stats: Statistics, opponentScore: number | undefined) {
  if (opponentScore == null) return;
  stats.scoredGames++;
  stats.goalsConceded += opponentScore;
  if (opponentScore === 0) stats.cleanSheets++;
}

function statsFor(statsMap: StatsMap, playerId: string, dateKey: string): Statistics {
  let statsByDate = statsMap.get(playerId);
  if (!statsByDate) {
    statsByDate = new Map();
    statsMap.set(playerId, statsByDate);
  }
  let stats = statsByDate.get(dateKey);
  if (!stats) {
    stats = emptyStatistics();
    statsByDate.set(dateKey, stats);
  }
  return stats;
}

/**
 * Every player's stats per game day, from completed matches.
 * `toDateKey` decides which day a match belongs to; the app uses the device's local day.
 */
export function buildStatsMap(matches: MatchRecord[], toDateKey: (date: Date) => string = formatDateToString): StatsMap {
  const statsMap: StatsMap = new Map();

  for (const match of matches) {
    if (match.status !== 'completed' || !match.createdAt?.seconds) continue;
    const dateKey = toDateKey(new Date(match.createdAt.seconds * 1000));

    const playerGoals = match.goals.filter(goal => goal.type === 'player_goal');
    // own_goal.playerId is the conceding player who scored into their own net.
    const ownGoals = match.goals.filter(goal => goal.type === 'own_goal');

    for (const goal of playerGoals) statsFor(statsMap, goal.playerId, dateKey).goals++;
    for (const ownGoal of ownGoals) statsFor(statsMap, ownGoal.playerId, dateKey).ownGoals++;

    const isDraw = match.gameStatus === 'draw';
    for (const playerId of match.winnerPlayerIds || []) {
      const stats = statsFor(statsMap, playerId, dateKey);
      stats.games++;
      isDraw ? stats.draws++ : stats.wins++;
      addConceded(stats, match.loseTeamScore);
    }
    for (const playerId of match.loserPlayerIds || []) {
      const stats = statsFor(statsMap, playerId, dateKey);
      stats.games++;
      isDraw ? stats.draws++ : stats.loses++;
      addConceded(stats, match.wonTeamScore);
    }

    const winningScorerId = winningGoalPlayerId(match);
    if (winningScorerId) statsFor(statsMap, winningScorerId, dateKey).winningGoals++;

    for (const goal of playerGoals) {
      const stats = statsFor(statsMap, goal.playerId, dateKey);
      if (stats.games === 0) stats.games++;
    }
  }

  return statsMap;
}

/** Dates (dd-mm-yyyy, oldest first) on which at least one player played a match. */
export function datesWithActivity(statsMap: StatsMap): string[] {
  const dates = new Set<string>();
  for (const statsByDate of statsMap.values()) {
    for (const [date, stats] of statsByDate) {
      if (stats.games > 0) dates.add(date);
    }
  }
  return [...dates].sort(compareDates);
}
