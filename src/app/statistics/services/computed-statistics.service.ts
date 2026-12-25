import {computed, inject, Injectable} from '@angular/core';
import {AllMatchDataService} from '../../match-event-manager/services/all-match-data.service';
import {Statistics} from '../../players/models/player.model';
import {buildMatchSummaries, MatchSummary} from '../utils/match-summary.util';
import {buildLeagueDays, LeagueDay} from '../utils/championships.util';
import {buildStatsMap, datesWithActivity, StatsMap} from '../utils/stats-map.util';

@Injectable({providedIn: 'root'})
export class ComputedStatisticsService {
  private allMatchData = inject(AllMatchDataService);

  readonly isLoading = this.allMatchData.isInitialLoading;
  readonly hasError = this.allMatchData.hasError;

  reload(): void {
    this.allMatchData.reload();
  }

  /** Completed matches (who was on which side, winning goal), oldest first. */
  readonly matchSummaries = computed<MatchSummary[]>(() =>
    buildMatchSummaries(this.allMatchData.completedMatches())
  );

  /** League days that crowned a champion, for the championships stat. */
  readonly leagueDays = computed<LeagueDay[]>(() =>
    buildLeagueDays(this.allMatchData.completedMatches())
  );

  readonly statsMap = computed<StatsMap>(() => buildStatsMap(this.allMatchData.completedMatches()));

  statsForPlayer(playerId: string): Map<string, Statistics> {
    return this.statsMap().get(playerId) ?? new Map();
  }

  allDatesWithActivity = computed<string[]>(() => datesWithActivity(this.statsMap()));
}
