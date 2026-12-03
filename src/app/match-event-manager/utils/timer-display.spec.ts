import { GOAL_TIME_PATTERN, parseGoalTimeToMs } from './timer-display';

describe('goal time', () => {
  it('reads the minute, MM:SS or nothing as the clock', () => {
    expect(parseGoalTimeToMs('12')).toBe(12 * 60_000);
    expect(parseGoalTimeToMs('12:45')).toBe((12 * 60 + 45) * 1000);
    expect(parseGoalTimeToMs('')).toBe(0);
  });

  it('rejects other formats', () => {
    for (const value of ['12:7', '12:60', 'abc', '1:2:3', '1234']) {
      expect(GOAL_TIME_PATTERN.test(value)).withContext(value).toBeFalse();
    }
  });
});
