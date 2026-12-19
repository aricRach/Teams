import { emptyStatistics } from '../../statistics/utils/player-totals.util';
import { scorePicks } from './fantasy-points.util';

describe('scorePicks', () => {
  const date = '19-12-2026';

  function scoreScorer(captain: string) {
    const stats = { ...emptyStatistics(), games: 1, wins: 1, goals: 2, winningGoals: 1, cleanSheets: 1 };
    const pick = { userId: 'manager', userName: 'Manager', playerIds: ['scorer'], captain };
    return scorePicks(pick, date, {
      numberOfPicks: undefined,
      statsMap: new Map([['scorer', new Map([[date, stats]])]]),
      playerNames: new Map([['scorer', 'Scorer']]),
    })[0];
  }

  it('adds the decisive goal bonus on top of the goal points', () => {
    // 2 goals (6) + decisive goal (2) + win (2) + clean sheet (1)
    expect(scoreScorer('').points).toBe(11);
  });

  it('doubles the bonus for the captain too', () => {
    expect(scoreScorer('scorer').points).toBe(22);
  });
});
