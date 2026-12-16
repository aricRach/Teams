import {EditedPlayerDetails} from './changed-players.util';

/** A player as saved in Firestore, active or inactive: only what the clash check needs. */
export interface SavedPlayerDetails {
  id: string;
  name: string;
  email?: string;
  isActive?: boolean;
}

/**
 * Says which name or email a changed player would share with another player (active or inactive),
 * or returns null. Compares each player's details after the save, case ignored, so two players swapping
 * names isn't a clash, and an old clash between two unchanged players doesn't block the save.
 */
export function findPlayerDetailsClash(allPlayers: SavedPlayerDetails[], changedPlayers: EditedPlayerDetails[]): string | null {
  const changedPlayersById = new Map(changedPlayers.map(player => [player.id, player]));
  const allPlayersById = new Map(allPlayers.map(player => [player.id, player]));
  const playerIdByName = new Map<string, string>();
  const playerIdByEmail = new Map<string, string>();
  const involvesChangedPlayer = (playerId: string, otherPlayerId?: string) =>
    !!otherPlayerId && (changedPlayersById.has(playerId) || changedPlayersById.has(otherPlayerId));
  // The player who already has the name or email is the unchanged one. Inactive players aren't in the
  // table, so the message points to where they are.
  const ownerDescription = (playerId: string, otherPlayerId: string) => {
    const existingPlayerId = changedPlayersById.has(playerId) ? otherPlayerId : playerId;
    return allPlayersById.get(existingPlayerId)?.isActive === false
      ? 'An inactive player (see Reactivate Players)'
      : 'Another player';
  };

  for (const player of allPlayers) {
    const playerAfterSave = changedPlayersById.get(player.id) ?? player;
    const name = playerAfterSave.name.trim().toLowerCase();
    const email = (playerAfterSave.email ?? '').trim().toLowerCase();

    const playerIdWithName = playerIdByName.get(name);
    if (playerIdWithName && involvesChangedPlayer(player.id, playerIdWithName)) {
      return `${ownerDescription(player.id, playerIdWithName)} is already named "${name}", so nothing was saved.`;
    }
    playerIdByName.set(name, player.id);

    const playerIdWithEmail = email ? playerIdByEmail.get(email) : undefined;
    if (playerIdWithEmail && involvesChangedPlayer(player.id, playerIdWithEmail)) {
      return `${ownerDescription(player.id, playerIdWithEmail)} already has the email "${email}", so nothing was saved.`;
    }
    if (email) playerIdByEmail.set(email, player.id);
  }
  return null;
}
