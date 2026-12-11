import {MatchGoal} from '../../models/match-event.model';
import {displayMinute} from '../../utils/timer-display';
import {sortGoalsByTime} from '../../utils/goal-time.util';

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
export function buildGoalColumns(goals: MatchGoal[], teamKeys: string[], nameOf: (playerId: string) => string): GoalLine[][] {
  const columns = new Map<string, GoalLine[]>(teamKeys.map(teamKey => [teamKey, []]));
  for (const goal of sortGoalsByTime(goals)) {
    columns.get(goal.teamKey)?.push({
      name: nameOf(goal.playerId),
      minuteLabel: ` ${displayMinute(goal.timerMs)}'`,
      isOwnGoal: goal.type === 'own_goal',
    });
  }
  return teamKeys.map(teamKey => columns.get(teamKey) ?? []);
}
