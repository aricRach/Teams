import type { McpServer } from '@modelcontextprotocol/server';
import { z } from 'zod';
import { buildMatchToAdd } from '../added-match';
import { describeMatch, playerNamesById } from '../match-description';
import { requireAdminGroup } from '../membership';
import { goalsSchema, teamsSchema } from './match-write-schema';
import { jsonResult, type ToolContext } from './tool-context';

export function registerAddMatch(server: McpServer, { session, firestore }: ToolContext) {
  server.registerTool(
    'add_match',
    {
      title: 'Add a finished match',
      description: 'Adds a finished match to a game day, the same as Add game in the app (admins only). The score and '
        + 'result come from the goals. Without `time`, it goes a minute after the day\'s last match; to add matches '
        + 'played before the day\'s first one, give their kickoff `time`. Mode and team names follow the day\'s other '
        + 'matches. Before calling, show the user the date, time, teams with players, and goals, and wait for them '
        + 'to confirm. Players must already exist in the group.',
      inputSchema: z.object({
        groupId: z.string().describe('The group, from list_my_groups'),
        date: z.string().describe('The game day, YYYY-MM-DD (Israel time)'),
        time: z.string().optional().describe('Kickoff, HH:MM 24-hour Israel time. Needed when the day has no matches yet.'),
        mode: z.enum(['single', 'league']).optional().describe('Leave out to follow the day\'s other matches'),
        teams: teamsSchema,
        goals: goalsSchema,
      }),
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false },
    },
    async ({ groupId, ...input }) => {
      const email = await session.getEmail();
      const group = await requireAdminGroup(firestore, email, groupId);
      const [matches, players] = await Promise.all([firestore.getMatches(group.id), firestore.getPlayers(group.id)]);
      const match = buildMatchToAdd(input, matches, players, group.teamAliases ?? {}, email);
      const matchId = await firestore.createMatch(group.id, match);
      const saved = { ...match, id: matchId, createdAt: { seconds: Math.floor((match.createdAt as Date).getTime() / 1000) } };
      return jsonResult({ saved: true, date: input.date, match: describeMatch(saved, playerNamesById(players), group.teamAliases ?? {}) });
    },
  );
}
