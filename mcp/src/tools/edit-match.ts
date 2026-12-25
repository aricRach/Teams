import type { McpServer } from '@modelcontextprotocol/server';
import { z } from 'zod';
import { buildMatchPatch } from '../edited-match';
import { describeMatch, playerNamesById } from '../match-description';
import { requireAdminGroup } from '../membership';
import { goalsSchema, teamsSchema } from './match-write-schema';
import { jsonResult, type ToolContext } from './tool-context';

export function registerEditMatch(server: McpServer, { session, firestore }: ToolContext) {
  server.registerTool(
    'edit_match',
    {
      title: 'Edit a match',
      description: 'Changes a match, the same as Edit on the app\'s Match Events page (admins only). Get its '
        + '`matchId` from get_matches or get_match_history. `teams` replaces both lineups, `goals` replaces the whole '
        + 'goal list (send every goal, not only the changed ones); leave either out to keep it. The score and result '
        + 'are worked out again from the goals. `status: "voided"` takes the match out of all stats (how the app '
        + 'removes a match); `"completed"` brings a voided one back. For a live game only `goals` can change (to fix a '
        + 'wrong scorer or remove a goal). Before calling, show the user what will change '
        + 'and wait for them to confirm.',
      inputSchema: z.object({
        groupId: z.string().describe('The group, from list_my_groups'),
        matchId: z.string().describe('From get_matches or get_match_history'),
        teams: teamsSchema.optional(),
        goals: goalsSchema.optional(),
        status: z.enum(['completed', 'voided']).optional(),
      }),
      annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: true },
    },
    async ({ groupId, matchId, ...input }) => {
      const group = await requireAdminGroup(firestore, await session.getEmail(), groupId);
      const [matches, players] = await Promise.all([firestore.getMatches(group.id), firestore.getPlayers(group.id)]);
      const match = matches.find(groupMatch => groupMatch.id === matchId);
      if (!match) throw new Error(`No match "${matchId}" in ${group.name ?? group.id}.`);

      const patch = buildMatchPatch(match, input, players, group.teamAliases ?? {});
      await firestore.updateMatch(group.id, matchId, patch);
      return jsonResult({ saved: true, match: describeMatch({ ...match, ...patch }, playerNamesById(players), group.teamAliases ?? {}) });
    },
  );
}
