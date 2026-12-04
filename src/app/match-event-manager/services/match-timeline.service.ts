import {computed, inject, Injectable, linkedSignal} from '@angular/core';
import {toDisplayMinute} from '../utils/timer-display';
import {MatchEventRecord, MatchRecord} from '../models/match-event.model';
import {PlayersService} from '../../players/players.service';
import {PlayersApiService} from '../../players/players-api.service';
import {MatchEventsApiService} from './match-events-api.service';
import {ActivatedRoute, Router} from '@angular/router';
import {rxResource} from '@angular/core/rxjs-interop';
import {forkJoin, map, of, take} from 'rxjs';
import {formatDateToString} from '../../utils/date-utils';
import {PanelScorer} from '../../game/shared/game-slot-panel.component';

export interface MatchPanelData {
  matchId: string;
  slot: number;
  teamKeys: string[];
  score: Record<string, number>;
  scorers: PanelScorer[];
  squad: Record<string, string[]>;
  aliases: Record<string, string>;
  mode: 'single' | 'league';
}
import {formatTeamLabel} from '../../utils/team-label.util';
import {isScoringEvent} from '../utils/scoring.util';

@Injectable()
export class MatchTimelineService {

  playersService = inject(PlayersService);
  private matchEventsApi = inject(MatchEventsApiService);
  private playersApiService = inject(PlayersApiService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);

  groupId = computed(() => this.playersService.selectedGroup()?.id);

  // Old matches can include players who were deactivated since; load them so their names still show.
  private inactivePlayersResource = rxResource({
    params: () => ({ groupId: this.groupId() }),
    stream: ({ params }) => {
      if (!params.groupId) return of([]);
      return this.playersApiService.getPlayers(params.groupId, false).pipe(take(1));
    },
  });

  private playerNameMap = computed<Map<string, string>>(() => {
    const map = new Map<string, string>();
    const inactivePlayers = this.inactivePlayersResource.hasValue() ? this.inactivePlayersResource.value() : [];
    [...inactivePlayers, ...this.playersService.flattenPlayers(false, true)].forEach((p) => {
      if (p.id) map.set(p.id, p.name);
    });
    return map;
  });

  matchPanelsData = computed<MatchPanelData[]>(() => {
    const matches = [...this.matchesForSelectedDate()].sort(
      (a, b) => (a.createdAt?.seconds || 0) - (b.createdAt?.seconds || 0)
    );
    const eventsMap = this.eventsResource.value() || {};
    const nameMap = this.playerNameMap();

    const resolveNames = (ids?: string[]): string[] =>
      (ids || []).map((id) => nameMap.get(id) ?? id);

    return matches.map((match: MatchRecord, index: number): MatchPanelData => {
      const events =
        (eventsMap as Record<string, MatchEventRecord[]>)[match.id!] || [];
      const goals = events.filter((e: MatchEventRecord) => isScoringEvent(e));

      const winnerName = match.winner
        ? formatTeamLabel(match.winner, match.teamAliasSnapshot?.[match.winner])
        : 'Team A';
      const loserName = match.loser
        ? formatTeamLabel(match.loser, match.teamAliasSnapshot?.[match.loser])
        : 'Team B';
      const isDraw = match.gameStatus === 'draw';
      const winnerScore = match.wonTeamScore || 0;
      const loserScore = match.loseTeamScore || 0;

      const teamKeys = [match.winner, match.loser].filter((k): k is string => !!k);

      const scorers: PanelScorer[] = events
        .filter((e) => isScoringEvent(e))
        .map((e) => ({
          name: e.playerNameSnapshot ?? 'Goal',
          minute: toDisplayMinute(e.minute),
          teamKey: e.teamKey,
          isOwnGoal: e.type === 'own_goal',
        }))
        .sort((a, b) => (a.minute ?? 0) - (b.minute ?? 0));

      const score: Record<string, number> = {};
      if (match.winner) score[match.winner] = match.wonTeamScore || 0;
      if (match.loser) score[match.loser] = match.loseTeamScore || 0;

      const squad: Record<string, string[]> = {};
      if (match.winner) squad[match.winner] = resolveNames(match.winnerPlayerIds);
      if (match.loser) squad[match.loser] = resolveNames(match.loserPlayerIds);

      return {
        matchId: match.id!,
        slot: index + 1,
        teamKeys,
        score,
        scorers,
        squad,
        aliases: match.teamAliasSnapshot || {},
        mode: match.mode === 'league' ? 'league' : 'single',
      };
    });
  });

  private linkedDate = this.route.snapshot.queryParamMap.get('date');

  // Keeps the picked day while it still has matches. Otherwise the ?date from the link
  // (coming back from a match page) when that day has matches, else the first day.
  selectedDate = linkedSignal<string[], string>({
    source: () => this.availableDates(),
    computation: (dates, previous) => {
      if (previous && dates.includes(previous.value)) return previous.value;
      if (this.linkedDate && dates.includes(this.linkedDate)) return this.linkedDate;
      return dates[0] ?? '';
    },
  });

  matchesResource = rxResource({
    params: () => ({ groupId: this.groupId() }),
    stream: ({ params }) => {
      if (!params.groupId) return of([]);
      return this.matchEventsApi.getMatches(params.groupId);
    },
  });

  availableDates = computed<string[]>(() => {
    const dates = new Set<string>();
    this.completedMatches().forEach((match: MatchRecord) => {
      if (match.createdAt?.seconds) {
        dates.add(formatDateToString(new Date(match.createdAt.seconds * 1000)));
      }
    });
    return Array.from(dates);
  });

  matchesForSelectedDate = computed(() => {
    const date = this.selectedDate();
    if (!date) return [];
    return this.completedMatches().filter((m: MatchRecord) => {
      if (!m.createdAt?.seconds) return false;
      return formatDateToString(new Date(m.createdAt.seconds * 1000)) === date;
    });
  });

  completedMatches = computed(() => {
    return ((this.matchesResource.value() as MatchRecord[]) || []).filter(
      (m: MatchRecord) => m.status === 'completed'
    );
  });

  eventsResource = rxResource({
    params: () => ({
      groupId: this.groupId(),
      matchIds: this.matchesForSelectedDate().map((m) => m.id!),
    }),
    stream: ({ params }) => {
      if (!params.groupId || !params.matchIds.length) return of({});

      const observables = params.matchIds.map((id: string) =>
        this.matchEventsApi.getEvents(params.groupId!, id).pipe(
          take(1),
          map((events) => ({ id, events }))
        )
      );

      return forkJoin(observables).pipe(
        map((results) => {
          const eventsMap: Record<string, MatchEventRecord[]> = {};
          results.forEach((res) => {
            eventsMap[res.id] = res.events;
          });
          return eventsMap;
        })
      );
    },
  });


  isLoading = computed(() =>
    (this.matchesResource.isLoading() && !this.matchesResource.hasValue()) || this.eventsResource.isLoading()
  );

  hasError = computed(() => !!this.matchesResource.error() || !!this.eventsResource.error());

  hasNoMatches = computed(() => this.matchPanelsData().length === 0);

  reload(): void {
    this.matchesResource.reload();
    this.eventsResource.reload();
  }

  matchUrl(matchId: string): string {
    return this.playersService.groupUrl('match', matchId);
  }

  onDateChange(date: string) {
    this.selectedDate.set(date);
    // Kept in the link (replacing it, not adding history), so Back from a match returns to this day.
    void this.router.navigate([], {relativeTo: this.route, queryParams: {date}, replaceUrl: true});
  }

}
