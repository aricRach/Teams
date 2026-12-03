import { MatchEventRecord } from '../../models/match-event.model';
import { goalsMatchResult, scoreText } from './goal-result.util';

function goal(teamKey: string): MatchEventRecord {
  return { type: 'player_goal', teamKey, source: 'manual', createdBy: 'test' };
}

describe('goalsMatchResult', () => {
  it('needs the winner ahead in a decided game', () => {
    expect(goalsMatchResult(['A', 'B'], [goal('A'), goal('B'), goal('A')], 'decided')).toBeTrue();
    expect(goalsMatchResult(['A', 'B'], [goal('B')], 'decided')).toBeFalse();
    expect(goalsMatchResult(['A', 'B'], [], 'decided')).toBeFalse();
  });

  it('needs level goals in a draw, 0-0 included', () => {
    expect(goalsMatchResult(['A', 'B'], [], 'draw')).toBeTrue();
    expect(goalsMatchResult(['A', 'B'], [goal('A')], 'draw')).toBeFalse();
  });

  it('rejects a goal for a team not in the game', () => {
    expect(goalsMatchResult(['A', 'B'], [goal('A'), goal('C')], 'decided')).toBeFalse();
  });
});

describe('scoreText', () => {
  it('shows the first team first', () => {
    expect(scoreText(['A', 'B'], [goal('B'), goal('A'), goal('B')], teamKey => `Team ${teamKey}`)).toBe('Team A 1 – 2 Team B');
  });
});
