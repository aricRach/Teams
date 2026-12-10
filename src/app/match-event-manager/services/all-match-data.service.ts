import {computed, inject, Injectable} from '@angular/core';
import {MatchEventsApiService} from './match-events-api.service';
import {PlayersService} from '../../players/players.service';
import {MatchEventRecord, MatchRecord} from '../models/match-event.model';
import {rxResource} from '@angular/core/rxjs-interop';
import {of} from 'rxjs';
import {goalsAsEvents} from '../utils/match-goals.util';

/**
 * Every completed match with its goals, for the statistics. The goals are saved on the match itself,
 * so this needs only the matches query, not each match's events.
 */
@Injectable({providedIn: 'root'})
export class AllMatchDataService {
  private playersService = inject(PlayersService);
  private matchEventsApi = inject(MatchEventsApiService);

  private groupId = computed(() => this.playersService.selectedGroup()?.id);

  matchesResource = rxResource({
    params: () => ({groupId: this.groupId()}),
    stream: ({params}) => {
      if (!params.groupId) return of([]);
      return this.matchEventsApi.getMatches(params.groupId);
    }
  });

  relevantMatches = computed<MatchRecord[]>(() =>
    ((this.matchesResource.value() as MatchRecord[]) || []).filter(m => m.status === 'completed')
  );

  readonly isInitialLoading = computed(() => this.matchesResource.isLoading() && !this.matchesResource.hasValue());

  readonly hasError = computed(() => !!this.matchesResource.error());

  reload(): void {
    this.matchesResource.reload();
  }

  matchesWithEvents = computed<{match: MatchRecord; events: MatchEventRecord[]}[]>(() =>
    this.relevantMatches().map(match => ({match, events: goalsAsEvents(match.goals ?? [])}))
  );
}
