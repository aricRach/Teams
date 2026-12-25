import type { MatchRecord } from '../../src/app/match-event-manager/models/match-event.model';
import { buildAddedMatch, daySettings } from '../../src/app/match-event-manager/match-events-manager/utils/added-match.util';
import { isoDateToDateKey, israelDateTimeToDate, toIsraelDateKey } from './date-key';
import type { GroupMatch, PlayerSummary } from './firestore';
import { buildMatchResult, resolveGoals, resolveTeams, type GoalInput, type TeamInput } from './match-input';

export interface AddMatchInput {
  date: string;
  time?: string;
  mode?: 'single' | 'league';
  teams: TeamInput[];
  goals: GoalInput[];
}

/** The day's matches that set its mode and team names (not voided or abandoned ones), newest first. */
function matchesOfDay(matches: GroupMatch[], dateKey: string): GroupMatch[] {
  return matches
    .filter(match => (match.status === 'completed' || match.status === 'live') && match.createdAt?.seconds
      && toIsraelDateKey(new Date(match.createdAt.seconds * 1000)) === dateKey)
    .sort((first, second) => second.createdAt.seconds - first.createdAt.seconds);
}

/**
 * When the match was played: the given Israel time, or else a minute after the day's last match
 * (never past midnight), like the app's Add game.
 */
function playedAt(input: AddMatchInput, dayMatches: GroupMatch[]): Date {
  if (input.time) {
    const time = israelDateTimeToDate(input.date, input.time);
    if (!time) throw new Error(`"${input.time}" is not a time. Use HH:MM (24-hour, Israel time).`);
    return time;
  }
  if (!dayMatches.length) throw new Error(`There are no matches on ${input.date} yet, so give the kickoff time (HH:MM).`);
  const lastPlayedMs = dayMatches[0].createdAt.seconds * 1000;
  const endOfDayMs = israelDateTimeToDate(input.date, '23:59:59')!.getTime();
  return new Date(Math.min(lastPlayedMs + 60_000, endOfDayMs));
}

/** A finished match exactly as the app's Add game saves it: same fields, mode and team names as the day's other matches. */
export function buildMatchToAdd(
  input: AddMatchInput, matches: GroupMatch[], players: PlayerSummary[], groupAliases: Record<string, string>, createdBy: string,
): Omit<MatchRecord, 'id'> {
  const dateKey = isoDateToDateKey(input.date);
  if (!dateKey) throw new Error(`"${input.date}" is not a YYYY-MM-DD date.`);
  const dayMatches = matchesOfDay(matches, dateKey);
  const day = { ...daySettings(dayMatches, groupAliases), playedAt: playedAt(input, dayMatches) };

  const { teamKeys, lineups } = resolveTeams(input.teams, players, day.teamAliasSnapshot);
  const goals = resolveGoals(input.goals, teamKeys, lineups, players);
  const result = buildMatchResult(teamKeys, lineups, goals, players, day.teamAliasSnapshot);
  return buildAddedMatch(day, input.mode ?? day.mode, result.gameStatus, result.teamKeys, result.goals, result.lineups, createdBy);
}
