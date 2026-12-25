import { MatchGoal, MatchRecord } from '../../match-event-manager/models/match-event.model';
import { buildStatsMap, datesWithActivity } from './stats-map.util';

function goal(playerId: string, teamKey: string, timerMs: number, type: MatchGoal['type'] = 'player_goal'): MatchGoal {
  return { type, playerId, teamKey, timerMs };
}

/** A 2-1 win for A (a1, a2) over B (b1), on the given day. */
function match(isoDate: string, overrides: Partial<MatchRecord> = {}): MatchRecord {
  return {
    status: 'completed', gameStatus: 'decided', winner: 'A', loser: 'B', wonTeamScore: 2, loseTeamScore: 1,
    winnerPlayerIds: ['a1', 'a2'], loserPlayerIds: ['b1'], createdBy: '',
    createdAt: { seconds: Date.parse(isoDate) / 1000 },
    goals: [goal('a1', 'A', 60_000), goal('b1', 'B', 120_000), goal('a1', 'A', 300_000)],
    ...overrides,
  };
}

const dayKey = (date: Date) => `${date.getUTCDate()}-${date.getUTCMonth() + 1}-${date.getUTCFullYear()}`;

describe('buildStatsMap', () => {
  it('counts goals, results, conceded and the winning goal per player and day', () => {
    const statsMap = buildStatsMap([match('2026-12-20T18:00:00Z')], dayKey);
    expect(statsMap.get('a1')?.get('20-12-2026')).toEqual(jasmine.objectContaining({ goals: 2, wins: 1, games: 1, goalsConceded: 1, winningGoals: 1 }));
    expect(statsMap.get('b1')?.get('20-12-2026')).toEqual(jasmine.objectContaining({ goals: 1, loses: 1, games: 1, goalsConceded: 2, cleanSheets: 0 }));
  });

  it('counts a draw for both sides and an own goal for the conceding player', () => {
    const draw = match('2026-12-20T18:00:00Z', {
      gameStatus: 'draw', wonTeamScore: 1, loseTeamScore: 1,
      goals: [goal('a1', 'A', 0), goal('a2', 'B', 1, 'own_goal')],
    });
    const statsMap = buildStatsMap([draw], dayKey);
    expect(statsMap.get('a2')?.get('20-12-2026')).toEqual(jasmine.objectContaining({ draws: 1, ownGoals: 1, goals: 0 }));
    expect(statsMap.get('b1')?.get('20-12-2026')?.draws).toBe(1);
  });

  it('skips matches that are not completed', () => {
    expect(buildStatsMap([match('2026-12-20T18:00:00Z', { status: 'live' })], dayKey).size).toBe(0);
  });

  it('puts each match on the day toDateKey gives it', () => {
    const statsMap = buildStatsMap([match('2026-12-20T18:00:00Z'), match('2026-12-21T18:00:00Z')], dayKey);
    expect(datesWithActivity(statsMap)).toEqual(['20-12-2026', '21-12-2026']);
  });
});
