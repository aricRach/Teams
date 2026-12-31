import {computed, DestroyRef, inject, Injectable, NgZone, signal} from '@angular/core';
import {takeUntilDestroyed, toObservable, toSignal} from '@angular/core/rxjs-interop';
import {MatDialog} from '@angular/material/dialog';
import {NavigationEnd, Router} from '@angular/router';
import {animationFrames, EMPTY, filter, map, Observable, pairwise, Subscription, switchMap, take, takeWhile, tap, timer} from 'rxjs';
import {LiveMatchResumeService} from '../live-match-resume/live-match-resume.service';
import {MatchEventsManagerService} from '../match-event-manager/services/match-events-manager.service';
import {PlayersService} from '../players/players.service';
import {SpinnerService} from '../spinner.service';
import {readSeenStepIds, saveSeenStepIds} from './utils/seen-steps.util';
import {tourPageFromUrl} from './utils/tour-page.util';
import {stepsForPage, TourStep} from './utils/tour-steps.util';
import {findTourTarget, measureTourTarget, scrollToTourTarget} from './utils/tour-target.util';

const READY_CHECK_INTERVAL_MS = 400;
/** Gives up after about 20 seconds; the tips are still unseen, so they show on the next visit. */
const MAX_READY_CHECKS = 50;

/** First-time tips: the first time a page opens, its main items are explained one at a time. */
@Injectable()
export class GuidedTourService {
  private router = inject(Router);
  private dialog = inject(MatDialog);
  private playersService = inject(PlayersService);
  private spinnerService = inject(SpinnerService);
  private matchEventsService = inject(MatchEventsManagerService);
  private liveMatchResumeService = inject(LiveMatchResumeService);
  private ngZone = inject(NgZone);

  private currentUrl = toSignal(
    this.router.events.pipe(
      filter(event => event instanceof NavigationEnd),
      map(event => event.urlAfterRedirects)
    ),
    {initialValue: this.router.url}
  );
  private page = computed(() => tourPageFromUrl(this.currentUrl()));
  /** Changes when another page or group opens, but not between a page's own tabs. */
  private pageVisit = computed(() => this.page() && `${this.currentUrl().split('/')[2]}/${this.page()}`);

  private steps = signal<TourStep[]>([]);
  private stepIndex = signal(0);

  /** Where the explained item is on the screen; null when no tip is open. */
  readonly highlight = signal<DOMRect | null>(null, {equal: isSamePlace});
  private followingItem = Subscription.EMPTY;
  readonly text = computed(() => this.steps()[this.stepIndex()]?.text ?? '');
  readonly progress = computed(() => `${this.stepIndex() + 1}/${this.steps().length}`);
  readonly hasTour = computed(() => this.page() !== null);

  constructor() {
    toObservable(this.pageVisit).pipe(
      tap(() => this.close()),
      switchMap(pageVisit => pageVisit ? this.unseenStepsWhenReady() : EMPTY),
      takeUntilDestroyed()
    ).subscribe(steps => this.open(steps));

    inject(DestroyRef).onDestroy(() => this.close());
  }

  /** The "?" button: shows this page's tips again, seen or not. */
  replay() {
    this.open(this.stepsOnScreen());
  }

  confirmStep() {
    this.markSeen([this.steps()[this.stepIndex()]]);
    this.showStep(this.stepIndex() + 1);
  }

  skip() {
    this.markSeen(this.steps());
    this.close();
  }

  /** Keeps the highlight on the item when anything moves it: scrolling, resizing or content loading above it. */
  private followItem() {
    this.followingItem.unsubscribe();
    // Outside the zone, so the app only updates when the item really moved.
    this.followingItem = this.ngZone.runOutsideAngular(() => animationFrames().subscribe(() => this.updateHighlight()));
  }

  private updateHighlight() {
    const target = findTourTarget(this.steps()[this.stepIndex()].id);
    if (target) {
      this.highlight.set(measureTourTarget(target));
    } else {
      this.showStep(this.stepIndex() + 1); // the item is gone, so its tip stays unseen
    }
  }

  private open(steps: TourStep[]) {
    this.steps.set(steps);
    this.followItem();
    this.showStep(0);
  }

  private close() {
    this.followingItem.unsubscribe();
    this.steps.set([]);
    this.stepIndex.set(0);
    this.highlight.set(null);
  }

  /** Shows the first step from this index on whose item is on screen, or ends the tour. */
  private showStep(fromIndex: number) {
    const nextIndex = this.steps().findIndex((step, index) => index >= fromIndex && findTourTarget(step.id));
    const target = nextIndex >= 0 ? findTourTarget(this.steps()[nextIndex].id) : null;
    if (!target) {
      this.close();
      return;
    }
    scrollToTourTarget(target);
    this.stepIndex.set(nextIndex);
    this.highlight.set(measureTourTarget(target));
  }

  private markSeen(steps: TourStep[]) {
    const seenStepIds = readSeenStepIds();
    steps.forEach(step => seenStepIds.add(step.id));
    saveSeenStepIds(seenStepIds);
  }

  /** Emits once, when the page has loaded and shows the same items in two checks in a row. */
  private unseenStepsWhenReady(): Observable<TourStep[]> {
    return timer(0, READY_CHECK_INTERVAL_MS).pipe(
      takeWhile(() => !this.isGameRunningHere()),
      filter(() => !this.isBusy()),
      take(MAX_READY_CHECKS),
      map(() => this.stepsOnScreen()),
      pairwise(),
      filter(([previous, current]) => this.isPageShown(current) && hasSameSteps(previous, current)),
      take(1),
      map(([, current]) => {
        const seenStepIds = readSeenStepIds();
        return current.filter(step => !seenStepIds.has(step.id));
      }),
    );
  }

  private stepsOnScreen(): TourStep[] {
    const page = this.page();
    if (!page) return [];
    return stepsForPage(page, this.playersService.isMember(), this.playersService.isAdmin())
      .filter(step => findTourTarget(step.id));
  }

  /** The main menu shows before the page's content has loaded, so it doesn't count. */
  private isPageShown(steps: TourStep[]): boolean {
    return steps.some(step => step.page !== 'any');
  }

  private isGameRunningHere(): boolean {
    return this.page() === 'game' && this.matchEventsService.hasAnyLiveMatch();
  }

  private isBusy(): boolean {
    return !!this.highlight() // the user already opened the tour with "?"
      || this.spinnerService.getIsLoading()()
      || this.liveMatchResumeService.isChecking()
      || this.dialog.openDialogs.length > 0;
  }
}

function isSamePlace(first: DOMRect | null, second: DOMRect | null): boolean {
  return first?.top === second?.top && first?.left === second?.left
    && first?.width === second?.width && first?.height === second?.height;
}

function hasSameSteps(first: TourStep[], second: TourStep[]): boolean {
  return first.length === second.length && first.every((step, index) => step.id === second[index].id);
}
