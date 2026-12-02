import {teamColorStyle} from '../../utils/team-label.util';
import {DraftPlayer, draftTeamKey, TeamDraftSession} from '../models/team-draft-session.model';

export interface DraftTeamCard {
  key: string;
  name: string;
  colorStyle: Record<string, string>;
  players: DraftPlayer[];
  isMine: boolean;
  isPicking: boolean;
}

export interface PickOrderChip {
  name: string;
  isCurrent: boolean;
  isMine: boolean;
}

/** "Dan's team", or "Your team" for the captain looking at it. */
export function draftTeamName(captainName: string, isMine: boolean): string {
  return isMine ? 'Your team' : `${captainName}'s team`;
}

/** The teams to show, with the viewer's own team first. */
export function buildDraftTeamCards(session: TeamDraftSession, myTeamIndex: number): DraftTeamCard[] {
  const cards = session.captainNames.map((captainName, index) => ({
    key: draftTeamKey(index),
    name: draftTeamName(captainName, index === myTeamIndex),
    colorStyle: teamColorStyle(session.teamColors[index] || undefined),
    players: session.teams[draftTeamKey(index)] ?? [],
    isMine: index === myTeamIndex,
    isPicking: session.status === 'active' && index === session.currentTurn,
  }));
  return [...cards.filter(card => card.isMine), ...cards.filter(card => !card.isMine)];
}

/** The captains in pick order, the one picking now highlighted. */
export function buildPickOrder(session: TeamDraftSession, myTeamIndex: number): PickOrderChip[] {
  return session.captainNames.map((captainName, index) => ({
    name: index === myTeamIndex ? 'You' : captainName,
    isCurrent: session.status === 'active' && index === session.currentTurn,
    isMine: index === myTeamIndex,
  }));
}

/** Picks made so far and in total. Captains start on their teams, so they aren't picks. */
export function draftProgress(session: TeamDraftSession): { done: number; total: number } {
  const playersOnTeams = Object.values(session.teams).reduce((sum, players) => sum + players.length, 0);
  const done = playersOnTeams - session.teamCount;
  return {done, total: done + session.unassignedPlayers.length};
}

/** "Pick 7 of 14" while drafting, "14 picks" once done. */
export function draftProgressText(session: TeamDraftSession): string {
  const {done, total} = draftProgress(session);
  return session.status === 'completed' ? `${total} picks` : `Pick ${done + 1} of ${total}`;
}
