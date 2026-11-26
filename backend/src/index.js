/**
 * Cloudflare Worker Entrypoint — Ilha dos Sonhos Monetization Backend.
 * Safe-by-default: fails closed when credentials or D1 bindings are absent.
 */

import { APPROVED_AD_RULES, APPROVED_PACKS } from './config/commercial.js';
import { createRateLimiter } from './modules/security.js';
import { isResendConfigured } from './modules/resendEmail.js';
import {
  handleIdentityLinkRequest,
  handleIdentityRecoverRequest,
  handleOtpRequest,
  handleOtpVerify,
  handleSessionRevoke,
  handleSlotLink,
} from './modules/identity.js';
import { handleWalletReconcileRequest, handleWalletStatusRequest } from './modules/wallet.js';
import { handleGooglePlayRtdnWebhook, handleGooglePlayVerify } from './modules/googlePlayBilling.js';
import { handleWebCheckoutCreate, handleWebPaymentWebhook } from './modules/webPayments.js';
import { handleAdmobSsvCallback } from './modules/admobSsv.js';
import { handleCloudSaves } from './modules/cloudSaves.js';

const ipRateLimiter = createRateLimiter({ maxRequests: 60, windowMs: 60_000 });

function buildHeaders(origin, allowedOriginsStr) {
  const allowed = String(allowedOriginsStr || 'https://ilhadossonhos.online')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  const headers = new Headers({
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
    'x-content-type-options': 'nosniff',
    'x-frame-options': 'DENY',
  });

  if (origin && allowed.includes(origin)) {
    headers.set('access-control-allow-origin', origin);
    headers.set('vary', 'Origin');
    headers.set('access-control-allow-methods', 'GET, POST, OPTIONS');
    headers.set('access-control-allow-headers', 'content-type, authorization, x-idempotency-key');
  }
  return headers;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const origin = request.headers.get('origin');
    const headers = buildHeaders(origin, env?.ALLOWED_ORIGINS);

    const jsonResponse = (body, status = 200) => new Response(JSON.stringify(body), { status, headers });

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers });
    }

    const clientIp = request.headers.get('cf-connecting-ip') || 'local';
    if (env?.DISABLE_RATE_LIMIT !== 'true') {
      const rl = ipRateLimiter(clientIp);
      if (!rl.allowed) {
        return jsonResponse({ ok: false, code: 'RATE_LIMITED', message: 'Muitas requisições. Tente novamente em instantes.' }, 429);
      }
    }

    const path = url.pathname;

    if (request.method === 'GET' && path === '/health') {
      return jsonResponse({
        ok: true,
        service: 'ilha-dos-sonhos-monetization-api',
        environment: env?.ENVIRONMENT || 'safe_preparation',
        mercadoPagoMode: env?.MERCADO_PAGO_MODE || 'disabled',
        d1Bound: Boolean(env?.DB),
        providers: {
          googlePlayBilling: env?.GOOGLE_PLAY_BILLING_ENABLED === 'true',
          webPayments: env?.WEB_PAYMENTS_ENABLED === 'true',
          admobSsv: env?.ADMOB_SSV_ENABLED === 'true',
          emailOtpResend: isResendConfigured(env).ready,
        },
      });
    }

    if (request.method === 'GET' && path === '/v1/catalog') {
      return jsonResponse({
        ok: true,
        currency: 'BRL',
        packs: Object.values(APPROVED_PACKS),
        rewardedAds: {
          maxAdsPerRolling24h: APPROVED_AD_RULES.maxAdsPerRolling24h,
          minCooldownSec: APPROVED_AD_RULES.minCooldownMs / 1000,
          baseRewardByPhase: APPROVED_AD_RULES.baseRewardByPhase,
        },
      });
    }

    if (request.method === 'POST' && path === '/v1/identity/otp/request') {
      return handleOtpRequest(request, env, jsonResponse);
    }
    if (request.method === 'POST' && path === '/v1/identity/otp/verify') {
      return handleOtpVerify(request, env, jsonResponse);
    }
    if (request.method === 'POST' && path === '/v1/identity/session/revoke') {
      return handleSessionRevoke(request, env, jsonResponse);
    }
    if (request.method === 'POST' && path === '/v1/identity/slots/link') {
      return handleSlotLink(request, env, jsonResponse);
    }
    if (request.method === 'POST' && path === '/v1/identity/link') {
      return handleIdentityLinkRequest(request, env, jsonResponse);
    }
    if (request.method === 'POST' && path === '/v1/identity/recover') {
      return handleIdentityRecoverRequest(request, env, jsonResponse);
    }
    if (path === '/v1/saves' || path === '/v1/saves/active' || path.startsWith('/v1/saves/')) {
      return handleCloudSaves(request, env, jsonResponse);
    }
    if (request.method === 'GET' && path === '/v1/wallet/status') {
      return handleWalletStatusRequest(request, env, jsonResponse);
    }
    if (request.method === 'POST' && path === '/v1/wallet/reconcile') {
      return handleWalletReconcileRequest(request, env, jsonResponse);
    }
    if (request.method === 'POST' && path === '/v1/billing/google-play/verify') {
      return handleGooglePlayVerify(request, env, jsonResponse);
    }
    if (request.method === 'POST' && path === '/v1/webhooks/google-play/rtdn') {
      return handleGooglePlayRtdnWebhook(request, env, jsonResponse);
    }
    if (request.method === 'POST' && path === '/v1/billing/web/checkout') {
      return handleWebCheckoutCreate(request, env, jsonResponse);
    }
    if (request.method === 'POST' && path === '/v1/webhooks/web/payments') {
      return handleWebPaymentWebhook(request, env, jsonResponse);
    }
    if (request.method === 'GET' && path === '/v1/webhooks/admob/ssv') {
      return handleAdmobSsvCallback(request, env, jsonResponse);
    }

    return jsonResponse({ ok: false, code: 'NOT_FOUND' }, 404);
  },
};
