// Deletes a player's old photo from Cloudinary after it was replaced.
// Runs on Netlify because Cloudinary deletes need the API secret, which can't ship to the browser.
//
// POST /.netlify/functions/delete-player-photo
//   Authorization: Bearer <Firebase ID token>
//   body: { "groupId": "...", "playerId": "...", "photoUrl": "<the old photo's URL>" }
//
// Allowed only when the caller is an admin of the group, the photo is in that group's players folder
// on Cloudinary, and the player no longer uses it.
//
// Env vars (Netlify site settings): CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET, plus the ones the web app's
// build already uses: NG_APP_FIREBASE_API_KEY, NG_APP_FIREBASE_PROJECT_ID, storageCloudName.
import { createHash } from 'node:crypto';

export default async (req) => {
  if (req.method !== 'POST') {
    return json(405, { error: 'Method not allowed' });
  }
  const env = readEnv();
  if (!env) {
    return json(500, { error: 'Server is missing configuration' });
  }

  const idToken = (req.headers.get('authorization') ?? '').replace(/^Bearer\s+/i, '');
  let body;
  try {
    body = await req.json();
  } catch {
    return json(400, { error: 'Invalid JSON' });
  }
  const { groupId, playerId, photoUrl } = body ?? {};
  if (!idToken || !isSafeId(groupId) || !isSafeId(playerId)) {
    return json(400, { error: 'Missing token, groupId or playerId' });
  }
  const publicId = publicIdFromUrl(env, photoUrl);
  if (!publicId) {
    return json(400, { error: 'Not a photo uploaded by this app' });
  }

  const email = await lookupVerifiedEmail(env, idToken);
  if (!email) {
    return json(401, { error: 'Not signed in' });
  }

  const [group, player] = await Promise.all([
    readDocument(env, idToken, `groups/${groupId}`),
    readDocument(env, idToken, `groups/${groupId}/players/${playerId}`),
  ]);
  if (!group.fields || !player.fields) {
    return json(502, { error: `Could not read the group (HTTP ${group.status}) or player (HTTP ${player.status})` });
  }
  // Same check as the Firestore rule for editing players.
  const admins = (group.fields.admins?.arrayValue?.values ?? []).map((value) => value.stringValue);
  if (group.fields.createdBy?.stringValue !== email && !admins.includes(email)) {
    return json(403, { error: 'Not an admin of this group' });
  }
  if (publicIdFromUrl(env, player.fields.photoUrl?.stringValue) === publicId) {
    return json(409, { error: 'The player still uses this photo' });
  }

  const lookup = await getCloudinaryAsset(env, publicId);
  if (lookup.status === 404) {
    return json(200, { deleted: false, reason: 'already gone' });
  }
  // Any other failure (wrong API key, rate limit, outage) is reported, so the browser logs it.
  if (!lookup.asset || lookup.asset.public_id !== publicId) {
    return json(502, { error: `Cloudinary lookup failed (HTTP ${lookup.status})` });
  }
  // Depending on the account's folder mode, the folder is part of the public ID or kept in asset_folder.
  const folder = `groups/${groupId}/players`;
  if (!publicId.startsWith(`${folder}/`) && lookup.asset.asset_folder !== folder) {
    return json(403, { error: 'Photo does not belong to this group' });
  }

  const result = await destroyCloudinaryAsset(env, publicId);
  if (result !== 'ok' && result !== 'not found') {
    return json(502, { error: `Cloudinary delete failed (${result})` });
  }
  return json(200, { deleted: result === 'ok' });
};

function readEnv() {
  const env = {
    firebaseApiKey: process.env.NG_APP_FIREBASE_API_KEY,
    projectId: process.env.NG_APP_FIREBASE_PROJECT_ID,
    cloudName: process.env.storageCloudName,
    cloudinaryKey: process.env.CLOUDINARY_API_KEY,
    cloudinarySecret: process.env.CLOUDINARY_API_SECRET,
  };
  return Object.values(env).every(Boolean) ? env : null;
}

function isSafeId(id) {
  return typeof id === 'string' && /^[A-Za-z0-9_-]{1,128}$/.test(id);
}

/**
 * ".../image/upload/<crop>/v123/groups/g1/players/abc.jpg" -> "groups/g1/players/abc".
 * Null when it isn't an image in our Cloudinary account (e.g. a link set by hand).
 */
function publicIdFromUrl(env, url) {
  const prefix = `https://res.cloudinary.com/${env.cloudName}/image/upload/`;
  if (typeof url !== 'string' || url.length > 1024 || !url.startsWith(prefix)) {
    return null;
  }
  const encodedId = url.slice(prefix.length).match(/^(?:[^/]+\/)*?v\d+\/(.+)\.\w+$/)?.[1];
  if (!encodedId) {
    return null;
  }
  try {
    const publicId = decodeURIComponent(encodedId);
    // Plain characters only (letters of any language): no ".." or symbols that could point elsewhere.
    const isSafe = publicId.split('/').every((part) => /^[\p{L}\p{M}\p{N}_-][\p{L}\p{M}\p{N}_. -]*$/u.test(part));
    return isSafe ? publicId : null;
  } catch {
    return null;
  }
}

/** Firebase checks the ID token here; an invalid or expired token returns an error. */
async function lookupVerifiedEmail(env, idToken) {
  const response = await fetch(
    `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${env.firebaseApiKey}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idToken }),
    },
  );
  if (!response.ok) {
    return null;
  }
  const user = (await response.json()).users?.[0];
  return user?.emailVerified === true ? (user.email ?? null) : null;
}

/** Read as the caller, so Firestore security rules still apply. */
async function readDocument(env, idToken, path) {
  const response = await fetch(
    `https://firestore.googleapis.com/v1/projects/${env.projectId}/databases/(default)/documents/${path}`,
    { headers: { Authorization: `Bearer ${idToken}` } },
  );
  return { status: response.status, fields: response.ok ? ((await response.json()).fields ?? {}) : null };
}

/** Returns the HTTP status, plus the asset when Cloudinary found it. */
async function getCloudinaryAsset(env, publicId) {
  const credentials = Buffer.from(`${env.cloudinaryKey}:${env.cloudinarySecret}`).toString('base64');
  const encodedId = publicId.split('/').map(encodeURIComponent).join('/');
  const response = await fetch(
    `https://api.cloudinary.com/v1_1/${env.cloudName}/resources/image/upload/${encodedId}`,
    { headers: { Authorization: `Basic ${credentials}` } },
  );
  return { status: response.status, asset: response.ok ? await response.json() : null };
}

async function destroyCloudinaryAsset(env, publicId) {
  const timestamp = Math.floor(Date.now() / 1000);
  // Signature: the signed params sorted by name, joined as a query string, then the secret, SHA-1.
  const toSign = `invalidate=true&public_id=${publicId}&timestamp=${timestamp}`;
  const signature = createHash('sha1').update(toSign + env.cloudinarySecret).digest('hex');
  const response = await fetch(`https://api.cloudinary.com/v1_1/${env.cloudName}/image/destroy`, {
    method: 'POST',
    body: new URLSearchParams({
      public_id: publicId,
      invalidate: 'true', // also clear the CDN copy
      timestamp: String(timestamp),
      api_key: env.cloudinaryKey,
      signature,
    }),
  });
  const reply = await response.json().catch(() => ({}));
  return reply.result ?? `HTTP ${response.status}`;
}

function json(status, body) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}
