import { MatchGoal } from '../models/match-event.model';
import { sortGoalsByTime } from './goal-time.util';

function goal(playerId: string, timerMs: number): MatchGoal {
  return { type: 'player_goal', playerId, teamKey: 'A', timerMs };
}

describe('sortGoalsByTime', () => {
  it('orders goals by timer time', () => {
    const goals = [goal('late', 300_000), goal('early', 60_000), goal('middle', 120_000)];
    expect(sortGoalsByTime(goals).map(sorted => sorted.playerId)).toEqual(['early', 'middle', 'late']);
  });

  it('keeps the list order for goals at the same time, and does not change the list', () => {
    const goals = [goal('first', 0), goal('second', 0)];
    expect(sortGoalsByTime(goals).map(sorted => sorted.playerId)).toEqual(['first', 'second']);
    expect(sortGoalsByTime(goals)).not.toBe(goals);
  });
});
