import {MatchEventRecord} from '../../models/match-event.model';
import {isScoringEvent} from '../../utils/scoring.util';
import {toDisplayMinute} from '../../utils/timer-display';

export interface GoalLine {
  name: string;
  /** " 12'" when the minute was recorded, otherwise empty. */
  minuteLabel: string;
  isOwnGoal: boolean;
}

/**
 * The goals of a match in order, one list per team (same order as teamKeys).
 * An own goal goes in the list of the team it counted for.
 */
export function buildGoalColumns(events: MatchEventRecord[], teamKeys: string[]): GoalLine[][] {
  const columns = new Map<string, GoalLine[]>(teamKeys.map(teamKey => [teamKey, []]));
  const goals = events
    .filter(event => isScoringEvent(event))
    // Goals with no minute (added by hand afterwards) go last.
    .sort((first, second) => (first.minute ?? Infinity) - (second.minute ?? Infinity));
  for (const goal of goals) {
    columns.get(goal.teamKey ?? '')?.push({
      name: goal.playerNameSnapshot ?? 'Goal',
      minuteLabel: minuteLabel(toDisplayMinute(goal.minute)),
      isOwnGoal: goal.type === 'own_goal',
    });
  }
  return teamKeys.map(teamKey => columns.get(teamKey) ?? []);
}

function minuteLabel(minute: number | null): string {
  return minute === null ? '' : ` ${minute}'`;
}
