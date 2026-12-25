import type { FirestoreClient, Group } from './firestore';

export type GroupRole = 'owner' | 'admin' | 'member';

const sameEmail = (first: string | undefined, second: string) => first?.toLowerCase() === second.toLowerCase();

/** The user's role in the group, or null when they are not in it. */
export function roleInGroup(group: Group, email: string): GroupRole | null {
  if (sameEmail(group.createdBy, email)) return 'owner';
  if (group.admins?.some(admin => sameEmail(admin, email))) return 'admin';
  if (group.members?.some(member => sameEmail(member, email))) return 'member';
  return null;
}

/**
 * The group, only when the user is in it. The rules let any signed-in user read a group by id
 * (shared links), so this check is what keeps the tools to the user's own groups.
 */
export async function requireMyGroup(firestore: FirestoreClient, email: string, groupId: string): Promise<Group> {
  const group = await firestore.getGroup(groupId);
  if (!group || !roleInGroup(group, email)) {
    throw new Error(`You are not a member of group "${groupId}". Use list_my_groups to see your groups.`);
  }
  return group;
}

/** The group, only when the user is its owner or an admin: everything that writes needs this. */
export async function requireAdminGroup(firestore: FirestoreClient, email: string, groupId: string): Promise<Group> {
  const group = await requireMyGroup(firestore, email, groupId);
  if (roleInGroup(group, email) === 'member') throw new Error(`Only admins of ${group.name ?? group.id} can do this.`);
  return group;
}
