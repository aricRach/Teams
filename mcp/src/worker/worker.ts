import OAuthProvider from '@cloudflare/workers-oauth-provider';
import { createMcpHandler } from '@modelcontextprotocol/server';
import { createSession, type Session } from '../auth';
import { FirestoreClient } from '../firestore';
import { createServer } from '../server';
import { authorizeHandler } from './authorize';
import { READ_SCOPE, type Env, type GrantProps } from './env';

/** Sessions cache ID tokens; keeping them while the isolate lives saves a token refresh per request. */
const sessionsByRefreshToken = new Map<string, Session>();

function sessionFor(apiKey: string, refreshToken: string): Session {
  let session = sessionsByRefreshToken.get(refreshToken);
  if (!session) {
    session = createSession(apiKey, refreshToken);
    sessionsByRefreshToken.set(refreshToken, session);
  }
  return session;
}

/** /mcp, reached only with a valid access token. Tools run as the user who signed in. */
const mcpHandler: ExportedHandler<Env, unknown, unknown, GrantProps> & Pick<Required<ExportedHandler<Env, unknown, unknown, GrantProps>>, 'fetch'> = {
  async fetch(request, env, ctx) {
    const session = sessionFor(env.FIREBASE_API_KEY, ctx.props.refreshToken);
    const firestore = new FirestoreClient(env.FIREBASE_PROJECT_ID, session);
    return createMcpHandler(() => createServer({ session, firestore })).fetch(request as unknown as Request);
  },
};

/**
 * The OAuth resource must be this Worker's own https URL, which is only known per request
 * (workers.dev, a custom domain, or localhost under `wrangler dev`). One provider per origin.
 */
const providersByOrigin = new Map<string, OAuthProvider<Env>>();

function providerFor(origin: string): OAuthProvider<Env> {
  let provider = providersByOrigin.get(origin);
  if (!provider) {
    provider = new OAuthProvider<Env>({
      apiRoute: '/mcp',
      apiHandler: mcpHandler as never,
      defaultHandler: authorizeHandler,
      authorizeEndpoint: '/authorize',
      tokenEndpoint: '/token',
      clientRegistrationEndpoint: '/register',
      clientIdMetadataDocumentEnabled: true,
      scopesSupported: [READ_SCOPE],
      requiredScopes: [READ_SCOPE],
      resourceMetadata: {
        resource: `${origin}/mcp`,
        authorization_servers: [origin],
        resource_name: 'Teams',
      },
    });
    providersByOrigin.set(origin, provider);
  }
  return provider;
}

export default {
  fetch(request, env, ctx) {
    return providerFor(new URL(request.url).origin).fetch(request, env, ctx);
  },
} satisfies ExportedHandler<Env>;
