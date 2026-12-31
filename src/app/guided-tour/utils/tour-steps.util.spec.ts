import {stepsForPage, TOUR_STEPS} from './tour-steps.util';

describe('stepsForPage', () => {
  const stepIds = (...args: Parameters<typeof stepsForPage>) => stepsForPage(...args).map(step => step.id);

  it('gives viewers only the tips for everyone, after the main menu tip', () => {
    expect(stepIds('fantasy', false, false)).toEqual(['main-menu', 'fantasy-points', 'fantasy-leaderboard']);
  });

  it('adds the member tips for members', () => {
    expect(stepIds('fantasy', true, false)).toEqual(['main-menu', 'fantasy-draft', 'fantasy-points', 'fantasy-leaderboard']);
  });

  it('adds the admin tips for admins', () => {
    expect(stepIds('matches', true, true)).toEqual(['main-menu', 'matches-timeline', 'matches-league', 'matches-manage-events']);
  });

  it('has a unique id for every tip', () => {
    expect(new Set(TOUR_STEPS.map(step => step.id)).size).toBe(TOUR_STEPS.length);
  });
});
