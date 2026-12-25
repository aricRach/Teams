import type { McpServer } from '@modelcontextprotocol/server';
import { z } from 'zod';
import { compareDates } from '../../../src/app/utils/date-utils';
import { dateKeyToIsoDate, isoDateToDateKey } from '../date-key';
import { requireMyGroup } from '../membership';
import { jsonResult, type ToolContext } from './tool-context';

export function registerGetTeamOfTheWeek(server: McpServer, { session, firestore }: ToolContext) {
  server.registerTool(
    'get_team_of_the_week',
    {
      title: 'Get team of the week',
      description: "The saved team of the week for a game day in one of the user's groups (`date`, or the latest one): "
        + 'each player\'s position, the reason they were picked, goals, wins and their rating for that day (1–10, from '
        + 'that day\'s play, not the player\'s skill rating). Also lists the days that have a team.',
      inputSchema: z.object({
        groupId: z.string().describe('The group, from list_my_groups'),
        date: z.string().refine(value => isoDateToDateKey(value) !== null, 'Use YYYY-MM-DD').optional()
          .describe('A game day, YYYY-MM-DD. Leave out for the latest team.'),
      }),
      annotations: { readOnlyHint: true },
    },
    async ({ groupId, date }) => {
      const group = await requireMyGroup(firestore, await session.getEmail(), groupId);
      const teams = (await firestore.getTeamsOfTheWeek(group.id)).sort((first, second) => compareDates(first.dateKey, second.dateKey));
      const wantedKey = date ? isoDateToDateKey(date) : teams[teams.length - 1]?.dateKey;
      const team = teams.find(savedTeam => savedTeam.dateKey === wantedKey);
      return jsonResult({
        groupId: group.id,
        groupName: group.name ?? group.id,
        daysWithTeam: teams.map(savedTeam => dateKeyToIsoDate(savedTeam.dateKey)),
        teamOfTheWeek: team ? {
          date: dateKeyToIsoDate(team.dateKey),
          players: team.players.map(player => ({
            name: player.player, position: player.position, reason: player.reason,
            goals: player.goals, wins: player.wins, dayRating: player.rating,
          })),
        } : null,
      });
    },
  );
}
