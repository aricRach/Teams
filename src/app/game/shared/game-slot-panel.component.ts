import { Component, computed, effect, input, output, signal, viewChild } from '@angular/core';
import { StopwatchComponent } from '../../stopwatch/stopwatch.component';
import { TeamLabelPipe } from '../../pipes/team-label.pipe';
import { TeamColorDirective } from '../../directives/team-color.directive';
import { LiveMatch } from '../../match-event-manager/services/match-events-manager.service';
import { liveMatchElapsedMs } from '../../match-event-manager/utils/live-match-elapsed.util';
import { MatchGoal } from '../../match-event-manager/models/match-event.model';

export interface ScorerOption {
  playerId: string;
  name: string;
}

export interface PanelScorer {
  name: string;
  minute: number;
  teamKey: string;
  isOwnGoal?: boolean;
  goal: MatchGoal;
  // Who the goal can be given to instead: the rest of the scoring team (the conceding team for an own goal).
  scorerOptions?: ScorerOption[];
}

type GoalMenuStep = 'menu' | 'pick' | 'confirm';

// Identifies a goal across listener updates, which bring new goal objects.
function goalKey(goal: MatchGoal): string {
  return `${goal.type}|${goal.playerId}|${goal.teamKey}|${goal.timerMs}|${goal.recordedAt ?? ''}`;
}

@Component({
  selector: 'app-game-slot-panel',
  standalone: true,
  imports: [StopwatchComponent, TeamLabelPipe, TeamColorDirective],
  templateUrl: './game-slot-panel.component.html',
  styleUrl: './game-slot-panel.component.scss'
})
export class GameSlotPanelComponent {
  slot = input.required<number>();
  teamKeys = input<string[]>([]);
  ready = input(false);
  live = input(false);
  score = input<Record<string, number>>({});
  scorers = input<PanelScorer[]>([]);
  aliases = input<Record<string, string>>({});
  colors = input<Record<string, string>>({});
  showTimer = input(true);
  label = input('Game');
  /** True when only one game can be played, so teams are picked with a single Play toggle instead of G1/G2 buttons. */
  singleSlot = input(false);
  mode = input<'single' | 'league' | null>(null);
  squad = input<Record<string, string[]>>({});
  /** True for a live game: tapping a scorer opens a menu to change the scorer or remove the goal. */
  canEditGoals = input(false);

  start = output<void>();
  pause = output<void>();
  reset = output<void>();
  end = output<void>();
  removeGoal = output<MatchGoal>();
  changeScorer = output<{ goal: MatchGoal; playerId: string }>();

  /** The live game in this panel, so a page opened during it (or after a refresh) shows its time and pause. */
  liveMatch = input<LiveMatch | null>(null);

  readonly stopwatch = viewChild(StopwatchComponent);

  // The goal whose menu is open, and which step of the menu it shows.
  private readonly openGoalKey = signal<string | null>(null);
  private readonly menuStep = signal<GoalMenuStep>('menu');

  constructor() {
    // A game started on this page already has a running (or paused) timer, so this only
    // sets the timer of a live game whose page was just opened, running or paused as it was left.
    // An effect because the stopwatch only exists once the panel has rendered its two teams, which can be
    // after the game became live, so there's no single action to start it from.
    effect(() => {
      const stopwatch = this.stopwatch();
      const liveMatch = this.liveMatch();
      if (this.live() && stopwatch && liveMatch && stopwatch.isUnused()) {
        stopwatch.resumeFrom(liveMatchElapsedMs(liveMatch, Date.now()), liveMatch.pausedAtMs !== null);
      }
    });
  }

  scorersFor(teamKey: string | undefined): PanelScorer[] {
    return this.scorers().filter((s) => s.teamKey === teamKey);
  }

  squadFor(teamKey: string | undefined): string[] {
    return (teamKey && this.squad()[teamKey]) || [];
  }

  /** The goal being fixed. Null when the sheet is closed, the game ended, or the goal is gone. */
  readonly openScorer = computed(() => {
    const key = this.openGoalKey();
    if (!key || !this.canEditGoals()) return null;
    return this.scorers().find(scorer => goalKey(scorer.goal) === key) ?? null;
  });

  readonly goalMenuStep = this.menuStep.asReadonly();

  readonly goalSheetTitle = computed(() => {
    const scorer = this.openScorer();
    if (!scorer) return '';
    return `${scorer.name}${scorer.isOwnGoal ? ' (OG)' : ''} · ${scorer.minute}'`;
  });

  readonly pickScorerPrompt = computed(() =>
    this.openScorer()?.isOwnGoal ? 'Who scored the own goal?' : 'Who scored?');

  readonly showEditGoalsHint = computed(() => this.canEditGoals() && this.scorers().length > 0);

  openGoalMenu(scorer: PanelScorer): void {
    if (!this.canEditGoals()) return;
    this.openGoalKey.set(goalKey(scorer.goal));
    this.menuStep.set('menu');
  }

  showGoalMenuStep(step: GoalMenuStep): void {
    this.menuStep.set(step);
  }

  closeGoalMenu(): void {
    this.openGoalKey.set(null);
  }

  confirmRemoveGoal(): void {
    const scorer = this.openScorer();
    if (scorer) this.removeGoal.emit(scorer.goal);
    this.closeGoalMenu();
  }

  pickScorer(playerId: string): void {
    const scorer = this.openScorer();
    if (scorer) this.changeScorer.emit({ goal: scorer.goal, playerId });
    this.closeGoalMenu();
  }
}
