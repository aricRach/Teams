import {Component, inject} from '@angular/core';
import {TeamOfTheWeekService} from './services/team-of-the-week.service';
import {MatTooltip} from '@angular/material/tooltip';
import {PitchLayoutComponent} from '../shared/layouts/pitch-layout/pitch-layout.component';
import {PitchComponent} from '../shared/pitch/pitch.component';

@Component({
  selector: 'app-team-of-the-week',
  imports: [MatTooltip, PitchLayoutComponent, PitchComponent],
  templateUrl: './team-of-the-week.component.html',
  standalone: true,
  styleUrl: './team-of-the-week.component.scss',
  providers: [TeamOfTheWeekService]
})
export class TeamOfTheWeekComponent {
  protected teamOfTheWeekService = inject(TeamOfTheWeekService);
}
