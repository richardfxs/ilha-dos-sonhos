/**
 * Google Play Billing Verification & RTDN/Refund Handler (Android Play Store channel ONLY).
 * NEVER used for direct-site APK installations.
 */

export async function handleGooglePlayVerify(request, env, jsonResponse) {
  if (env?.GOOGLE_PLAY_BILLING_ENABLED !== 'true' || !env?.GOOGLE_PLAY_SERVICE_ACCOUNT_JSON) {
    return jsonResponse({
      ok: false,
      code: 'GOOGLE_PLAY_BILLING_DISABLED',
      message: 'Google Play Billing desativado em modo de preparação segura.',
    }, 503);
  }

  return jsonResponse({
    ok: false,
    code: 'PENDING_PLAY_CONSOLE_SETUP',
    message: 'Aguardando cadastro dos SKUs no Google Play Console e configuração da conta de serviço.',
  }, 501);
}

export async function handleGooglePlayRtdnWebhook(request, env, jsonResponse) {
  if (env?.GOOGLE_PLAY_BILLING_ENABLED !== 'true') {
    return jsonResponse({ ok: false, code: 'GOOGLE_PLAY_BILLING_DISABLED' }, 503);
  }
  return jsonResponse({ ok: false, code: 'PENDING_RTDN_PUBSUB_SETUP' }, 501);
}
