import { computed, Injectable, linkedSignal, Signal, signal } from '@angular/core';
import { MatchRecord } from '../models/match-event.model';
import { buildMatchDayOptions, MatchDayOption, matchesOnDay } from './utils/match-day-options.util';

// The day picker of the Match Events page: the page shows only the matches of the chosen day.
@Injectable()
export class MatchDayFilterService {
  // Set once by the page with connect(), since the page loads the matches.
  private readonly matches = signal<Signal<MatchRecord[]>>(signal([]));

  // A live match is not listed: the game device keeps adding goals to it, so it is ended or discarded only on the game page.
  // The days and their match counts leave it out too, so a day with only a live match isn't offered.
  private readonly finishedMatches = computed(() => this.matches()().filter(match => match.status !== 'live'));

  readonly dayOptions = computed(() => buildMatchDayOptions(this.finishedMatches()));

  // The newest day by default. The matches update live (e.g. after a save), so the chosen day stays while it has matches.
  readonly selectedDayKey = linkedSignal<MatchDayOption[], string>({
    source: this.dayOptions,
    // previous.source must have had days: before the matches load the value is '', which would otherwise stick as "No date".
    computation: (options, previous) =>
      previous?.source.length && options.some(option => option.dayKey === previous.value)
        ? previous.value
        : options[0]?.dayKey ?? ''
  });

  // All matches of the day, live ones included: a live one blocks Add game and Void day.
  readonly dayMatches = computed(() => matchesOnDay(this.matches()(), this.selectedDayKey()));

  readonly listedMatches = computed(() => matchesOnDay(this.finishedMatches(), this.selectedDayKey()));

  // Voided with "Void the whole day": a game added there would count while the rest of the day doesn't.
  private readonly isVoidedDay = computed(() =>
    this.dayMatches().some(match => match.status === 'voided' && match.voidedBy === 'day'));

  // A game added now would be timed after the live one, though it was played before (Void day waits for it too).
  private readonly hasLiveMatch = computed(() => this.dayMatches().some(match => match.status === 'live'));

  // A game can be added only to a real day that already has matches, isn't voided (restore it first) and has no live game.
  readonly canAddGame = computed(() => !!this.selectedDayKey() && this.dayMatches().length > 0
    && !this.isVoidedDay() && !this.hasLiveMatch());

  readonly selectedDayLabel = computed(() => this.selectedDayKey().replaceAll('-', '/'));

  connect(matches: Signal<MatchRecord[]>): void {
    this.matches.set(matches);
  }
}
