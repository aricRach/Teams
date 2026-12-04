export interface TouchPoint {
  x: number;
  y: number;
}

/** How far a finger has to travel sideways to count as a swipe. */
const MIN_SWIPE_DISTANCE = 60;
/** Swipes starting this close to the screen's side are left to the browser (iPhone "back" gesture). */
const SCREEN_EDGE = 24;

/**
 * 'next' for a swipe to the left, 'previous' for a swipe to the right, null for anything else:
 * too short, more up/down than sideways (scrolling), or started at the screen's side.
 */
export function swipeDirection(start: TouchPoint, end: TouchPoint, screenWidth: number): 'previous' | 'next' | null {
  if (start.x < SCREEN_EDGE || start.x > screenWidth - SCREEN_EDGE) return null;
  const sideways = end.x - start.x;
  const upDown = end.y - start.y;
  if (Math.abs(sideways) < MIN_SWIPE_DISTANCE || Math.abs(sideways) < Math.abs(upDown) * 1.5) return null;
  return sideways < 0 ? 'next' : 'previous';
}
