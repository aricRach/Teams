import {CAPTAIN_MULTIPLIER, CLEAN_SHEET_POINTS, DECISIVE_GOAL_POINTS, GOAL_POINTS, PickScore, WIN_POINTS} from '../../utils/fantasy-points.util';

/** e.g. "Dan: 2 goals ×3 = 6 · 1 win ×2 = 2 → 8 ×2 captain = 16 pts". */
export function describePickPoints(score: PickScore): string {
  if (!score.played) return `${score.playerName} didn't play this day, so 0 pts.`;

  const parts: string[] = [];
  if (score.goals) parts.push(`${plural(score.goals, 'goal')} ×${GOAL_POINTS} = ${score.goals * GOAL_POINTS}`);
  if (score.decisiveGoals) {
    parts.push(`${plural(score.decisiveGoals, 'decisive goal')} ×${DECISIVE_GOAL_POINTS} = ${score.decisiveGoals * DECISIVE_GOAL_POINTS}`);
  }
  if (score.wins) parts.push(`${plural(score.wins, 'win')} ×${WIN_POINTS} = ${score.wins * WIN_POINTS}`);
  if (score.cleanSheets) {
    parts.push(`${plural(score.cleanSheets, 'clean sheet')} ×${CLEAN_SHEET_POINTS} = ${score.cleanSheets * CLEAN_SHEET_POINTS}`);
  }

  const earned = parts.length ? parts.join(' · ') : 'no goals, wins or clean sheets';
  const total = score.isCaptain
    ? `${score.basePoints} ×${CAPTAIN_MULTIPLIER} captain = ${score.points} pts`
    : `${score.points} pts`;
  return `${score.playerName}: ${earned} → ${total}`;
}

function plural(count: number, word: string): string {
  return `${count} ${word}${count === 1 ? '' : 's'}`;
}
