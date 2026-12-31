import {TourPage} from './tour-page.util';

export type TourRole = 'member' | 'admin';

export interface TourStep {
  /** Matches the `data-tour` attribute of the item in the template, and is saved once the tip was seen. */
  id: string;
  /** The page the tip belongs to; 'any' is shown before the first page's tips. */
  page: TourPage | 'any';
  text: string;
  /** Who gets the tip; everyone when left out. Admins are members too. */
  role?: TourRole;
}

export const TOUR_STEPS: TourStep[] = [
  {id: 'main-menu', page: 'any', text: 'Move between Teams, Statistics, Matches and more from here.'},

  {id: 'statistics-overview', page: 'statistics', text: "Everyone's goals, wins and more, for one game day or all of them."},
  {id: 'statistics-team-of-the-week', page: 'statistics', text: 'The best players of the selected game day.'},
  {id: 'statistics-players', page: 'statistics', text: 'Pick a player to see their stats, or add more to compare.'},
  {id: 'statistics-leaders', page: 'statistics', text: 'The top players in each category.'},

  {id: 'matches-timeline', page: 'matches', text: 'All finished matches by day. Tap one for lineups and goals.'},
  {id: 'matches-league', page: 'matches', text: 'The standings for each league day.'},
  {id: 'matches-manage-events', page: 'matches', role: 'admin', text: 'Add a game you missed, or fix a finished one.'},

  {id: 'teams-view', page: 'teams', text: 'See the teams on a pitch or as a list.'},
  {id: 'teams-share', page: 'teams', text: 'Send the teams as an image.'},
  {id: 'teams-balance', page: 'teams', role: 'admin', text: 'Splits the players into even teams for you.'},
  {id: 'teams-name-color', page: 'teams', role: 'admin', text: 'Use the pencil to rename a team, and the color button next to it to pick its color.'},
  {id: 'teams-add-guest', page: 'teams', role: 'admin', text: 'Add a guest player: someone new, or a guest who played before.'},

  {id: 'fantasy-draft', page: 'fantasy', role: 'member', text: 'Pick your players and a captain, who scores double, then save.'},
  {id: 'fantasy-points', page: 'fantasy', text: "See how many points each manager's picks scored."},
  {id: 'fantasy-leaderboard', page: 'fantasy', text: "Who's leading the fantasy game."},
  {id: 'fantasy-manage', page: 'fantasy', role: 'admin', text: 'Open the next draft and choose its settings.'},

  {id: 'game-team-builder', page: 'game', role: 'admin', text: 'Set up the teams here before you start.'},
  {id: 'game-mode', page: 'game', role: 'admin', text: 'Quick for regular games, League to keep a table for the day.'},
  {id: 'game-team-count', page: 'game', role: 'admin', text: 'How many teams are playing today.'},

  {id: 'manage-players', page: 'players', role: 'admin', text: 'Add, edit or bring back players. Some pages ask for the admin code.'},

  {
    id: 'draft-captains', page: 'create-draft-session', role: 'admin',
    text: 'Choose 2 to 4 captains. They will take part in choosing the players for the next game day, and each needs an email to sign in.',
  },
  {id: 'draft-snake', page: 'create-draft-session', role: 'admin', text: "Reverses the pick order every round, so it's fairer."},
];

/** The page's tips this user may get, with the main menu tip first. */
export function stepsForPage(page: TourPage, isMember: boolean, isAdmin: boolean): TourStep[] {
  return TOUR_STEPS.filter(step => (step.page === 'any' || step.page === page) && hasRole(step, isMember, isAdmin));
}

function hasRole(step: TourStep, isMember: boolean, isAdmin: boolean): boolean {
  if (step.role === 'admin') return isAdmin;
  if (step.role === 'member') return isMember;
  return true;
}
