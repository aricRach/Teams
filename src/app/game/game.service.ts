import {computed, inject, Injectable, linkedSignal} from '@angular/core';
import {LiveMatchResumeService} from '../live-match-resume/live-match-resume.service';
import {firstValueFrom} from 'rxjs';
import {PlayersService} from '../players/players.service';
import {GameDetails, GameStatus, MatchEventsManagerService} from '../match-event-manager/services/match-events-manager.service';
import {ComputedStatisticsService} from '../statistics/services/computed-statistics.service';
import {isScoringEvent} from '../match-event-manager/utils/scoring.util';
import {MatchEventRecord} from '../match-event-manager/models/match-event.model';
import {collapseExtraTeams} from '../utils/collapse-extra-teams.util';
import {ModalsService, PopupsService} from 'ui';
import {MatchEventsApiService} from '../match-event-manager/services/match-events-api.service';
import {createMutation} from '../shared/optimistic/run-optimistic';

export type GameMode = 'single' | 'league';

@Injectable()
export class GameService {

  playersService = inject(PlayersService);
  matchEventsService = inject(MatchEventsManagerService);
  computedStatsService = inject(ComputedStatisticsService);
  private modalsService = inject(ModalsService);
  private popupsService = inject(PopupsService);
  private matchEventsApiService = inject(MatchEventsApiService);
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
   * Reads the match's events, saves the result and their goals on the match. `run` returns false when the game
   * could not be ended (the read or the save failed): the match stays live so End can be pressed again.
   */
  readonly endGame = createMutation<[teams: any, slot: number], void>({
    run: (teams, slot) => this.saveEndedGame(teams, slot),
    onSuccess: () => {
      // Moves on the game page aren't saved one by one: keep the teams that just played.
      void this.playersService.savePlayers.run(undefined, true);
      void this.clearFantasyActiveIfNoLiveMatch();
    },
    onError: (error) => {
      console.error(error);
      this.popupsService.addErrorPopOut('Could not end the game, so it is still live. Press End again.');
    },
  });

  private async saveEndedGame(teams: any, slot: number): Promise<void> {
    let team1Score = 0;
    let team2Score = 0;
    const groupId = this.playersService.selectedGroup()?.id;
    const matchId = this.matchEventsService.liveMatchIdFor(slot);
    // Read once: the score comes from them, and their goals are saved on the match.
    // If the read fails nothing is saved: ending without them would store a 0-0 match with no goals.
    let events: MatchEventRecord[] = [];
    if (groupId && matchId) {
      events = await firstValueFrom(this.matchEventsApiService.getEvents(groupId, matchId));
      events.forEach(event => {
        if (isScoringEvent(event)) {
          if (event.teamKey === teams.team1) team1Score++;
          if (event.teamKey === teams.team2) team2Score++;
        }
      });
    }

    let gameStatus: GameStatus = GameStatus.Decided;
    let winner = '';
    let loser = '';
    let wonTeamScore = 0;
    let loseTeamScore = 0;

    if (team1Score > team2Score) {
      winner = teams.team1;
      loser = teams.team2;
      wonTeamScore = team1Score;
      loseTeamScore = team2Score;
    } else if (team2Score > team1Score) {
      winner = teams.team2;
      loser = teams.team1;
      wonTeamScore = team2Score;
      loseTeamScore = team1Score;
    } else {
      gameStatus = GameStatus.Draw;
      winner = teams.team1;
      loser = teams.team2;
      wonTeamScore = team1Score;
      loseTeamScore = team2Score;
    }

    const gameDetails: GameDetails = {gameStatus, winner, loser, wonTeamScore, loseTeamScore};

    await this.matchEventsService.endGameAndPersist(gameDetails, events, slot);
  }

  private async clearFantasyActiveIfNoLiveMatch(): Promise<void> {
    if (this.matchEventsService.hasAnyLiveMatch()) return;
    try {
      await this.playersService.setFantasyMetaIsActive(false);
    } catch (e) {
      console.error('Failed to clear fantasy meta isActive flag:', e);
    }
  }
}
