import {MatchEventRecord, MatchRecord} from '../../models/match-event.model';
import {isScoringEvent} from '../../utils/scoring.util';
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
 * A player no longer in the group keeps the name saved on their goal event, or shows as "Unknown".
 */
export function buildMatchLineups(
  match: MatchRecord,
  teamKeys: string[],
  events: MatchEventRecord[],
  playersById: Map<string, KnownPlayer>,
): Record<string, LineupPlayer[]> {
  const goals = new Map<string, number>();
  const ownGoals = new Map<string, number>();
  const snapshotNames = new Map<string, string>();
  for (const event of events) {
    if (!isScoringEvent(event) || !event.playerId) continue;
    const counts = event.type === 'own_goal' ? ownGoals : goals;
    counts.set(event.playerId, (counts.get(event.playerId) ?? 0) + 1);
    if (event.playerNameSnapshot) snapshotNames.set(event.playerId, event.playerNameSnapshot);
  }

  const lineups = savedLineups(match);
  return Object.fromEntries(teamKeys.map(teamKey => [teamKey, (lineups[teamKey] ?? []).map(playerId => {
    const player = playersById.get(playerId);
    return {
      id: playerId,
      name: player?.name ?? snapshotNames.get(playerId) ?? 'Unknown',
      photoUrl: player?.photoUrl,
      isGuest: !!player?.isGuest,
      goals: goals.get(playerId) ?? 0,
      ownGoals: ownGoals.get(playerId) ?? 0,
    };
  })]));
}
