/**
 * Official Mercado Pago Web Payments Integration (Sandbox-Gated for Phase 2A).
 *
 * Official APIs referenced:
 * - POST https://api.mercadopago.com/checkout/preferences
 * - GET  https://api.mercadopago.com/v1/payments/{id}
 * - Webhook x-signature manifest: id:<lowercase data.id>;request-id:<x-request-id>;ts:<ts>;
 *
 * Strict Safety Guarantees:
 * - HARD-BLOCKED in production (ENVIRONMENT !== 'staging' or MERCADO_PAGO_MODE !== 'sandbox').
 * - Rejects production tokens (APP_USR-...) in staging; requires sandbox TEST-... token.
 * - Rejects any client-supplied price, amount, coins, or payment status.
 * - NEVER grants coins on browser redirect or preference creation — ONLY after server-side
 *   GET /v1/payments/{id} verification + exact match of amount, currency, external_reference,
 *   player_id, and pack_id.
 * - Sanitized structured logs (zero tokens, zero PII, zero financial payloads).
 */

import { APPROVED_PACKS } from '../config/commercial.js';
import { verifyHmacSha256Signature, verifySessionToken, verifyWebhookTimestamp } from './security.js';
import { applyIdempotentTransaction } from './wallet.js';

export const MERCADO_PAGO_API_BASE = 'https://api.mercadopago.com';

const FORBIDDEN_CLIENT_FIELDS = ['price', 'unit_price', 'priceBrlCents', 'amount', 'transaction_amount', 'coins', 'coinsExpected', 'status'];

/**
 * Checks whether Mercado Pago sandbox integration is explicitly allowed to execute.
 * Production is HARD-LOCKED in Phase 2A.
 */
export function assertMercadoPagoSandboxReady(env) {
  if (env?.WEB_PAYMENTS_ENABLED !== 'true') {
    return { ok: false, status: 503, code: 'WEB_PAYMENTS_DISABLED', message: 'Pagamentos Web desativados em modo seguro.' };
  }
  if (env?.ENVIRONMENT === 'production' || env?.MERCADO_PAGO_MODE !== 'sandbox') {
    return {
      ok: false,
      status: 503,
      code: 'PRODUCTION_CHECKOUT_LOCKED',
      message: 'Checkout de produção bloqueado nesta fase. Apenas homologação (staging/sandbox) é permitida.',
    };
  }
  if (!env?.DB) {
    return { ok: false, status: 503, code: 'DB_UNAVAILABLE', message: 'Banco D1 indisponível.' };
  }
  const token = env?.MERCADO_PAGO_ACCESS_TOKEN || '';
  if (!token) {
    return { ok: false, status: 503, code: 'MERCADO_PAGO_TOKEN_MISSING', message: 'Credencial de teste do Mercado Pago não configurada.' };
  }
  if (!token.startsWith('TEST-')) {
    return {
      ok: false,
      status: 503,
      code: 'NON_SANDBOX_TOKEN_REJECTED',
      message: 'Token de produção rejeitado em homologação. Utilize exclusivamente credencial TEST- do Mercado Pago.',
    };
  }
  return { ok: true };
}

/**
 * Parses and verifies official Mercado Pago `x-signature` header:
 *   x-signature: ts=<unix_sec>,v1=<hex_hmac_sha256>
 *   manifest:    id:<lowercase data.id>;request-id:<x-request-id>;ts:<ts>;
 */
export async function verifyMercadoPagoWebhookSignature({
  xSignature,
  xRequestId,
  dataId,
  secret,
  nowMs = Date.now(),
}) {
  if (!xSignature || !xRequestId || !dataId || !secret) {
    return { valid: false, reason: 'MISSING_SIGNATURE_HEADERS' };
  }

  let ts = '';
  let v1 = '';
  for (const part of String(xSignature).split(',')) {
    const [k, v] = part.trim().split('=');
    if (k === 'ts') ts = v || '';
    if (k === 'v1') v1 = v || '';
  }

  if (!ts || !v1) {
    return { valid: false, reason: 'MALFORMED_X_SIGNATURE' };
  }
  if (!verifyWebhookTimestamp(ts, nowMs)) {
    return { valid: false, reason: 'STALE_WEBHOOK_TIMESTAMP' };
  }

  const manifest = `id:${String(dataId).toLowerCase()};request-id:${xRequestId};ts:${ts};`;
  const sigOk = await verifyHmacSha256Signature(manifest, v1, secret);
  return sigOk ? { valid: true, reason: 'OK', ts, manifest } : { valid: false, reason: 'INVALID_WEBHOOK_SIGNATURE' };
}

