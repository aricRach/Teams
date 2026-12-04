import {Component, input} from '@angular/core';
import {NgStyle} from '@angular/common';
import {PlayerAvatarComponent} from '../../shared/player-avatar/player-avatar.component';
import {Player} from '../../players/models/player.model';

export const TEAMS_SHARE_CARD_ID = 'teams-share-card';

export interface ShareCardTeam {
  teamKey: string;
  name: string;
  color?: string;
  /** --team-color / --team-ink for the team's header and rings. */
  style: Record<string, string>;
  rows: Player[][];
}

/**
 * The teams as one picture for the group chat: always two pitches per row at 1080px wide,
 * whatever the screen. Drawn off screen only while the image is being made. No ratings on purpose.
 */
@Component({
  selector: 'app-teams-share-card',
  imports: [NgStyle, PlayerAvatarComponent],
  templateUrl: './teams-share-card.component.html',
  styleUrl: './teams-share-card.component.scss',
})
export class TeamsShareCardComponent {
  readonly title = input.required<string>();
  readonly teams = input.required<ShareCardTeam[]>();
  protected readonly cardId = TEAMS_SHARE_CARD_ID;
}
