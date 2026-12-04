import {Component, inject} from '@angular/core';
import {DatePipe} from '@angular/common';
import {RouterLink} from '@angular/router';
import {MatchDetailsService} from './match-details.service';
import {DataLayoutComponent} from '../../shared/layouts/data-layout/data-layout.component';
import {PlayerAvatarComponent} from '../../shared/player-avatar/player-avatar.component';
import {TeamColorDirective} from '../../directives/team-color.directive';

@Component({
  selector: 'app-match-details',
  imports: [DataLayoutComponent, PlayerAvatarComponent, TeamColorDirective, RouterLink, DatePipe],
  providers: [MatchDetailsService],
  templateUrl: './match-details.component.html',
  styleUrl: './match-details.component.scss',
  host: {
    '(document:keydown.arrowleft)': 'matchDetailsService.goToNeighbour($event, "previous")',
    '(document:keydown.arrowright)': 'matchDetailsService.goToNeighbour($event, "next")',
    '(touchstart)': 'matchDetailsService.startSwipe($event)',
    '(touchend)': 'matchDetailsService.endSwipe($event)',
  },
})
export class MatchDetailsComponent {
  protected matchDetailsService = inject(MatchDetailsService);
}
