import {Component, computed, input, linkedSignal} from '@angular/core';
import {CdkDragHandle} from '@angular/cdk/drag-drop';
import {compareDates} from '../../utils/date-utils';
import {Player, Statistics} from '../models/player.model';
import {nameInitials} from '../../shared/player-avatar/initials.util';

enum PlayerFormStatus {
  UP='up',
  DOWN='down',
  NATURAL='natural',
}
@Component({
  selector: 'app-player-view',
  imports: [CdkDragHandle],
  templateUrl: './player-view.component.html',
  standalone: true,
  styleUrl: './player-view.component.scss'
})
export class PlayerViewComponent {

  showRating = input.required();
  player = input.required<Player>();
  showStatistics = input.required<boolean>();
  dateStats = input<Statistics | undefined>();
  allPlayerStats = input<Map<string, Statistics>>(new Map());
  /** Off when the whole row is the drag target (Team Builder), so dragging works from anywhere on it. */
  dragHandle = input(true);

  statsText = computed(() => {
    const stats = this.dateStats();
    if(!stats || !this.showStatistics()) {
      return this.showRating() ? 'rating - ' + this.player().rating : '';
    }
    return !this.showRating() ?
      `goals: ${this.getDisplayValue(stats.goals)} - wins: ${this.getDisplayValue(stats.wins)} - loses: ${this.getDisplayValue(stats.loses)} - conceded: ${this.getDisplayValue(stats.goalsConceded)} -games: ${this.getDisplayValue(stats.games)}`
      : `rating ${this.player().rating} - goals: ${this.getDisplayValue(stats.goals)} - wins: ${this.getDisplayValue(stats.wins)} - loses: ${this.getDisplayValue(stats.loses)} -games: ${this.getDisplayValue(stats.games)}`
  })

  // Back to false when the photo changes, so a new URL gets its own chance to load.
  // The source is the URL itself, so a new player object with the same photo keeps the failed state.
  photoFailed = linkedSignal({source: () => this.player().photoUrl, computation: () => false});
  showPhoto = computed(() => !!this.player().photoUrl && !this.photoFailed());

  initials = computed(() => nameInitials(this.player().name));

  playerForm = computed(() => {
    const statsEntries = Array.from(this.allPlayerStats().entries()) as [string, Statistics][];
    return this.calculatePlayerForm(statsEntries);
  })

  getDisplayValue(value: number) {
    if(value) {
      return  value;
    }
    return value === 0 ? '0' : '';
  }

  calculatePlayerForm(statsEntries: [string, Statistics][]): PlayerFormStatus {
    if (statsEntries.length === 0) return PlayerFormStatus.NATURAL;

    const sortedStats = this.sortStatisticsByDate(statsEntries);
    const lastGame = sortedStats[sortedStats.length - 1];
    const prevGame = sortedStats[sortedStats.length - 2];

    const lastScore = this.calculatePerformanceScore(lastGame);
    const prevScore = prevGame ? this.calculatePerformanceScore(prevGame) : 0;

    // Only one game OR previous score is zero
    if (!prevGame || prevScore === 0) {
      return lastGame.goals >= 2 ? PlayerFormStatus.UP : PlayerFormStatus.NATURAL;
    }

    const ratio = lastScore / prevScore;

    // Significant drop → DOWN
    if (ratio <= 0.8) return PlayerFormStatus.DOWN;

    if (ratio >= 1.15 || lastGame.goals >= 2) return PlayerFormStatus.UP;

    return PlayerFormStatus.NATURAL;
  }

  calculatePerformanceScore(stat: Statistics) {
    return stat.goals + stat.wins * 0.3;
  }

  sortStatisticsByDate(entries: [string, Statistics][]): Statistics[] {
    return (entries || [])
      .sort(([a], [b]) => compareDates(a, b))
      .map(([date, stat]) => stat);
  }

  get PlayerFormStatus() {
    return PlayerFormStatus;
  }
}
