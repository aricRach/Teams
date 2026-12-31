import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  applyTeamMoves, computeTeamMoves, currentTeamLetter, describeCurrentTeams, describeTeamMoves, requireNoLiveMatch,
} from './current-teams';
import type { GroupMatch, PlayerSummary } from './firestore';
import type { TeamInput } from './match-input';

const players: PlayerSummary[] = [
  { id: 'p1', name: 'Dan', isActive: true, isGuest: false, team: 'teamA' },
  { id: 'p2', name: 'Yossi', isActive: true, isGuest: false, team: 'teamA' },
  { id: 'p3', name: 'Avi', isActive: true, isGuest: true, team: 'teamB' },
  { id: 'p4', name: 'Moshe', isActive: true, isGuest: false, team: 'teamC' },
  { id: 'p5', name: 'Gil', isActive: true, isGuest: false, team: 'allPlayers' },
  { id: 'p6', name: 'Noam', isActive: true, isGuest: false },
  { id: 'p7', name: 'Eli', isActive: true, isGuest: false, team: 'teamX' },
  { id: 'p8', name: 'Roi', isActive: false, isGuest: false, team: 'teamA' },
  { id: 'p9', name: 'Tal', isActive: true, isGuest: false },
  { id: 'p10', name: 'Tal', isActive: true, isGuest: false },
];
const aliases = { teamB: 'Lions' };

const movesFor = (teams: TeamInput[]) => describeTeamMoves(computeTeamMoves(teams, players, aliases));

test('current teams: only teams with active players, guests marked, any other team value is the bench', () => {
  assert.deepEqual(describeCurrentTeams(players, aliases), {
    teams: [
      { team: 'A', name: 'Team A', players: [{ name: 'Dan', isGuest: false }, { name: 'Yossi', isGuest: false }] },
      { team: 'B', name: 'Lions', players: [{ name: 'Avi', isGuest: true }] },
      { team: 'C', name: 'Team C', players: [{ name: 'Moshe', isGuest: false }] },
    ],
    bench: ['Eli', 'Gil', 'Noam', 'Tal', 'Tal'].map(name => ({ name, isGuest: false })),
  });
});

test('team letter: null on the bench, for an unknown value and for an inactive player', () => {
  assert.equal(currentTeamLetter({ team: 'teamB', isActive: true }), 'B');
  assert.equal(currentTeamLetter({ team: 'allPlayers', isActive: true }), null);
  assert.equal(currentTeamLetter({ team: 'teamX', isActive: true }), null);
  assert.equal(currentTeamLetter({ isActive: true }), null);
  assert.equal(currentTeamLetter({ team: 'teamA', isActive: false }), null);
});

test('swap between two teams: only the swapped players move', () => {
  const teams = [{ team: 'A', players: ['avi', 'Yossi'] }, { team: 'Lions', players: ['Dan'] }];
  assert.deepEqual(movesFor(teams), [{ player: 'Dan', from: 'A', to: 'B' }, { player: 'Avi', from: 'B', to: 'A' }]);

  const after = describeCurrentTeams(applyTeamMoves(players, computeTeamMoves(teams, players, aliases)), aliases);
  assert.deepEqual(after.teams.map(team => [team.team, team.players.map(player => player.name)]),
    [['A', ['Avi', 'Yossi']], ['B', ['Dan']], ['C', ['Moshe']]]);
});

test('a player left out of a listed team goes to the bench', () => {
  assert.deepEqual(movesFor([{ team: 'A', players: ['Dan'] }]), [{ player: 'Yossi', from: 'A', to: 'bench' }]);
});

test('a player can come from a team that is not listed, or from the bench', () => {
  assert.deepEqual(movesFor([{ team: 'B', players: ['Avi', 'Dan', 'Noam'] }]),
    [{ player: 'Dan', from: 'A', to: 'B' }, { player: 'Noam', from: 'bench', to: 'B' }]);
});

test('an empty list clears the team, and the same teams again move no one', () => {
  assert.deepEqual(movesFor([{ team: 'A', players: [] }]),
    [{ player: 'Dan', from: 'A', to: 'bench' }, { player: 'Yossi', from: 'A', to: 'bench' }]);
  assert.deepEqual(movesFor([{ team: 'A', players: ['Yossi', 'Dan'] }]), []);
});

test('rejects teams and players that can\'t be placed', () => {
  assert.throws(() => movesFor([{ team: 'A', players: ['Nobody'] }]), /No player named "Nobody"/);
  assert.throws(() => movesFor([{ team: 'A', players: ['Tal'] }]), /More than one player is named "Tal"/);
  assert.throws(() => movesFor([{ team: 'A', players: ['Roi'] }]), /Roi is not an active player/);
  assert.throws(() => movesFor([{ team: 'A', players: ['Dan', 'dan'] }]), /Dan is listed twice/);
  assert.throws(() => movesFor([{ team: 'A', players: ['Dan'] }, { team: 'B', players: ['Dan'] }]), /Dan is listed twice/);
  assert.throws(() => movesFor([{ team: 'B', players: ['Dan'] }, { team: 'Lions', players: ['Avi'] }]), /Lions is listed twice/);
  assert.throws(() => movesFor([{ team: 'Z', players: ['Dan'] }]), /No team "Z"/);
});

test('refuses while a match is live', () => {
  const match = (status: GroupMatch['status']) => ({ id: 'm1', status, goals: [] }) as unknown as GroupMatch;
  assert.throws(() => requireNoLiveMatch([match('completed'), match('live')]), /A game is live \(matchId m1\)/);
  assert.doesNotThrow(() => requireNoLiveMatch([match('completed'), match('abandoned')]));
});
