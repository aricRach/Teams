import {Player} from '../players/models/player.model';

/** Players whose name contains the search; everyone when the search is empty. */
export function filterPlayersByName(players: Player[], search: string): Player[] {
  const query = search.trim().toLowerCase();
  return query ? players.filter(player => player.name.toLowerCase().includes(query)) : players;
}
