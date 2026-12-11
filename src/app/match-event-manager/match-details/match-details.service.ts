import {computed, inject, Injectable, resource} from '@angular/core';
import {ActivatedRoute, Router} from '@angular/router';
import {toSignal} from '@angular/core/rxjs-interop';
import {map} from 'rxjs';
import {PlayersService} from '../../players/players.service';
import {MatchDetailsApiService} from './match-details-api.service';
import {formatDateToString} from '../../utils/date-utils';
import {formatTeamLabel} from '../../utils/team-label.util';
import {splitIntoPitchRows} from '../../shared/pitch/pitch-rows.util';
import {matchScore, matchTeamKeys} from './utils/match-result.util';
import {buildMatchLineups, KnownPlayer, LineupPlayer} from './utils/match-lineups.util';
import {buildGoalColumns} from './utils/goal-list.util';
import {findMatchNeighbours} from './utils/match-navigation.util';
import {buildMatchInfo} from './utils/match-info.util';
import {buildDayTable} from './utils/day-table.util';
import {swipeDirection, TouchPoint} from './utils/swipe.util';

export interface MatchTeamHeader {
  teamKey: string;
  label: string;
  color?: string;
  score: number;
}

export interface PitchHalf {
  teamKey: string;
  color?: string;
  rows: LineupPlayer[][];
}

@Injectable()
export class MatchDetailsService {
  private playersService = inject(PlayersService);
  private matchDetailsApi = inject(MatchDetailsApiService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);

  private matchId = toSignal(this.route.paramMap.pipe(map(params => params.get('matchId') ?? '')), {initialValue: ''});
  private groupId = computed<string | undefined>(() => this.playersService.selectedGroup()?.id);

  private matchResource = resource({
    params: () => {
      const groupId = this.groupId();
      const matchId = this.matchId();
      return groupId && matchId ? {groupId, matchId} : undefined;
    },
    loader: async ({params}) => {
      const [match, inactivePlayers] = await Promise.all([
        this.matchDetailsApi.getMatch(params.groupId, params.matchId),
        this.matchDetailsApi.getInactivePlayers(params.groupId),
      ]);
      return {match, inactivePlayers};
    },
  });

  // Loaded once per group: moving between matches only loads the new match.
  private finishedMatchesResource = resource({
    params: () => {
      const groupId = this.groupId();
      return groupId ? {groupId} : undefined;
    },
    loader: ({params}) => this.matchDetailsApi.getFinishedMatches(params.groupId),
  });

  private finishedMatches = computed(() => this.finishedMatchesResource.hasValue() ? this.finishedMatchesResource.value() : []);

  private neighbours = computed(() => {
    const matchList = this.finishedMatches().map(match => ({id: match.id!, createdAtSeconds: match.createdAt.seconds}));
    return findMatchNeighbours(matchList, this.matchId());
  });

  previousMatchUrl = computed(() => {
    const previousId = this.neighbours()?.previousId;
    return previousId ? this.playersService.groupUrl('match', previousId) : null;
  });

  nextMatchUrl = computed(() => {
    const nextId = this.neighbours()?.nextId;
    return nextId ? this.playersService.groupUrl('match', nextId) : null;
  });

  /** "Match 2 of 4" on its day; empty until the list has loaded. */
  matchOfDayLabel = computed(() => {
    const neighbours = this.neighbours();
    return neighbours ? `Match ${neighbours.numberInDay} of ${neighbours.dayCount}` : '';
  });

  private details = computed(() => this.matchResource.hasValue() ? this.matchResource.value() : undefined);

  // Only finished matches are shown; a live, abandoned or voided one counts as not found.
  private match = computed(() => {
    const match = this.details()?.match;
    return match?.status === 'completed' ? match : null;
  });

  private teamKeys = computed(() => {
    const match = this.match();
    return match ? matchTeamKeys(match) : [];
  });

  private playersById = computed(() => {
    const playersById = new Map<string, KnownPlayer>();
    const inactivePlayers = this.details()?.inactivePlayers ?? [];
    [...inactivePlayers, ...this.playersService.flattenPlayers(false, true)].forEach(player => playersById.set(player.id, player));
    return playersById;
  });

