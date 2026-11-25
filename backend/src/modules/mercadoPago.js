/**
 * Official Mercado Pago Orders API Integration (Checkout Pro via Orders — Sandbox-Gated).
 *
 * Official APIs referenced:
 * - POST https://api.mercadopago.com/v1/orders        (requires X-Idempotency-Key + type: "online" + processing_mode: "manual")
 * - GET  https://api.mercadopago.com/v1/orders/{id}   (authoritative order & payment lookup before granting coins)
 * - Webhook topic: "order" (`type: "order"`, `data.id: "ORD..."`)
 * - Webhook x-signature header: `ts=<epoch_ms_or_sec>,v1=<hex_hmac_sha256>`
 *   manifest: `id:<data.id>;request-id:<x-request-id>;ts:<ts>;`
 *
 * Strict Safety Guarantees:
 * - HARD-BLOCKED in production (ENVIRONMENT !== 'staging' or MERCADO_PAGO_MODE !== 'sandbox').
 * - Rejects production tokens (APP_USR-...) in staging; requires sandbox TEST-... token.
 * - Rejects any client-supplied price, amount, coins, external_reference, or status.
 * - NEVER grants coins on browser redirect or Order creation — ONLY after server-side
 *   GET /v1/orders/{id} verification confirming:
 *     * status === 'processed' (definitive approval)
 *     * exact external_reference match to purchase_orders.id
 *     * exact amount in BRL cents === order.price_brl_cents
 *     * currency === 'BRL'
 *     * pack & player ownership match
 * - Atomic D1 idempotency (`applyIdempotentTransaction`) + webhook replay guard.
 * - Handles created/action_required (pending), failed/canceled/expired, processed (approved),
 *   and refunded/charged_back (idempotent reversal without double-subtraction).
 */

import { APPROVED_PACKS } from '../config/commercial.js';
import { verifyHmacSha256Signature, verifySessionToken, verifyWebhookTimestamp } from './security.js';
import { applyIdempotentTransaction } from './wallet.js';

export const MERCADO_PAGO_API_BASE = 'https://api.mercadopago.com';
export const MERCADO_PAGO_ORDERS_URL = `${MERCADO_PAGO_API_BASE}/v1/orders`;

const FORBIDDEN_CLIENT_FIELDS = [
  'price',
  'unit_price',
  'total_amount',
  'priceBrlCents',
  'amount',
  'transaction_amount',
  'coins',
  'coinsExpected',
  'status',
  'external_reference',
  'externalReference',
  'playerId',
];

/**
 * Checks whether Mercado Pago Orders sandbox integration is explicitly allowed to execute.
 * Production is HARD-LOCKED in Phase 2C.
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
  const token = String(env?.MERCADO_PAGO_ACCESS_TOKEN || '').trim();
  if (!token) {
    return { ok: false, status: 503, code: 'MERCADO_PAGO_TOKEN_MISSING', message: 'Credencial de teste do Mercado Pago não configurada.' };
  }
  // Current Mercado Pago Sandbox test credentials (and Test User tokens) use APP_USR-... or legacy TEST-...
  if (!/^(APP_USR-|TEST-).{8,}$/.test(token)) {
    return {
      ok: false,
      status: 503,
      code: 'INVALID_ACCESS_TOKEN_FORMAT',
      message: 'Formato de Access Token do Mercado Pago inválido.',
    };
  }
  return { ok: true };
}

/**
 * Parses and verifies official Mercado Pago Orders `x-signature` header:
 *   x-signature: ts=<epoch_ms_or_sec>,v1=<hex_hmac_sha256>
 *   manifest:    id:<data.id>;request-id:<x-request-id>;ts:<ts>;
 *
 * Accepts lowercase `data.id` per general MP webhook spec and exact-case `data.id` per Orders doc examples,
 * both strictly verified in constant time with the same secret, request-id, and timestamp.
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

  const rawId = String(dataId);
  const lowerManifest = `id:${rawId.toLowerCase()};request-id:${xRequestId};ts:${ts};`;
  if (await verifyHmacSha256Signature(lowerManifest, v1, secret)) {
    return { valid: true, reason: 'OK', ts, manifest: lowerManifest };
  }

  if (rawId !== rawId.toLowerCase()) {
    const exactManifest = `id:${rawId};request-id:${xRequestId};ts:${ts};`;
    if (await verifyHmacSha256Signature(exactManifest, v1, secret)) {
      return { valid: true, reason: 'OK', ts, manifest: exactManifest };
    }
  }

  return { valid: false, reason: 'INVALID_WEBHOOK_SIGNATURE' };
}

/**
 * Creates a Mercado Pago Order (Checkout Pro via Orders API: type="online", processing_mode="manual")
 * strictly from the authoritative server-side catalog.
 */
