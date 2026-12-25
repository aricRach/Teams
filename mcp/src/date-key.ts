/** The groups play in Israel. The app uses the device's local day; the server says the zone explicitly. */
export const TIME_ZONE = 'Asia/Jerusalem';

const israelDate = new Intl.DateTimeFormat('en-GB', {
  timeZone: TIME_ZONE, day: '2-digit', month: '2-digit', year: 'numeric',
});

const israelTime = new Intl.DateTimeFormat('en-GB', {
  timeZone: TIME_ZONE, hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
});

/** dd-mm-yyyy, the same key format as formatDateToString. Works on any server clock, including UTC. */
export const toIsraelDateKey = (date: Date) => israelDate.format(date).replaceAll('/', '-');

/** HH:mm in Israel. */
export const toIsraelTime = (date: Date) => israelTime.format(date);

/** '2026-12-24' -> '24-12-2026', or null when it is not a YYYY-MM-DD date. */
export function isoDateToDateKey(isoDate: string): string | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  return match ? `${match[3]}-${match[2]}-${match[1]}` : null;
}

/** '24-12-2026' -> '2026-12-24' */
export function dateKeyToIsoDate(dateKey: string): string {
  const [day, month, year] = dateKey.split('-');
  return `${year}-${month}-${day}`;
}

const israelClock = new Intl.DateTimeFormat('en-GB', {
  timeZone: TIME_ZONE, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
});

/** Milliseconds Israel is ahead of UTC at `instant` (2 or 3 hours). */
function israelOffsetMs(instant: number): number {
  const parts = Object.fromEntries(israelClock.formatToParts(new Date(instant)).map(part => [part.type, part.value]));
  const wallClock = Date.UTC(+parts['year'], +parts['month'] - 1, +parts['day'], +parts['hour'], +parts['minute'], +parts['second']);
  return wallClock - Math.floor(instant / 1000) * 1000;
}

/** The instant of a wall-clock time in Israel: '2026-12-24', '20:30' -> 18:30 UTC. Null for a bad date or time. */
export function israelDateTimeToDate(isoDate: string, time: string): Date | null {
  const dateMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  const timeMatch = /^([01]\d|2[0-3]):([0-5]\d)(?::([0-5]\d))?$/.exec(time);
  if (!dateMatch || !timeMatch) return null;
  const wallClock = Date.UTC(+dateMatch[1], +dateMatch[2] - 1, +dateMatch[3], +timeMatch[1], +timeMatch[2], +(timeMatch[3] ?? 0));
  // Guess with the offset at the wall-clock time, then correct once in case that guess crossed a DST change.
  const guess = wallClock - israelOffsetMs(wallClock);
  return new Date(wallClock - israelOffsetMs(guess));
}