  isLoading = computed(() => this.matchResource.isLoading());
  // The match list too: without it the arrows and the day table would vanish with no message.
  hasError = computed(() => !!this.matchResource.error() || !!this.finishedMatchesResource.error());
  notFound = computed(() => !!this.details() && !this.match());

  matchDate = computed(() => {
    const seconds = this.match()?.createdAt?.seconds;
    return seconds ? new Date(seconds * 1000) : null;
  });

  teamHeaders = computed<MatchTeamHeader[]>(() => {
    const match = this.match();
    if (!match) return [];
    const score = matchScore(match);
    return this.teamKeys().map(teamKey => ({
      teamKey,
      label: formatTeamLabel(teamKey, match.teamAliasSnapshot?.[teamKey] ?? this.playersService.teamAliases()[teamKey]),
      color: this.playersService.teamColors()[teamKey],
      score: score[teamKey] ?? 0,
    }));
  });

  // The day's league table before and after this match; empty for a single game.
  dayTable = computed(() => {
    const match = this.match();
    return match ? buildDayTable(this.finishedMatches(), match, this.playersService.teamAliases()) : [];
  });
  showDayTable = computed(() => this.dayTable().length > 0);

  /** "⏱ 14 min", "League" or "Single game". */
  matchInfo = computed(() => {
    const match = this.match();
    return match ? buildMatchInfo(match) : [];
  });

  // First team on the top half, second on the bottom. The smaller rows sit next to the halfway line,
  // so the top team's rows are flipped.
  pitchHalves = computed<PitchHalf[]>(() => {
    const match = this.match();
    if (!match) return [];
    const teamKeys = this.teamKeys();
    const lineups = buildMatchLineups(match, teamKeys, this.playersById());
    return teamKeys.map((teamKey, index) => {
      const rows = splitIntoPitchRows(lineups[teamKey] ?? []);
      return {
        teamKey,
        color: this.playersService.teamColors()[teamKey],
        rows: index === 0 ? rows.reverse() : rows,
      };
    });
  });

  showPitch = computed(() => this.pitchHalves().some(half => half.rows.length > 0));
  showNoLineup = computed(() => !!this.match() && !this.showPitch());

  private scorerName = (playerId: string | undefined): string =>
    (playerId && this.playersById().get(playerId)?.name) || 'Goal';

  goalColumns = computed(() => buildGoalColumns(this.match()?.goals ?? [], this.teamKeys(), this.scorerName));
  hasGoals = computed(() => this.goalColumns().some(column => column.length > 0));

  timelineUrl = computed(() => this.playersService.groupUrl('matches', 'timeline'));

  // Back to the timeline on this match's day.
  timelineQueryParams = computed(() => {
    const date = this.matchDate();
    return date ? {date: formatDateToString(date)} : {};
  });

  // Keyboard ← / →, same as the arrow buttons. Ignored while typing in a field.
  goToNeighbour(event: Event, direction: 'previous' | 'next'): void {
    const target = event.target as HTMLElement | null;
    if (target?.closest('input, textarea, select, [contenteditable="true"]')) return;
    const url = direction === 'previous' ? this.previousMatchUrl() : this.nextMatchUrl();
    if (url) void this.router.navigateByUrl(url);
  }

  // Phone swipe: left for the next match, right for the previous one.
  private swipeStart: TouchPoint | null = null;

  startSwipe(event: TouchEvent): void {
    const touch = event.touches[0];
    this.swipeStart = event.touches.length === 1 ? {x: touch.clientX, y: touch.clientY} : null;
  }

  endSwipe(event: TouchEvent): void {
    const start = this.swipeStart;
    this.swipeStart = null;
    const touch = event.changedTouches[0];
    if (!start || !touch) return;
    const direction = swipeDirection(start, {x: touch.clientX, y: touch.clientY}, window.innerWidth);
    if (direction) this.goToNeighbour(event, direction);
  }

  reload(): void {
    this.matchResource.reload();
    this.finishedMatchesResource.reload();
  }
}
