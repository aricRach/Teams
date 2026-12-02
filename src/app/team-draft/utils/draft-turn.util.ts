import {TeamDraftSession} from '../models/team-draft-session.model';

export interface NextTurn {
  nextTurn: number;
  isForward: boolean | null;
}

/**
 * Whose turn is next. Normal order goes 1,2,3,1,2,3. Snake mode goes 1,2,3,3,2,1:
 * the captain at either end picks twice in a row and the direction flips.
 */
export function nextDraftTurn(session: Pick<TeamDraftSession, 'currentTurn' | 'members' | 'selectionMethod'>): NextTurn {
  const {currentTurn, members, selectionMethod} = session;
  if (!selectionMethod.isSnakeMode) {
    return {nextTurn: (currentTurn + 1) % members.length, isForward: null};
  }
  if (selectionMethod.isForward) {
    return currentTurn + 1 >= members.length
      ? {nextTurn: currentTurn, isForward: false}
      : {nextTurn: currentTurn + 1, isForward: true};
  }
  return currentTurn - 1 < 0
    ? {nextTurn: currentTurn, isForward: true}
    : {nextTurn: currentTurn - 1, isForward: false};
}
