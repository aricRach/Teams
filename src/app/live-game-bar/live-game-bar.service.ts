import { computed, inject, Injectable } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router } from '@angular/router';
import { EMPTY, filter, map, switchMap, timer } from 'rxjs';
import { MatchEventsManagerService } from '../match-event-manager/services/match-events-manager.service';
import { PlayersService } from '../players/players.service';
import { buildLiveGameSummaries } from './utils/live-game-summary.util';

@Injectable()
export class LiveGameBarService {
  private matchEventsService = inject(MatchEventsManagerService);
  private playersService = inject(PlayersService);
  private router = inject(Router);

  // Ticks every second only while a game is live, so the timer moves without waking the app otherwise.
  private readonly nowMs = toSignal(
    toObservable(this.matchEventsService.hasAnyLiveMatch).pipe(
      switchMap(isLive => isLive ? timer(0, 1000) : EMPTY),
      map(() => Date.now())
    ),
    { initialValue: Date.now() }
  );

  private readonly currentPath = toSignal(
    this.router.events.pipe(
      filter(event => event instanceof NavigationEnd),
      map(event => event.urlAfterRedirects.split('?')[0])
    ),
    { initialValue: this.router.url.split('?')[0] }
  );

  readonly gameUrl = computed(() => `/home/${this.matchEventsService.liveGroupId()}/game`);

  // The game page already shows its own timers.
  readonly showBar = computed(() => this.matchEventsService.hasAnyLiveMatch() && this.currentPath() !== this.gameUrl());

  readonly liveGames = computed(() => buildLiveGameSummaries(
    this.matchEventsService.liveMatchesBySlot(),
    this.playersService.teamAliases(),
    this.nowMs()
  ));
}
