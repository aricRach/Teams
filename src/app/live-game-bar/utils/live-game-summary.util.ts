import { LiveMatch } from '../../match-event-manager/services/match-events-manager.service';
import { formatElapsedMsAsMmSs } from '../../match-event-manager/utils/timer-display';
import { liveMatchElapsedMs } from '../../match-event-manager/utils/live-match-elapsed.util';
import { teamDisplayName } from '../../utils/team-label.util';

export interface LiveGameSummary {
  slot: number;
  /** "G1" / "G2" when two games run at once, empty for a single game. */
  label: string;
  teams: string;
  time: string;
  paused: boolean;
}

/** One line per live game for the live game bar: its teams and the time played, which stops while paused. */
export function buildLiveGameSummaries(
  liveMatchesBySlot: Record<number, LiveMatch>,
  teamAliases: Record<string, string>,
  nowMs: number
): LiveGameSummary[] {
  const slots = Object.keys(liveMatchesBySlot).map(Number).sort((a, b) => a - b);
  return slots.map(slot => {
    const liveMatch = liveMatchesBySlot[slot];
    return {
      slot,
      label: slots.length > 1 ? `G${slot}` : '',
      teams: liveMatch.teamKeys.map(teamKey => teamDisplayName(teamKey, teamAliases[teamKey])).join(' vs '),
      time: formatElapsedMsAsMmSs(liveMatchElapsedMs(liveMatch, nowMs)),
      paused: liveMatch.pausedAtMs !== null,
    };
  });
}