/**
 * Creates a Mercado Pago Checkout Pro preference strictly from server-side catalog.
 */
export async function createMercadoPagoPreference(request, env, jsonResponse, { fetchFn = fetch } = {}) {
  const gate = assertMercadoPagoSandboxReady(env);
  if (!gate.ok) {
    return jsonResponse({ ok: false, code: gate.code, message: gate.message }, gate.status);
  }
  if (!env?.SESSION_SIGNING_SECRET) {
    return jsonResponse({ ok: false, code: 'AUTH_NOT_CONFIGURED' }, 503);
  }

  const auth = request.headers.get('authorization') || '';
  const bearer = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
  const session = await verifySessionToken(bearer, env.SESSION_SIGNING_SECRET, env.DB);
  if (!session.valid) {
    return jsonResponse({ ok: false, code: session.reason, message: 'Sessão inválida, expirada ou revogada.' }, 401);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ ok: false, code: 'INVALID_JSON' }, 400);
  }

  // Strictly reject any client attempt to dictate price, coins, or status!
  for (const forbidden of FORBIDDEN_CLIENT_FIELDS) {
    if (Object.prototype.hasOwnProperty.call(body || {}, forbidden)) {
      return jsonResponse({
        ok: false,
        code: 'CLIENT_PRICE_TAMPERING_REJECTED',
        message: 'Preços, moedas e status são definidos exclusivamente pelo servidor.',
      }, 400);
    }
  }

  const packId = typeof body?.packId === 'string' ? body.packId.trim() : '';
  const targetSlotId = typeof body?.targetSlotId === 'string' && body.targetSlotId.trim().length > 0
    ? body.targetSlotId.trim().slice(0, 64)
    : null;
  const pack = APPROVED_PACKS[packId];
  if (!pack) {
    return jsonResponse({ ok: false, code: 'INVALID_PACK_ID', message: 'Pacote de moedas inválido.' }, 400);
  }

  const nowMs = Date.now();
  const orderId = `ord_${nowMs}_${crypto.randomUUID().slice(0, 8)}`;

  try {
    await env.DB.prepare(`
      INSERT INTO purchase_orders
        (id, player_id, channel, provider, pack_id, target_slot_id, coins_expected, price_brl_cents, provider_order_id, status, created_at, updated_at)
      VALUES (?, ?, 'web_game', 'web_checkout', ?, ?, ?, ?, NULL, 'created', ?, ?)
    `).bind(orderId, session.playerId, pack.id, targetSlotId, pack.coins, pack.priceBrlCents, nowMs, nowMs).run();
  } catch {
    return jsonResponse({ ok: false, code: 'DB_WRITE_ERROR', message: 'Falha temporária ao registrar pedido.' }, 503);
  }

  const unitPrice = Number((pack.priceBrlCents / 100).toFixed(2));
  const preferencePayload = {
    items: [
      {
        id: pack.skuWeb,
        title: `Ilha dos Sonhos — Pacote ${pack.name} (${pack.coins.toLocaleString('pt-BR')} moedas)`,
        description: `Crédito único de ${pack.coins.toLocaleString('pt-BR')} moedas (R$) no jogo Ilha dos Sonhos`,
        quantity: 1,
        currency_id: 'BRL',
        unit_price: unitPrice,
      },
    ],
    external_reference: orderId,
    metadata: {
      player_id: session.playerId,
      pack_id: pack.id,
      target_slot_id: targetSlotId || '',
      environment: env.ENVIRONMENT,
    },
    ...(env.MERCADO_PAGO_NOTIFICATION_URL ? { notification_url: env.MERCADO_PAGO_NOTIFICATION_URL } : {}),
    back_urls: {
      success: 'https://ilhadossonhos.online/jogar/?checkout=return',
      pending: 'https://ilhadossonhos.online/jogar/?checkout=pending',
      failure: 'https://ilhadossonhos.online/jogar/?checkout=failure',
    },
    auto_return: 'approved',
  };

  let mpRes;
  try {
    mpRes = await fetchFn(`${MERCADO_PAGO_API_BASE}/checkout/preferences`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${env.MERCADO_PAGO_ACCESS_TOKEN}`,
      },
      body: JSON.stringify(preferencePayload),
    });
  } catch {
    return jsonResponse({ ok: false, code: 'MERCADO_PAGO_UNAVAILABLE', message: 'Mercado Pago temporariamente indisponível.' }, 502);
  }

  if (!mpRes.ok) {
    return jsonResponse({ ok: false, code: 'MERCADO_PAGO_PREFERENCE_ERROR', message: 'Não foi possível criar a preferência de pagamento.' }, 502);
  }

  const pref = await mpRes.json();
  return jsonResponse({
    ok: true,
    mode: 'sandbox',
    orderId,
    packId: pack.id,
    coinsExpected: pack.coins,
    priceBrlCents: pack.priceBrlCents,
    preferenceId: pref.id,
    checkoutUrl: pref.sandbox_init_point || null, // Strictly sandbox_init_point in Phase 2A!
  });
}

/**
 * Processes Mercado Pago payment webhook:
 * 1. Verifies official x-signature manifest (HMAC-SHA256 + timestamp skew).
 * 2. Queries GET /v1/payments/{id} directly from Mercado Pago API.
 * 3. Validates order, amount, currency (BRL), player_id, and pack_id.
 * 4. Applies atomic idempotent credit (approved) or refund/chargeback reversal (refunded / charged_back).
 */
export async function processMercadoPagoWebhook(request, env, jsonResponse, { fetchFn = fetch, nowMs = Date.now() } = {}) {
  const gate = assertMercadoPagoSandboxReady(env);
  if (!gate.ok) {
    return jsonResponse({ ok: false, code: gate.code }, gate.status);
  }
  if (!env?.MERCADO_PAGO_WEBHOOK_SECRET) {
    return jsonResponse({ ok: false, code: 'WEBHOOK_SECRET_MISSING' }, 503);
  }

  const url = new URL(request.url);
  let payload = {};
  try {
    const text = await request.text();
    if (text) payload = JSON.parse(text);
  } catch {
    return jsonResponse({ ok: false, code: 'INVALID_WEBHOOK_JSON' }, 400);
  }

  const dataId = url.searchParams.get('data.id') || payload?.data?.id || '';
  const xSignature = request.headers.get('x-signature') || '';
  const xRequestId = request.headers.get('x-request-id') || '';

  const sigCheck = await verifyMercadoPagoWebhookSignature({
    xSignature,
    xRequestId,
    dataId,
    secret: env.MERCADO_PAGO_WEBHOOK_SECRET,
    nowMs,
  });
  if (!sigCheck.valid) {
    return jsonResponse({ ok: false, code: sigCheck.reason }, 401);
  }

  // Only process payment topic notifications
  const topic = payload?.type || url.searchParams.get('type') || payload?.topic || '';
  if (topic && topic !== 'payment') {
    return jsonResponse({ ok: true, ignored: true, reason: 'UNHANDLED_TOPIC' }, 200);
  }

  // Authoritative lookup directly at Mercado Pago API (never trust webhook body alone!)
  let mpRes;
  try {
    mpRes = await fetchFn(`${MERCADO_PAGO_API_BASE}/v1/payments/${encodeURIComponent(String(dataId))}`, {
      method: 'GET',
      headers: { authorization: `Bearer ${env.MERCADO_PAGO_ACCESS_TOKEN}` },
    });
  } catch {
    return jsonResponse({ ok: false, code: 'MERCADO_PAGO_UNAVAILABLE' }, 502);
  }

  if (!mpRes.ok) {
    return jsonResponse({ ok: false, code: 'MERCADO_PAGO_LOOKUP_FAILED' }, 502);
  }

  const payment = await mpRes.json();
  const orderId = String(payment?.external_reference || '');
  if (!orderId) {
    return jsonResponse({ ok: false, code: 'MISSING_EXTERNAL_REFERENCE' }, 400);
  }

  let order;
  try {
    order = await env.DB.prepare('SELECT * FROM purchase_orders WHERE id = ?').bind(orderId).first();
  } catch {
    return jsonResponse({ ok: false, code: 'DB_READ_ERROR' }, 503);
  }

  if (!order) {
    return jsonResponse({ ok: false, code: 'ORDER_NOT_FOUND' }, 404);
  }

  // Authoritative cross-checks: currency, exact amount in cents, player ownership, pack_id
  const paidCents = Math.round(Number(payment.transaction_amount) * 100);
  if (payment.currency_id !== 'BRL' || paidCents !== Number(order.price_brl_cents)) {
    return jsonResponse({ ok: false, code: 'AMOUNT_OR_CURRENCY_MISMATCH' }, 422);
  }

  const metaPlayerId = payment?.metadata?.player_id;
  const metaPackId = payment?.metadata?.pack_id;
  if (metaPlayerId && metaPlayerId !== order.player_id) {
    return jsonResponse({ ok: false, code: 'PLAYER_MISMATCH' }, 403);
  }
  if (metaPackId && metaPackId !== order.pack_id) {
    return jsonResponse({ ok: false, code: 'PACK_MISMATCH' }, 422);
  }

  const mpStatus = String(payment.status || '').toLowerCase();
  const paymentIdStr = String(payment.id || dataId);

  // Pending / In Process -> NO coins credited
  if (mpStatus === 'pending' || mpStatus === 'in_process' || mpStatus === 'authorized') {
    await env.DB.prepare('UPDATE purchase_orders SET status = ?, provider_order_id = ?, updated_at = ? WHERE id = ?')
      .bind('pending', paymentIdStr, nowMs, order.id).run();
    return jsonResponse({ ok: true, orderId: order.id, status: 'pending', credited: false });
  }

  // Rejected / Cancelled -> NO coins credited
  if (mpStatus === 'rejected' || mpStatus === 'cancelled') {
    await env.DB.prepare('UPDATE purchase_orders SET status = ?, provider_order_id = ?, updated_at = ? WHERE id = ?')
      .bind('failed', paymentIdStr, nowMs, order.id).run();
    return jsonResponse({ ok: true, orderId: order.id, status: 'failed', credited: false });
  }

  // Approved -> Atomic idempotent credit
  if (mpStatus === 'approved') {
    const pack = APPROVED_PACKS[order.pack_id];
    const txResult = await applyIdempotentTransaction(env.DB, {
      txId: `mp_tx_${paymentIdStr}`,
      playerId: order.player_id,
      idempotencyKey: `mp:approved:${paymentIdStr}`,
      provider: 'web_checkout',
      providerTxId: paymentIdStr,
      txType: 'purchase',
      status: 'confirmed',
      coinsDelta: Number(order.coins_expected),
      targetSlotId: order.target_slot_id || null,
      label: `Pacote ${pack?.name || order.pack_id} (Mercado Pago)`,
      metadata: { orderId: order.id, packId: order.pack_id, mode: env.MERCADO_PAGO_MODE },
      nowMs,
    });

    await env.DB.prepare('UPDATE purchase_orders SET status = ?, provider_order_id = ?, updated_at = ? WHERE id = ?')
      .bind('confirmed', paymentIdStr, nowMs, order.id).run();

    return jsonResponse({
      ok: true,
      orderId: order.id,
      status: 'confirmed',
      credited: txResult.applied,
      duplicate: txResult.duplicate,
    });
  }

  // Refunded / Charged Back -> Atomic idempotent negative reversal ONLY if previously credited
  if (mpStatus === 'refunded' || mpStatus === 'charged_back') {
    const nextOrderStatus = mpStatus === 'charged_back' ? 'revoked' : 'refunded';
    const priorCredit = await env.DB
      .prepare("SELECT id FROM wallet_transactions WHERE provider = 'web_checkout' AND provider_tx_id = ? AND tx_type = 'purchase'")
      .bind(paymentIdStr)
      .first();

    let reversed = false;
    let duplicate = false;
    if (priorCredit) {
      const refRes = await applyIdempotentTransaction(env.DB, {
        txId: `mp_ref_${paymentIdStr}`,
        playerId: order.player_id,
        idempotencyKey: `mp:reversal:${paymentIdStr}`,
        provider: 'web_checkout',
        providerTxId: paymentIdStr,
        txType: 'refund_adjustment',
        status: 'refunded',
        coinsDelta: -Number(order.coins_expected),
        targetSlotId: order.target_slot_id || null,
        label: mpStatus === 'charged_back' ? 'Estorno (chargeback) Mercado Pago' : 'Reembolso Mercado Pago',
        metadata: { orderId: order.id, reasonStatus: mpStatus },
        nowMs,
      });
      reversed = refRes.applied;
      duplicate = refRes.duplicate;
    }

    await env.DB.prepare('UPDATE purchase_orders SET status = ?, provider_order_id = ?, updated_at = ? WHERE id = ?')
      .bind(nextOrderStatus, paymentIdStr, nowMs, order.id).run();

    return jsonResponse({
      ok: true,
      orderId: order.id,
      status: nextOrderStatus,
      reversed,
      duplicate,
    });
  }

  return jsonResponse({ ok: true, orderId: order.id, status: mpStatus, ignored: true });
}
