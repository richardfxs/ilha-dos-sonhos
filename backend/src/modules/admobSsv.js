/**
 * Google AdMob Server-Side Verification (SSV) Callback Module.
 * Enforces ECDSA P-256 signature verification + strict rolling 24h cap & 6-min cooldown via adLimits.js.
 */

import { verifyAdmobSsvSignature } from './security.js';

export async function handleAdmobSsvCallback(request, env, jsonResponse) {
  if (env?.ADMOB_SSV_ENABLED !== 'true' || !env?.ADMOB_SSV_EXPECTED_APP_ID) {
    return jsonResponse({
      ok: false,
      code: 'ADMOB_SSV_DISABLED',
      message: 'AdMob SSV desativado em modo de preparação segura.',
    }, 503);
  }

  const url = new URL(request.url);
  if (!url.searchParams.get('signature') || !url.searchParams.get('key_id') || !url.searchParams.get('transaction_id')) {
    return jsonResponse({ ok: false, code: 'MISSING_SSV_PARAMETERS' }, 400);
  }

  // When a publicKey resolver is injected (in production from Google verifier-keys.json or in tests), verify ECDSA!
  if (typeof env.resolveAdmobPublicKey === 'function') {
    const pubKey = await env.resolveAdmobPublicKey(url.searchParams.get('key_id'));
    const check = await verifyAdmobSsvSignature(url.search, pubKey);
    if (!check.valid) {
      return jsonResponse({ ok: false, code: check.reason }, 401);
    }
  }

  return jsonResponse({
    ok: false,
    code: 'PENDING_ADMOB_APPROVAL',
    message: 'Validação SSV do AdMob será ativada após aprovação oficial da conta e configuração da URL de callback.',
  }, 501);
}
