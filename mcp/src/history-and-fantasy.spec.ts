import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildFantasyReport } from './fantasy-report';
import type { GroupMatch, PlayerSummary } from './firestore';
import { buildMatchHistory } from './match-history';

const players: PlayerSummary[] = [
  { id: 'p1', name: 'Dan', isActive: true, isGuest: false },
  { id: 'p2', name: 'Yossi', isActive: true, isGuest: false },
];

/** Dan (A) beats Yossi (B) 1-0 with the winning goal, at 18:00 UTC on the day. */
function match(isoDay: string): GroupMatch {
  return {
    id: isoDay, status: 'completed', gameStatus: 'decided', winner: 'teamA', loser: 'teamB', wonTeamScore: 1, loseTeamScore: 0,
    winnerPlayerIds: ['p1'], loserPlayerIds: ['p2'], createdBy: '', createdAt: { seconds: Date.parse(`${isoDay}T18:00:00Z`) / 1000 },
    goals: [{ type: 'player_goal', playerId: 'p1', teamKey: 'teamA', timerMs: 0 }],
  };
}

const matches = ['2026-12-01', '2026-12-08', '2026-12-15'].map(match);

test('match history: the last N game days, or a from/to range, oldest first', () => {
  const lastTwo = buildMatchHistory(matches, players, {}, { gameDays: 2 });
  assert.deepEqual([lastTwo.from, lastTwo.to, lastTwo.gameDays], ['2026-12-08', '2026-12-15', 2]);
  assert.deepEqual(lastTwo.matches.map(entry => entry.date), ['2026-12-08', '2026-12-15']);

  const range = buildMatchHistory(matches, players, {}, { from: '2026-12-01', to: '2026-12-08' });
  assert.deepEqual(range.matches.map(entry => entry.date), ['2026-12-01', '2026-12-08']);
  assert.equal(range.matches[0].teams[0].players[0], 'Dan');
});

test('fantasy: captain doubles, the leaderboard adds up played days, and no uid is returned', () => {
  const days = [
    { dateKey: '08-12-2026', picks: [
      { userId: 'uid-1', userName: 'Manager One', playerIds: ['p1', 'p2'], captain: 'p1' },
      { userId: 'uid-2', userName: 'Manager Two', playerIds: ['p2'], captain: 'p2' },
    ] },
    { dateKey: '15-12-2026', picks: [{ userId: 'uid-2', userName: 'Manager Two', playerIds: ['p1'], captain: 'p1' }] },
  ];
  const report = buildFantasyReport(days, { nextDate: '22-12-2026', numberOfPicks: 3 }, matches, players);

  // Dan's day: goal 3 + decisive 2 + win 2 + clean sheet 1 = 8, captain x2 = 16. Yossi lost: 0.
  assert.deepEqual(report.leaderboard.map(row => [row.rank, row.manager, row.points]), [[1, 'Manager One', 16], [1, 'Manager Two', 16]]);
  assert.equal(report.day?.date, '2026-12-15');
  assert.equal(report.nextDraftDate, '2026-12-22');
  assert.equal(JSON.stringify(report).includes('uid-'), false);

  const firstDay = buildFantasyReport(days, null, matches, players, '2026-12-08');
  assert.deepEqual(firstDay.day?.picks.find(entry => entry.manager === 'Manager One')?.picks.map(pick => [pick.player, pick.points]), [['Dan', 16], ['Yossi', 0]]);
});
