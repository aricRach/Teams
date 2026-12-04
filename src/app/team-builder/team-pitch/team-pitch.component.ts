import {Component, input, output} from '@angular/core';
import {PlayerAvatarComponent} from '../../shared/player-avatar/player-avatar.component';
import {Player} from '../../players/models/player.model';

export interface PitchPlayerTap {
  player: Player;
  event: MouseEvent;
}

/**
 * One team on a small striped field in Team Builder's pitch view: avatars in rows, tap a player to move them.
 * The page puts cdkDropList on this element, so bench players can be dropped onto the pitch.
 */
@Component({
  selector: 'app-team-pitch',
  imports: [PlayerAvatarComponent],
  templateUrl: './team-pitch.component.html',
  styleUrl: './team-pitch.component.scss',
})
export class TeamPitchComponent {
  readonly rows = input.required<Player[][]>();
  readonly color = input<string | undefined>();
  readonly canEdit = input(false);
  readonly showRating = input(false);
  /** Emitted while the click is handled, so the page can place the move menu next to the tapped player. */
  readonly playerTap = output<PitchPlayerTap>();
}
