import {readSeenStepIds, saveSeenStepIds} from './seen-steps.util';

describe('seen steps', () => {
  beforeEach(() => localStorage.removeItem('guidedTourSeenSteps'));
  afterEach(() => localStorage.removeItem('guidedTourSeenSteps'));

  it('starts empty and keeps what was saved', () => {
    expect(readSeenStepIds().size).toBe(0);
    saveSeenStepIds(new Set(['main-menu', 'teams-view']));
    expect([...readSeenStepIds()]).toEqual(['main-menu', 'teams-view']);
  });

  it('treats broken storage as nothing seen', () => {
    localStorage.setItem('guidedTourSeenSteps', '{broken');
    expect(readSeenStepIds().size).toBe(0);
  });
});
