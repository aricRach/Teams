import { MatchGoal } from '../models/match-event.model';
import { computeGoalTally } from './scoring.util';

function goal(partial: Partial<MatchGoal>): MatchGoal {
  return { type: 'player_goal', playerId: 'p1', teamKey: 'teamA', timerMs: 0, ...partial };
}

describe('computeGoalTally', () => {
  it('counts goals per teamKey', () => {
    const goals = [
      goal({ teamKey: 'teamA' }),
      goal({ teamKey: 'teamA' }),
      goal({ teamKey: 'teamB' }),
    ];
    expect(computeGoalTally(goals)).toEqual({ teamA: 2, teamB: 1 });
  });

  it('adds an own goal to the team it counts for (its teamKey), not the conceding team', () => {
    const goals = [
      goal({ teamKey: 'teamA' }),
      goal({ type: 'own_goal', teamKey: 'teamB', playerId: 'a1' }),
    ];
    expect(computeGoalTally(goals, ['teamA', 'teamB'])).toEqual({ teamA: 1, teamB: 1 });
  });

  it('starts every given team at 0', () => {
    expect(computeGoalTally([], ['teamA', 'teamB'])).toEqual({ teamA: 0, teamB: 0 });
  });

  it('leaves out goals whose teamKey is not one of the given teams', () => {
    const goals = [
      goal({ teamKey: 'teamA' }),
      goal({ teamKey: 'teamC' }),
    ];
    expect(computeGoalTally(goals, ['teamA', 'teamB'])).toEqual({ teamA: 1, teamB: 0 });
  });
});
