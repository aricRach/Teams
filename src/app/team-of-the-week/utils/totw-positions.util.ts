export interface PlayerPerformance {
  position: 'striker' | 'midfielder' | 'defender';
  player: string;
  reason: string;
  wins: number;
  goals: number;
  rating: number;
}

const POSITION_ORDER = ['striker', 'midfielder', 'defender'];

/** Strikers first, then midfielders, then defenders. Returns a new array. */
export function sortByPosition(players: PlayerPerformance[]): PlayerPerformance[] {
  return [...players].sort((player1, player2) =>
    POSITION_ORDER.indexOf(player1.position.toLowerCase()) - POSITION_ORDER.indexOf(player2.position.toLowerCase()));
}

/** One pitch row per position: forwards, midfielders, defenders. */
export function splitIntoPositionRows(players: PlayerPerformance[]): PlayerPerformance[][] {
  return POSITION_ORDER.map((position) => players.filter((player) => player.position.toLowerCase() === position));
}
