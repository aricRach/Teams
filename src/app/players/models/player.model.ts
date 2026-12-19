export const PLAYER_NAME_MAX_LENGTH = 16;

export interface Player {
  id: string,
  team: TeamsOptions;
  name: string;
  rating: number;
  isActive?: boolean;
  email?: string;
  statistics: {
    [key: string]: Statistics
  };
  isGuest: boolean;
  /** Picture for the player's avatar circle, uploaded from Edit Player (or set by hand in Firestore). */
  photoUrl?: string;
}

export interface Statistics {
  goals: number;
  wins: number;
  loses: number;
  draws: number;
  games: number;
  goalsConceded: number;
  /** Matches with a saved score: goalsConceded is counted over these, so conceded/game divides by this. */
  scoredGames: number;
  ownGoals: number;
  /** Matches the player's team finished with 0 goals conceded. */
  cleanSheets: number;
  /** Goals that put the player's team ahead for good in a match they won. */
  winningGoals: number;
}


export interface GoalModalEvent {
  team: string;
  player: Player
}

export enum TeamsOptions {
  AllPlayers = 'allPlayers',
  TeamA = 'teamA',
  TeamB = 'teamB',
  TeamC = 'teamC',
  TeamD = 'teamD',
}
