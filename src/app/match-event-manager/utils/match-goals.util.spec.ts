import { MatchEventRecord, MatchRecord } from '../models/match-event.model';
import { buildMatchGoals, goalsAsEvents } from './match-goals.util';
import { winningGoalPlayerId } from '../../statistics/utils/winning-goal.util';

function ev(partial: Partial<MatchEventRecord>): MatchEventRecord {
  return { type: 'player_goal', source: 'manual', createdBy: 'tester', ...partial } as MatchEventRecord;
}

const savedAt = (seconds: number) => ({ seconds, nanoseconds: 0 });

describe('buildMatchGoals', () => {
  it('keeps only goals and own goals that were not deleted', () => {
    const goals = buildMatchGoals([
      ev({ type: 'match_started' }),
      ev({ type: 'player_goal', playerId: 'a', teamKey: 'team1', minute: 3, payload: { timerMs: 180_000 } }),
      ev({ type: 'own_goal', playerId: 'b', teamKey: 'team2', minute: 5 }),
      ev({ type: 'player_goal', playerId: 'c', teamKey: 'team1', deletedAt: savedAt(1) }),
      ev({ type: 'team_result', payload: { winner: 'team1' } }),
    ]);
    expect(goals).toEqual([
      { type: 'player_goal', playerId: 'a', teamKey: 'team1', minute: 3, timerMs: 180_000 },
      { type: 'own_goal', playerId: 'b', teamKey: 'team2', minute: 5 },
    ]);
  });

  it('leaves empty fields out, as Firestore rejects undefined', () => {
    const [goal] = buildMatchGoals([ev({ type: 'player_goal', teamKey: 'team1' })]);
    expect(Object.keys(goal)).toEqual(['type', 'teamKey']);
  });

  it('orders goals by when they were saved, unsaved ones last', () => {
    const goals = buildMatchGoals([
      ev({ playerId: 'new' }),
      ev({ playerId: 'second', createdAt: savedAt(20) }),
      ev({ playerId: 'first', createdAt: savedAt(10) }),
    ]);
    expect(goals.map(goal => goal.playerId)).toEqual(['first', 'second', 'new']);
  });
});

describe('goalsAsEvents', () => {
  it('gives the same winning goal as the original events', () => {
    const match = { status: 'completed', winner: 'team1', loser: 'team2', wonTeamScore: 2, loseTeamScore: 1, createdBy: '' } as MatchRecord;
    const events = [
      ev({ playerId: 'a', teamKey: 'team1', payload: { timerMs: 60_000 }, createdAt: savedAt(1) }),
      ev({ playerId: 'b', teamKey: 'team2', payload: { timerMs: 120_000 }, createdAt: savedAt(2) }),
      ev({ playerId: 'c', teamKey: 'team1', payload: { timerMs: 30_000 }, createdAt: savedAt(3) }),
    ];
    expect(winningGoalPlayerId(match, goalsAsEvents(buildMatchGoals(events)))).toBe(winningGoalPlayerId(match, events));
    expect(winningGoalPlayerId(match, goalsAsEvents(buildMatchGoals(events)))).toBe('a');
  });
});
