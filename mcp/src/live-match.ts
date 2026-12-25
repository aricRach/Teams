import type { MatchGoal, MatchRecord } from '../../src/app/match-event-manager/models/match-event.model';
import type { MatchLineups } from '../../src/app/match-event-manager/match-events-manager/utils/match-lineup.util';
import { toIsraelDateKey } from './date-key';
import type { GroupMatch, PlayerSummary } from './firestore';
import { buildMatchResult, resolveGoals, resolveTeams, type GoalInput, type TeamInput } from './match-input';

/**
 * The lineups of a match Claude started. The app takes lineups from its team board when it ends a game;
 * Claude has no board, so they wait on the live match and are removed when it ends.
 */
export const LIVE_LINEUPS_FIELD = 'liveLineups';

/** A live match as stored, with the lineups Claude saved on it. */
export type LiveMatch = GroupMatch & { [LIVE_LINEUPS_FIELD]?: MatchLineups };

/** The game page has two slots: one game, or two parallel league games. */
const SLOTS = [1, 2];

/** The group's matches still live today (Israel time): the ones the app would offer to resume. */
export function liveMatchesToday(matches: GroupMatch[], now: Date): GroupMatch[] {
  const today = toIsraelDateKey(now);
  return matches.filter(match => match.status === 'live' && match.startedAt?.seconds
    && toIsraelDateKey(new Date(match.startedAt.seconds * 1000)) === today);
}

/**
 * A live match like the app's start: status live, its teams, slot and mode, and no goals yet.
 * One game at a time, or up to two league games of the same session.
 */
export function buildLiveMatch(
  teams: TeamInput[], mode: 'single' | 'league', matches: GroupMatch[], players: PlayerSummary[],
  aliases: Record<string, string>, createdBy: string, now: Date,
): Omit<MatchRecord, 'id'> & { [LIVE_LINEUPS_FIELD]: MatchLineups } {
  const { teamKeys, lineups } = resolveTeams(teams, players, aliases);
  buildMatchResult(teamKeys, lineups, [], players, aliases); // the app's lineup check: no one on both teams, no empty team

  const running = liveMatchesToday(matches, now);
  const otherMode = running.find(match => (match.mode ?? 'single') !== mode || mode === 'single');
  if (otherMode) throw new Error(`A game is already live (matchId ${otherMode.id}). End it first with end_match.`);
  const slot = SLOTS.find(candidate => !running.some(match => match.slot === candidate));
  if (!slot) throw new Error('Two league games are already live. End one first.');
  const busyTeam = teamKeys.find(teamKey => running.some(match => match.teamKeys?.includes(teamKey)));
  if (busyTeam) throw new Error('One of these teams is already playing in a live game.');

  const sessionId = mode === 'league' ? running.find(match => match.sessionId)?.sessionId ?? crypto.randomUUID() : undefined;
  return {
    status: 'live',
    startedAt: now,
    createdBy,
    teamAliasSnapshot: { ...aliases },
    mode,
    slot,
    teamKeys,
    goals: [],
    ...(sessionId ? { sessionId } : {}),
    [LIVE_LINEUPS_FIELD]: lineups,
  };
}

/** The lineups of a live match: the ones Claude saved, or, for a game started in the app, the ones given now. */
function lineupsOf(match: LiveMatch, teams: TeamInput[] | undefined, players: PlayerSummary[], aliases: Record<string, string>) {
  if (teams) return resolveTeams(teams, players, aliases);
  const saved = match[LIVE_LINEUPS_FIELD];
  if (!saved || match.teamKeys?.length !== 2) {
    throw new Error('This game was started in the app, so Claude does not know who is playing. Give both teams with their players.');
  }
  return { teamKeys: [match.teamKeys[0], match.teamKeys[1]] as [string, string], lineups: saved };
}

export function requireLive(match: GroupMatch): LiveMatch {
  if (match.status !== 'live') throw new Error(`This match is ${match.status}, not live.`);
  return match;
}

/** A goal now: at the game clock (time since kickoff, no pauses), or at the minute the user gave. */
export function buildLiveGoal(match: LiveMatch, goal: GoalInput, players: PlayerSummary[], now: Date): MatchGoal {
  const aliases = match.teamAliasSnapshot ?? {};
  const { teamKeys, lineups } = lineupsOf(match, undefined, players, aliases);
  const elapsedMs = Math.max(0, now.getTime() - match.startedAt.seconds * 1000);
  const [resolved] = resolveGoals([{ ...goal, minute: goal.minute ?? Math.floor(elapsedMs / 60_000) + 1 }], teamKeys, lineups, players);
  return { ...resolved, timerMs: goal.minute ? resolved.timerMs : elapsedMs, recordedAt: now.getTime() };
}

/** The live match's end, like pressing End: result and score from its goals, lineups saved. */
export function buildEndPatch(
  match: LiveMatch, teams: TeamInput[] | undefined, players: PlayerSummary[], now: Date,
): Partial<MatchRecord> {
  const aliases = match.teamAliasSnapshot ?? {};
  const { teamKeys, lineups } = lineupsOf(match, teams, players, aliases);
  const result = buildMatchResult(teamKeys, lineups, match.goals, players, aliases);
  const [winner, loser] = result.teamKeys;
  return {
    status: 'completed',
    winner,
    loser,
    wonTeamScore: result.goals.filter(goal => goal.teamKey === winner).length,
    loseTeamScore: result.goals.filter(goal => goal.teamKey === loser).length,
    winnerPlayerIds: result.lineups[winner],
    loserPlayerIds: result.lineups[loser],
    gameStatus: result.gameStatus,
    endedAt: now,
  };
}

/** Like the app's Reset during a game: abandoned, goals cleared. */
export function buildAbandonPatch(now: Date): Partial<MatchRecord> {
  return { status: 'abandoned', goals: [], endedAt: now };
}

/** Replaces a live match's goals (a wrong scorer, a goal that didn't count), like the app's live goal edit. */
export function buildLiveGoalsPatch(match: LiveMatch, goals: GoalInput[], players: PlayerSummary[]): Partial<MatchRecord> {
  const { teamKeys, lineups } = lineupsOf(match, undefined, players, match.teamAliasSnapshot ?? {});
  return { goals: resolveGoals(goals, teamKeys, lineups, players) };
}
