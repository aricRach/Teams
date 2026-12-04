import {Component, input, output} from '@angular/core';
import {PlayerAvatarComponent} from '../player-avatar/player-avatar.component';
import {PitchPlayerTap, TeamPitchPlayer} from './team-pitch-player.model';

/**
 * One team on a small striped field: avatars in rows. Used by Team Builder (tap a player to move them; the page puts
 * cdkDropList on this element so bench players can be dropped on) and by the live team draft (read-only).
 */
@Component({
  selector: 'app-team-pitch',
  imports: [PlayerAvatarComponent],
  templateUrl: './team-pitch.component.html',
  styleUrl: './team-pitch.component.scss',
})
export class TeamPitchComponent<T extends TeamPitchPlayer> {
  readonly rows = input.required<T[][]>();
  readonly color = input<string | undefined>();
  readonly canEdit = input(false);
  readonly showRating = input(false);
  /** Gets a "C" badge on their avatar. */
  readonly captainId = input<string | null>(null);
  /** Flashes once, e.g. the player just picked in a draft. */
  readonly highlightedId = input<string | null>(null);
  /** Emitted while the click is handled, so the page can place the move menu next to the tapped player. */
  readonly playerTap = output<PitchPlayerTap<T>>();
}
