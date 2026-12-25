import type { McpServer } from '@modelcontextprotocol/server';
import { z } from 'zod';
import { dateKeyToIsoDate, isoDateToDateKey, TIME_ZONE, toIsraelDateKey } from '../date-key';
import type { Group } from '../firestore';
import { describeMatch, playerNamesById } from '../match-description';
import { requireMyGroup } from '../membership';
import { jsonResult, type ToolContext } from './tool-context';

export function registerGetMatches(server: McpServer, { session, firestore }: ToolContext) {
  /** The group's completed matches on the day (oldest first), its live matches, and its latest game day. */
  async function matchesOfGroup(group: Group, dateKey: string) {
    const [matches, players] = await Promise.all([firestore.getMatches(group.id), firestore.getPlayers(group.id)]);
    const playerNames = playerNamesById(players);
    const dayOf = (match: { createdAt?: { seconds?: number } }) =>
      match.createdAt?.seconds ? toIsraelDateKey(new Date(match.createdAt.seconds * 1000)) : null;
    const byKickoff = (first: typeof matches[number], second: typeof matches[number]) =>
      (first.createdAt?.seconds ?? 0) - (second.createdAt?.seconds ?? 0);

    const completed = matches.filter(match => match.status === 'completed');
    const latest = completed.reduce<typeof completed[number] | null>(
      (newest, match) => !newest || byKickoff(match, newest) > 0 ? match : newest, null);
    const latestDateKey = latest ? dayOf(latest) : null;

    return {
      groupId: group.id,
      groupName: group.name ?? group.id,
      matches: completed.filter(match => dayOf(match) === dateKey).sort(byKickoff)
        .map(match => describeMatch(match, playerNames, group.teamAliases ?? {})),
      liveMatches: matches.filter(match => match.status === 'live' && dayOf(match) === dateKey).sort(byKickoff)
        .map(match => describeMatch(match, playerNames, group.teamAliases ?? {})),
      latestGameDay: latestDateKey ? dateKeyToIsoDate(latestDateKey) : null,
    };
  }

  server.registerTool(
    'get_matches',
    {
      title: 'Get matches on a date',
      description: "Matches played on a date (YYYY-MM-DD, Israel time) in the user's football groups: teams, score, "
        + 'lineups and goals by player name. Only completed matches are in `matches`; games still running are in '
        + '`liveMatches` (their matchId works with add_goal and end_match). For an own goal, `scorer` is the player who put it in their own net and `team` is the team it '
        + 'counts for. The result has `today` in Israel time, so check relative dates like "yesterday" against it, '
        + 'and `latestGameDay` per group for when there were no matches on the date.',
      inputSchema: z.object({
        date: z.string().describe('YYYY-MM-DD, in Israel time'),
        groupId: z.string().optional().describe('Only this group (from list_my_groups). Leave out for all my groups.'),
      }),
      annotations: { readOnlyHint: true },
    },
    async ({ date, groupId }) => {
      const dateKey = isoDateToDateKey(date);
      if (!dateKey) throw new Error(`"${date}" is not a YYYY-MM-DD date.`);
      const email = await session.getEmail();
      const groups = groupId ? [await requireMyGroup(firestore, email, groupId)] : await firestore.getMyGroups();
      return jsonResult({
        date,
        timeZone: TIME_ZONE,
        today: dateKeyToIsoDate(toIsraelDateKey(new Date())),
        groups: await Promise.all(groups.map(group => matchesOfGroup(group, dateKey))),
      });
    },
  );
}
