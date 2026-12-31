/** The item a tip points at, or null when it isn't on the page (e.g. still loading, or no draft is open). */
export function findTourTarget(stepId: string): HTMLElement | null {
  const target = document.querySelector<HTMLElement>(`[data-tour="${stepId}"]`);
  // On small screens the nav links are inside the hamburger menu, so the tip points at its button.
  const menuButton = target?.querySelector<HTMLElement>('.nav-button');
  if (menuButton && isShown(menuButton)) return menuButton;
  return target && isShown(target) ? target : null;
}

/** Centers the item in the page and in a swipeable tabs row, so a bar at the bottom of the screen can't cover it. */
export function scrollToTourTarget(target: HTMLElement) {
  const {height} = target.getBoundingClientRect();
  target.scrollIntoView({block: height < window.innerHeight ? 'center' : 'start', inline: 'center', behavior: 'instant'});
}

/** Where the item is on the screen. The nav links are taller than the bar they're in, so they are measured themselves. */
export function measureTourTarget(target: HTMLElement): DOMRect {
  const navLinks = [...target.querySelectorAll('.nav-item')].map(link => link.getBoundingClientRect());
  if (!navLinks.length) return target.getBoundingClientRect();
  const left = Math.min(...navLinks.map(link => link.left));
  const top = Math.min(...navLinks.map(link => link.top));
  const right = Math.max(...navLinks.map(link => link.right));
  const bottom = Math.max(...navLinks.map(link => link.bottom));
  return new DOMRect(left, top, right - left, bottom - top);
}

function isShown(element: HTMLElement): boolean {
  return element.getClientRects().length > 0;
}
