import {EditedPlayerDetails} from './changed-players.util';
import {SavedPlayerDetails} from './player-details-clash.util';

export interface MemberEmailsDiff {
  emailsToRemove: string[];
  emailsToAdd: string[];
}

/**
 * Emails (lowercased) that must stay members after the save: every player's email as it will be saved,
 * inactive players included, plus the group's owner and admins.
 */
export function emailsInUseAfterSave(allPlayers: SavedPlayerDetails[], changedPlayers: EditedPlayerDetails[], ownerAndAdmins: string[]): Set<string> {
  const changedPlayersById = new Map(changedPlayers.map(player => [player.id, player]));
  const emails = new Set(ownerAndAdmins.map(email => email.trim().toLowerCase()));
  for (const player of allPlayers) {
    const email = (changedPlayersById.get(player.id) ?? player).email?.trim().toLowerCase();
    if (email) emails.add(email);
  }
  return emails;
}

/**
 * Group members to remove and add for the changed players' emails, compared with the emails stored in
 * Firestore. Members are kept lowercased (Register adds them that way); an old email is removed both as
 * saved and lowercased, since older edits added it as typed. An email still in use (see emailsInUseAfterSave) is never removed.
 */
export function buildMemberEmailsDiff(changedPlayers: EditedPlayerDetails[], storedPlayersById: Map<string, SavedPlayerDetails>, emailsInUse: Set<string>): MemberEmailsDiff {
  const emailsToRemove = new Set<string>();
  const emailsToAdd = new Set<string>();

  for (const changedPlayer of changedPlayers) {
    const oldEmail = storedPlayersById.get(changedPlayer.id)?.email?.trim() ?? '';
    const newEmail = changedPlayer.email.toLowerCase();
    if (oldEmail.toLowerCase() === newEmail) continue;
    if (oldEmail && !emailsInUse.has(oldEmail.toLowerCase())) {
      emailsToRemove.add(oldEmail);
      emailsToRemove.add(oldEmail.toLowerCase());
    }
    if (newEmail) emailsToAdd.add(newEmail);
  }

  return {emailsToRemove: [...emailsToRemove], emailsToAdd: [...emailsToAdd]};
}
