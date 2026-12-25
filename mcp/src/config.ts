import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

/** mcp/.env and mcp/.token sit next to package.json, whatever folder the server is started from. */
export const ENV_FILE = fileURLToPath(new URL('../.env', import.meta.url));
export const TOKEN_FILE = fileURLToPath(new URL('../.token', import.meta.url));

export interface FirebaseConfig {
  apiKey: string;
  projectId: string;
  authDomain: string;
}

/** The web app's public Firebase settings, from mcp/.env or the environment (see .env.example). */
export function loadFirebaseConfig(): FirebaseConfig {
  if (existsSync(ENV_FILE)) process.loadEnvFile(ENV_FILE);
  const { FIREBASE_API_KEY, FIREBASE_PROJECT_ID, FIREBASE_AUTH_DOMAIN } = process.env;
  if (!FIREBASE_API_KEY || !FIREBASE_PROJECT_ID) {
    throw new Error('Set FIREBASE_API_KEY and FIREBASE_PROJECT_ID in mcp/.env (copy .env.example).');
  }
  return {
    apiKey: FIREBASE_API_KEY,
    projectId: FIREBASE_PROJECT_ID,
    authDomain: FIREBASE_AUTH_DOMAIN || `${FIREBASE_PROJECT_ID}.firebaseapp.com`,
  };
}
