import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildMatchToAdd } from './added-match';
import { buildMatchPatch } from './edited-match';
import type { GroupMatch, PlayerSummary } from './firestore';

const players: PlayerSummary[] = [
  { id: 'p1', name: 'Dan', isActive: true, isGuest: false },
  { id: 'p2', name: 'Yossi', isActive: true, isGuest: false },
  { id: 'p3', name: 'Avi', isActive: true, isGuest: false },
  { id: 'p4', name: 'Moshe', isActive: true, isGuest: false },
  { id: 'old', name: 'Dan', isActive: false, isGuest: false },
];
const teams = [{ team: 'A', players: ['Dan', 'Yossi'] }, { team: 'Lions', players: ['Avi', 'Moshe'] }];
const aliases = { teamB: 'Lions' };

/** A league match on 24-12-2026 at 21:00 Israel time. */
const dayMatch: GroupMatch = {
  id: 'm1', status: 'completed', mode: 'league', sessionId: 's1', gameStatus: 'decided', winner: 'teamA', loser: 'teamB',
  wonTeamScore: 1, loseTeamScore: 0, winnerPlayerIds: ['p1', 'p2'], loserPlayerIds: ['p3', 'p4'], createdBy: '',
  createdAt: { seconds: Date.parse('2026-12-24T19:00:00Z') / 1000 }, endedAt: { seconds: 1 }, teamAliasSnapshot: { teamB: 'Lions' },
  goals: [{ type: 'player_goal', playerId: 'p1', teamKey: 'teamA', timerMs: 0 }],
};

test('add: result from the goals, an own goal for the other team, the day\'s mode and session', () => {
  const match = buildMatchToAdd({
    date: '2026-12-24', teams,
    goals: [{ scorer: 'Avi', minute: 3 }, { scorer: 'Dan', ownGoal: true }, { scorer: 'Yossi', minute: 10 }],
  }, [dayMatch], players, aliases, 'admin@mail.com');

  assert.equal(match.winner, 'teamB');
  assert.equal(match.gameStatus, 'decided');
  assert.deepEqual([match.wonTeamScore, match.loseTeamScore], [2, 1]);
  assert.deepEqual(match.winnerPlayerIds, ['p3', 'p4']);
  assert.deepEqual(match.goals.map(goal => [goal.playerId, goal.teamKey, goal.timerMs]),
    [['p3', 'teamB', 120_000], ['p1', 'teamB', 121_000], ['p2', 'teamA', 540_000]]);
  assert.deepEqual([match.mode, match.sessionId, match.createdBy], ['league', 's1', 'admin@mail.com']);
  // No time: a minute after the day's last match.
  assert.equal((match.createdAt as Date).toISOString(), '2026-12-24T19:01:00.000Z');
});

test('add: a kickoff time before the day\'s first match, and a level score is a draw', () => {
  const match = buildMatchToAdd({ date: '2026-12-24', time: '19:30', teams, goals: [] }, [dayMatch], players, aliases, 'admin@mail.com');
  assert.equal((match.createdAt as Date).toISOString(), '2026-12-24T17:30:00.000Z');
  assert.equal(match.gameStatus, 'draw');
});

test('add: clear errors for a bad lineup or a missing time', () => {
  assert.throws(() => buildMatchToAdd({ date: '2026-12-25', teams, goals: [] }, [dayMatch], players, aliases, ''), /give the kickoff time/);
  assert.throws(() => buildMatchToAdd({ date: '2026-12-24', teams: [teams[0], { team: 'B', players: ['Dan'] }], goals: [] }, [dayMatch], players, aliases, ''), /both teams/);
  assert.throws(() => buildMatchToAdd({ date: '2026-12-24', teams, goals: [{ scorer: 'Nobody' }] }, [dayMatch], players, aliases, ''), /No player named "Nobody"/);
  assert.throws(() => buildMatchToAdd({ date: '2026-12-24', teams: [{ team: 'Z', players: ['Dan'] }, teams[1]], goals: [] }, [dayMatch], players, aliases, ''), /No team "Z"/);
});

test('edit: new goals keep the saved lineups and recompute the result; void and restore', () => {
  const patch = buildMatchPatch(dayMatch, { goals: [{ scorer: 'Avi' }, { scorer: 'Moshe' }] }, players, aliases);
  assert.deepEqual([patch.winner, patch.wonTeamScore, patch.loseTeamScore, patch.gameStatus], ['teamB', 2, 0, 'decided']);
  assert.deepEqual(patch.winnerPlayerIds, ['p3', 'p4']);
  assert.equal('endedAt' in patch, false);

  assert.deepEqual(buildMatchPatch(dayMatch, { status: 'voided' }, players, aliases), { status: 'voided', voidedBy: null });
  const restored = buildMatchPatch({ ...dayMatch, status: 'voided' }, { status: 'completed' }, players, aliases);
  assert.deepEqual([restored.status, restored.voidedBy, restored.winner], ['completed', null, 'teamA']);
  assert.throws(() => buildMatchPatch({ ...dayMatch, status: 'live' }, { status: 'voided' }, players, aliases), /still live/);
});
