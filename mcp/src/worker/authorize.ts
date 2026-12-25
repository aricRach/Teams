import { AuthorizationError, CimdFetchError } from '@cloudflare/workers-oauth-provider';
import { claimsOfIdToken, createSession } from '../auth';
import { consentPage, escapeHtml } from './consent-page';
import { READ_SCOPE, type Env, type GrantProps } from './env';

function errorPage(message: string, status = 400): Response {
  return new Response(`<!DOCTYPE html><meta charset="utf-8"><title>Teams</title><p>${escapeHtml(message)}</p>`, {
    status,
    headers: { 'Content-Type': 'text/html; charset=utf-8' },
  });
}

/** GET: the consent page. The library has already checked the client and its redirect URI. */
async function showConsent(request: Request, env: Env): Promise<Response> {
  const oauth = env.OAUTH_PROVIDER;
  const authRequest = await oauth.parseAuthRequest(request);
  const details = await oauth.describeConsent(authRequest);
  const consent = await oauth.beginConsent(authRequest);
  consent.headers.set('Content-Type', 'text/html; charset=utf-8');
  return new Response(consentPage(details, consent.handle, env), { headers: consent.headers });
}

/** POST: deny, or check the Firebase sign-in and finish the authorization. */
async function decide(request: Request, env: Env): Promise<Response> {
  const oauth = env.OAUTH_PROVIDER;
  const form = await request.formData();
  const handle = String(form.get('handle') ?? '');

  if (form.get('decision') !== 'approve') {
    const denied = await oauth.denyConsent(request, handle);
    return new Response(null, { status: 302, headers: denied.headers });
  }

  // Exchanging the refresh token proves it is real, and tells us who signed in.
  const refreshToken = String(form.get('refreshToken') ?? '');
  if (!refreshToken) return errorPage('Sign in with Google first.');
  let claims;
  try {
    claims = claimsOfIdToken(await createSession(env.FIREBASE_API_KEY, refreshToken).getIdToken());
  } catch (error) {
    return errorPage(error instanceof Error ? error.message : 'Could not check the Google sign-in.');
  }

  const approved = await oauth.approveConsent(request, handle, { scope: [READ_SCOPE] });
  const props: GrantProps = { refreshToken, email: claims.email };
  const { redirectTo } = await oauth.completeAuthorization({
    request: approved.request,
    userId: claims.userId,
    metadata: { label: claims.email },
    scope: approved.request.scope,
    props,
  });
  approved.headers.set('Location', redirectTo);
  return new Response(null, { status: 302, headers: approved.headers });
}

/** Everything that is not /mcp or an OAuth endpoint the library answers itself. */
export const authorizeHandler: ExportedHandler<Env> = {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    if (pathname === '/') return errorPage('Teams MCP server. Add this server\'s /mcp URL to Claude as a custom connector.', 200);
    if (pathname !== '/authorize') return new Response('Not found', { status: 404 });

    try {
      if (request.method === 'GET') return await showConsent(request, env);
      if (request.method === 'POST') return await decide(request, env);
      return new Response('Method not allowed', { status: 405 });
    } catch (error) {
      if (error instanceof AuthorizationError && error.redirectTo) return Response.redirect(error.redirectTo, 302);
      if (error instanceof AuthorizationError) return errorPage(`${error.description} Start connecting again from Claude.`);
      if (error instanceof CimdFetchError) return errorPage('This app could not be verified.');
      throw error;
    }
  },
};