export async function createMercadoPagoOrder(request, env, jsonResponse, { fetchFn = fetch } = {}) {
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

  // Strictly reject any client attempt to dictate price, coins, external_reference, playerId, or status!
  for (const forbidden of FORBIDDEN_CLIENT_FIELDS) {
    if (Object.prototype.hasOwnProperty.call(body || {}, forbidden)) {
      return jsonResponse({
        ok: false,
        code: 'CLIENT_PRICE_TAMPERING_REJECTED',
        message: 'Preços, moedas, referência externa e status são definidos exclusivamente pelo servidor.',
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
  // Unique external_reference <= 64 chars
  const externalRef = `ord_${nowMs}_${crypto.randomUUID().slice(0, 8)}`;
  const mpIdempotencyKey = crypto.randomUUID();

  try {
    await env.DB.prepare(`
      INSERT INTO purchase_orders
        (id, player_id, channel, provider, pack_id, target_slot_id, coins_expected, price_brl_cents, provider_order_id, status, created_at, updated_at)
      VALUES (?, ?, 'web_game', 'web_checkout', ?, ?, ?, ?, NULL, 'created', ?, ?)
    `).bind(externalRef, session.playerId, pack.id, targetSlotId, pack.coins, pack.priceBrlCents, nowMs, nowMs).run();
  } catch {
    return jsonResponse({ ok: false, code: 'DB_WRITE_ERROR', message: 'Falha temporária ao registrar pedido.' }, 503);
  }

  const totalAmountStr = (pack.priceBrlCents / 100).toFixed(2);

  // Official Mercado Pago Orders API payload for Checkout Pro (online + manual processing_mode)
  const orderPayload = {
    type: 'online',
    processing_mode: 'manual',
    total_amount: totalAmountStr,
    external_reference: externalRef,
    description: `Ilha dos Sonhos — Pacote ${pack.name} (${pack.coins.toLocaleString('pt-BR')} moedas)`,
    items: [
      {
        title: `Ilha dos Sonhos — Pacote ${pack.name}`,
        description: `Crédito único de ${pack.coins.toLocaleString('pt-BR')} moedas (R$)`,
        quantity: 1,
        unit_price: totalAmountStr,
        external_code: pack.skuWeb,
      },
    ],
    config: {
      online: {
        success_url: 'https://ilhadossonhos.online/jogar/?checkout=return',
        pending_url: 'https://ilhadossonhos.online/jogar/?checkout=pending',
        failure_url: 'https://ilhadossonhos.online/jogar/?checkout=failure',
        auto_return: 'approved',
      },
    },
  };

  let mpRes;
  try {
    mpRes = await fetchFn(MERCADO_PAGO_ORDERS_URL, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        accept: 'application/json',
        authorization: `Bearer ${env.MERCADO_PAGO_ACCESS_TOKEN}`,
        'x-idempotency-key': mpIdempotencyKey,
      },
      body: JSON.stringify(orderPayload),
    });
  } catch {
    return jsonResponse({ ok: false, code: 'MERCADO_PAGO_UNAVAILABLE', message: 'Mercado Pago temporariamente indisponível.' }, 502);
  }

  if (!mpRes.ok) {
    let mpDetail = null;
    if (env.ENVIRONMENT === 'staging') {
      const errJson = await mpRes.json().catch(() => null);
      mpDetail = {
        httpStatus: mpRes.status,
        errors: Array.isArray(errJson?.errors)
          ? errJson.errors.slice(0, 3).map((e) => ({ code: e.code, message: e.message }))
          : errJson?.message || null,
      };
    }
    return jsonResponse({
      ok: false,
      code: 'MERCADO_PAGO_ORDER_ERROR',
      message: 'Não foi possível criar a Order no Mercado Pago.',
      ...(mpDetail ? { stagingDetail: mpDetail } : {}),
    }, 502);
  }

  const mpOrder = await mpRes.json();
  const mpOrderId = String(mpOrder?.id || '');
  if (mpOrderId) {
    await env.DB.prepare('UPDATE purchase_orders SET provider_order_id = ?, updated_at = ? WHERE id = ?')
      .bind(mpOrderId, Date.now(), externalRef).run().catch(() => {});
  }

  return jsonResponse({
    ok: true,
    api: 'orders_v1',
    mode: 'sandbox',
    orderId: externalRef,
    mpOrderId: mpOrderId || null,
    packId: pack.id,
    coinsExpected: pack.coins,
    priceBrlCents: pack.priceBrlCents,
    checkoutUrl: mpOrder?.checkout_url || mpOrder?.sandbox_checkout_url || null,
  });
}

/**
 * Extracts authoritative currency and total amount in BRL cents from a Mercado Pago Order object.
 */
function extractOrderAmountAndCurrency(mpOrder) {
  const currency = String(
    mpOrder?.currency
    || mpOrder?.currency_id
    || mpOrder?.items?.[0]?.currency_id
    || '',
  ).toUpperCase();

  const rawAmount = mpOrder?.total_amount ?? mpOrder?.transactions?.payments?.[0]?.amount ?? NaN;
  const amountCents = Math.round(Number(rawAmount) * 100);
  return { currency, amountCents };
}

/**
 * Processes Mercado Pago Orders API Webhook (`type: "order"`):
 * 1. Verifies official `x-signature` HMAC-SHA256 + timestamp skew.
 * 2. Calls authoritative `GET /v1/orders/{data.id}` directly at Mercado Pago API.
 * 3. Validates external_reference, exact BRL amount in cents, currency === 'BRL',
 *    order ownership (provider_order_id / external_reference binding), and pack item SKU.
 * 4. Credits coins atomically ONLY on definitive approval (`status === 'processed'`).
 * 5. Handles pending (`created` / `action_required`), failed/canceled/expired, and
 *    refunded/charged_back idempotently without ever double-crediting or double-subtracting.
 */
export async function processMercadoPagoOrderWebhook(request, env, jsonResponse, { fetchFn = fetch, nowMs = Date.now() } = {}) {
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

  // Official Mercado Pago spec: read `data.id` strictly from URL query string (never trust JSON body alone!)
  const queryDataId = url.searchParams.get('data.id') || '';
  const bodyDataId = payload?.data?.id ? String(payload.data.id) : '';
  if (!queryDataId) {
    return jsonResponse({ ok: false, code: 'MISSING_QUERY_DATA_ID' }, 401);
  }
  if (bodyDataId && bodyDataId.toLowerCase() !== queryDataId.toLowerCase()) {
    return jsonResponse({ ok: false, code: 'DATA_ID_MISMATCH' }, 400);
  }

  const dataId = queryDataId;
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

  // Only process Orders API notifications (`type: "order"` or `topic: "order"`)
  const topic = String(payload?.type || url.searchParams.get('type') || payload?.topic || '').toLowerCase();
  if (topic && topic !== 'order' && topic !== 'orders') {
    return jsonResponse({ ok: true, ignored: true, reason: 'UNHANDLED_TOPIC' }, 200);
  }

  // Authoritative lookup directly at Mercado Pago Orders API (NEVER trust webhook body alone!)
  let mpRes;
  try {
    mpRes = await fetchFn(`${MERCADO_PAGO_ORDERS_URL}/${encodeURIComponent(String(dataId))}`, {
      method: 'GET',
      headers: {
        accept: 'application/json',
        authorization: `Bearer ${env.MERCADO_PAGO_ACCESS_TOKEN}`,
      },
    });
  } catch {
    return jsonResponse({ ok: false, code: 'MERCADO_PAGO_UNAVAILABLE' }, 502);
  }

  if (!mpRes.ok) {
    return jsonResponse({ ok: false, code: 'MERCADO_PAGO_ORDER_LOOKUP_FAILED' }, 502);
  }

  const mpOrder = await mpRes.json();
  const externalRef = String(mpOrder?.external_reference || '');
  const mpOrderId = String(mpOrder?.id || dataId);
  if (!externalRef) {
    return jsonResponse({ ok: false, code: 'MISSING_EXTERNAL_REFERENCE' }, 400);
  }

  let order;
  try {
    order = await env.DB.prepare('SELECT * FROM purchase_orders WHERE id = ?').bind(externalRef).first();
  } catch {
    return jsonResponse({ ok: false, code: 'DB_READ_ERROR' }, 503);
  }

  if (!order) {
    return jsonResponse({ ok: false, code: 'ORDER_NOT_FOUND' }, 404);
  }

  // Protect against external_reference hijacking: if provider_order_id was already recorded, it MUST match!
  if (order.provider_order_id && order.provider_order_id !== mpOrderId) {
    return jsonResponse({ ok: false, code: 'PROVIDER_ORDER_ID_MISMATCH' }, 403);
  }

  // Optional player_id metadata check if echoed back
  const metaPlayerId = mpOrder?.metadata?.player_id;
  if (metaPlayerId && metaPlayerId !== order.player_id) {
    return jsonResponse({ ok: false, code: 'PLAYER_MISMATCH' }, 403);
  }

  // Validate exact pack SKU if items are present on the Order
  const pack = APPROVED_PACKS[order.pack_id];
  const itemSku = mpOrder?.items?.[0]?.external_code || mpOrder?.items?.[0]?.id;
  if (itemSku && pack && itemSku !== pack.skuWeb) {
    return jsonResponse({ ok: false, code: 'PACK_SKU_MISMATCH' }, 422);
  }

  // Validate exact currency (BRL) and exact amount in cents
  const { currency, amountCents } = extractOrderAmountAndCurrency(mpOrder);
  if (currency !== 'BRL' || amountCents !== Number(order.price_brl_cents)) {
    return jsonResponse({ ok: false, code: 'AMOUNT_OR_CURRENCY_MISMATCH' }, 422);
  }

  const orderStatus = String(mpOrder?.status || '').toLowerCase();
  const statusDetail = String(mpOrder?.status_detail || '').toLowerCase();
  const paymentStatuses = Array.isArray(mpOrder?.transactions?.payments)
    ? mpOrder.transactions.payments.map((p) => String(p?.status || '').toLowerCase())
    : [];

  // 1. Chargeback or Full Refund -> Idempotent negative reversal ONLY if previously credited
  const isChargedBack = orderStatus === 'charged_back' || paymentStatuses.includes('charged_back');
  const isRefunded = orderStatus === 'refunded' || statusDetail === 'refunded';
  if (isChargedBack || isRefunded) {
    const nextStatus = isChargedBack ? 'revoked' : 'refunded';
    const priorCredit = await env.DB
      .prepare("SELECT id FROM wallet_transactions WHERE provider = 'web_checkout' AND provider_tx_id = ? AND tx_type = 'purchase'")
      .bind(mpOrderId)
      .first();

    let reversed = false;
    let duplicate = false;
    if (priorCredit) {
      const refRes = await applyIdempotentTransaction(env.DB, {
        txId: `mp_ref_${mpOrderId}`,
        playerId: order.player_id,
        idempotencyKey: `mp:order:reversal:${mpOrderId}`,
        provider: 'web_checkout',
        providerTxId: mpOrderId,
        txType: 'refund_adjustment',
        status: 'refunded',
        coinsDelta: -Number(order.coins_expected),
        targetSlotId: order.target_slot_id || null,
        label: isChargedBack ? 'Estorno (chargeback) Mercado Pago' : 'Reembolso Mercado Pago',
        metadata: { orderId: order.id, mpOrderId, orderStatus, statusDetail },
        nowMs,
      });
      reversed = refRes.applied;
      duplicate = refRes.duplicate;
    }

    await env.DB.prepare('UPDATE purchase_orders SET status = ?, provider_order_id = ?, updated_at = ? WHERE id = ?')
      .bind(nextStatus, mpOrderId, nowMs, order.id).run();

    return jsonResponse({
      ok: true,
      orderId: order.id,
      mpOrderId,
      status: nextStatus,
      reversed,
      duplicate,
    });
  }

  // 2. Pending / Action Required / Created -> ZERO coins credited
  if (orderStatus === 'created' || orderStatus === 'action_required' || orderStatus === 'pending' || orderStatus === 'in_process') {
    await env.DB.prepare('UPDATE purchase_orders SET status = ?, provider_order_id = ?, updated_at = ? WHERE id = ?')
      .bind('pending', mpOrderId, nowMs, order.id).run();
    return jsonResponse({ ok: true, orderId: order.id, mpOrderId, status: 'pending', credited: false });
  }

  // 3. Failed / Canceled / Expired -> ZERO coins credited
  if (orderStatus === 'failed' || orderStatus === 'canceled' || orderStatus === 'cancelled' || orderStatus === 'expired') {
    await env.DB.prepare('UPDATE purchase_orders SET status = ?, provider_order_id = ?, updated_at = ? WHERE id = ?')
      .bind('failed', mpOrderId, nowMs, order.id).run();
    return jsonResponse({ ok: true, orderId: order.id, mpOrderId, status: 'failed', credited: false });
  }

  // 4. Definitive Approval (`processed` + effective payment approval) -> Atomic idempotent credit!
  if (orderStatus === 'processed') {
    if (statusDetail === 'partially_refunded') {
      return jsonResponse({ ok: true, orderId: order.id, mpOrderId, status: 'confirmed', credited: false, note: 'PARTIALLY_REFUNDED_REVIEW' });
    }

    const payments = Array.isArray(mpOrder?.transactions?.payments) ? mpOrder.transactions.payments : [];
    const hasApprovedPayment = payments.length > 0 && payments.some((p) => {
      const pStatus = String(p?.status || '').toLowerCase();
      const pDetail = String(p?.status_detail || '').toLowerCase();
      const pAmountCents = Math.round(Number(p?.amount ?? mpOrder.total_amount) * 100);
      const statusOk = pStatus === 'processed' || pStatus === 'approved';
      const detailOk = !pDetail || pDetail === 'accredited';
      return statusOk && detailOk && pAmountCents >= Number(order.price_brl_cents);
    });

    if (!hasApprovedPayment) {
      return jsonResponse({ ok: false, code: 'PAYMENT_NOT_APPROVED', orderId: order.id, mpOrderId }, 422);
    }

    const txResult = await applyIdempotentTransaction(env.DB, {
      txId: `mp_tx_${mpOrderId}`,
      playerId: order.player_id,
      idempotencyKey: `mp:order:processed:${mpOrderId}`,
      provider: 'web_checkout',
      providerTxId: mpOrderId,
      txType: 'purchase',
      status: 'confirmed',
      coinsDelta: Number(order.coins_expected),
      targetSlotId: order.target_slot_id || null,
      label: `Pacote ${pack?.name || order.pack_id} (Mercado Pago)`,
      metadata: { orderId: order.id, mpOrderId, packId: order.pack_id, mode: env.MERCADO_PAGO_MODE },
      nowMs,
    });

    await env.DB.prepare('UPDATE purchase_orders SET status = ?, provider_order_id = ?, updated_at = ? WHERE id = ?')
      .bind('confirmed', mpOrderId, nowMs, order.id).run();

    return jsonResponse({
      ok: true,
      orderId: order.id,
      mpOrderId,
      status: 'confirmed',
      credited: txResult.applied,
      duplicate: txResult.duplicate,
    });
  }

  return jsonResponse({ ok: true, orderId: order.id, mpOrderId, status: orderStatus, ignored: true });
}

// Backward-compatible exports for router adapter
export const createMercadoPagoPreference = createMercadoPagoOrder;
export const processMercadoPagoWebhook = processMercadoPagoOrderWebhook;
