export type MatchStatus = 'live' | 'completed' | 'abandoned' | 'voided';

export type MatchEventType =
  | 'match_started'
  | 'match_ended'
  | 'team_result'
  | 'player_goal'
  | 'own_goal'
  | 'player_assist'
  | 'custom';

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
  // The match's goals, saved with the match so statistics don't need every match's events (see match-goals.util.ts).
  goals?: MatchGoal[];
}

/** A goal as saved on its match: only what the statistics need. */
export interface MatchGoal {
  type: 'player_goal' | 'own_goal';
  playerId?: string;
  teamKey?: string;
  minute?: number | null;
  timerMs?: number;
}

export interface MatchEventRecord {
  id?: string;
  type: MatchEventType;
  minute?: number | null;
  teamKey?: string;
  playerId?: string;
  playerNameSnapshot?: string;
  payload?: Record<string, any>;
  createdAt?: any;
  updatedAt?: any;
  deletedAt?: any;
  source: 'manual' | 'voice';
  createdBy: string;
}
