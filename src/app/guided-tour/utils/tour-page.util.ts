export type TourPage = 'statistics' | 'matches' | 'teams' | 'fantasy' | 'game' | 'create-draft-session';

/** Pages whose inner tabs share one tour. */
const PAGES_WITH_TABS: string[] = ['statistics', 'matches', 'fantasy'];
const SINGLE_PAGES: string[] = ['teams', 'game', 'create-draft-session'];

/** The page with a tour that a /home/<groupId>/... URL opens, or null when that page has none. */
export function tourPageFromUrl(url: string): TourPage | null {
  const [, home, , page, innerPage] = url.split('?')[0].split('/');
  if (home !== 'home' || !page) return null;
  const hasTour = PAGES_WITH_TABS.includes(page) || (SINGLE_PAGES.includes(page) && !innerPage);
  return hasTour ? page as TourPage : null;
}
