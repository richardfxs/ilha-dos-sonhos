/**
 * Recoverable Player Identity & Device Linking Module.
 * Supports email magic-link or Google Play Games verification (never relies solely on device-local IDs).
 */

export async function handleIdentityLinkRequest(request, env, jsonResponse) {
  if (!env?.DB || !env?.SESSION_SIGNING_SECRET) {
    return jsonResponse({
      ok: false,
      code: 'IDENTITY_PROVIDER_NOT_CONFIGURED',
      message: 'Serviço de identidade recuperável ainda não provisionado.',
    }, 503);
  }

  return jsonResponse({
    ok: false,
    code: 'NOT_ACTIVATED',
    message: 'Vinculação de conta será ativada após a configuração oficial do provedor de autenticação.',
  }, 501);
}

export async function handleIdentityRecoverRequest(request, env, jsonResponse) {
  if (!env?.DB || !env?.SESSION_SIGNING_SECRET) {
    return jsonResponse({
      ok: false,
      code: 'IDENTITY_PROVIDER_NOT_CONFIGURED',
      message: 'Recuperação de conta indisponível antes do provisionamento do backend.',
    }, 503);
  }

  return jsonResponse({
    ok: false,
    code: 'NOT_ACTIVATED',
    message: 'Fluxo de recuperação aguardando ativação oficial.',
  }, 501);
}
