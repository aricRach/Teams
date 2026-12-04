import {MatchRecord} from '../../models/match-event.model';

/** The two teams of a match in the order it was set up, falling back to winner then loser. */
export function matchTeamKeys(match: MatchRecord): string[] {
  if (match.teamKeys?.length === 2) return match.teamKeys;
  return [match.winner, match.loser].filter((teamKey): teamKey is string => !!teamKey);
}

/** Goals each team scored, by team key. */
export function matchScore(match: MatchRecord): Record<string, number> {
  const score: Record<string, number> = {};
  if (match.winner) score[match.winner] = match.wonTeamScore || 0;
  if (match.loser) score[match.loser] = match.loseTeamScore || 0;
  return score;
}
