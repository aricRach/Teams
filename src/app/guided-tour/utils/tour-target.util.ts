/** The item a tip points at, or null when it isn't on the page (e.g. still loading, or no draft is open). */
export function findTourTarget(stepId: string): HTMLElement | null {
  const target = document.querySelector<HTMLElement>(`[data-tour="${stepId}"]`);
  return target && target.getClientRects().length > 0 ? target : null;
}

/** Centers the item in the page and in a swipeable tabs row, so a bar at the bottom of the screen can't cover it. */
export function scrollToTourTarget(target: HTMLElement) {
  const {height} = target.getBoundingClientRect();
  target.scrollIntoView({block: height < window.innerHeight ? 'center' : 'start', inline: 'center', behavior: 'instant'});
}
