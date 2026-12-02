import {DraftPlayer, draftTeamKey, groupTeamKeyForDraftTeam, TeamDraftSession} from '../../team-draft/models/team-draft-session.model';

export interface DraftCaptain extends DraftPlayer {
  email: string;
}

export interface NewDraftSessionInput {
  /** In pick order: captain i picks for team i, which becomes Team A, B, ... */
  captains: DraftCaptain[];
  players: DraftPlayer[];
  isSnakeMode: boolean;
  createdBy: string;
  /** The group's team colors by key (teamA, teamB, ...). */
  groupTeamColors: Record<string, string>;
}

/** The session document for a new draft. Each captain starts on their own team. */
export function buildNewDraftSession(input: NewDraftSessionInput): Omit<TeamDraftSession, 'id'> {
  const {captains, players, isSnakeMode, createdBy, groupTeamColors} = input;
  const teams: Record<string, DraftPlayer[]> = {};
  captains.forEach((captain, index) => teams[draftTeamKey(index)] = [{id: captain.id, name: captain.name}]);
  return {
    currentTurn: 0,
    // Firebase Auth keeps sign-in emails in lowercase, and the rules compare against it.
    members: captains.map(captain => captain.email.trim().toLowerCase()),
    status: 'active',
    teamCount: captains.length,
    teams,
    unassignedPlayers: players.map(player => ({id: player.id, name: player.name})),
    createdBy,
    selectionMethod: {isSnakeMode, isForward: isSnakeMode ? true : null},
    captainNames: captains.map(captain => captain.name),
    teamColors: captains.map((_, index) => groupTeamColors[groupTeamKeyForDraftTeam(index)] ?? ''),
  };
}
