import type { McpServer } from '@modelcontextprotocol/server';
import { z } from 'zod';
import { buildAbandonPatch, buildEndPatch, buildLiveGoal, buildLiveMatch, LIVE_LINEUPS_FIELD, requireLive } from '../live-match';
import { describeMatch, playerNamesById } from '../match-description';
import { requireAdminGroup } from '../membership';
import type { GroupMatch } from '../firestore';
import { teamsSchema } from './match-write-schema';
import { jsonResult, type ToolContext } from './tool-context';

const LIVE_NOTE = 'Only one device should run a game: do not also run this game on the app\'s Game page.';

/** start_match, add_goal and end_match: a game run from the chat, saved the way the app's Game page saves it. */
export function registerLiveMatchTools(server: McpServer, { session, firestore }: ToolContext) {
  async function loadLive(groupId: string, matchId: string) {
    const group = await requireAdminGroup(firestore, await session.getEmail(), groupId);
    const [matches, players] = await Promise.all([firestore.getMatches(group.id), firestore.getPlayers(group.id)]);
    const match = matches.find(groupMatch => groupMatch.id === matchId);
    if (!match) throw new Error(`No match "${matchId}" in ${group.name ?? group.id}.`);
    return { group, players, match: requireLive(match) };
  }
  const describe = (match: GroupMatch, players: Parameters<typeof playerNamesById>[0], aliases: Record<string, string>) =>
    describeMatch(match, playerNamesById(players), aliases);

  server.registerTool(
    'start_match',
    {
      title: 'Start a live game',
      description: 'Starts a live game now between two teams (admins only), like pressing start on the app\'s Game page. '
        + 'Then record goals with add_goal as they happen, and finish with end_match. One game at a time, or two '
        + `parallel league games. ${LIVE_NOTE} Confirm the teams and players with the user before calling.`,
      inputSchema: z.object({
        groupId: z.string().describe('The group, from list_my_groups'),
        teams: teamsSchema,
        mode: z.enum(['single', 'league']).default('single'),
      }),
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false },
    },
    async ({ groupId, teams, mode }) => {
      const email = await session.getEmail();
      const group = await requireAdminGroup(firestore, email, groupId);
      const [matches, players] = await Promise.all([firestore.getMatches(group.id), firestore.getPlayers(group.id)]);
      const now = new Date();
      const match = buildLiveMatch(teams, mode, matches, players, group.teamAliases ?? {}, email, now);
      const matchId = await firestore.createLiveMatch(group.id, match);
      const started = { ...match, id: matchId, createdAt: { seconds: Math.floor(now.getTime() / 1000) }, startedAt: { seconds: Math.floor(now.getTime() / 1000) } };
      return jsonResult({ started: true, match: describe(started, players, match.teamAliasSnapshot ?? {}) });
    },
  );

  server.registerTool(
    'add_goal',
    {
      title: 'Add a goal to the live game',
      description: 'Records a goal in a live game (admins only). Without `minute` it is placed at the game clock: the '
        + 'time since kickoff, pauses included, so pass `minute` if the user says it. The scorer must be in one of the '
        + 'lineups. To fix a wrong goal, use edit_match with the full goal list. Returns the score so far.',
      inputSchema: z.object({
        groupId: z.string().describe('The group, from list_my_groups'),
        matchId: z.string().describe('The live game, from start_match or get_matches'),
        scorer: z.string().describe('Player name. For an own goal, the player who put it in their own net.'),
        ownGoal: z.boolean().optional(),
        minute: z.number().int().min(1).max(200).optional().describe('As the match page shows it (1 = first minute)'),
      }),
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false },
    },
    async ({ groupId, matchId, scorer, ownGoal, minute }) => {
      const { group, players, match } = await loadLive(groupId, matchId);
      const goal = buildLiveGoal(match, { scorer, ownGoal, minute }, players, new Date());
      await firestore.addGoal(group.id, matchId, goal);
      return jsonResult({ saved: true, match: describe({ ...match, goals: [...match.goals, goal] }, players, group.teamAliases ?? {}) });
    },
  );

  server.registerTool(
    'end_match',
    {
      title: 'End the live game',
      description: 'Ends a live game (admins only), like pressing End: the result and score come from its goals, and '
        + 'it counts in all stats. Give `teams` only if the lineups changed during the game. A game started in the app '
        + 'is run and ended in the app. `abandon: true` cancels it instead (like Reset: no result, goals cleared). Confirm the final score '
        + 'with the user first.',
      inputSchema: z.object({
        groupId: z.string().describe('The group, from list_my_groups'),
        matchId: z.string().describe('The live game, from start_match or get_matches'),
        teams: teamsSchema.optional(),
        abandon: z.boolean().optional(),
      }),
      annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: false },
    },
    async ({ groupId, matchId, teams, abandon }) => {
      const { group, players, match } = await loadLive(groupId, matchId);
      const now = new Date();
      const patch = abandon ? buildAbandonPatch(now) : buildEndPatch(match, teams, players, now);
      await firestore.updateMatch(group.id, matchId, patch, LIVE_LINEUPS_FIELD in match ? [LIVE_LINEUPS_FIELD] : []);
      const { [LIVE_LINEUPS_FIELD]: _removed, ...ended } = { ...match, ...patch };
      return jsonResult({ saved: true, match: describe(ended, players, group.teamAliases ?? {}) });
    },
  );
}
