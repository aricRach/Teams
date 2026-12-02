import {shuffleArray} from '../../utils/array-utils';
import {DraftPlayer, draftTeamKey, TeamDraftSession} from '../models/team-draft-session.model';
import {nextDraftTurn} from './draft-turn.util';

/**
 * The session fields that change when `pickerEmail` picks `playerId` for their team.
 * Throws when the pick isn't allowed (not their turn, or the player was just taken).
 */
export function applyPick(session: TeamDraftSession, pickerEmail: string, playerId: string): Partial<TeamDraftSession> {
  const turnIndex = session.currentTurn;
  if (session.status === 'completed') throw new Error('The draft is already complete');
  if (session.members[turnIndex] !== pickerEmail) throw new Error("It's not your turn");
  const player = session.unassignedPlayers.find(candidate => candidate.id === playerId);
  if (!player) throw new Error('Player already picked');

  const teamKey = draftTeamKey(turnIndex);
  const teams: Record<string, DraftPlayer[]> = {...session.teams, [teamKey]: [...(session.teams[teamKey] ?? []), player]};
  const unassignedPlayers = session.unassignedPlayers.filter(candidate => candidate.id !== playerId);
  const isCompleted = unassignedPlayers.length === 0;

  // When the draft ends, mix each team so nobody can tell who was picked first.
  if (isCompleted) {
    for (const key of Object.keys(teams)) teams[key] = shuffleArray(teams[key]);
  }

  const {nextTurn, isForward} = nextDraftTurn(session);
  return {
    teams,
    unassignedPlayers,
    currentTurn: nextTurn,
    selectionMethod: {isSnakeMode: session.selectionMethod.isSnakeMode, isForward},
    status: isCompleted ? 'completed' : 'active',
    lastPick: {playerId, teamKey},
  };
}
