import type { McpServer } from '@modelcontextprotocol/server';
import { z } from 'zod';
import { PERFORMANCE_RULES } from '../../../src/app/statistics/utils/performance.util';
import { requireMyGroup } from '../membership';
import { buildPlayerStatsReport, findPlayersByName } from '../player-stats';
import { jsonResult, type ToolContext } from './tool-context';

export function registerGetPlayerStats(server: McpServer, { session, firestore }: ToolContext) {
  server.registerTool(
    'get_player_stats',
    {
      title: 'Get player statistics',
      description: "Player statistics in one of the user's football groups, the same numbers as the app's Player Stats page: "
        + 'games, goals, wins, draws, losses, clean sheets, winning goals, championships (league days won) and average '
        + 'performance per game day. `range` is the group\'s last 5 or 10 game days, or all time. Without `playerName`, '
        + 'returns everyone who played in the range, best average performance first.',
      inputSchema: z.object({
        groupId: z.string().describe('The group, from list_my_groups'),
        playerName: z.string().optional().describe('A player\'s name, or part of it. Leave out for all players.'),
        range: z.enum(['5', '10', 'all']).default('10').describe('Last 5 game days, last 10, or all time'),
      }),
      annotations: { readOnlyHint: true },
    },
    async ({ groupId, playerName, range }) => {
      const email = await session.getEmail();
      const group = await requireMyGroup(firestore, email, groupId);
      const [matches, allPlayers] = await Promise.all([firestore.getMatches(group.id), firestore.getPlayers(group.id)]);

      const players = playerName ? findPlayersByName(allPlayers, playerName) : allPlayers;
      if (playerName && !players.length) throw new Error(`No player named "${playerName}" in ${group.name ?? group.id}.`);

      return jsonResult({
        groupId: group.id,
        groupName: group.name ?? group.id,
        ...buildPlayerStatsReport(matches, players, range),
        performanceRules: PERFORMANCE_RULES,
      });
    },
  );
}
