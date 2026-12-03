import { MatchEventRecord } from '../../models/match-event.model';
import { timerMsAfterSameTimeGoals } from './goal-order.util';

function goalAt(timerMs: number): MatchEventRecord {
  return { type: 'player_goal', source: 'manual', createdBy: 'test', payload: { timerMs } };
}

describe('timerMsAfterSameTimeGoals', () => {
  it('keeps a free time', () => {
    expect(timerMsAfterSameTimeGoals(60_000, [goalAt(0)])).toBe(60_000);
  });

  it('places a goal after the goals already at that time', () => {
    expect(timerMsAfterSameTimeGoals(0, [goalAt(0), goalAt(1)])).toBe(2);
  });
});
