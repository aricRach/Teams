import type { McpServer } from '@modelcontextprotocol/server';
import { z } from 'zod';
import { isoDateToDateKey } from '../date-key';
import { buildMatchHistory, DEFAULT_GAME_DAYS } from '../match-history';
import { requireMyGroup } from '../membership';
import { jsonResult, type ToolContext } from './tool-context';

const isoDate = z.string().refine(value => isoDateToDateKey(value) !== null, 'Use YYYY-MM-DD');

export function registerGetMatchHistory(server: McpServer, { session, firestore }: ToolContext) {
  server.registerTool(
    'get_match_history',
    {
      title: 'Get match history',
      description: "Every completed match over a range of game days in one of the user's groups, oldest first: date, "
        + 'teams with lineups and score, result and goals by player name. Use it for anything across several days: '
        + 'head-to-head, best teammates, streaks, form, league tables. Give `from`/`to` (YYYY-MM-DD, Israel time), '
        + `or \`gameDays\` for the group's last N game days (default ${DEFAULT_GAME_DAYS}). For an own goal, \`scorer\` `
        + 'put it in their own net and `team` is the team it counts for.',
      inputSchema: z.object({
        groupId: z.string().describe('The group, from list_my_groups'),
        from: isoDate.optional().describe('First day, YYYY-MM-DD'),
        to: isoDate.optional().describe('Last day, YYYY-MM-DD'),
        gameDays: z.number().int().min(1).max(200).optional().describe('The last N game days, when from/to are not given'),
      }),
      annotations: { readOnlyHint: true },
    },
    async ({ groupId, from, to, gameDays }) => {
      const group = await requireMyGroup(firestore, await session.getEmail(), groupId);
      const [matches, players] = await Promise.all([firestore.getMatches(group.id), firestore.getPlayers(group.id)]);
      return jsonResult({
        groupId: group.id,
        groupName: group.name ?? group.id,
        ...buildMatchHistory(matches, players, group.teamAliases ?? {}, { from, to, gameDays }),
      });
    },
  );
}
