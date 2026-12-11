import {MatchRecord} from '../../models/match-event.model';
import {savedLineups} from '../../match-events-manager/utils/match-lineup.util';
import {Player} from '../../../players/models/player.model';

export interface LineupPlayer {
  id: string;
  name: string;
  photoUrl?: string;
  isGuest: boolean;
  goals: number;
  ownGoals: number;
}

export type KnownPlayer = Pick<Player, 'name' | 'photoUrl' | 'isGuest'>;

/**
 * Who played for each team in a match, in lineup order, with their goals and own goals.
 * `playersById` holds active and inactive players, so everyone who played is found.
 */
export function buildMatchLineups(
  match: MatchRecord,
  teamKeys: string[],
  playersById: Map<string, KnownPlayer>,
): Record<string, LineupPlayer[]> {
  const goals = new Map<string, number>();
  const ownGoals = new Map<string, number>();
  for (const goal of match.goals) {
    const counts = goal.type === 'own_goal' ? ownGoals : goals;
    counts.set(goal.playerId, (counts.get(goal.playerId) ?? 0) + 1);
  }

  const lineups = savedLineups(match);
  return Object.fromEntries(teamKeys.map(teamKey => [teamKey, (lineups[teamKey] ?? []).map(playerId => {
    const player = playersById.get(playerId);
    return {
      id: playerId,
      name: player?.name ?? 'Unknown',
      photoUrl: player?.photoUrl,
      isGuest: !!player?.isGuest,
      goals: goals.get(playerId) ?? 0,
      ownGoals: ownGoals.get(playerId) ?? 0,
    };
  })]));
}
