import { MatchEventRecord, MatchRecord } from '../../models/match-event.model';
import { MatchLineups } from './match-lineup.util';
import { goalsFor } from './goal-result.util';
import { buildMatchGoals } from '../../utils/match-goals.util';

// What a game added to a day takes from that day's matches (newest first).
export interface DaySettings {
  mode: 'single' | 'league';
  sessionId?: string;
  teamAliasSnapshot: Record<string, string>;
  // One minute after the day's last match, so it's the day's latest game (listed first, as matches are newest first).
  playedAt: Date;
}

export function daySettings(dayMatches: MatchRecord[], currentAliases: Record<string, string>): DaySettings {
  const leagueMatch = dayMatches.find(match => match.mode === 'league');
  const lastPlayed = new Date(Math.max(...dayMatches.map(match => match.createdAt?.seconds ?? 0)) * 1000);
  // Never past midnight: the game must stay on the same day.
  const endOfDay = new Date(lastPlayed);
  endOfDay.setHours(23, 59, 59, 0);
  return {
    mode: leagueMatch ? 'league' : 'single',
    sessionId: leagueMatch?.sessionId,
    teamAliasSnapshot: dayMatches.find(match => match.teamAliasSnapshot)?.teamAliasSnapshot ?? { ...currentAliases },
    playedAt: new Date(Math.min(lastPlayed.getTime() + 60_000, endOfDay.getTime()))
  };
}

// The completed match record of an added game. In a draw the two teams are saved as winner/loser too,
// like a draw saved by the Edit form.
export function buildAddedMatch(
  day: DaySettings,
  mode: 'single' | 'league',
  gameStatus: 'decided' | 'draw',
  [winner, loser]: string[],
  goalEvents: MatchEventRecord[],
  lineups: MatchLineups,
  createdBy: string
): Omit<MatchRecord, 'id'> {
  const match: Omit<MatchRecord, 'id'> = {
    status: 'completed',
    gameStatus,
    winner,
    loser,
    wonTeamScore: goalsFor(winner, goalEvents),
    loseTeamScore: goalsFor(loser, goalEvents),
    winnerPlayerIds: lineups[winner] ?? [],
    loserPlayerIds: lineups[loser] ?? [],
    teamKeys: [winner, loser],
    goals: buildMatchGoals(goalEvents),
    mode,
    teamAliasSnapshot: day.teamAliasSnapshot,
    createdBy,
    createdAt: day.playedAt,
    startedAt: day.playedAt,
    endedAt: day.playedAt
  };
  // Firestore rejects undefined, so a single day (no session) leaves sessionId out.
  if (mode === 'league' && day.sessionId) match.sessionId = day.sessionId;
  return match;
}
