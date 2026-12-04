import {teamColorStyle} from '../../utils/team-label.util';
import {splitIntoPitchRows} from '../../shared/pitch/pitch-rows.util';
import {TeamPitchPlayer} from '../../shared/team-pitch/team-pitch-player.model';
import {DraftPlayer, draftTeamKey, TeamDraftSession} from '../models/team-draft-session.model';

export interface DraftTeamCard {
  key: string;
  name: string;
  color: string | undefined;
  colorStyle: Record<string, string>;
  players: DraftPlayer[];
  /** The players on the team's pitch, with their photos. */
  pitchRows: TeamPitchPlayer[][];
  /** The captain is first on each team until the finished teams are shuffled, so the badge shows only while drafting. */
  captainId: string | null;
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

/**
 * The teams to show, with the viewer's own team first. Drafts store only ids and names,
 * so photos come from the group's players by id.
 */
export function buildDraftTeamCards(
  session: TeamDraftSession, myTeamIndex: number, photosById: Map<string, string | undefined>,
): DraftTeamCard[] {
  const cards = session.captainNames.map((captainName, index) => {
    const players = session.teams[draftTeamKey(index)] ?? [];
    const color = session.teamColors[index] || undefined;
    return {
      key: draftTeamKey(index),
      name: draftTeamName(captainName, index === myTeamIndex),
      color,
      colorStyle: teamColorStyle(color),
      players,
      pitchRows: splitIntoPitchRows(players.map(player => ({...player, photoUrl: photosById.get(player.id)}))),
      captainId: session.status === 'active' ? players[0]?.id ?? null : null,
      isMine: index === myTeamIndex,
      isPicking: session.status === 'active' && index === session.currentTurn,
    };
  });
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
