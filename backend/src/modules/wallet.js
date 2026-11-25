/**
 * Authoritative Wallet, Race-Safe Idempotent Ledger & Atomic Debit Module (Cloudflare D1).
 *
 * Guarantees:
 * - Concurrent duplicate transactions with the same idempotencyKey OR (provider, providerTxId, txType)
 *   are deduplicated atomically: wallet_accounts is updated ONLY when the INSERT actually inserts 1 row.
 * - Concurrent debits/spends from 2 devices use atomic conditional SQL (`WHERE available_balance >= ?`),
 *   preventing double-spend or negative balance from race conditions.
 * - Repeated refunds for the same provider_tx_id are deduplicated and never subtract coins twice.
 */

import { verifySessionToken } from './security.js';

/**
 * Atomically records a confirmed credit or refund adjustment.
 * Race-safe under simultaneous duplicate requests!
 */
export async function applyIdempotentTransaction(db, {
  txId,
  playerId,
  idempotencyKey,
  provider,
  providerTxId,
  txType,
  status,
  coinsDelta,
  targetSlotId = null,
  label,
  metadata = null,
  nowMs = Date.now(),
}) {
  if (!db) throw new Error('D1 database binding missing');
  if (!playerId || !idempotencyKey || !provider || !providerTxId) {
    throw new Error('Missing required transaction identifiers');
  }

  const delta = Math.trunc(Number(coinsDelta) || 0);
  if (delta === 0) throw new Error('Zero-value transaction rejected');
  if (status === 'confirmed' && delta < 0) throw new Error('Confirmed credit cannot be negative');
  if (status === 'refunded' && delta > 0) throw new Error('Refund adjustment must be negative');

  // Step 1: Atomic INSERT OR IGNORE guarded by UNIQUE(idempotency_key) & UNIQUE(provider, provider_tx_id, tx_type)
  const insertRes = await db.prepare(`
    INSERT OR IGNORE INTO wallet_transactions
      (id, player_id, idempotency_key, provider, provider_tx_id, tx_type, status, coins_delta, target_slot_id, label, metadata_json, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).bind(
    txId,
    playerId,
    idempotencyKey,
    provider,
    providerTxId,
    txType,
    status,
    delta,
    targetSlotId,
    label,
    metadata ? JSON.stringify(metadata) : null,
    nowMs,
  ).run();

  const insertedRows = Number(insertRes?.meta?.changes) || 0;
  if (insertedRows === 0) {
    const existing = await db
      .prepare('SELECT id, coins_delta, status FROM wallet_transactions WHERE idempotency_key = ? OR (provider = ? AND provider_tx_id = ? AND tx_type = ?)')
      .bind(idempotencyKey, provider, providerTxId, txType)
      .first();
    return {
      applied: false,
      duplicate: true,
      txId: existing?.id || txId,
      coinsDelta: existing?.coins_delta ?? delta,
    };
  }

  // Step 2: Update wallet_accounts ONLY because the ledger row was atomically inserted once!
  const creditAdd = status === 'confirmed' && delta > 0 ? delta : 0;
  const refundAdd = status === 'refunded' && delta < 0 ? Math.abs(delta) : 0;

  await db.prepare(`
    INSERT INTO wallet_accounts (player_id, confirmed_credits_total, spent_total, refunded_total, available_balance, updated_at)
    VALUES (?, ?, 0, ?, ?, ?)
    ON CONFLICT(player_id) DO UPDATE SET
      confirmed_credits_total = confirmed_credits_total + excluded.confirmed_credits_total,
      refunded_total = refunded_total + excluded.refunded_total,
      available_balance = available_balance + excluded.available_balance,
      updated_at = excluded.updated_at
  `).bind(playerId, creditAdd, refundAdd, delta, nowMs).run();

  return { applied: true, duplicate: false, txId, coinsDelta: delta };
}

/**
 * Atomically debits coins from a player's server-confirmed available_balance.
 * Prevents two devices from spending the same balance simultaneously via conditional SQL WHERE guard.
 */
export async function atomicDebitBalance(db, {
  txId,
  playerId,
  idempotencyKey,
  amount,
  label = 'Uso de saldo confirmado',
  nowMs = Date.now(),
}) {
  if (!db) throw new Error('D1 database binding missing');
  const debit = Math.trunc(Number(amount) || 0);
  if (debit <= 0) return { ok: false, code: 'INVALID_AMOUNT' };

  // Check idempotency first
  const existing = await db
    .prepare('SELECT id, coins_delta FROM wallet_transactions WHERE idempotency_key = ?')
    .bind(idempotencyKey)
    .first();
  if (existing) {
    return { ok: true, duplicate: true, txId: existing.id, coinsDelta: existing.coins_delta };
  }

  // Conditional atomic debit: succeeds ONLY if available_balance >= debit
  const debitRes = await db.prepare(`
    UPDATE wallet_accounts
    SET available_balance = available_balance - ?,
        spent_total = spent_total + ?,
        updated_at = ?
    WHERE player_id = ? AND available_balance >= ?
  `).bind(debit, debit, nowMs, playerId, debit).run();

  if ((Number(debitRes?.meta?.changes) || 0) === 0) {
    return { ok: false, code: 'INSUFFICIENT_BALANCE' };
  }

  await db.prepare(`
    INSERT INTO wallet_transactions
      (id, player_id, idempotency_key, provider, provider_tx_id, tx_type, status, coins_delta, target_slot_id, label, metadata_json, created_at)
    VALUES (?, ?, ?, 'wallet_spend', ?, 'spend', 'confirmed', ?, NULL, ?, NULL, ?)
  `).bind(txId, playerId, idempotencyKey, txId, -debit, label, nowMs).run();

  return { ok: true, duplicate: false, txId, coinsDelta: -debit };
}

async function requireAuthenticatedSession(request, env) {
  const auth = request.headers.get('authorization') || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
  return verifySessionToken(token, env?.SESSION_SIGNING_SECRET, env?.DB || null);
}

export async function handleWalletStatusRequest(request, env, jsonResponse) {
  if (!env?.DB || !env?.SESSION_SIGNING_SECRET) {
    return jsonResponse({
      ok: false,
      code: 'BACKEND_NOT_CONFIGURED',
      message: 'Carteira oficial aguardando provisionamento do banco D1 e segredo de sessão.',
    }, 503);
  }

  const session = await requireAuthenticatedSession(request, env);
  if (!session.valid) {
    return jsonResponse({ ok: false, code: session.reason, message: 'Sessão inválida, expirada ou revogada.' }, 401);
  }

  const account = await env.DB
    .prepare('SELECT confirmed_credits_total, spent_total, refunded_total, available_balance, updated_at FROM wallet_accounts WHERE player_id = ?')
    .bind(session.playerId)
    .first();

  const txRows = await env.DB
    .prepare('SELECT id, provider, tx_type, status, coins_delta, target_slot_id, label, created_at FROM wallet_transactions WHERE player_id = ? ORDER BY created_at DESC LIMIT 30')
    .bind(session.playerId)
    .all();

  return jsonResponse({
    ok: true,
    playerId: session.playerId,
    wallet: account || { confirmed_credits_total: 0, spent_total: 0, refunded_total: 0, available_balance: 0, updated_at: null },
    transactions: txRows?.results || [],
  });
}

export async function handleWalletReconcileRequest(request, env, jsonResponse) {
  if (!env?.DB || !env?.SESSION_SIGNING_SECRET) {
    return jsonResponse({
      ok: false,
      code: 'BACKEND_NOT_CONFIGURED',
      message: 'Reconciliação indisponível antes do provisionamento do backend.',
    }, 503);
  }

  const session = await requireAuthenticatedSession(request, env);
  if (!session.valid) {
    return jsonResponse({ ok: false, code: session.reason, message: 'Sessão inválida, expirada ou revogada.' }, 401);
  }

  const txRows = await env.DB
    .prepare("SELECT id AS serverTxId, tx_type AS type, status, coins_delta AS coinsDelta, target_slot_id AS targetSlotId, label, created_at AS createdAt FROM wallet_transactions WHERE player_id = ? AND status IN ('confirmed', 'refunded') ORDER BY created_at ASC")
    .bind(session.playerId)
    .all();

  return jsonResponse({
    ok: true,
    playerId: session.playerId,
    transactions: txRows?.results || [],
  });
}
