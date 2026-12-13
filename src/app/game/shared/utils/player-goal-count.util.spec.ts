import { MatchGoal } from '../../../match-event-manager/models/match-event.model';
import { countPlayerGoals } from './player-goal-count.util';

describe('countPlayerGoals', () => {
  it('counts goals per scorer and skips own goals', () => {
    const goals: MatchGoal[] = [
      { type: 'player_goal', playerId: 'dan', teamKey: 'team1', timerMs: 1 },
      { type: 'player_goal', playerId: 'dan', teamKey: 'team1', timerMs: 2 },
      { type: 'own_goal', playerId: 'eli', teamKey: 'team1', timerMs: 3 },
    ];
    expect(countPlayerGoals(goals)).toEqual(new Map([['dan', 2]]));
  });
});
