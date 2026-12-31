import { defaultTeamLetter, teamDisplayName } from '../../src/app/utils/team-label.util';
import type { GroupMatch, PlayerSummary, PlayerTeam } from './firestore';
import { resolvePlayerId, resolveTeamKey, TEAM_KEYS, type TeamInput } from './match-input';

/** The `team` the app saves for a player on the bench. */
export const BENCH_KEY = 'allPlayers';

/** One player changing team. Teams are keys (teamA–teamD), or BENCH_KEY. */
export interface TeamMove {
  playerId: string;
  name: string;
  from: string;
  to: string;
}

/** The current teams as a tool returns them: names only, never emails or ratings. */
export interface CurrentTeams {
  teams: { team: string; name: string; players: TeamPlayer[] }[];
  bench: TeamPlayer[];
}

interface TeamPlayer {
  name: string;
  isGuest: boolean;
}

/** The team the player is in now. Like the app, any value that isn't a team means the bench, and so does being inactive. */
function currentTeamKey(player: { team?: string; isActive: boolean }): string {
  return player.isActive && player.team && TEAM_KEYS.includes(player.team) ? player.team : BENCH_KEY;
}

/** The letter (A–D) of the player's current team, or null on the bench. */
export function currentTeamLetter(player: { team?: string; isActive: boolean }): string | null {
  const teamKey = currentTeamKey(player);
  return teamKey === BENCH_KEY ? null : defaultTeamLetter(teamKey);
}

/** Active players grouped by their current team: the teams that have players, and the bench. */
export function describeCurrentTeams(players: PlayerSummary[], aliases: Record<string, string>): CurrentTeams {
  const playersByTeam = new Map<string, TeamPlayer[]>([...TEAM_KEYS, BENCH_KEY].map(teamKey => [teamKey, []]));
  const activePlayers = players.filter(player => player.isActive)
    .sort((first, second) => first.name.localeCompare(second.name));
  for (const player of activePlayers) {
    playersByTeam.get(currentTeamKey(player))!.push({ name: player.name, isGuest: player.isGuest });
  }
  return {
    teams: TEAM_KEYS.filter(teamKey => playersByTeam.get(teamKey)!.length).map(teamKey => ({
      team: defaultTeamLetter(teamKey),
      name: teamDisplayName(teamKey, aliases[teamKey]),
      players: playersByTeam.get(teamKey)!,
    })),
    bench: playersByTeam.get(BENCH_KEY)!,
  };
}

/** The app saves the teams during a game, so changing them then would be overwritten (or break the lineups). */
export function requireNoLiveMatch(matches: GroupMatch[]): void {
  const liveMatch = matches.find(match => match.status === 'live');
  if (liveMatch) {
    throw new Error(`A game is live (matchId ${liveMatch.id}), so the teams can't be changed now. End it first, or if it was left behind, open the group in the app to clear it.`);
  }
}

/** The team key each given player goes to. Throws on any team or player that can't be placed. */
function resolveTeamAssignments(teams: TeamInput[], players: PlayerSummary[], aliases: Record<string, string>) {
  const playersById = new Map(players.map(player => [player.id, player]));
  const listedTeams = new Set<string>();
  const teamByPlayerId = new Map<string, string>();
  for (const { team, players: names } of teams) {
    const teamKey = resolveTeamKey(team, aliases);
    if (listedTeams.has(teamKey)) throw new Error(`${teamDisplayName(teamKey, aliases[teamKey])} is listed twice.`);
    listedTeams.add(teamKey);
    for (const name of names) {
      const playerId = resolvePlayerId(name, players);
      const player = playersById.get(playerId)!;
      if (!player.isActive) throw new Error(`${player.name} is not an active player. Bring them back in the app first.`);
      if (teamByPlayerId.has(playerId)) throw new Error(`${player.name} is listed twice.`);
      teamByPlayerId.set(playerId, teamKey);
    }
  }
  return { listedTeams, teamByPlayerId };
}

/**
 * The moves that give each listed team exactly its players. Players left out of a listed team go to the bench;
 * the other teams keep their players, except the ones moved to a listed team.
 */
export function computeTeamMoves(teams: TeamInput[], players: PlayerSummary[], aliases: Record<string, string>): TeamMove[] {
  const { listedTeams, teamByPlayerId } = resolveTeamAssignments(teams, players, aliases);
  return players.filter(player => player.isActive).flatMap(player => {
    const from = currentTeamKey(player);
    const to = teamByPlayerId.get(player.id) ?? (listedTeams.has(from) ? BENCH_KEY : from);
    return from === to ? [] : [{ playerId: player.id, name: player.name, from, to }];
  });
}

/** The players as they are once the moves are saved. */
export function applyTeamMoves(players: PlayerSummary[], moves: TeamMove[]): PlayerSummary[] {
  const newTeams = new Map(moves.map(move => [move.playerId, move.to]));
  return players.map(player => ({ ...player, team: newTeams.get(player.id) ?? player.team }));
}

/** What to write: only the players who move, and only their team. */
export function toPlayerTeams(moves: TeamMove[]): PlayerTeam[] {
  return moves.map(({ playerId, to }) => ({ playerId, team: to }));
}

/** The moves as a tool returns them: "Dan, from A to bench". */
export function describeTeamMoves(moves: TeamMove[]): { player: string; from: string; to: string }[] {
  const labelOf = (teamKey: string) => teamKey === BENCH_KEY ? 'bench' : defaultTeamLetter(teamKey);
  return moves.map(({ name, from, to }) => ({ player: name, from: labelOf(from), to: labelOf(to) }));
}
