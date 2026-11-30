import {computed, inject, Injectable, signal} from '@angular/core';
import {PlayersService} from '../../players/players.service';
import {FantasyResultsService} from './fantasy-results.service';
import {buildLeaderboard} from '../utils/leaderboard.util';

const ALL_DAYS = 'Select All';

/** The fantasy leaderboard: all days together or one day. A row opens that manager's pitch. */
@Injectable()
export class FantasyAnalyticsService {
  private playersService = inject(PlayersService);
  private fantasyResultsService = inject(FantasyResultsService);

  readonly currentUserId = this.fantasyResultsService.currentUserId;
  readonly isLoading = this.fantasyResultsService.isLoading;
  readonly hasError = this.fantasyResultsService.hasError;
  readonly dateOptions = computed(() => [ALL_DAYS, ...this.fantasyResultsService.playedDates()]);

  /** Set only when the user picks an option, so the latest day can be the default once the stats load. */
  private readonly chosenDate = signal<string | null>(null);
  readonly selectedDate = computed(() => {
    const options = this.dateOptions();
    const chosenDate = this.chosenDate();
    return chosenDate && options.includes(chosenDate) ? chosenDate : options[options.length - 1];
  });
  private readonly isAllDays = computed(() => this.selectedDate() === ALL_DAYS);

  readonly rows = computed(() => buildLeaderboard(this.isAllDays()
    ? this.fantasyResultsService.scoreAllDays()
    : this.fantasyResultsService.scoreDay(this.selectedDate())));

  readonly pointsUrl = computed(() => this.playersService.groupUrl('fantasy', 'points'));

  /** The day a row opens on; none for all days, so Points opens that manager's latest picks. */
  readonly pointsDate = computed(() => this.isAllDays() ? undefined : this.selectedDate());

  setSelectedDate(date: string) {
    this.chosenDate.set(date);
  }

  reload() {
    this.fantasyResultsService.reload();
  }
}
