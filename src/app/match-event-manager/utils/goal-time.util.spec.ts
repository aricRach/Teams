import { MatchGoal } from '../models/match-event.model';
import { sortGoalsByTime } from './goal-time.util';

function goal(playerId: string, time: Partial<MatchGoal>): MatchGoal {
  return { type: 'player_goal', playerId, ...time };
}

describe('sortGoalsByTime', () => {
  it('orders goals by timer time, else by minute', () => {
    const goals = [goal('late', { timerMs: 300_000 }), goal('early', { minute: 1 }), goal('middle', { timerMs: 120_000 })];
    expect(sortGoalsByTime(goals).map(sorted => sorted.playerId)).toEqual(['early', 'middle', 'late']);
  });

  it('keeps the list order for goals at the same time, and does not change the list', () => {
    const goals = [goal('first', { timerMs: 0 }), goal('second', { timerMs: 0 })];
    expect(sortGoalsByTime(goals).map(sorted => sorted.playerId)).toEqual(['first', 'second']);
    expect(sortGoalsByTime(goals)).not.toBe(goals);
  });
});
