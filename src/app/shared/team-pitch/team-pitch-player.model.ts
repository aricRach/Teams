/** What a team pitch needs to draw a player. A group Player fits, and so does a drafted player with a looked-up photo. */
export interface TeamPitchPlayer {
  id: string;
  name: string;
  photoUrl?: string;
  rating?: number;
}

export interface PitchPlayerTap<T extends TeamPitchPlayer> {
  player: T;
  event: MouseEvent;
}
