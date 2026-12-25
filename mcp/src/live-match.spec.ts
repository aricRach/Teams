import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { GroupMatch, PlayerSummary } from './firestore';
import { buildEndPatch, buildLiveGoal, buildLiveMatch, LIVE_LINEUPS_FIELD, type LiveMatch } from './live-match';
import { buildMatchPatch } from './edited-match';
import { describeMatch, playerNamesById } from './match-description';

const players: PlayerSummary[] = ['Dan', 'Yossi', 'Avi', 'Moshe'].map((name, index) => ({ id: `p${index + 1}`, name, isActive: true, isGuest: false }));
const teams = [{ team: 'A', players: ['Dan', 'Yossi'] }, { team: 'B', players: ['Avi', 'Moshe'] }];
const kickoff = new Date('2026-12-25T18:00:00Z');

function started(): LiveMatch {
  const match = buildLiveMatch(teams, 'single', [], players, {}, 'admin@mail.com', kickoff);
  return { ...match, id: 'live1', startedAt: { seconds: kickoff.getTime() / 1000 } } as LiveMatch;
}

test('start: a live match like the app\'s, with the lineups kept for the end', () => {
  const match = started();
  assert.deepEqual([match.status, match.slot, match.mode, match.teamKeys, match.goals], ['live', 1, 'single', ['teamA', 'teamB'], []]);
  assert.deepEqual(match[LIVE_LINEUPS_FIELD], { teamA: ['p1', 'p2'], teamB: ['p3', 'p4'] });
  assert.deepEqual(describeMatch(match, playerNamesById(players), {}).teams.map(team => team.players), [['Dan', 'Yossi'], ['Avi', 'Moshe']]);
  assert.throws(() => buildLiveMatch(teams, 'single', [{ ...match, startedAt: { seconds: kickoff.getTime() / 1000 } } as GroupMatch], players, {}, '', kickoff), /already live/);
});

test('goal: at the game clock, or at the minute given; an own goal for the other team', () => {
  const match = started();
  const clockGoal = buildLiveGoal(match, { scorer: 'Dan' }, players, new Date(kickoff.getTime() + 7.5 * 60_000));
  assert.deepEqual([clockGoal.teamKey, clockGoal.timerMs], ['teamA', 450_000]);
  const givenMinute = buildLiveGoal(match, { scorer: 'Avi', ownGoal: true, minute: 12 }, players, new Date());
  assert.deepEqual([givenMinute.teamKey, givenMinute.timerMs, givenMinute.type], ['teamA', 660_000, 'own_goal']);
  assert.throws(() => buildLiveGoal(match, { scorer: 'Nobody' }, players, new Date()), /No player/);
});

test('end: result from the goals and the saved lineups; live goals can be fixed', () => {
  const match = { ...started(), goals: [{ type: 'player_goal', playerId: 'p3', teamKey: 'teamB', timerMs: 1000 }] } as LiveMatch;
  const patch = buildEndPatch(match, undefined, players, new Date());
  assert.deepEqual([patch.status, patch.winner, patch.wonTeamScore, patch.loseTeamScore, patch.gameStatus], ['completed', 'teamB', 1, 0, 'decided']);
  assert.deepEqual(patch.winnerPlayerIds, ['p3', 'p4']);

  assert.deepEqual(buildMatchPatch(match, { goals: [{ scorer: 'Dan', minute: 2 }] }, players, {}).goals?.map(goal => goal.playerId), ['p1']);
  const appGame = { ...match, [LIVE_LINEUPS_FIELD]: undefined } as LiveMatch;
  assert.throws(() => buildEndPatch(appGame, undefined, players, new Date()), /started in the app/);
});
