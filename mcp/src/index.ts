import { readFileSync } from 'node:fs';
import { serveStdio } from '@modelcontextprotocol/server/stdio';
import { createSession } from './auth';
import { loadFirebaseConfig, TOKEN_FILE } from './config';
import { FirestoreClient } from './firestore';
import { createServer } from './server';

function readRefreshToken(): string {
  try {
    return (JSON.parse(readFileSync(TOKEN_FILE, 'utf8')) as { refreshToken: string }).refreshToken;
  } catch {
    throw new Error('Not signed in: run `npm run login` in the mcp folder first.');
  }
}

const config = loadFirebaseConfig();
const session = createSession(config.apiKey, readRefreshToken());
const firestore = new FirestoreClient(config.projectId, session);

// stdout carries the protocol, so errors go to stderr.
serveStdio(() => createServer({ session, firestore }), { onerror: error => console.error(error) });
