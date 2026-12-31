import {computed, inject, linkedSignal, signal} from '@angular/core';
import {PlayersService} from '../../players/players.service';
import {NavigationEnd, Router} from '@angular/router';
import {toSignal} from '@angular/core/rxjs-interop';
import {filter, map} from 'rxjs';
import {ComputedStatisticsService} from './computed-statistics.service';

export class StatisticsService {

  selectAllLabel = signal('Select All');
  private computedStatsService = inject(ComputedStatisticsService);

  allUniqueDates = computed(() =>
    [this.selectAllLabel(), ...this.computedStatsService.allDatesWithActivity()]
  );

  /** Set once the user picks a date, so a "Select All" chosen by them is kept when the dates reload. */
  private hasUserPickedDate = false;

  /**
   * Opens on the latest day with games (dates are oldest first, after "Select All"). Keeps the picked date while
   * it still has games, else falls back to the latest day, or "Select All" when there are none.
   * While the matches are still loading the only option is "Select All": that one is not kept, so the page
   * moves to the latest day once the dates arrive.
   */
  private selectedDate = linkedSignal<string[], string>({
    source: this.allUniqueDates,
    computation: (dates, previous) => {
      const canKeepPrevious = !!previous && dates.includes(previous.value)
        && (previous.value !== this.selectAllLabel() || this.hasUserPickedDate);
      return canKeepPrevious ? previous!.value : dates[dates.length - 1];
    },
  });

  getSelectedDate = computed(() => this.selectedDate());

  noDateSelected = computed(() => this.selectedDate() === this.selectAllLabel());

  isLoading = this.computedStatsService.isLoading;
  hasError = this.computedStatsService.hasError;

  innerTabs = computed(() => {
    return [
      {
        link: 'table',
        tourId: 'statistics-overview',
        title: 'Overview',
        tooltip: '',
        isDisabled: false,
      },
      {
        link: 'team-of-the-week',
        tourId: 'statistics-team-of-the-week',
        title: 'Team of the week',
        tooltip: '',
        isDisabled: false,
      },
      {
        link: 'players',
        tourId: 'statistics-players',
        title: 'Players',
        tooltip: '',
        isDisabled: false,
      },
      {
        link: 'leaders',
        tourId: 'statistics-leaders',
        title: 'Leaders',
        tooltip: '',
        isDisabled: false,
      },
    ]
  })
  playersService = inject(PlayersService);
  router = inject(Router);

  showGuests = signal(false);

  private currentUrl = toSignal(
    this.router.events.pipe(
      filter((event): event is NavigationEnd => event instanceof NavigationEnd),
      map(event => event.urlAfterRedirects)
    ),
    {initialValue: this.router.url}
  );

  isTableTabActive = computed(() => this.currentUrl().includes('/statistics/table'));

  /** Players and Leaders have their own range picker instead of the date filter. */
  showDateFilter = computed(() =>
    !this.currentUrl().includes('/statistics/players') && !this.currentUrl().includes('/statistics/leaders')
  );

  setShowGuests(event: Event) {
    this.showGuests.set((event.target as HTMLInputElement).checked);
  }

  setSelectedDate(date: string) {
    this.hasUserPickedDate = true;
    this.selectedDate.set(date);
  }

  reloadStatistics() {
    this.computedStatsService.reload();
  }

  isAdmin() {
    return this.playersService.isAdmin();
  }

}
