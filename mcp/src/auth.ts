/** Refresh a minute early, so a token never expires in the middle of a tool call. */
const EXPIRY_MARGIN_MS = 60_000;

interface RefreshResponse {
  id_token: string;
  expires_in: string;
}

/** The signed-in user. Every Firestore call is made with their ID token, so security rules always apply. */
export interface Session {
  /** A valid Firebase ID token, refreshed when needed. */
  getIdToken(): Promise<string>;
  /** The user's email, which is how group membership is stored. */
  getEmail(): Promise<string>;
}

export interface IdTokenClaims {
  /** The Firebase uid. */
  userId: string;
  email: string;
}

/** The token's claims. Not verified here: it came straight from Google, and Firestore verifies it on every call. */
export function claimsOfIdToken(idToken: string): IdTokenClaims {
  const payload = idToken.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
  const claims = JSON.parse(atob(payload)) as { sub?: string; email?: string };
  if (!claims.email) throw new Error('This Firebase account has no email, so its groups cannot be found.');
  return { userId: claims.sub ?? '', email: claims.email };
}

/** Turns a Firebase refresh token (from signing in with Google) into short-lived ID tokens. */
export function createSession(apiKey: string, refreshToken: string): Session {
  let idToken: string | null = null;
  let expiresAt = 0;

  async function getIdToken(): Promise<string> {
    if (idToken && Date.now() < expiresAt - EXPIRY_MARGIN_MS) return idToken;

    const response = await fetch(`https://securetoken.googleapis.com/v1/token?key=${apiKey}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ grant_type: 'refresh_token', refresh_token: refreshToken }),
    });
    if (!response.ok) {
      // A referrer-restricted API key is refused here, as is a revoked refresh token.
      throw new Error(`Could not refresh the Firebase sign-in (${response.status}): ${await response.text()}. Sign in again.`);
    }
    const refreshed = await response.json() as RefreshResponse;
    idToken = refreshed.id_token;
    expiresAt = Date.now() + Number(refreshed.expires_in) * 1000;
    return idToken;
  }

  return {
    getIdToken,
    getEmail: async () => claimsOfIdToken(await getIdToken()).email,
  };
}
