import {FantasyPick} from '../services/fantasy-api.service';
import {Statistics} from '../../players/models/player.model';

export const GOAL_POINTS = 3;
/** Bonus on top of GOAL_POINTS for the goal that put the winning team ahead for good. */
export const DECISIVE_GOAL_POINTS = 2;
export const WIN_POINTS = 2;
export const CLEAN_SHEET_POINTS = 1;
export const CAPTAIN_MULTIPLIER = 2;

export interface ScoringContext {
  /** Only the first `numberOfPicks` picks count; undefined counts them all. */
  numberOfPicks: number | undefined;
  /** playerId -> date -> that day's stats. */
  statsMap: Map<string, Map<string, Statistics>>;
  playerNames: Map<string, string>;
}

/** One picked player's points for one day. */
export interface PickScore {
  playerId: string;
  playerName: string;
  isCaptain: boolean;
  played: boolean;
  goals: number;
  decisiveGoals: number;
  wins: number;
  cleanSheets: number;
  /** Points before the captain bonus. */
  basePoints: number;
  /** Points that counted for the manager (captain bonus included). */
  points: number;
}

/** Scores a manager's picks for one day: highest points first, players who didn't play last. */
export function scorePicks(pick: FantasyPick, date: string, context: ScoringContext): PickScore[] {
  return pick.playerIds.slice(0, context.numberOfPicks).map((playerId) => {
    const stats = context.statsMap.get(playerId)?.get(date);
    const played = !!stats && stats.games > 0;
    const goals = played ? stats.goals ?? 0 : 0;
    const decisiveGoals = played ? stats.winningGoals ?? 0 : 0;
    const wins = played ? stats.wins ?? 0 : 0;
    const cleanSheets = played ? stats.cleanSheets ?? 0 : 0;
    const isCaptain = playerId === pick.captain;
    const basePoints = goals * GOAL_POINTS + decisiveGoals * DECISIVE_GOAL_POINTS
      + wins * WIN_POINTS + cleanSheets * CLEAN_SHEET_POINTS;
    return {
      playerId,
      playerName: context.playerNames.get(playerId) ?? 'Unknown player',
      isCaptain,
      played,
      goals,
      decisiveGoals,
      wins,
      cleanSheets,
      basePoints,
      points: isCaptain ? basePoints * CAPTAIN_MULTIPLIER : basePoints,
    };
  }).sort((score1, score2) => Number(score2.played) - Number(score1.played) || score2.points - score1.points);
}

export function totalPoints(scores: PickScore[]): number {
  return scores.reduce((sum, score) => sum + score.points, 0);
}
