import {NavigationError} from '@angular/router';

// Chrome/Edge, Firefox and Safari word a failed lazy-route download differently.
const CHUNK_LOAD_ERROR = /dynamically imported module|Importing a module script failed/i;
const RELOADED_URL_KEY = 'chunkErrorReloadedUrl';

/**
 * A lazy page whose file no longer exists: the app stayed open (often the installed app) while a
 * new version was deployed, and the old page files were replaced. Clicking a link then did nothing.
 * Load the page fresh, which brings the new version. Only once per URL, so a real outage can't loop.
 */
export function reloadOnChunkLoadError(navigationError: NavigationError): void {
  if (!CHUNK_LOAD_ERROR.test(String(navigationError.error?.message ?? navigationError.error))) return;
  if (sessionStorage.getItem(RELOADED_URL_KEY) === navigationError.url) return;
  sessionStorage.setItem(RELOADED_URL_KEY, navigationError.url);
  // Hash routing: changing only the hash doesn't load the page, so reload after it.
  window.location.hash = navigationError.url;
  window.location.reload();
}
