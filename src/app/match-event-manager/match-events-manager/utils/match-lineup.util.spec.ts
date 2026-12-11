import { MatchRecord } from '../../models/match-event.model';
import { latestLineupsOfDay } from './match-lineup.util';

function match(winner: string, winnerPlayerIds: string[], loser: string, loserPlayerIds: string[]): MatchRecord {
  return { status: 'completed', createdBy: 'test', winner, winnerPlayerIds, loser, loserPlayerIds, goals: [] };
}

describe('latestLineupsOfDay', () => {
  it('takes each team from its newest match', () => {
    const dayMatches = [match('A', ['p1'], 'C', ['p3']), match('A', ['p0'], 'B', ['p2'])];
    expect(latestLineupsOfDay(dayMatches)).toEqual({ A: ['p1'], C: ['p3'], B: ['p2'] });
  });

  it('keeps a player who moved teams only in the team of their newest match', () => {
    const dayMatches = [match('A', ['x', 'p1'], 'C', ['p3']), match('A', ['p1'], 'B', ['x', 'p2'])];
    expect(latestLineupsOfDay(dayMatches)).toEqual({ A: ['x', 'p1'], C: ['p3'], B: ['p2'] });
  });
});
