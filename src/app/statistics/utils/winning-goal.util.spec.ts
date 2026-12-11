import { MatchGoal, MatchRecord } from '../../match-event-manager/models/match-event.model';
import { winningGoalPlayerId } from './winning-goal.util';

function goal(playerId: string, teamKey: string, timerMs: number, type: MatchGoal['type'] = 'player_goal'): MatchGoal {
  return { type, playerId, teamKey, timerMs };
}

function match(goals: MatchGoal[], wonTeamScore: number, loseTeamScore: number): MatchRecord {
  return { status: 'completed', gameStatus: 'decided', winner: 'A', loser: 'B', wonTeamScore, loseTeamScore, createdBy: '', goals };
}

describe('winningGoalPlayerId', () => {
  it("is the winner's goal that put them ahead for good, by time, not by list order", () => {
    // Saved out of order: in time, A 1-0, B 1-1, A 2-1 (c's goal decides it).
    const goals = [goal('c', 'A', 300_000), goal('a', 'A', 60_000), goal('b', 'B', 120_000)];
    expect(winningGoalPlayerId(match(goals, 2, 1))).toBe('c');
  });

  it('is null for an own goal, a draw, or goals that do not match the score', () => {
    expect(winningGoalPlayerId(match([goal('x', 'A', 0, 'own_goal')], 1, 0))).toBeNull();
    expect(winningGoalPlayerId({ ...match([], 0, 0), gameStatus: 'draw' })).toBeNull();
    expect(winningGoalPlayerId(match([goal('a', 'A', 0)], 2, 0))).toBeNull();
  });
});
