/**
 * One-time Google sign-in for the local MCP server. Serves a page on localhost that signs in with
 * Firebase (localhost is an authorized domain by default) and saves the refresh token to mcp/.token.
 *
 *   npm run login
 */
import { randomBytes } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { loadFirebaseConfig, TOKEN_FILE } from '../src/config';

const PORT = 4321;
const FIREBASE_SDK = 'https://www.gstatic.com/firebasejs/12.19.0';

const config = loadFirebaseConfig();
// Only the page this script served may hand back a token.
const nonce = randomBytes(16).toString('hex');

const page = `<!DOCTYPE html>
<html><head><meta charset="utf-8"><title>Teams MCP sign-in</title></head>
<body style="font-family: system-ui; max-width: 32rem; margin: 4rem auto;">
  <h1>Teams MCP sign-in</h1>
  <p>Sign in with the Google account you use in the Teams app.</p>
  <button id="sign-in" style="font-size: 1rem; padding: .5rem 1rem;">Sign in with Google</button>
  <p id="status"></p>
  <script type="module">
    import { initializeApp } from '${FIREBASE_SDK}/firebase-app.js';
    import { getAuth, GoogleAuthProvider, signInWithPopup } from '${FIREBASE_SDK}/firebase-auth.js';
    const app = initializeApp(${JSON.stringify({ apiKey: config.apiKey, authDomain: config.authDomain, projectId: config.projectId })});
    const status = document.getElementById('status');
    document.getElementById('sign-in').onclick = async () => {
      try {
        const { user } = await signInWithPopup(getAuth(app), new GoogleAuthProvider());
        const response = await fetch('/token', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ nonce: '${nonce}', refreshToken: user.refreshToken }),
        });
        status.textContent = response.ok ? 'Signed in as ' + user.email + '. You can close this tab.' : 'Could not save the sign-in.';
      } catch (error) {
        status.textContent = 'Sign-in failed: ' + error.message;
      }
    };
  </script>
</body></html>`;

const server = createServer((request, response) => {
  if (request.method === 'GET' && request.url === '/') {
    response.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }).end(page);
    return;
  }
  if (request.method === 'POST' && request.url === '/token') {
    let body = '';
    request.on('data', chunk => body += chunk);
    request.on('end', () => {
      const { nonce: sentNonce, refreshToken } = JSON.parse(body || '{}') as { nonce?: string; refreshToken?: string };
      if (sentNonce !== nonce || !refreshToken) {
        response.writeHead(400).end();
        return;
      }
      writeFileSync(TOKEN_FILE, JSON.stringify({ refreshToken }), { mode: 0o600 });
      console.log(`Signed in. Saved the token to ${TOKEN_FILE} (gitignored). Restart the MCP server to use it.`);
      response.writeHead(200).end(() => process.exit(0));
    });
    return;
  }
  response.writeHead(404).end();
});

server.listen(PORT, '127.0.0.1', () => console.log(`Open http://localhost:${PORT} and sign in with Google.`));
