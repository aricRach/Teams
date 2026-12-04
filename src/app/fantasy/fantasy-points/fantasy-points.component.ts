import {Component, inject} from '@angular/core';
import {FantasyPointsService} from '../services/fantasy-points.service';
import {FantasyResultsService} from '../services/fantasy-results.service';
import {PitchLayoutComponent} from '../../shared/layouts/pitch-layout/pitch-layout.component';
import {PitchComponent} from '../../shared/pitch/pitch.component';
import {PlayerAvatarComponent} from '../../shared/player-avatar/player-avatar.component';
import {DateFilterComponent} from '../../shared/date-filter/date-filter.component';

@Component({
  selector: 'app-fantasy-points',
  imports: [PitchLayoutComponent, PitchComponent, DateFilterComponent, PlayerAvatarComponent],
  providers: [FantasyPointsService, FantasyResultsService],
  templateUrl: './fantasy-points.component.html',
  styleUrl: './fantasy-points.component.scss'
})
export class FantasyPointsComponent {
  protected fantasyPointsService = inject(FantasyPointsService);
}
