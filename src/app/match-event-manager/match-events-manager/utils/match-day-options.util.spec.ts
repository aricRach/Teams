import { MatchRecord } from '../../models/match-event.model';
import { buildMatchDayOptions, matchesOnDay } from './match-day-options.util';

function match(id: string, date?: Date): MatchRecord {
  return { id, status: 'completed', createdBy: 'test', createdAt: date ? { seconds: date.getTime() / 1000 } : undefined, goals: [] };
}

describe('match day options', () => {
  const matches = [
    match('a', new Date(2026, 10, 28, 21, 0)),
    match('b', new Date(2026, 10, 28, 20, 0)),
    match('c', new Date(2026, 10, 21, 20, 0)),
    match('d'),
  ];

  it('lists each day once, newest first, with undated matches last', () => {
    expect(buildMatchDayOptions(matches)).toEqual([
      { dayKey: '28-11-2026', label: '28/11/2026 (2 matches)' },
      { dayKey: '21-11-2026', label: '21/11/2026 (1 match)' },
      { dayKey: '', label: 'No date (1 match)' },
    ]);
  });

  it('keeps the matches of one day', () => {
    expect(matchesOnDay(matches, '28-11-2026').map(m => m.id)).toEqual(['a', 'b']);
  });
});
