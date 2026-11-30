import {PickScore, totalPoints} from './fantasy-points.util';

/** A manager's scored picks, for one day or several days together. */
export interface ManagerScores {
  userId: string;
  userName: string;
  scores: PickScore[];
}

export interface LeaderboardRow {
  userId: string;
  userName: string;
  points: number;
  /** Tied managers share a rank: 1, 2, 2, 4. */
  rank: number;
  /** e.g. "Dan · 10", empty when no pick scored. */
  bestPickLabel: string;
}

/** Ranks managers by points, highest first. */
export function buildLeaderboard(managers: ManagerScores[]): LeaderboardRow[] {
  const rows = managers
    .map((manager) => ({
      userId: manager.userId,
      userName: manager.userName,
      points: totalPoints(manager.scores),
      bestPickLabel: bestPickLabel(manager.scores),
    }))
    .sort((row1, row2) => row2.points - row1.points || row1.userName.localeCompare(row2.userName));

  let rank = 0;
  return rows.map((row, index) => {
    if (index === 0 || row.points !== rows[index - 1].points) rank = index + 1;
    return {...row, rank};
  });
}

/** The player who earned the manager the most points (captain bonus included), summed over all days. */
function bestPickLabel(scores: PickScore[]): string {
  const pointsByPlayer = new Map<string, {playerName: string; points: number}>();
  for (const score of scores) {
    const playerTotal = pointsByPlayer.get(score.playerId) ?? {playerName: score.playerName, points: 0};
    playerTotal.points += score.points;
    pointsByPlayer.set(score.playerId, playerTotal);
  }

  let best: {playerName: string; points: number} | undefined;
  for (const playerTotal of pointsByPlayer.values()) {
    if (playerTotal.points > (best?.points ?? 0)) best = playerTotal;
  }
  return best ? `${best.playerName} · ${best.points}` : '';
}
