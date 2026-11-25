/**
 * Production Cryptographic & Abuse-Prevention Primitives for Cloudflare Workers (Web Crypto API).
 * Runs natively in Cloudflare Workers AND Node.js 20+ for local unit testing.
 * Zero secrets stored in code.
 */

const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder();

function toBase64Url(bytes) {
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(str) {
  const pad = '='.repeat((4 - (str.length % 4)) % 4);
  const b64 = (str + pad).replace(/-/g, '+').replace(/_/g, '/');
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

/**
 * Constant-time byte comparison to prevent timing side-channel attacks.
 */
export function constantTimeEqual(a, b) {
  if (!(a instanceof Uint8Array) || !(b instanceof Uint8Array)) return false;
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}

export async function sha256Hex(input) {
  const data = typeof input === 'string' ? textEncoder.encode(input) : input;
  const digest = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

async function importHmacKey(secret) {
  return crypto.subtle.importKey(
    'raw',
    textEncoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign', 'verify'],
  );
}

/**
 * Signs a session token payload (compact HMAC-SHA256 JWT-like format: base64url(payload).base64url(sig)).
 */
export async function signSessionToken(payload, secret) {
  if (!secret || typeof secret !== 'string' || secret.length < 16) {
    throw new Error('SESSION_SIGNING_SECRET must be at least 16 characters');
  }
  const body = toBase64Url(textEncoder.encode(JSON.stringify(payload)));
  const key = await importHmacKey(secret);
  const sig = new Uint8Array(await crypto.subtle.sign('HMAC', key, textEncoder.encode(body)));
  return `${body}.${toBase64Url(sig)}`;
}

/**
 * Verifies session token signature, expiration, AND (when db is provided) checks that
 * the session exists in D1 `player_sessions`, is NOT revoked, and is NOT expired.
 */
export async function verifySessionToken(token, secret, db = null, nowMs = Date.now()) {
  if (!token || typeof token !== 'string' || !secret) {
    return { valid: false, reason: 'MISSING_TOKEN_OR_SECRET' };
  }
  const parts = token.split('.');
  if (parts.length !== 2) return { valid: false, reason: 'MALFORMED_TOKEN' };

  const [body, sigB64] = parts;
  let expectedSig;
  let providedSig;
  try {
    const key = await importHmacKey(secret);
    expectedSig = new Uint8Array(await crypto.subtle.sign('HMAC', key, textEncoder.encode(body)));
    providedSig = fromBase64Url(sigB64);
  } catch {
    return { valid: false, reason: 'CRYPTO_ERROR' };
  }

  if (!constantTimeEqual(expectedSig, providedSig)) {
    return { valid: false, reason: 'INVALID_SIGNATURE' };
  }

  let payload;
  try {
    payload = JSON.parse(textDecoder.decode(fromBase64Url(body)));
  } catch {
    return { valid: false, reason: 'INVALID_PAYLOAD' };
  }

  if (!payload?.sub || !payload?.sid || typeof payload.exp !== 'number') {
    return { valid: false, reason: 'INCOMPLETE_CLAIMS' };
  }
  if (nowMs >= payload.exp) {
    return { valid: false, reason: 'SESSION_EXPIRED' };
  }

  if (db) {
    const tokenHash = await sha256Hex(token);
    const row = await db
      .prepare('SELECT id, player_id, expires_at, revoked_at FROM player_sessions WHERE id = ? AND token_hash = ?')
      .bind(payload.sid, tokenHash)
      .first();

    if (!row) return { valid: false, reason: 'SESSION_NOT_FOUND' };
    if (row.revoked_at !== null && row.revoked_at !== undefined) {
      return { valid: false, reason: 'SESSION_REVOKED' };
    }
    if (nowMs >= Number(row.expires_at)) {
      return { valid: false, reason: 'SESSION_EXPIRED' };
    }
  }

  return { valid: true, reason: 'OK', playerId: payload.sub, sessionId: payload.sid, channel: payload.ch || null };
}

/**
 * Constant-time HMAC-SHA256 webhook signature verification (Web payment providers).
 */
export async function verifyHmacSha256Signature(rawBody, providedHexSig, secret) {
  if (!rawBody || !providedHexSig || !secret) return false;
  const cleanHex = String(providedHexSig).replace(/^sha256=/i, '').trim().toLowerCase();
  if (!/^[0-9a-f]{64}$/.test(cleanHex)) return false;

  const key = await importHmacKey(secret);
  const expectedBytes = new Uint8Array(await crypto.subtle.sign('HMAC', key, textEncoder.encode(rawBody)));
  const providedBytes = new Uint8Array(32);
  for (let i = 0; i < 32; i++) {
    providedBytes[i] = parseInt(cleanHex.slice(i * 2, i * 2 + 2), 16);
  }
  return constantTimeEqual(expectedBytes, providedBytes);
}

/**
 * Rejects stale or future-dated webhook timestamps to prevent replay attacks.
 * Supports both Unix epoch seconds (10 digits) and epoch milliseconds (13 digits, used by Mercado Pago Orders API).
 */
export function verifyWebhookTimestamp(timestampRaw, nowMs = Date.now(), maxSkewSec = 300) {
  const raw = Number(timestampRaw);
  if (!Number.isFinite(raw) || raw <= 0) return false;
  const tsSec = raw > 1e12 ? Math.floor(raw / 1000) : Math.floor(raw);
  const nowSec = Math.floor(nowMs / 1000);
  if (nowSec - tsSec > maxSkewSec) return false; // Too old (replay window exceeded)
  if (tsSec - nowSec > 60) return false; // Too far in the future
  return true;
}

/**
 * Verifies Google AdMob SSV ECDSA P-256 / SHA-256 signature over the exact query payload
 * (everything in the query string strictly before `&signature=`).
 *
 * Accepts a CryptoKey (ECDSA P-256 public key imported from Google's verifier-keys.json).
 */
export async function verifyAdmobSsvSignature(rawQueryString, publicKey) {
  if (!rawQueryString || !publicKey) return { valid: false, reason: 'MISSING_INPUT' };
  const q = rawQueryString.startsWith('?') ? rawQueryString.slice(1) : rawQueryString;
  const sigMarker = '&signature=';
  const sigIdx = q.indexOf(sigMarker);
  if (sigIdx < 0) return { valid: false, reason: 'MISSING_SIGNATURE' };

  const messageToVerify = q.slice(0, sigIdx);
  const params = new URLSearchParams(q);
  const sigB64Url = params.get('signature');
  if (!sigB64Url) return { valid: false, reason: 'EMPTY_SIGNATURE' };

  try {
    const sigBytes = fromBase64Url(sigB64Url);
    const ok = await crypto.subtle.verify(
      { name: 'ECDSA', hash: 'SHA-256' },
      publicKey,
      sigBytes,
      textEncoder.encode(messageToVerify),
    );
    return ok ? { valid: true, reason: 'OK' } : { valid: false, reason: 'INVALID_SIGNATURE' };
  } catch {
    return { valid: false, reason: 'VERIFY_ERROR' };
  }
}

/**
 * Lightweight sliding-window rate limiter (per Worker isolate; pair with Cloudflare WAF Rate Limiting Rules in prod).
 */
export function createRateLimiter({ maxRequests = 30, windowMs = 60_000 } = {}) {
  const buckets = new Map();
  return function check(key, nowMs = Date.now()) {
    const cutoff = nowMs - windowMs;
    const list = (buckets.get(key) || []).filter((t) => t > cutoff);
    if (list.length >= maxRequests) {
      buckets.set(key, list);
      return { allowed: false, remaining: 0 };
    }
    list.push(nowMs);
    buckets.set(key, list);
    return { allowed: true, remaining: maxRequests - list.length };
  };
}
