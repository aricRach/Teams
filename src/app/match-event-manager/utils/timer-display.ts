export function formatElapsedMsAsMmSs(elapsedMs: number): string {
  const totalSeconds = Math.floor(elapsedMs / 1000);
  const seconds = totalSeconds % 60;
  const minutes = Math.floor(totalSeconds / 60);
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

/** Saved minute: whole minutes played, so 0 during the first minute. */
export function elapsedMsToGameMinute(elapsedMs: number): number {
  return Math.floor(elapsedMs / 60000);
}

/** Minute as shown to people, football style: the first minute (saved as 0) shows as 1'. */
export function toDisplayMinute(minute: number | null | undefined): number | null {
  return minute == null ? null : minute + 1;
}

/** A goal time typed by hand: the minute ("12"), the clock ("12:45"), or empty for 00:00. */
export const GOAL_TIME_PATTERN = /^(\d{1,3}(:[0-5]\d)?)?$/;

// Elapsed ms of a typed goal time, as the clock read: "12" is 12:00, so Match Events shows what was typed.
export function parseGoalTimeToMs(value: string): number {
  if (!value || !GOAL_TIME_PATTERN.test(value)) return 0;
  const [minutes, seconds = '0'] = value.split(':');
  return (parseInt(minutes, 10) * 60 + parseInt(seconds, 10)) * 1000;
}
