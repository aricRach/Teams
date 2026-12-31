import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import type { McpServer } from '@modelcontextprotocol/server';
import type { Session } from './auth';
import { FirestoreClient } from './firestore';
import { encodeFields } from './firestore-value';
import type { TeamInput } from './match-input';
import { registerSetTeams } from './tools/set-teams';

const realFetch = globalThis.fetch;
afterEach(() => { globalThis.fetch = realFetch; });

const ROOT = 'projects/test/databases/(default)/documents';
const toDocument = (path: string, fields: Record<string, unknown>) => ({ name: `${ROOT}/${path}`, fields: encodeFields(fields) });

/** Runs set_teams against a fake Firestore, and returns its result and the :commit bodies it sent. */
function setUp({ email = 'admin@mail.com', matchStatus = 'completed' } = {}) {
  const commits: { writes: object[] }[] = [];
  globalThis.fetch = (async (url: string, init: RequestInit) => {
    const respond = (body: unknown) => new Response(JSON.stringify(body));
    if (url.endsWith(':commit')) {
      commits.push(JSON.parse(init.body as string));
      return respond({});
    }
    if (url.includes('/players?')) {
      return respond({ documents: [
        toDocument('groups/g1/players/p1', { name: 'Dan', isActive: true, team: 'teamA', rating: 7, email: 'dan@mail.com', photoUrl: 'photo' }),
        toDocument('groups/g1/players/p2', { name: 'Avi', isActive: true, team: 'teamB', rating: 5 }),
        toDocument('groups/g1/players/p3', { name: 'Gil', isActive: true, team: 'teamB', rating: 6 }),
      ] });
    }
    if (url.includes('/matches?')) return respond({ documents: [toDocument('groups/g1/matches/m1', { status: matchStatus })] });
    return respond(toDocument('groups/g1', { name: 'Group', admins: ['admin@mail.com'], members: ['member@mail.com'] }));
  }) as typeof fetch;

  const session = { getEmail: async () => email, getIdToken: async () => 'token' } as unknown as Session;
  let runTool: (input: { groupId: string; teams: TeamInput[] }) => Promise<{ content: { text: string }[] }>;
  const server = { registerTool: (_name: string, _config: object, handler: typeof runTool) => { runTool = handler; } };
  registerSetTeams(server as unknown as McpServer, { session, firestore: new FirestoreClient('test', session) });
  const setTeams = async (teams: TeamInput[]) => JSON.parse((await runTool({ groupId: 'g1', teams })).content[0].text);
  return { commits, setTeams };
}

test('writes only the team field, of only the players who move, in one commit', async () => {
  const { commits, setTeams } = setUp();
  const result = await setTeams([{ team: 'A', players: ['Avi'] }]);

  const teamWrite = (playerId: string, team: string) => ({
    update: { name: `${ROOT}/groups/g1/players/${playerId}`, fields: { team: { stringValue: team } } },
    updateMask: { fieldPaths: ['team'] },
    currentDocument: { exists: true },
  });
  assert.deepEqual(commits, [{ writes: [teamWrite('p1', 'allPlayers'), teamWrite('p2', 'teamA')] }]);
  assert.deepEqual(result.moves, [{ player: 'Dan', from: 'A', to: 'bench' }, { player: 'Avi', from: 'B', to: 'A' }]);
  assert.deepEqual(result.before.bench, []);
  assert.deepEqual(result.after.bench, [{ name: 'Dan', isGuest: false }]);
  assert.doesNotMatch(JSON.stringify(result), /rating|mail|photo/);
});

test('writes nothing when no one moves', async () => {
  const { commits, setTeams } = setUp();
  assert.deepEqual((await setTeams([{ team: 'A', players: ['Dan'] }])).moves, []);
  assert.equal(commits.length, 0);
});

test('writes nothing when refused: a member, a live match, or a bad name after a good one', async () => {
  const member = setUp({ email: 'member@mail.com' });
  await assert.rejects(member.setTeams([{ team: 'A', players: ['Avi'] }]), /Only admins/);
  const live = setUp({ matchStatus: 'live' });
  await assert.rejects(live.setTeams([{ team: 'A', players: ['Avi'] }]), /A game is live/);
  const badName = setUp();
  await assert.rejects(badName.setTeams([{ team: 'A', players: ['Avi', 'Nobody'] }]), /No player named "Nobody"/);
  assert.deepEqual([...member.commits, ...live.commits, ...badName.commits], []);
});
