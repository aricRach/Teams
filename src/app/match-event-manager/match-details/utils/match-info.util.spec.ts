import {MatchRecord} from '../../models/match-event.model';
import {buildMatchInfo} from './match-info.util';

describe('buildMatchInfo', () => {
  const kickoff = new Date(2026, 11, 13, 20, 15);
  const kickoffLabel = `🕒 ${kickoff.toLocaleTimeString([], {hour: '2-digit', minute: '2-digit'})}`;

  it('shows the kickoff time and the minutes played of a live-played game', () => {
    const match = {startedAt: kickoff, endedAt: new Date(2026, 11, 13, 20, 29), mode: 'single'} as MatchRecord;
    expect(buildMatchInfo(match)).toEqual([kickoffLabel, '⏱ 14 min', 'Single game']);
  });

  it('shows the kickoff time of a game still being played', () => {
    const match = {startedAt: kickoff, mode: 'league'} as MatchRecord;
    expect(buildMatchInfo(match)).toEqual([kickoffLabel, 'League']);
  });

  it('leaves the times out of a game added afterwards', () => {
    const match = {startedAt: kickoff, endedAt: kickoff, mode: 'single'} as MatchRecord;
    expect(buildMatchInfo(match)).toEqual(['Single game']);
  });
});
