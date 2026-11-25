/**
 * Recoverable Player Identity — Option A: Email OTP / Magic Link (Provider-Agnostic).
 *
 * Security & Integrity Guarantees:
 * - 100% voluntary: players can continue playing free-to-play without creating an account.
 * - NEVER stores plain-text email in `players` or `auth_otp_challenges` (stores salted SHA-256 hash + masked hint).
 * - 6-digit cryptographic OTP (crypto.getRandomValues), stored ONLY as salted SHA-256 hash.
 * - Strict 10-minute expiration, strict single-use (`used_at`), strict brute-force lockout (max 5 attempts).
 * - Issues revocable HMAC-SHA256 session tokens stored as `token_hash` in `player_sessions`.
 * - Voluntary save slot linking (`player_slot_links`) NEVER migrates local save money to commercial wallet.
 * - Fails closed (`503 EMAIL_PROVIDER_NOT_CONFIGURED`) until owner approves & configures an email provider.
 */

import {
  constantTimeEqual,
  createRateLimiter,
  sha256Hex,
  signSessionToken,
  verifySessionToken,
} from './security.js';
import { createResendSender, isResendConfigured } from './resendEmail.js';

export const OTP_TTL_MS = 10 * 60 * 1000; // 10 minutes
export const OTP_MAX_ATTEMPTS = 5;
export const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days (revocable anytime)

const otpEmailRateLimiter = createRateLimiter({ maxRequests: 5, windowMs: 15 * 60_000 });
const VALID_CHANNELS = new Set(['android_play', 'android_direct_apk', 'web_game']);

export function normalizeEmail(raw) {
  const clean = String(raw || '').trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(clean) || clean.length > 254) return null;
  return clean;
}

export function maskEmailHint(normalizedEmail) {
  const [local, domain] = normalizedEmail.split('@');
  const first = local.slice(0, 1);
  return `${first}***@${domain}`;
}

function generateSixDigitOtp() {
  const buf = new Uint32Array(1);
  crypto.getRandomValues(buf);
  return String(buf[0] % 1_000_000).padStart(6, '0');
}

/**
 * Requests a single-use 6-digit Email OTP challenge.
 * Requires an approved email sender adapter (`sendEmailFn` or configured provider) — fails closed otherwise.
 */
export async function handleOtpRequest(request, env, jsonResponse, { sendEmailFn = null, fetchFn = fetch, nowMs = Date.now() } = {}) {
  if (!env?.DB || !env?.SESSION_SIGNING_SECRET) {
    return jsonResponse({
      ok: false,
      code: 'IDENTITY_BACKEND_NOT_CONFIGURED',
      message: 'Serviço de identidade recuperável ainda não provisionado.',
    }, 503);
  }

  const emailDeliveryFn = sendEmailFn || env?.sendTransactionalEmail || createResendSender(env, { fetchFn });
  if (typeof emailDeliveryFn !== 'function') {
    const resendCheck = isResendConfigured(env);
    return jsonResponse({
      ok: false,
      code: resendCheck.reason || 'EMAIL_PROVIDER_NOT_CONFIGURED',
      message: 'Provedor de e-mail OTP (Resend) ainda não configurado ou domínio remetente não verificado.',
    }, 503);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ ok: false, code: 'INVALID_JSON' }, 400);
  }

  const email = normalizeEmail(body?.email);
  if (!email) {
    return jsonResponse({ ok: false, code: 'INVALID_EMAIL', message: 'Informe um endereço de e-mail válido.' }, 400);
  }

  const channel = VALID_CHANNELS.has(body?.channel) ? body.channel : 'web_game';
  const pepper = env.IDENTITY_HASH_PEPPER || env.SESSION_SIGNING_SECRET;
  const emailHash = await sha256Hex(`email:${pepper}:${email}`);

  if (env?.DISABLE_RATE_LIMIT !== 'true') {
    const rl = otpEmailRateLimiter(emailHash, nowMs);
    if (!rl.allowed) {
      return jsonResponse({ ok: false, code: 'OTP_RATE_LIMITED', message: 'Muitas solicitações de código. Aguarde alguns minutos.' }, 429);
    }
  }

  const otpCode = generateSixDigitOtp();
  const challengeId = `otp_${nowMs}_${crypto.randomUUID().slice(0, 8)}`;
  const codeHash = await sha256Hex(`otp:${pepper}:${challengeId}:${otpCode}`);
  const accountHint = maskEmailHint(email);
  const expiresAt = nowMs + OTP_TTL_MS;

  await env.DB.prepare(`
    INSERT INTO auth_otp_challenges
      (id, email_hash, account_hint, code_hash, channel, attempts, max_attempts, expires_at, used_at, created_at)
    VALUES (?, ?, ?, ?, ?, 0, ?, ?, NULL, ?)
  `).bind(challengeId, emailHash, accountHint, codeHash, channel, OTP_MAX_ATTEMPTS, expiresAt, nowMs).run();

  try {
    await emailDeliveryFn({
      to: email,
      otpCode,
      challengeId,
      expiresMinutes: 10,
      subject: 'Seu código de acesso — Ilha dos Sonhos',
    });
  } catch {
    return jsonResponse({ ok: false, code: 'EMAIL_DELIVERY_FAILED', message: 'Não foi possível enviar o código no momento.' }, 502);
  }

  return jsonResponse({
    ok: true,
    challengeId,
    accountHint,
    expiresAt,
  });
}

