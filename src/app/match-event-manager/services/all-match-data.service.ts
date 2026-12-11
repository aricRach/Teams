import {computed, inject, Injectable} from '@angular/core';
import {MatchEventsApiService} from './match-events-api.service';
import {PlayersService} from '../../players/players.service';
import {MatchRecord} from '../models/match-event.model';
import {rxResource} from '@angular/core/rxjs-interop';
import {of} from 'rxjs';

/** Every completed match with its goals (saved on the match), for the statistics. */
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

  completedMatches = computed<MatchRecord[]>(() =>
    ((this.matchesResource.value() as MatchRecord[]) || []).filter(m => m.status === 'completed')
  );

  readonly isInitialLoading = computed(() => this.matchesResource.isLoading() && !this.matchesResource.hasValue());

  readonly hasError = computed(() => !!this.matchesResource.error());

  reload(): void {
    this.matchesResource.reload();
  }
}
