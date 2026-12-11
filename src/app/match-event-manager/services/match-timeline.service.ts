import {computed, inject, Injectable, linkedSignal} from '@angular/core';
import {MatchRecord} from '../models/match-event.model';
import {PlayersService} from '../../players/players.service';
import {PlayersApiService} from '../../players/players-api.service';
import {MatchEventsApiService} from './match-events-api.service';
import {ActivatedRoute, Router} from '@angular/router';
import {rxResource} from '@angular/core/rxjs-interop';
import {of, take} from 'rxjs';
import {formatDateToString} from '../../utils/date-utils';
import {PanelScorer} from '../../game/shared/game-slot-panel.component';

export interface MatchPanelData {
  matchId: string;
  slot: number;
  teamKeys: string[];
  score: Record<string, number>;
  scorers: PanelScorer[];
  squad: Record<string, string[]>;
  aliases: Record<string, string>;
  mode: 'single' | 'league';
}
import {formatTeamLabel} from '../../utils/team-label.util';
import {buildPanelScorers} from '../utils/panel-scorers.util';

@Injectable()
export class MatchTimelineService {

  playersService = inject(PlayersService);
  private matchEventsApi = inject(MatchEventsApiService);
  private playersApiService = inject(PlayersApiService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);

  groupId = computed(() => this.playersService.selectedGroup()?.id);

  // Old matches can include players who were deactivated since; load them so their names still show.
  private inactivePlayersResource = rxResource({
    params: () => ({ groupId: this.groupId() }),
    stream: ({ params }) => {
      if (!params.groupId) return of([]);
      return this.playersApiService.getPlayers(params.groupId, false).pipe(take(1));
    },
  });

  private playerNameMap = computed<Map<string, string>>(() => {
    const map = new Map<string, string>();
    const inactivePlayers = this.inactivePlayersResource.hasValue() ? this.inactivePlayersResource.value() : [];
    [...inactivePlayers, ...this.playersService.flattenPlayers(false, true)].forEach((p) => {
      if (p.id) map.set(p.id, p.name);
    });
    return map;
  });

  matchPanelsData = computed<MatchPanelData[]>(() => {
    const matches = [...this.matchesForSelectedDate()].sort(
      (a, b) => (a.createdAt?.seconds || 0) - (b.createdAt?.seconds || 0)
    );
    const nameMap = this.playerNameMap();

    const resolveNames = (ids?: string[]): string[] =>
      (ids || []).map((id) => nameMap.get(id) ?? id);
    const scorerName = (playerId: string | undefined): string =>
      (playerId && nameMap.get(playerId)) || 'Goal';

    return matches.map((match: MatchRecord, index: number): MatchPanelData => {
      const winnerName = match.winner
        ? formatTeamLabel(match.winner, match.teamAliasSnapshot?.[match.winner])
        : 'Team A';
      const loserName = match.loser
        ? formatTeamLabel(match.loser, match.teamAliasSnapshot?.[match.loser])
        : 'Team B';
      const isDraw = match.gameStatus === 'draw';
      const winnerScore = match.wonTeamScore || 0;
      const loserScore = match.loseTeamScore || 0;

      const teamKeys = [match.winner, match.loser].filter((k): k is string => !!k);

      const scorers = buildPanelScorers(match.goals ?? [], scorerName);

      const score: Record<string, number> = {};
      if (match.winner) score[match.winner] = match.wonTeamScore || 0;
      if (match.loser) score[match.loser] = match.loseTeamScore || 0;

      const squad: Record<string, string[]> = {};
      if (match.winner) squad[match.winner] = resolveNames(match.winnerPlayerIds);
      if (match.loser) squad[match.loser] = resolveNames(match.loserPlayerIds);

      return {
        matchId: match.id!,
        slot: index + 1,
        teamKeys,
        score,
        scorers,
        squad,
        aliases: match.teamAliasSnapshot || {},
        mode: match.mode === 'league' ? 'league' : 'single',
      };
    });
  });

  private linkedDate = this.route.snapshot.queryParamMap.get('date');

  // Keeps the picked day while it still has matches. Otherwise the ?date from the link
  // (coming back from a match page) when that day has matches, else the first day.
  selectedDate = linkedSignal<string[], string>({
    source: () => this.availableDates(),
    computation: (dates, previous) => {
      if (previous && dates.includes(previous.value)) return previous.value;
      if (this.linkedDate && dates.includes(this.linkedDate)) return this.linkedDate;
      return dates[0] ?? '';
    },
  });

  matchesResource = rxResource({
    params: () => ({ groupId: this.groupId() }),
    stream: ({ params }) => {
      if (!params.groupId) return of([]);
      return this.matchEventsApi.getMatches(params.groupId);
    },
  });

  availableDates = computed<string[]>(() => {
    const dates = new Set<string>();
    this.completedMatches().forEach((match: MatchRecord) => {
      if (match.createdAt?.seconds) {
        dates.add(formatDateToString(new Date(match.createdAt.seconds * 1000)));
      }
    });
    return Array.from(dates);
  });

  matchesForSelectedDate = computed(() => {
    const date = this.selectedDate();
    if (!date) return [];
    return this.completedMatches().filter((m: MatchRecord) => {
      if (!m.createdAt?.seconds) return false;
      return formatDateToString(new Date(m.createdAt.seconds * 1000)) === date;
    });
  });

  completedMatches = computed(() => {
    return ((this.matchesResource.value() as MatchRecord[]) || []).filter(
      (m: MatchRecord) => m.status === 'completed'
    );
  });

  isLoading = computed(() => this.matchesResource.isLoading() && !this.matchesResource.hasValue());

  hasError = computed(() => !!this.matchesResource.error());

  hasNoMatches = computed(() => this.matchPanelsData().length === 0);

  reload(): void {
    this.matchesResource.reload();
  }

  matchUrl(matchId: string): string {
    return this.playersService.groupUrl('match', matchId);
  }

  onDateChange(date: string) {
    this.selectedDate.set(date);
    // Kept in the link (replacing it, not adding history), so Back from a match returns to this day.
    void this.router.navigate([], {relativeTo: this.route, queryParams: {date}, replaceUrl: true});
  }

}
