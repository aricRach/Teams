import { Routes } from '@angular/router';
import {GameComponent} from './game/game.component';
import {MainPageComponent} from './main-page/main-page.component';
import {SelectGroupComponent} from './select-group/select-group.component';
import {groupHomeRedirectGuard, lastGroupRedirectGuard, selectedGroupGuard} from './guards/selected-group.guard';
import {SignInComponent} from './user/sign-in/sign-in.component';
import {getUserGroupsResolver} from './resolvers/get-user-groups.resolver';
import {groupAdminGuard} from './guards/group-admin.guard';
import {authRoutesGuard} from './guards/auth-routes.guard';
import {getGroupDraftSessionResolver} from './create-draft-session/resolver/get-group-draft-session.resolver';
import {signInPageGuard} from './guards/sign-in-page.guard';
import {draftMetaResolver} from './fantasy/resolvers/draft-meta.resolver';
import {fantasyAllUsersPicksResolver} from './fantasy/resolvers/fantasy-all-users-picks.resolver';
import {exitFormGuard} from './guards/exit-form.guard';
import {unsavedTeamsGuard} from './team-builder/unsaved-teams.guard';
import {exitFantasyDraftGuard} from './fantasy/guards/exit-fantasy-draft.guard';
import {protectedPageGuard} from './guards/protected-page.guard';
import {inactivePlayersResolver} from './manage-players/resolvers/inactive-players.resolver';
import {getSpecificGroupPlayersResolver} from './resolvers/get-specific-group-players.resolver';
import {superAdminGuard} from './guards/super-admin.guard';
import {groupMemberGuard} from './guards/group-member.guard';
export const routes: Routes = [
  {
    path: '',
    component: SignInComponent,
    canActivate: [signInPageGuard]
  },
  {
    path: 'select-group',
    component: SelectGroupComponent,
    resolve: {
      groups: getUserGroupsResolver
    },
    canActivate: [authRoutesGuard],
  },
  {
    path: 'create-group',
    loadComponent: () => import('./create-group/create-group.component').then(m => m.CreateGroupComponent),
    canActivate: [authRoutesGuard, superAdminGuard]
  },
  {
    // Plain /home -> last used group, or the group picker.
    path: 'home',
    pathMatch: 'full',
    canActivate: [lastGroupRedirectGuard],
    children: [],
  },
  {
    // The group id is always in the URL, so every page link is shareable.
    path: 'home/:groupId',
    component: MainPageComponent,
    canActivate: [selectedGroupGuard],
    children: [
      {
        path: '',
        pathMatch: 'full',
        canActivate: [groupHomeRedirectGuard],
        children: [],
      },
      {
        path: 'game',
        component: GameComponent,
        canActivate: [groupAdminGuard],
        data: { breadcrumb: 'Game' },
      },
      {
        // Everyone in the group can see the teams; only admins can change them.
        path: 'teams',
        loadComponent: () => import('./team-builder/team-builder.component').then(m => m.TeamBuilderComponent),
        canDeactivate: [unsavedTeamsGuard],
        data: { breadcrumb: 'Teams' },
      },
      {
        path: 'statistics',
        loadComponent: () => import('./statistics/statistics/statistics.component').then(m => m.StatisticsComponent),
        data: { breadcrumb: 'Statistics' },
        children: [
          {
            path: '',
            pathMatch: 'full',
            redirectTo: 'table'
          },
          {
            path: 'table',
            loadComponent: () => import('./players-statistics-table/players-statistics-table.component').then(m => m.PlayersStatisticsTableComponent),
            data: { breadcrumb: 'Overview' },
          },
          {
            path: 'team-of-the-week',
            loadComponent: () => import('./team-of-the-week/team-of-the-week.component').then(m => m.TeamOfTheWeekComponent),
            // For photos of players who played that week but were deactivated since.
            resolve: { inactivePlayers: inactivePlayersResolver },
            data: { breadcrumb: 'TOTW' },
          },
          {
            path: 'players',
            loadComponent: () => import('./statistics/player-stats/player-stats.component').then(m => m.PlayerStatsComponent),
            resolve: { inactivePlayers: inactivePlayersResolver },
            data: { breadcrumb: 'Players' },
          },
          {
            path: 'leaders',
            loadComponent: () => import('./statistics/leaders/leaders.component').then(m => m.LeadersComponent),
            resolve: { inactivePlayers: inactivePlayersResolver },
            data: { breadcrumb: 'Leaders' },
          },
        ]
      },
      {
        path: 'matches',
        loadComponent: () => import('./match-event-manager/matches/matches.component').then(m => m.MatchesComponent),
        data: { breadcrumb: 'Matches' },
        children: [
          {
            path: '',
            pathMatch: 'full',
            redirectTo: 'timeline'
          },
          {
            path: 'timeline',
            loadComponent: () => import('./match-event-manager/matches-timeline/matches-timeline.component').then(m => m.MatchesTimelineComponent),
            data: { breadcrumb: 'Timeline' },
          },
          {
            path: 'league',
            loadComponent: () => import('./match-event-manager/league-table/league-table.component').then(m => m.LeagueTableComponent),
            data: { breadcrumb: 'League' },
          },
          {
            path: 'manage-events',
            loadComponent: () => import('./match-event-manager/match-events-manager/match-events-manager.component').then(m => m.MatchEventsManagerComponent),
            canActivate: [groupAdminGuard],
            data: { breadcrumb: 'Manage Events' },
          },
        ]
      },
      {
        // One finished match: the score, the day's league table, the lineups on a pitch, and the goals.
        path: 'match/:matchId',
        loadComponent: () => import('./match-event-manager/match-details/match-details.component').then(m => m.MatchDetailsComponent),
        data: { breadcrumb: 'Match' },
      },
      {
        path: 'players',
        data: { breadcrumb: 'Manage Players' },
        children: [
          {
            path: '',
            pathMatch: 'full',
            loadComponent: () => import('./manage-players/players-landing-page/players-landing-page.component').then(m => m.PlayersLandingPageComponent),
            canActivate: [groupAdminGuard],
          },
          {
            path: 'register-players',
            loadComponent: () => import('./register-players/register-players/register-players.component').then(
              (m) => m.RegisterPlayersComponent
            ),
            canActivate: [groupAdminGuard],
            canDeactivate: [exitFormGuard],
            data: { breadcrumb: 'Register Players' },
          },
          {
            path: 'manage-players',
            loadComponent: () => import('./manage-players/manage-players/manage-players.component').then(m => m.ManagePlayersComponent),
            children: [
              {
                path: '',
                pathMatch: 'full',
                redirectTo: 'edit-player',
              },
              {
                path: 'edit-player',
                loadComponent: () => import('./manage-players/edit-player/edit-player.component').then(m => m.EditPlayerComponent),
                canActivate: [groupAdminGuard, protectedPageGuard],
                canDeactivate: [exitFormGuard],
                data: { breadcrumb: 'Edit Player' },
              },
            ]
          },
          {
            path: 'edit-all-players',
            loadComponent: () => import('./manage-players/edit-all-players/edit-all-players.component').then(m => m.EditAllPlayersComponent),
            canActivate: [groupAdminGuard, protectedPageGuard],
            canDeactivate: [exitFormGuard],
            data: { breadcrumb: 'Edit All Players' },
          },
          {
            path: 'reactivate-players',
            loadComponent: () =>
              import('./manage-players/reactivate-players/reactivate-players.component').then(
                (m) => m.ReactivatePlayersComponent
              ),
            canActivate: [groupAdminGuard],
            resolve: {
              inactivePlayers: inactivePlayersResolver
            },
            data: { breadcrumb: 'Reactivate Players' },
          },
          {
            path: 'community-ratings',
            loadComponent: () =>
              import('./manage-players/community-ratings/community-ratings.component').then(
                (m) => m.CommunityRatingsComponent
              ),
            canActivate: [groupAdminGuard, protectedPageGuard],
            data: { breadcrumb: 'Community Ratings' },
          },
        ]
      },
      {
        path: 'create-draft-session',
        loadComponent: () => import('./create-draft-session/create-draft-session.component').then(m => m.CreateDraftSessionComponent),
        canActivate: [groupAdminGuard],
        resolve: {
          existingSession: getGroupDraftSessionResolver
        },
        canDeactivate: [exitFormGuard],
        data: { breadcrumb: 'Create Draft' },
      },
      {
        // The live draft. Captains open it from the link they're sent; admins can watch.
        path: 'team-draft/:sessionId',
        loadComponent: () => import('./team-draft/team-draft.component').then(m => m.TeamDraftComponent),
        data: { breadcrumb: 'Team Draft' },
      },
      {
        path: 'fantasy',
        loadComponent: () => import('./fantasy/fantasy/fantasy.component').then(m => m.FantasyComponent),
        resolve: {
          fantasyMeta: draftMetaResolver
        },
        // Re-fetch the meta when the group changes or Manage fantasy navigates with ?reload,
        // not on the Points page's ?user/?date or on tab clicks.
        runGuardsAndResolvers: (from, to) =>
          from.parent?.paramMap.get('groupId') !== to.parent?.paramMap.get('groupId')
          || from.queryParamMap.get('reload') !== to.queryParamMap.get('reload'),
        data: { breadcrumb: 'Fantasy' },
        children: [
          {
            path: '',
            pathMatch: 'full',
            redirectTo: 'points'
          },
          {
            path: 'draft',
            loadComponent: () => import('./fantasy/fantasy-draft/fantasy-draft.component').then(m => m.FantasyDraftComponent),
            canActivate: [groupMemberGuard],
            canDeactivate: [exitFantasyDraftGuard]
          },
          {
            path: 'points',
            loadComponent: () => import('./fantasy/fantasy-points/fantasy-points.component').then(m => m.FantasyPointsComponent),
            resolve: {
              fantasyAllUsersPicks: fantasyAllUsersPicksResolver,
              inactivePlayers: inactivePlayersResolver
            }
          },
          {
            path: 'analytics',
            loadComponent: () => import('./fantasy/fantasy-analytics/fantasy-analytics.component').then(m => m.FantasyAnalyticsComponent),
            resolve: {
              fantasyAllUsersPicks: fantasyAllUsersPicksResolver,
              inactivePlayers: inactivePlayersResolver
            }
          },
          {
            path: 'manage-fantasy-meta',
            loadComponent: () => import('./fantasy/manage-fantasy-meta/manage-fantasy-meta.component').then(m => m.ManageFantasyMetaComponent),
            canActivate: [groupAdminGuard],
            canDeactivate: [exitFormGuard]
          }
        ]
      },
      {
        path: 'manage-group',
        loadComponent: () => import('./manage-group/manage-group.component').then(m => m.ManageGroupComponent),
        canActivate: [groupAdminGuard],
        data: { breadcrumb: 'Manage Group' },
      },
    ]
  },
  {
    path: 'rate-players/:groupId',
    loadComponent: () => import('./players/rate-players/rate-players.component').then(m => m.RatePlayersComponent),
    resolve: {
      allPlayers: getSpecificGroupPlayersResolver
    },
    canActivate: [authRoutesGuard]
  },
  {
    path: 'group-not-found',
    loadComponent: () => import('./group-not-found/group-not-found.component').then(m => m.GroupNotFoundComponent),
  },
  {
    path: 'reveal',
    loadComponent: () => import('./reveal/reveal.component').then(m => m.RevealComponent),
  },
];
