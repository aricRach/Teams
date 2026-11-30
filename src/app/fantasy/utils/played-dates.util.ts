import {FantasyData} from '../services/fantasy-api.service';
import {Statistics} from '../../players/models/player.model';
import {compareDates} from '../../utils/date-utils';

/** Fantasy days that have at least one played game, oldest first. */
export function findPlayedFantasyDates(fantasyData: FantasyData, statsMap: Map<string, Map<string, Statistics>>): string[] {
  const playedDates = new Set<string>();
  for (const playerDateMap of statsMap.values()) {
    for (const [date, stats] of playerDateMap.entries()) {
      if (stats.games > 0) playedDates.add(date);
    }
  }
  return Object.keys(fantasyData)
    .filter((date) => date !== 'meta' && playedDates.has(date))
    .sort(compareDates);
}
