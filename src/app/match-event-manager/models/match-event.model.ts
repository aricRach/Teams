export type MatchStatus = 'live' | 'completed' | 'abandoned' | 'voided';

export interface MatchRecord {
  id?: string;
  status: MatchStatus;
  winner?: string;
  loser?: string;
  winnerPlayerIds?: string[];
  loserPlayerIds?: string[];
  wonTeamScore?: number;
  loseTeamScore?: number;
  gameStatus?: 'draw' | 'decided';
  startedAt?: any;
  endedAt?: any;
  createdAt?: any;
  updatedAt?: any;
  createdBy: string;
  mode?: 'single' | 'league';
  sessionId?: string;
  slot?: number;
  round?: number;
  teamKeys?: string[];
  teamAliasSnapshot?: Record<string, string>;
  // 'day' when the match was voided by "Void the whole day", so Restore day brings back only those matches.
  voidedBy?: 'day' | null;
  // The match's goals: the only place goals are stored. Added while the game is live, edited on Match Events.
  goals: MatchGoal[];
}

/**
 * A goal as saved on its match. The scorer's name is looked up by `playerId`, so a renamed player shows their new name.
 * An own goal's `playerId` is the player who conceded it, and its `teamKey` is the team it counts for.
 */
export interface MatchGoal {
  type: 'player_goal' | 'own_goal';
  playerId: string;
  teamKey: string;
  // Time on the match timer, in ms. Goals are ordered by it, and the minute shown is worked out from it.
  timerMs: number;
  // When a live goal was entered (Date.now()). Keeps two otherwise equal goals apart, which arrayUnion would merge.
  recordedAt?: number;
}
