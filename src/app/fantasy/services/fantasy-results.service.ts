import {computed, inject, Injectable} from '@angular/core';
import {ActivatedRoute} from '@angular/router';
import {Auth} from '@angular/fire/auth';
import {PlayersService} from '../../players/players.service';
import {ComputedStatisticsService} from '../../statistics/services/computed-statistics.service';
import {Player} from '../../players/models/player.model';
import {FantasyData, FantasyMeta} from './fantasy-api.service';
import {scorePicks, ScoringContext} from '../utils/fantasy-points.util';
import {ManagerScores} from '../utils/leaderboard.util';
import {findPlayedFantasyDates} from '../utils/played-dates.util';

/**
 * Scored fantasy picks, shared by the Leaderboard and Points pages.
 * Reads the picks, meta and inactive players their routes resolve.
 */
@Injectable()
export class FantasyResultsService {
  private route = inject(ActivatedRoute);
  private auth = inject(Auth);
  private playersService = inject(PlayersService);
  private computedStatsService = inject(ComputedStatisticsService);

  readonly currentUserId = this.auth.currentUser?.uid ?? '';
  private readonly fantasyData: FantasyData = this.route.snapshot.data['fantasyAllUsersPicks'] ?? {};
  private readonly meta: FantasyMeta | undefined = this.route.parent?.snapshot.data['fantasyMeta'];
  private readonly inactivePlayers: Player[] = this.route.snapshot.data['inactivePlayers'] ?? [];

  private readonly allPlayers = computed(() => [...this.playersService.flattenPlayers(), ...this.inactivePlayers]);

  /** playerId -> photo, for the avatars on the pitch. */
  readonly playerPhotos = computed(() => new Map(this.allPlayers().map((player) => [player.id, player.photoUrl])));

  private readonly scoringContext = computed((): ScoringContext => {
    const players = this.allPlayers();
    return {
      numberOfPicks: this.meta?.numberOfPicks,
      statsMap: this.computedStatsService.statsMap(),
      playerNames: new Map(players.map((player) => [player.id, player.name])),
    };
  });

  /** Points come from the match stats, which load after the page opens. */
  readonly isLoading = this.computedStatsService.isLoading;
  readonly hasError = this.computedStatsService.hasError;

  reload(): void {
    this.computedStatsService.reload();
  }

  /** Fantasy days with played games, oldest first. */
  readonly playedDates = computed(() => findPlayedFantasyDates(this.fantasyData, this.computedStatsService.statsMap()));

  /** Everyone who made picks on a played day, by name. */
  readonly managers = computed(() => {
    const namesById = new Map<string, string>();
    for (const date of this.playedDates()) {
      for (const pick of this.fantasyData[date].userPicks) namesById.set(pick.userId, pick.userName || 'Unknown');
    }
    return Array.from(namesById, ([userId, userName]) => ({userId, userName}))
      .sort((manager1, manager2) => manager1.userName.localeCompare(manager2.userName));
  });

  /** The latest played day the manager made picks on. */
  latestPickDate(userId: string): string | undefined {
    const dates = this.playedDates();
    for (let index = dates.length - 1; index >= 0; index--) {
      if (this.fantasyData[dates[index]].userPicks.some((pick) => pick.userId === userId)) return dates[index];
    }
    return undefined;
  }

  /** Each manager's scored picks on one day. */
  scoreDay(date: string): ManagerScores[] {
    const context = this.scoringContext();
    return (this.fantasyData[date]?.userPicks ?? []).map((pick) => ({
      userId: pick.userId,
      userName: pick.userName || 'Unknown',
      scores: scorePicks(pick, date, context),
    }));
  }

  /** Each manager's scored picks over all played days together. */
  scoreAllDays(): ManagerScores[] {
    const byUser = new Map<string, ManagerScores>();
    for (const date of this.playedDates()) {
      for (const dayScores of this.scoreDay(date)) {
        const managerScores = byUser.get(dayScores.userId);
        if (managerScores) managerScores.scores.push(...dayScores.scores);
        else byUser.set(dayScores.userId, dayScores);
      }
    }
    return Array.from(byUser.values());
  }
}
