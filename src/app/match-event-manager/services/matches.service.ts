import {computed, inject, Injectable} from '@angular/core';
import {PlayersService} from '../../players/players.service';
import {InnerTab} from '../../shared/inner-tabs/inner-tabs.component';

@Injectable({
  providedIn: 'root',
})
export class MatchesService {

  playersService = inject(PlayersService);

  readonly innerTabs= computed(() => ([
    {
      link: 'timeline',
      tourId: 'matches-timeline',
      title: 'Timeline',
      tooltip: '',
      isDisabled: false,
    },
    {
      link: 'league',
      tourId: 'matches-league',
      title: 'League',
      tooltip: '',
      isDisabled: false,
    },
    ...(
      this.playersService.isAdmin() ? [{
      link: 'manage-events',
      tourId: 'matches-manage-events',
      title: 'Manage events',
      tooltip: '',
      isDisabled: false,
      show: true
    }] : []),
  ]));

}
