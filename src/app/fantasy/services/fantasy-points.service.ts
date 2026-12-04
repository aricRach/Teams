import {computed, inject, Injectable, linkedSignal} from '@angular/core';
import {ActivatedRoute} from '@angular/router';
import {toSignal} from '@angular/core/rxjs-interop';
import {FantasyResultsService} from './fantasy-results.service';
import {buildLeaderboard} from '../utils/leaderboard.util';
import {totalPoints} from '../utils/fantasy-points.util';
import {splitIntoPitchRows} from '../../shared/pitch/pitch-rows.util';
import {describePickPoints} from '../fantasy-points/utils/pick-breakdown.util';

/**
 * One manager's picks for one day on the pitch. Opened with ?user=<id>&date=<date>;
 * without them it shows you, on the latest day you made picks.
 */
@Injectable()
export class FantasyPointsService {
  private fantasyResultsService = inject(FantasyResultsService);
  private route = inject(ActivatedRoute);

  private readonly currentUserId = this.fantasyResultsService.currentUserId;
  // The component is reused when only the query params change (e.g. clicking the Points tab again).
  private readonly queryParams = toSignal(this.route.queryParamMap, {initialValue: this.route.snapshot.queryParamMap});

  readonly isLoading = this.fantasyResultsService.isLoading;
  readonly hasError = this.fantasyResultsService.hasError;
  readonly dates = this.fantasyResultsService.playedDates;
  readonly hasDates = computed(() => this.dates().length > 0);

  /** Managers for the picker; you are listed first, as "You", once you have made picks. */
  readonly managerOptions = computed(() => {
    const managers = this.fantasyResultsService.managers();
    const others = managers.filter((manager) => manager.userId !== this.currentUserId);
    const hasOwnPicks = others.length < managers.length;
    return hasOwnPicks ? [{userId: this.currentUserId, userName: 'You'}, ...others] : others;
  });

  /** Who leads the latest day: where someone without picks (e.g. a shared-link viewer) starts. */
  private readonly latestDayLeaderId = computed(() => {
    const latestDate = this.dates()[this.dates().length - 1];
    return latestDate ? buildLeaderboard(this.fantasyResultsService.scoreDay(latestDate))[0]?.userId : undefined;
  });

  /** From the link, or what the user picked; reset when the link changes. */
  private readonly chosenUserId = linkedSignal(() => this.queryParams().get('user'));
  private readonly chosenDate = linkedSignal(() => this.queryParams().get('date'));

  /**
   * The chosen manager when listed, else you, else the latest day's leader,
   * so the picker always shows who is on the pitch.
   */
  readonly selectedUserId = computed(() => {
    const options = this.managerOptions();
    const isListed = (userId: string | null | undefined) => !!userId && options.some((manager) => manager.userId === userId);
    const chosenUserId = this.chosenUserId();
    if (isListed(chosenUserId)) return chosenUserId!;
    if (isListed(this.currentUserId)) return this.currentUserId;
    const leaderId = this.latestDayLeaderId();
    return isListed(leaderId) ? leaderId! : options[0]?.userId ?? '';
  });
  readonly isCurrentUser = computed(() => this.selectedUserId() === this.currentUserId);

  /** The chosen day when played, else the manager's latest picks, else the latest day. */
  readonly selectedDate = computed(() => {
    const dates = this.dates();
    const chosenDate = this.chosenDate();
    if (chosenDate && dates.includes(chosenDate)) return chosenDate;
    return this.fantasyResultsService.latestPickDate(this.selectedUserId()) ?? dates[dates.length - 1] ?? '';
  });

  private readonly dayScores = computed(() => this.fantasyResultsService.scoreDay(this.selectedDate()));
  private readonly dayLeaderboard = computed(() => buildLeaderboard(this.dayScores()));
  private readonly managerScores = computed(() =>
    this.dayScores().find((manager) => manager.userId === this.selectedUserId()));

  readonly isEmpty = computed(() => !this.managerScores());
  readonly emptyHeading = computed(() => {
    if (!this.hasDates()) return 'No fantasy picks yet';
    if (!this.isCurrentUser()) return `${this.selectedManagerName()} didn't make picks for this day.`;
    return this.fantasyResultsService.latestPickDate(this.currentUserId)
      ? "You didn't make picks for this day."
      : "You haven't made any fantasy picks yet.";
  });

  private readonly selectedManagerName = computed(() =>
    this.managerOptions().find((manager) => manager.userId === this.selectedUserId())?.userName ?? 'This manager');

  /** "Dan's team · 28-11-2026 · 18 pts · #2 of 7 that day" */
  readonly heading = computed(() => {
    const scores = this.managerScores();
    if (!scores) return '';
    const team = this.isCurrentUser() ? 'Your team' : `${scores.userName}'s team`;
    const leaderboard = this.dayLeaderboard();
    const rank = leaderboard.find((row) => row.userId === scores.userId)?.rank;
    return `${team} · ${this.selectedDate()} · ${totalPoints(scores.scores)} pts · #${rank} of ${leaderboard.length} that day`;
  });

  readonly pitchRows = computed(() => splitIntoPitchRows(this.managerScores()?.scores ?? []));
  readonly playerPhotos = this.fantasyResultsService.playerPhotos;

  /** The tapped card; cleared when the manager or day changes. */
  readonly selectedPlayerId = linkedSignal<string | null>(() => {
    this.selectedUserId();
    this.selectedDate();
    return null;
  });

  readonly breakdown = computed(() => {
    const score = this.managerScores()?.scores.find((pickScore) => pickScore.playerId === this.selectedPlayerId());
    return score ? describePickPoints(score) : '';
  });

  togglePlayer(playerId: string) {
    this.selectedPlayerId.set(this.selectedPlayerId() === playerId ? null : playerId);
  }

  selectDate(date: string) {
    this.chosenDate.set(date);
  }

  selectManager(event: Event) {
    this.chosenUserId.set((event.target as HTMLSelectElement).value);
  }

  reload() {
    this.fantasyResultsService.reload();
  }
}
