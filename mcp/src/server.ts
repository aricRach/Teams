import { McpServer } from '@modelcontextprotocol/server';
import { registerAddMatch } from './tools/add-match';
import { registerEditMatch } from './tools/edit-match';
import { registerGetCurrentTeams } from './tools/get-current-teams';
import { registerGetFantasy } from './tools/get-fantasy';
import { registerGetMatchHistory } from './tools/get-match-history';
import { registerGetMatches } from './tools/get-matches';
import { registerGetPlayerRatings } from './tools/get-player-ratings';
import { registerGetPlayerStats } from './tools/get-player-stats';
import { registerGetTeamOfTheWeek } from './tools/get-team-of-the-week';
import { registerListMyGroups } from './tools/list-my-groups';
import { registerLiveMatchTools } from './tools/live-match-tools';
import { registerSetTeams } from './tools/set-teams';
import type { ToolContext } from './tools/tool-context';

/** One server instance with the tools, for the signed-in user in `context`. */
export function createServer(context: ToolContext): McpServer {
  const server = new McpServer({ name: 'teams', version: '0.5.0' }, { capabilities: { tools: {} } });
  registerListMyGroups(server, context);
  registerGetCurrentTeams(server, context);
  registerGetMatches(server, context);
  registerGetMatchHistory(server, context);
  registerGetPlayerStats(server, context);
  registerGetFantasy(server, context);
  registerGetTeamOfTheWeek(server, context);
  registerGetPlayerRatings(server, context);
  // Writes: admins only, and the security rules check again.
  registerSetTeams(server, context);
  registerAddMatch(server, context);
  registerEditMatch(server, context);
  registerLiveMatchTools(server, context);
  return server;
}
