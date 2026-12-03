import { MatchRecord } from '../../models/match-event.model';
import { Player } from '../../../players/models/player.model';

/** The ids of the players who played in a match, per team key. */
export type MatchLineups = Record<string, string[]>;

// The players on a team on the team board, used as a guess for a team with no saved lineup.
export function boardLineup(boardPlayers: Player[], teamKey: string): string[] {
  return boardPlayers.filter(player => player.team === teamKey).map(player => player.id);
}

// The lineups saved on the match. Only ended matches have them: a live, reset or very old match has none.
export function savedLineups(match: MatchRecord): MatchLineups {
  const lineups: MatchLineups = {};
  if (match.winner && match.winnerPlayerIds) lineups[match.winner] = [...match.winnerPlayerIds];
  if (match.loser && match.loserPlayerIds) lineups[match.loser] = [...match.loserPlayerIds];
  return lineups;
}

// The lineup each team played with in its latest match of a day (matches newest first), to start a game added to that day.
// A player who moved teams during the day stays only in the team of their newest match, so no one starts in both.
export function latestLineupsOfDay(dayMatches: MatchRecord[]): MatchLineups {
  const lineups: MatchLineups = {};
  const placedPlayerIds = new Set<string>();
  for (const match of dayMatches) {
    const matchLineups = Object.entries(savedLineups(match)).filter(([teamKey]) => !lineups[teamKey]);
    for (const [teamKey, playerIds] of matchLineups) {
      lineups[teamKey] = playerIds.filter(playerId => !placedPlayerIds.has(playerId));
    }
    for (const [, playerIds] of matchLineups) {
      playerIds.forEach(playerId => placedPlayerIds.add(playerId));
    }
  }
  return lineups;
}
