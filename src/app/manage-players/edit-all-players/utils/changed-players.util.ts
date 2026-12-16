import {Player} from '../../../players/models/player.model';

/** A row of the Edit All Players table, as the form holds it. */
export interface PlayerRow {
  id: string;
  name: string;
  rating: number | string;
  email?: string;
}

/** What gets written for a changed player. Guest status is never part of it. */
export interface EditedPlayerDetails {
  id: string;
  name: string;
  rating: number;
  email: string;
}

/** Names are saved trimmed and lowercased, like Register Players; emails trimmed. */
export function normalizePlayerRow(row: PlayerRow): EditedPlayerDetails {
  return {
    id: row.id,
    name: row.name.trim().toLowerCase(),
    rating: Number(row.rating),
    email: (row.email ?? '').trim(),
  };
}

/**
 * True when both lists hold the same players with the same table details (name, rating, email, guest).
 * Other changes to a player, like their team or photo, don't count.
 */
export function haveSameTableDetails(first: Player[], second: Player[]): boolean {
  return first.length === second.length && first.every((player, index) => {
    const other = second[index];
    return player.id === other.id && player.name === other.name && player.rating === other.rating
      && (player.email ?? '') === (other.email ?? '') && !!player.isGuest === !!other.isGuest;
  });
}

/**
 * The rows that differ from their saved player. Both sides are compared normalized, so a name saved
 * as "Dan" isn't counted as changed just because it would be written as "dan".
 */
export function findChangedPlayers(rows: PlayerRow[], savedPlayersById: Map<string, Player>): EditedPlayerDetails[] {
  const changedPlayers: EditedPlayerDetails[] = [];
  for (const row of rows) {
    const savedPlayer = savedPlayersById.get(row.id);
    if (!savedPlayer) continue;
    const edited = normalizePlayerRow(row);
    const saved = normalizePlayerRow({...savedPlayer, rating: savedPlayer.rating});
    if (edited.name !== saved.name || edited.rating !== saved.rating || edited.email !== saved.email) {
      changedPlayers.push(edited);
    }
  }
  return changedPlayers;
}
