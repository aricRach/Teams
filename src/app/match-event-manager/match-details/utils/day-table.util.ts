import {MatchRecord} from '../../models/match-event.model';
import {compareStandingsRows, computeStandings, StandingsRow} from '../../../game/league-standings/standings.util';
import {formatDateToString} from '../../../utils/date-utils';
import {defaultTeamLetter} from '../../../utils/team-label.util';

export interface DayTableCells {
  position: number;
  played: number;
  /** "2-1-0": won, drawn, lost. */
  record: string;
  /** "+2", "0", "-1". */
  goalDiff: string;
  points: number;
}

export interface DayTableRow {
  teamKey: string;
  /** The team's name as it was that day (like the timeline), else today's name. */
  label: string;
  /** New for every match, so the rows are drawn again and the slide replays after moving between matches. */
  rowKey: string;
  /** 0-based place before and after the match, for sliding the row. */
  rankBefore: number;
  rankAfter: number;
  movement: 'up' | 'down' | null;
  /** ▲ or ▼ when the team changed place, else empty. */
  movementIcon: string;
  /** One of the two teams in this match. */
  isPlaying: boolean;
  before: DayTableCells;
  after: DayTableCells;
}

/**
 * The league table of the match's day just before this match and right after it, one row per team that plays
 * that day (a team that hasn't played yet sits at 0). Empty for a single game.
 * Rows come in a fixed team order; ranks say where each one goes.
 */
export function buildDayTable(finishedMatches: MatchRecord[], match: MatchRecord, currentAliases: Record<string, string>): DayTableRow[] {
  if (match.mode !== 'league' || !match.createdAt?.seconds) return [];
  const day = matchDay(match);
  const ordered = finishedMatches
    .filter(dayMatch => dayMatch.mode === 'league' && dayMatch.createdAt?.seconds && matchDay(dayMatch) === day)
    .sort((first, second) => first.createdAt.seconds - second.createdAt.seconds);
  const matchIndex = ordered.findIndex(dayMatch => dayMatch.id === match.id);
  if (matchIndex === -1) return [];

  const dayTeamKeys = new Set<string>();
  for (const dayMatch of ordered) {
    if (dayMatch.winner) dayTeamKeys.add(dayMatch.winner);
    if (dayMatch.loser) dayTeamKeys.add(dayMatch.loser);
  }
  const before = tableWithAllTeams(computeStandings(ordered.slice(0, matchIndex)), dayTeamKeys);
  const after = tableWithAllTeams(computeStandings(ordered.slice(0, matchIndex + 1)), dayTeamKeys);
  const playingTeams = new Set([match.winner, match.loser]);
  const aliases = dayAliases(ordered, match);

  return [...dayTeamKeys].sort().map(teamKey => {
    const rankBefore = before.findIndex(row => row.teamKey === teamKey);
    const rankAfter = after.findIndex(row => row.teamKey === teamKey);
    const movement = rankAfter < rankBefore ? 'up' : rankAfter > rankBefore ? 'down' : null;
    return {
      teamKey,
      // The table is narrow: just the name, the letter only for a team without one.
      label: (aliases.get(teamKey) ?? currentAliases[teamKey])?.trim() || defaultTeamLetter(teamKey),
      rowKey: `${match.id}-${teamKey}`,
      rankBefore,
      rankAfter,
      movement,
      movementIcon: movement === 'up' ? '▲' : movement === 'down' ? '▼' : '',
      isPlaying: playingTeams.has(teamKey),
      before: tableCells(before[rankBefore], rankBefore),
      after: tableCells(after[rankAfter], rankAfter),
    };
  });
}

function matchDay(match: MatchRecord): string {
  return formatDateToString(new Date(match.createdAt.seconds * 1000));
}

// Team names as they were that day: from the day's matches, this match's own names winning.
function dayAliases(dayMatches: MatchRecord[], match: MatchRecord): Map<string, string> {
  const aliases = new Map<string, string>();
  for (const dayMatch of [...dayMatches, match]) {
    for (const [teamKey, alias] of Object.entries(dayMatch.teamAliasSnapshot ?? {})) {
      if (alias) aliases.set(teamKey, alias);
    }
  }
  return aliases;
}

// Adds a 0 row for each team of the day that hasn't played yet, in table order.
function tableWithAllTeams(rows: StandingsRow[], dayTeamKeys: Set<string>): StandingsRow[] {
  const listed = new Set(rows.map(row => row.teamKey));
  const missing = [...dayTeamKeys].filter(teamKey => !listed.has(teamKey)).map(teamKey => ({
    teamKey, played: 0, won: 0, drawn: 0, lost: 0, goalsFor: 0, goalsAgainst: 0, goalDiff: 0, points: 0,
  }));
  return [...rows, ...missing].sort(compareStandingsRows);
}

function tableCells(row: StandingsRow, rank: number): DayTableCells {
  return {
    position: rank + 1,
    played: row.played,
    record: `${row.won}-${row.drawn}-${row.lost}`,
    goalDiff: row.goalDiff > 0 ? `+${row.goalDiff}` : `${row.goalDiff}`,
    points: row.points,
  };
}
