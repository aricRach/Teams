import {Component, inject} from '@angular/core';
import {NgStyle} from '@angular/common';
import {ChatComponent} from 'ui';
import {TeamDraftService} from './services/team-draft.service';

@Component({
  selector: 'app-team-draft',
  imports: [NgStyle, ChatComponent],
  providers: [TeamDraftService],
  templateUrl: './team-draft.component.html',
  styleUrl: './team-draft.component.scss',
})
export class TeamDraftComponent {
  protected teamDraftService = inject(TeamDraftService);
}
