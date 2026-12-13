import { MatchGoal } from '../../../match-event-manager/models/match-event.model';
import { scorerTeamKey, withoutGoal, withScorer } from './live-goal-edit.util';

describe('live goal edit utils', () => {
  const first: MatchGoal = { type: 'player_goal', playerId: 'dan', teamKey: 'team1', timerMs: 60_000, recordedAt: 1 };
  const second: MatchGoal = { type: 'player_goal', playerId: 'dan', teamKey: 'team1', timerMs: 60_000, recordedAt: 2 };
  const ownGoal: MatchGoal = { type: 'own_goal', playerId: 'eli', teamKey: 'team1', timerMs: 90_000, recordedAt: 3 };

  it('removes only the given goal', () => {
    expect(withoutGoal([first, second, ownGoal], second)).toEqual([first, ownGoal]);
  });

  it('returns null when the goal is no longer there', () => {
    expect(withoutGoal([first], ownGoal)).toBeNull();
    expect(withScorer([first], ownGoal, 'avi')).toBeNull();
  });

  it('changes the scorer and keeps the rest of the goal', () => {
    expect(withScorer([first, second], first, 'avi')).toEqual([{ ...first, playerId: 'avi' }, second]);
  });

  it('picks scorers from the scoring team, or from the conceding team for an own goal', () => {
    expect(scorerTeamKey(first, ['team1', 'team2'])).toBe('team1');
    expect(scorerTeamKey(ownGoal, ['team1', 'team2'])).toBe('team2');
  });
});
