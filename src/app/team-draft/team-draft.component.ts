import {Component, inject} from '@angular/core';
import {NgStyle} from '@angular/common';
import {ChatComponent} from 'ui';
import {TeamDraftService} from './services/team-draft.service';
import {TeamPitchComponent} from '../shared/team-pitch/team-pitch.component';

@Component({
  selector: 'app-team-draft',
  imports: [NgStyle, ChatComponent, TeamPitchComponent],
  providers: [TeamDraftService],
  templateUrl: './team-draft.component.html',
  styleUrl: './team-draft.component.scss',
})
export class TeamDraftComponent {
  protected teamDraftService = inject(TeamDraftService);
}
