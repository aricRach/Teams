import type { ConsentDescription } from '@cloudflare/workers-oauth-provider';
import type { Env } from './env';

const FIREBASE_SDK = 'https://www.gstatic.com/firebasejs/12.19.0';

/** Everything that came from the client (its name, domain) is chosen by whoever registered it. */
export const escapeHtml = (value: string) => value.replace(/[&<>"']/g, char => `&#${char.charCodeAt(0)};`);

/**
 * Sign in with Google (Firebase, in a popup) and allow the app, in one click. The form then posts
 * the consent handle and the Firebase refresh token back to /authorize.
 */
export function consentPage(details: ConsentDescription, handle: string, env: Env): string {
  const clientName = escapeHtml(details.clientName);
  const publisher = details.clientDomain
    ? `Published by <strong>${escapeHtml(details.clientDomain)}</strong>.`
    : 'This app registered itself, so its name is not verified.';
  const loopbackWarning = details.redirectIsLoopback
    ? '<p class="warning"><strong>This sends access to an app on your computer.</strong> Continue only if you just started connecting from it.</p>'
    : '';
  const firebaseConfig = { apiKey: env.FIREBASE_API_KEY, authDomain: env.FIREBASE_AUTH_DOMAIN, projectId: env.FIREBASE_PROJECT_ID };

  return `<!DOCTYPE html>
<html lang="en"><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Connect ${clientName} to Teams</title>
<style>
  body { font-family: system-ui, sans-serif; max-width: 30rem; margin: 3rem auto; padding: 0 1rem; line-height: 1.5; }
  button { font-size: 1rem; padding: .6rem 1.2rem; margin-right: .5rem; cursor: pointer; }
  .warning { background: #fff4e5; padding: .75rem; border-radius: .5rem; }
  #status { color: #b00020; }
</style>
</head><body>
  <h1>Connect ${clientName} to Teams?</h1>
  <p>${publisher} Access will be sent to <strong>${escapeHtml(details.redirectHost)}</strong>.</p>
  ${loopbackWarning}
  <p>${clientName} will be able to read the matches, players and statistics of the groups you are in.
     It never sees emails. Group admins can also see player ratings and add or edit matches; nothing is saved
     without asking you first.</p>
  <form id="consent" method="post">
    <input type="hidden" name="handle" value="${escapeHtml(handle)}">
    <input type="hidden" name="refreshToken">
    <button type="button" id="allow">Sign in with Google and allow</button>
    <button type="submit" name="decision" value="deny">Deny</button>
  </form>
  <p id="status"></p>
  <script type="module">
    import { initializeApp } from '${FIREBASE_SDK}/firebase-app.js';
    import { getAuth, GoogleAuthProvider, signInWithPopup } from '${FIREBASE_SDK}/firebase-auth.js';
    const auth = getAuth(initializeApp(${JSON.stringify(firebaseConfig)}));
    const form = document.getElementById('consent');
    document.getElementById('allow').onclick = async () => {
      try {
        const { user } = await signInWithPopup(auth, new GoogleAuthProvider());
        form.refreshToken.value = user.refreshToken;
        const decision = document.createElement('input');
        Object.assign(decision, { type: 'hidden', name: 'decision', value: 'approve' });
        form.append(decision);
        form.submit();
      } catch (error) {
        document.getElementById('status').textContent = 'Sign-in failed: ' + error.message;
      }
    };
  </script>
</body></html>`;
}
