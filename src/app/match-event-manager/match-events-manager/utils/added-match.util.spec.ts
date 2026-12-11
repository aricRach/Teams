import { MatchRecord } from '../../models/match-event.model';
import { daySettings } from './added-match.util';

function match(date: Date, extra: Partial<MatchRecord> = {}): MatchRecord {
  return { status: 'completed', createdBy: 'test', createdAt: { seconds: date.getTime() / 1000 }, goals: [], ...extra };
}

describe('daySettings', () => {
  it('plays the added game a minute after the day\'s last match, in the day\'s league session', () => {
    const day = daySettings([
      match(new Date(2026, 10, 28, 21, 0), { mode: 'league', sessionId: 's1', teamAliasSnapshot: { team1: 'Reds' } }),
      match(new Date(2026, 10, 28, 20, 0)),
    ], {});
    expect(day.playedAt).toEqual(new Date(2026, 10, 28, 21, 1));
    expect(day.mode).toBe('league');
    expect(day.sessionId).toBe('s1');
    expect(day.teamAliasSnapshot).toEqual({ team1: 'Reds' });
  });

  it('stays on the same day', () => {
    const day = daySettings([match(new Date(2026, 10, 28, 23, 59, 30))], { team1: 'Blues' });
    expect(day.playedAt).toEqual(new Date(2026, 10, 28, 23, 59, 59));
    expect(day.mode).toBe('single');
    expect(day.teamAliasSnapshot).toEqual({ team1: 'Blues' });
  });
});
