import type { McpServer } from '@modelcontextprotocol/server';
import { z } from 'zod';
import { currentTeamLetter } from '../current-teams';
import { requireAdminGroup } from '../membership';
import { jsonResult, type ToolContext } from './tool-context';

export function registerGetPlayerRatings(server: McpServer, { session, firestore }: ToolContext) {
  server.registerTool(
    'get_player_ratings',
    {
      title: 'Get player ratings (admins)',
      description: "The players' skill ratings (1–10) in a group the user administers, for balancing teams together "
        + 'with get_player_stats. `team` is the player\'s current team letter, null on the bench. Only the group\'s owner and admins can call it. Ratings are private to admins: '
        + 'use them to build teams, and do not share the numbers unless the user asks.',
      inputSchema: z.object({
        groupId: z.string().describe('The group, from list_my_groups'),
      }),
      annotations: { readOnlyHint: true },
    },
    async ({ groupId }) => {
      const group = await requireAdminGroup(firestore, await session.getEmail(), groupId);
      const ratings = await firestore.getPlayerRatings(group.id);
      return jsonResult({
        groupId: group.id,
        groupName: group.name ?? group.id,
        players: ratings.sort((first, second) => first.name.localeCompare(second.name))
          .map(player => ({ ...player, team: currentTeamLetter(player) })),
      });
    },
  );
}
