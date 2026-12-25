import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { GroupMatch, PlayerSummary } from './firestore';
import { describeMatch, playerNamesById } from './match-description';
import { buildPlayerStatsReport, findPlayersByName } from './player-stats';

const players: PlayerSummary[] = [
  { id: 'p1', name: 'Dan', isActive: true, isGuest: false },
  { id: 'p2', name: 'Danny', isActive: false, isGuest: false },
  { id: 'p3', name: 'Yossi', isActive: true, isGuest: true },
];

/** Dan's team beats Danny and Yossi 2-1 at 22:30 UTC: already the next day in Israel. */
function match(isoTime: string, status: GroupMatch['status'] = 'completed'): GroupMatch {
  return {
    id: isoTime, status, gameStatus: 'decided', winner: 'teamA', loser: 'teamB', wonTeamScore: 2, loseTeamScore: 1,
    winnerPlayerIds: ['p1'], loserPlayerIds: ['p2', 'p3'], createdBy: 'owner@mail.com',
    createdAt: { seconds: Date.parse(isoTime) / 1000 },
    teamAliasSnapshot: { teamA: 'Lions' },
    goals: [
      { type: 'player_goal', playerId: 'p1', teamKey: 'teamA', timerMs: 600_000 },
      { type: 'own_goal', playerId: 'p2', teamKey: 'teamA', timerMs: 59_000 },
      { type: 'player_goal', playerId: 'p3', teamKey: 'teamB', timerMs: 120_000 },
    ],
  };
}

test('describes a match with names, Israel kickoff time and goals in time order', () => {
  const description = describeMatch(match('2026-12-23T22:30:00Z'), playerNamesById(players), { teamB: 'Tigers' });
  assert.equal(description.kickoff, '00:30');
  assert.deepEqual(description.teams, [
    { team: 'A', name: 'Lions', score: 2, players: ['Dan'] },
    { team: 'B', name: 'Tigers', score: 1, players: ['Danny', 'Yossi'] },
  ]);
  assert.equal(description.result, 'Lions won');
  assert.deepEqual(description.goals.map(goal => [goal.minute, goal.scorer, goal.ownGoal]), [[1, 'Danny', true], [3, 'Yossi', false], [11, 'Dan', false]]);
  assert.equal(JSON.stringify(description).includes('@'), false);
});

test('player stats count completed matches only and use the last N game days', () => {
  const matches = [match('2026-12-20T18:00:00Z'), match('2026-12-23T22:30:00Z'), match('2026-12-24T18:00:00Z', 'live')];
  const lastDay = buildPlayerStatsReport(matches, players, '5');
  assert.equal(lastDay.gameDays, 2);
  assert.equal(lastDay.to, '2026-12-24');
  const dan = lastDay.players.find(player => player.name === 'Dan')!;
  assert.equal(dan.games, 2);
  assert.equal(dan.goals, 2);
  assert.equal(dan.winPercent, 100);
  assert.equal(dan.championships, null);
  assert.equal(lastDay.players.find(player => player.name === 'Danny')!.ownGoals, 2);
});

test('finds players by exact name first, then by part of the name, inactive ones included', () => {
  assert.deepEqual(findPlayersByName(players, 'dan').map(player => player.id), ['p1']);
  assert.deepEqual(findPlayersByName(players, 'ann').map(player => player.id), ['p2']);
});
