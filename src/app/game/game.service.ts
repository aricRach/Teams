import {computed, inject, Injectable, linkedSignal} from '@angular/core';
import {LiveMatchResumeService} from '../live-match-resume/live-match-resume.service';
import {PlayersService} from '../players/players.service';
import {MatchEventsManagerService} from '../match-event-manager/services/match-events-manager.service';
import {ComputedStatisticsService} from '../statistics/services/computed-statistics.service';
import {collapseExtraTeams} from '../utils/collapse-extra-teams.util';
import {ModalsService, PopupsService} from 'ui';
import {createMutation} from '../shared/optimistic/run-optimistic';
import {gameDetailsFromScore} from './utils/game-result.util';

export type GameMode = 'single' | 'league';

@Injectable()
export class GameService {

  playersService = inject(PlayersService);
  matchEventsService = inject(MatchEventsManagerService);
  computedStatsService = inject(ComputedStatisticsService);
  private modalsService = inject(ModalsService);
  private popupsService = inject(PopupsService);
  private liveMatchResumeService = inject(LiveMatchResumeService);

  computedStats = computed(() => this.computedStatsService.statsMap())

  // A running match sets the mode, also when it's resumed while this page is open. When it ends the
  // mode stays as it was; with no match yet, start in League.
  readonly mode = linkedSignal<GameMode | null, GameMode>({
    source: this.matchEventsService.liveMode,
    computation: (liveMode, previous) => liveMode ?? previous?.value ?? 'league',
  });

  constructor() {
    // Live games that weren't resumed on this device: ask again before new games are started on top of them.
    void this.liveMatchResumeService.checkForLiveMatches();
  }
  readonly teamCountOptions = [2, 3, 4];
  // The game page's team count. The game services and the layout read it from here.
  readonly teamCount = this.playersService.numberOfTeams;

  // While a match is running, neither the mode nor the number of teams can change.
  readonly isSetupLocked = computed(() => this.matchEventsService.liveMode() !== null);

  setMode(mode: GameMode): void {
    if (this.isSetupLocked()) return;
    this.mode.set(mode);
  }

  setTeamCount(count: number): void {
    if (this.isSetupLocked()) return;
    const teams = this.playersService.getTeams();
    const shownTeams = collapseExtraTeams(teams, count);
    const bench = this.playersService.allPlayersLabel;
    const movedCount = shownTeams[bench].players.length - (teams[bench]?.players.length ?? 0);
    if (movedCount === 0) {
      this.playersService.setNumberOfTeams(count);
      return;
    }

    // Lowering the count moves the hidden teams' players to the bench and saves it, so every page agrees.
    this.modalsService.openConfirmModal({
      title: 'Lower the number of teams?',
      confirmBtn: 'move to bench',
      description: `${movedCount} players from the removed teams will move to the bench.`,
    }).afterClosed().subscribe((confirmed: string) => {
      if (!confirmed) return;
      this.playersService.setNumberOfTeams(count);
      this.playersService.setTeams(shownTeams);
      void this.playersService.savePlayers.run(undefined, true);
    });
  }

  readonly teamBuilderUrl = computed(() => this.playersService.groupUrl('teams'));

  /**
   * Saves the result of the live match on `slot`, from the score the game page shows (its goals are already on the
   * match). `run` returns false when the save failed: the match stays live so End can be pressed again.
   */
  readonly endGame = createMutation<[teams: {team1: string; team2: string}, slot: number, score: Record<string, number>], boolean>({
    run: (teams, slot, score) => this.matchEventsService.endGameAndPersist(gameDetailsFromScore(teams, score), slot),
    onSuccess: (isGameGroupSelected) => {
      // The board and the fantasy flag below belong to the selected group, not to the game that just ended.
      if (!isGameGroupSelected) return;
      // Moves on the game page aren't saved one by one: keep the teams that just played.
      void this.playersService.savePlayers.run(undefined, true);
      void this.clearFantasyActiveIfNoLiveMatch();
    },
    onError: (error) => {
      console.error(error);
      this.popupsService.addErrorPopOut('Could not end the game, so it is still live. Press End again.');
    },
  });

  private async clearFantasyActiveIfNoLiveMatch(): Promise<void> {
    if (this.matchEventsService.hasAnyLiveMatch()) return;
    try {
      await this.playersService.setFantasyMetaIsActive(false);
    } catch (e) {
      console.error('Failed to clear fantasy meta isActive flag:', e);
    }
  }
}
