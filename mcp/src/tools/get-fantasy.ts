import type { McpServer } from '@modelcontextprotocol/server';
import { z } from 'zod';
import { isoDateToDateKey } from '../date-key';
import { buildFantasyReport } from '../fantasy-report';
import { requireMyGroup } from '../membership';
import { jsonResult, type ToolContext } from './tool-context';

export function registerGetFantasy(server: McpServer, { session, firestore }: ToolContext) {
  server.registerTool(
    'get_fantasy',
    {
      title: 'Get fantasy results',
      description: "The fantasy game of one of the user's groups, the same as the app's Fantasy pages: the all-time "
        + 'leaderboard of managers, and for one day (`date`, or the latest played day) every manager\'s picks with the '
        + 'points each player earned. Captains count double. Also the scoring rules and the next draft date.',
      inputSchema: z.object({
        groupId: z.string().describe('The group, from list_my_groups'),
        date: z.string().refine(value => isoDateToDateKey(value) !== null, 'Use YYYY-MM-DD').optional()
          .describe('A fantasy day, YYYY-MM-DD. Leave out for the latest played day.'),
      }),
      annotations: { readOnlyHint: true },
    },
    async ({ groupId, date }) => {
      const group = await requireMyGroup(firestore, await session.getEmail(), groupId);
      const [days, meta, matches, players] = await Promise.all([
        firestore.getFantasyDays(group.id), firestore.getFantasyMeta(group.id),
        firestore.getMatches(group.id), firestore.getPlayers(group.id),
      ]);
      return jsonResult({ groupId: group.id, groupName: group.name ?? group.id, ...buildFantasyReport(days, meta, matches, players, date) });
    },
  );
}
