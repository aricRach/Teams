import type { McpServer } from '@modelcontextprotocol/server';
import { z } from 'zod';
import { describeCurrentTeams } from '../current-teams';
import { requireMyGroup } from '../membership';
import { jsonResult, type ToolContext } from './tool-context';

export function registerGetCurrentTeams(server: McpServer, { session, firestore }: ToolContext) {
  server.registerTool(
    'get_current_teams',
    {
      title: 'Get the current teams',
      description: "The teams saved now on the app's Teams page: each team with its players, and the bench (active "
        + 'players in no team). Use it whenever the user asks about the current, saved or upcoming teams, or who is '
        + 'coming. get_matches only shows games that started. `isGuest` marks guests.',
      inputSchema: z.object({
        groupId: z.string().describe('The group, from list_my_groups'),
      }),
      annotations: { readOnlyHint: true },
    },
    async ({ groupId }) => {
      const group = await requireMyGroup(firestore, await session.getEmail(), groupId);
      const players = await firestore.getPlayers(group.id);
      return jsonResult({
        groupId: group.id,
        groupName: group.name ?? group.id,
        ...describeCurrentTeams(players, group.teamAliases ?? {}),
      });
    },
  );
}
