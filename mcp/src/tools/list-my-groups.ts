import type { McpServer } from '@modelcontextprotocol/server';
import { roleInGroup } from '../membership';
import { jsonResult, type ToolContext } from './tool-context';

export function registerListMyGroups(server: McpServer, { session, firestore }: ToolContext) {
  server.registerTool(
    'list_my_groups',
    {
      title: 'List my football groups',
      description: "The football groups the user is in: id, name and the user's role (owner, admin or member).",
      annotations: { readOnlyHint: true },
    },
    async () => {
      const email = await session.getEmail();
      const groups = await firestore.getMyGroups();
      return jsonResult(groups.map(group => ({ groupId: group.id, name: group.name ?? group.id, role: roleInGroup(group, email) })));
    },
  );
}
