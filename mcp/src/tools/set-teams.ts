import type { McpServer } from '@modelcontextprotocol/server';
import { z } from 'zod';
import {
  applyTeamMoves, computeTeamMoves, describeCurrentTeams, describeTeamMoves, requireNoLiveMatch, toPlayerTeams,
} from '../current-teams';
import { requireAdminGroup } from '../membership';
import { jsonResult, type ToolContext } from './tool-context';

export function registerSetTeams(server: McpServer, { session, firestore }: ToolContext) {
  server.registerTool(
    'set_teams',
    {
      title: 'Set the current teams',
      description: "Saves the teams on the app's Teams page (admins only). Each listed team gets exactly the given "
        + 'players, and an empty list clears it. Players left out of a listed team go to the bench; teams not listed '
        + 'stay the same, except for players moved out of them. Refused while a game is live. Before calling, show the '
        + 'user the full new teams (get_current_teams has the current ones) and wait for them to confirm. After '
        + 'saving, tell the user that an app page that is already open must be refreshed to show the change, and that '
        + 'saving from a page that was not refreshed overwrites it. Returns the teams before and after, and the moves.',
      inputSchema: z.object({
        groupId: z.string().describe('The group, from list_my_groups'),
        teams: z.array(z.object({
          team: z.string().describe('Team letter (A, B, C, D) or the team\'s name'),
          players: z.array(z.string()).describe('Everyone in this team, by name. Empty clears the team.'),
        })).min(1).max(4).describe('The teams to change'),
      }),
      annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: true },
    },
    async ({ groupId, teams }) => {
      const group = await requireAdminGroup(firestore, await session.getEmail(), groupId);
      const [matches, players] = await Promise.all([firestore.getMatches(group.id), firestore.getPlayers(group.id)]);
      requireNoLiveMatch(matches);
      const aliases = group.teamAliases ?? {};
      const moves = computeTeamMoves(teams, players, aliases);
      if (moves.length) await firestore.updatePlayerTeams(group.id, toPlayerTeams(moves));
      return jsonResult({
        saved: true,
        moves: describeTeamMoves(moves),
        before: describeCurrentTeams(players, aliases),
        after: describeCurrentTeams(applyTeamMoves(players, moves), aliases),
      });
    },
  );
}
