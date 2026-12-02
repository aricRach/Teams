/** A player as stored in a draft session: just enough to show and place them. */
export interface DraftPlayer {
  id: string;
  name: string;
}

/**
 * `groups/<groupId>/teamDraftSessions/<sessionId>`. Team i is `teams['team' + i]`, its captain picks
 * with the email `members[i]`, and it becomes Team A, B, C, D when the teams are set.
 */
export interface TeamDraftSession {
  id: string;
  currentTurn: number;
  members: string[];
  status: 'active' | 'completed';
  teamCount: number;
  teams: Record<string, DraftPlayer[]>;
  unassignedPlayers: DraftPlayer[];
  createdBy: string;
  selectionMethod: {
    isSnakeMode: boolean;
    isForward: boolean | null;
  };
  /** Captain of each team, by team index. */
  captainNames: string[];
  /** The group's color for each team (Team A, B, ...) when the draft was created; '' when it has none. */
  teamColors: string[];
  /** The latest pick, so every screen can highlight it for a moment. */
  lastPick?: { playerId: string; teamKey: string };
}

export function draftTeamKey(index: number): string {
  return `team${index}`;
}

/** The group team a draft team becomes: 0 -> teamA, 1 -> teamB, ... */
export function groupTeamKeyForDraftTeam(index: number): string {
  return `team${String.fromCharCode(65 + index)}`;
}
