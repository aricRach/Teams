import type { OAuthHelpers } from '@cloudflare/workers-oauth-provider';

/** Bindings and secrets of the Worker (wrangler.jsonc, `wrangler secret put`, or .dev.vars locally). */
export interface Env {
  OAUTH_KV: KVNamespace;
  /** Set by OAuthProvider for the /authorize handler. */
  OAUTH_PROVIDER: OAuthHelpers;
  FIREBASE_API_KEY: string;
  FIREBASE_PROJECT_ID: string;
  FIREBASE_AUTH_DOMAIN: string;
}

/** What a grant stores, encrypted, and what the MCP handler gets as ctx.props. */
export interface GrantProps {
  /** The user's Firebase refresh token: tools run as them, so the security rules apply. */
  refreshToken: string;
  email: string;
}

/** The only scope: reading your own groups. */
export const READ_SCOPE = 'teams:read';
