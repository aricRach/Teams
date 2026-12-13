import { MatchGoal } from '../models/match-event.model';
import { PanelScorer } from '../../game/shared/game-slot-panel.component';
import { displayMinute } from './timer-display';
import { sortGoalsByTime } from './goal-time.util';

/** A match's goals as the score panel lists them, in match order, with the scorer's current name. */
export function buildPanelScorers(goals: MatchGoal[], nameOf: (playerId: string) => string): PanelScorer[] {
  return sortGoalsByTime(goals).map(goal => ({
    name: nameOf(goal.playerId),
    minute: displayMinute(goal.timerMs),
    teamKey: goal.teamKey,
    isOwnGoal: goal.type === 'own_goal',
    goal,
  }));
}
