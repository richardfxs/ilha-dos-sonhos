/**
 * Provider-Agnostic Web Payments Module (Mercado Pago / Stripe / Asaas — provider TBD by owner).
 * Strictly isolated to web_game channel; all credits granted ONLY after verified HMAC-SHA256 webhook confirmation.
 */

import { verifyHmacSha256Signature, verifyWebhookTimestamp } from './security.js';

export async function handleWebCheckoutCreate(request, env, jsonResponse) {
  if (env?.WEB_PAYMENTS_ENABLED !== 'true' || !env?.WEB_PAYMENT_SECRET_KEY) {
    return jsonResponse({
      ok: false,
      code: 'WEB_PAYMENTS_DISABLED',
      message: 'Pagamentos Web desativados em modo de preparação segura.',
    }, 503);
  }

  return jsonResponse({
    ok: false,
    code: 'PENDING_WEB_PROVIDER_CONFIRMATION',
    message: 'Aguardando definição e credenciais do provedor Web (Mercado Pago / Stripe / Asaas).',
  }, 501);
}

export async function handleWebPaymentWebhook(request, env, jsonResponse) {
  if (env?.WEB_PAYMENTS_ENABLED !== 'true' || !env?.WEB_PAYMENT_WEBHOOK_SECRET) {
    return jsonResponse({ ok: false, code: 'WEB_PAYMENTS_DISABLED' }, 503);
  }

  const rawBody = await request.text();
  const signature = request.headers.get('x-webhook-signature') || '';
  const timestamp = request.headers.get('x-webhook-timestamp') || '';

  if (!verifyWebhookTimestamp(timestamp)) {
    return jsonResponse({ ok: false, code: 'INVALID_OR_STALE_TIMESTAMP' }, 401);
  }

  const sigOk = await verifyHmacSha256Signature(`${timestamp}.${rawBody}`, signature, env.WEB_PAYMENT_WEBHOOK_SECRET);
  if (!sigOk) {
    return jsonResponse({ ok: false, code: 'INVALID_WEBHOOK_SIGNATURE' }, 401);
  }

  return jsonResponse({ ok: false, code: 'PENDING_PROVIDER_PAYLOAD_MAPPING' }, 501);
}
