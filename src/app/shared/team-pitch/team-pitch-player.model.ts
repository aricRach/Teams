/** What a team pitch needs to draw a player. A group Player fits, and so does a drafted player with a looked-up photo. */
export interface TeamPitchPlayer {
  id: string;
  name: string;
  photoUrl?: string;
  rating?: number;
  /** Gets a small "Guest" label on their avatar. */
  isGuest?: boolean;
}

export interface PitchPlayerTap<T extends TeamPitchPlayer> {
  player: T;
  event: MouseEvent;
}
