import {tourPageFromUrl} from './tour-page.util';

describe('tourPageFromUrl', () => {
  it('shares one tour between the tabs of a page', () => {
    expect(tourPageFromUrl('/home/group1/statistics/table')).toBe('statistics');
    expect(tourPageFromUrl('/home/group1/statistics/leaders?range=all')).toBe('statistics');
  });

  it('has no tour on Manage Players or the forms under it', () => {
    expect(tourPageFromUrl('/home/group1/players')).toBeNull();
    expect(tourPageFromUrl('/home/group1/players/register-players')).toBeNull();
  });

  it('has no tour on other pages', () => {
    expect(tourPageFromUrl('/home/group1/manage-group')).toBeNull();
    expect(tourPageFromUrl('/home/group1/match/match1')).toBeNull();
    expect(tourPageFromUrl('/select-group')).toBeNull();
  });
});
