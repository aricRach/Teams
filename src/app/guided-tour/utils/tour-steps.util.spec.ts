import {stepsForPage, TOUR_STEPS} from './tour-steps.util';

describe('stepsForPage', () => {
  const stepIds = (...args: Parameters<typeof stepsForPage>) => stepsForPage(...args).map(step => step.id);

  it('gives viewers only the tips for everyone', () => {
    expect(stepIds('fantasy', false, false)).toEqual(['fantasy-points', 'fantasy-leaderboard']);
  });

  it('adds the member tips for members', () => {
    expect(stepIds('fantasy', true, false)).toEqual(['fantasy-draft', 'fantasy-points', 'fantasy-leaderboard']);
  });

  it('adds the admin tips for admins', () => {
    expect(stepIds('matches', true, true)).toEqual(['matches-timeline', 'matches-league', 'matches-manage-events']);
  });

  it('has a unique id for every tip', () => {
    expect(new Set(TOUR_STEPS.map(step => step.id)).size).toBe(TOUR_STEPS.length);
  });
});
