import {computed, inject, Injectable} from '@angular/core';
import {MatchEventsApiService} from './match-events-api.service';
import {PlayersService} from '../../players/players.service';
import {MatchRecord} from '../models/match-event.model';
import {rxResource} from '@angular/core/rxjs-interop';
import {of} from 'rxjs';

/** The group's matches (goals are saved on each match), live. Every page that lists matches reads them from here. */
@Injectable({providedIn: 'root'})
export class AllMatchDataService {
  private playersService = inject(PlayersService);
  private matchEventsApi = inject(MatchEventsApiService);

  private groupId = computed(() => this.playersService.selectedGroup()?.id);

  private matchesResource = rxResource({
    params: () => ({groupId: this.groupId()}),
    stream: ({params}) => {
      if (!params.groupId) return of([]);
      return this.matchEventsApi.getMatches(params.groupId);
    }
  });

  /** Every match, newest first: live, completed, abandoned and voided. */
  // value() throws while the resource is in error, so read it only when there is one.
  readonly matches = computed<MatchRecord[]>(() => this.matchesResource.hasValue() ? this.matchesResource.value() : []);

  readonly completedMatches = computed<MatchRecord[]>(() => this.matches().filter(match => match.status === 'completed'));

  readonly isInitialLoading = computed(() => this.matchesResource.isLoading() && !this.matchesResource.hasValue());

  readonly hasError = computed(() => !!this.matchesResource.error());

  reload(): void {
    this.matchesResource.reload();
  }}
