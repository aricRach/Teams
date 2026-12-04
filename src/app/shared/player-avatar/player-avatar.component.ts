import {Component, computed, input, linkedSignal} from '@angular/core';
import {TeamColorDirective} from '../../directives/team-color.directive';
import {nameInitials} from './initials.util';
import {ratingTier} from './rating-tier.util';

/**
 * A player's round picture, FotMob style: the photo (or initials when there is none or it fails to load),
 * a ring in the team color, and optional badges for the rating, goals and own goals.
 */
@Component({
  selector: 'app-player-avatar',
  imports: [TeamColorDirective],
  templateUrl: './player-avatar.component.html',
  styleUrl: './player-avatar.component.scss',
})
export class PlayerAvatarComponent {
  readonly name = input.required<string>();
  readonly photoUrl = input<string | undefined>();
  readonly size = input(56);
  readonly ringColor = input<string | undefined>();
  readonly rating = input<number | null>(null);
  readonly goals = input(0);
  readonly ownGoals = input(0);

  // Resets when the photo changes, so a new URL gets its own chance to load.
  protected readonly imageFailed = linkedSignal(() => {
    this.photoUrl();
    return false;
  });

  protected readonly showPhoto = computed(() => !!this.photoUrl() && !this.imageFailed());
  protected readonly initials = computed(() => nameInitials(this.name()));
  protected readonly sizeStyle = computed(() => `${this.size()}px`);

  // Old player docs can have no rating or a text one ("7"), so only a real number gets a badge.
  private readonly numericRating = computed(() => {
    const rating = this.rating();
    const value = Number(rating);
    return rating === null || rating === undefined || !Number.isFinite(value) ? null : value;
  });

  protected readonly ratingLabel = computed(() => this.numericRating()?.toFixed(1) ?? '');

  protected readonly ratingTier = computed(() => ratingTier(this.numericRating() ?? 0));

  protected readonly ownGoalLabel = computed(() => this.ownGoals() > 1 ? `OG x${this.ownGoals()}` : 'OG');

  // One ball per goal.
  protected readonly goalIcons = computed(() => Array.from({length: this.goals()}));
}