/**
 * Verifies a single-use Email OTP code, enforces expiration & max 5 attempts,
 * creates or recovers the player account, and issues a revocable HMAC-SHA256 session.
 */
export async function handleOtpVerify(request, env, jsonResponse, { nowMs = Date.now() } = {}) {
  if (!env?.DB || !env?.SESSION_SIGNING_SECRET) {
    return jsonResponse({ ok: false, code: 'IDENTITY_BACKEND_NOT_CONFIGURED' }, 503);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ ok: false, code: 'INVALID_JSON' }, 400);
  }

  const challengeId = typeof body?.challengeId === 'string' ? body.challengeId.trim() : '';
  const code = typeof body?.code === 'string' ? body.code.trim() : '';
  const deviceLabel = typeof body?.deviceLabel === 'string' ? body.deviceLabel.trim().slice(0, 64) : 'Dispositivo';

  if (!challengeId || !/^\d{6}$/.test(code)) {
    return jsonResponse({ ok: false, code: 'INVALID_OTP_FORMAT', message: 'Código OTP inválido.' }, 400);
  }

  const challenge = await env.DB
    .prepare('SELECT * FROM auth_otp_challenges WHERE id = ?')
    .bind(challengeId)
    .first();

  if (!challenge) {
    return jsonResponse({ ok: false, code: 'CHALLENGE_NOT_FOUND' }, 404);
  }
  if (challenge.used_at !== null && challenge.used_at !== undefined) {
    return jsonResponse({ ok: false, code: 'OTP_ALREADY_USED' }, 401);
  }
  if (nowMs >= Number(challenge.expires_at)) {
    return jsonResponse({ ok: false, code: 'OTP_EXPIRED' }, 401);
  }
  if (Number(challenge.attempts) >= Number(challenge.max_attempts || OTP_MAX_ATTEMPTS)) {
    return jsonResponse({ ok: false, code: 'OTP_MAX_ATTEMPTS_EXCEEDED' }, 429);
  }

  const pepper = env.IDENTITY_HASH_PEPPER || env.SESSION_SIGNING_SECRET;
  const providedHash = await sha256Hex(`otp:${pepper}:${challengeId}:${code}`);
  const enc = new TextEncoder();
  const match = constantTimeEqual(enc.encode(providedHash), enc.encode(String(challenge.code_hash)));

  if (!match) {
    const prevAttempts = Number(challenge.attempts) || 0;
    const maxAttempts = Number(challenge.max_attempts || OTP_MAX_ATTEMPTS);
    await env.DB
      .prepare('UPDATE auth_otp_challenges SET attempts = attempts + 1 WHERE id = ?')
      .bind(challengeId)
      .run();
    const nextAttempts = prevAttempts + 1;
    const locked = nextAttempts >= maxAttempts;
    return jsonResponse({
      ok: false,
      code: locked ? 'OTP_MAX_ATTEMPTS_EXCEEDED' : 'INVALID_OTP_CODE',
      remainingAttempts: Math.max(0, maxAttempts - nextAttempts),
    }, locked ? 429 : 401);
  }

  // Atomic single-use claim: only succeeds if used_at IS NULL
  const consumeRes = await env.DB
    .prepare('UPDATE auth_otp_challenges SET used_at = ? WHERE id = ? AND used_at IS NULL')
    .bind(nowMs, challengeId)
    .run();
  if ((Number(consumeRes?.meta?.changes) || 0) === 0) {
    return jsonResponse({ ok: false, code: 'OTP_ALREADY_USED' }, 401);
  }

  // Find existing player (recovery across devices!) or create new recoverable player
  let player = await env.DB
    .prepare('SELECT id, account_hint FROM players WHERE recovery_subject_hash = ?')
    .bind(challenge.email_hash)
    .first();

  let recovered = true;
  if (!player) {
    recovered = false;
    const newPlayerId = `ply_${nowMs}_${crypto.randomUUID().slice(0, 8)}`;
    await env.DB.prepare(`
      INSERT INTO players (id, recovery_provider, recovery_subject_hash, account_hint, created_at, updated_at)
      VALUES (?, 'email_magic_link', ?, ?, ?, ?)
    `).bind(newPlayerId, challenge.email_hash, challenge.account_hint, nowMs, nowMs).run();
    player = { id: newPlayerId, account_hint: challenge.account_hint };
  }

  // Issue signed revocable session stored by token_hash in player_sessions
  const sessionId = `sess_${nowMs}_${crypto.randomUUID().slice(0, 8)}`;
  const sessionExp = nowMs + SESSION_TTL_MS;
  const sessionToken = await signSessionToken(
    { sub: player.id, sid: sessionId, ch: challenge.channel, exp: sessionExp },
    env.SESSION_SIGNING_SECRET,
  );
  const tokenHash = await sha256Hex(sessionToken);

  await env.DB.prepare(`
    INSERT INTO player_sessions (id, player_id, device_label, channel, token_hash, expires_at, revoked_at, created_at)
    VALUES (?, ?, ?, ?, ?, ?, NULL, ?)
  `).bind(sessionId, player.id, deviceLabel, challenge.channel, tokenHash, sessionExp, nowMs).run();

  return jsonResponse({
    ok: true,
    recovered,
    playerId: player.id,
    accountHint: player.account_hint,
    sessionId,
    sessionToken,
    expiresAt: sessionExp,
  });
}

/**
 * Revokes an active session immediately (logout / lost device protection).
 */
export async function handleSessionRevoke(request, env, jsonResponse, { nowMs = Date.now() } = {}) {
  if (!env?.DB || !env?.SESSION_SIGNING_SECRET) {
    return jsonResponse({ ok: false, code: 'IDENTITY_BACKEND_NOT_CONFIGURED' }, 503);
  }
  const auth = request.headers.get('authorization') || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
  const session = await verifySessionToken(token, env.SESSION_SIGNING_SECRET, env.DB, nowMs);
  if (!session.valid) {
    return jsonResponse({ ok: false, code: session.reason }, 401);
  }

  await env.DB
    .prepare('UPDATE player_sessions SET revoked_at = ? WHERE id = ? AND player_id = ?')
    .bind(nowMs, session.sessionId, session.playerId)
    .run();

  return jsonResponse({ ok: true, revoked: true, sessionId: session.sessionId });
}

/**
 * Voluntarily binds a save slot ID to the authenticated player's account.
 * NEVER migrates local save money into commercial wallet_accounts!
 */
export async function handleSlotLink(request, env, jsonResponse, { nowMs = Date.now() } = {}) {
  if (!env?.DB || !env?.SESSION_SIGNING_SECRET) {
    return jsonResponse({ ok: false, code: 'IDENTITY_BACKEND_NOT_CONFIGURED' }, 503);
  }
  const auth = request.headers.get('authorization') || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
  const session = await verifySessionToken(token, env.SESSION_SIGNING_SECRET, env.DB, nowMs);
  if (!session.valid) {
    return jsonResponse({ ok: false, code: session.reason }, 401);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ ok: false, code: 'INVALID_JSON' }, 400);
  }

  const slotId = typeof body?.slotId === 'string' ? body.slotId.trim().slice(0, 64) : '';
  const slotLabel = typeof body?.slotLabel === 'string' ? body.slotLabel.trim().slice(0, 64) : 'Partida';
  const channel = VALID_CHANNELS.has(body?.channel) ? body.channel : (session.channel || 'web_game');
  if (!slotId) {
    return jsonResponse({ ok: false, code: 'INVALID_SLOT_ID' }, 400);
  }

  await env.DB.prepare(`
    INSERT OR IGNORE INTO player_slot_links (player_id, slot_id, slot_label, channel, linked_at)
    VALUES (?, ?, ?, ?, ?)
  `).bind(session.playerId, slotId, slotLabel, channel, nowMs).run();

  return jsonResponse({ ok: true, playerId: session.playerId, slotId, localBalanceMigrated: false });
}

// Backward-compatible aliases
export const handleIdentityLinkRequest = handleOtpRequest;
export const handleIdentityRecoverRequest = handleOtpVerify;
