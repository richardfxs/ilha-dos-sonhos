import { registerPlugin } from '@capacitor/core';
import { isCapacitorAndroid } from '../platform/platform.js';
import { DISTRIBUTION_CHANNELS, getDistributionChannel } from './channels.js';
import { GOOGLE_OAUTH_WEB_CLIENT_ID, MONETIZATION_RUNTIME } from './config.js';

const GoogleCredential = registerPlugin('GoogleCredential');

export function createGoogleIdentityService({
  fetchFn = globalThis.fetch,
  runtime = MONETIZATION_RUNTIME,
  clientId = GOOGLE_OAUTH_WEB_CLIENT_ID,
  channel = getDistributionChannel(),
  nativeBridge = GoogleCredential,
  windowRef = typeof window === 'undefined' ? null : window,
  isNativeAndroid = isCapacitorAndroid(),
} = {}) {
  const apiBase = String(runtime?.backendBaseUrl || '').replace(/\/+$/, '');
  let pendingProofToken = null;
  let pendingOtpChallengeId = null;

  function getErrorMessage(code) {
    const messages = {
      GOOGLE_SIGNIN_NOT_CONFIGURED: 'O login Google ainda não foi configurado para este ambiente.',
      GOOGLE_ID_TOKEN_INVALID: 'O Google não conseguiu validar a identidade. Tente novamente.',
      GOOGLE_NONCE_EXPIRED: 'A solicitação expirou. Inicie o login novamente.',
      GOOGLE_NONCE_REPLAYED: 'Esta solicitação já foi utilizada. Inicie o login novamente.',
      GOOGLE_PROOF_INVALID_OR_EXPIRED: 'A confirmação expirou. Conecte-se novamente com o Google.',
      GOOGLE_IDENTITY_ALREADY_LINKED: 'Esta conta Google já está vinculada a outro jogador.',
      EXISTING_ACCOUNT_NOT_FOUND: 'Não encontramos uma conta existente para esse e-mail.',
      OTP_ALREADY_USED: 'Esse código já foi utilizado. Solicite outro código.',
      OTP_EXPIRED: 'O código expirou. Solicite outro código.',
      OTP_MAX_ATTEMPTS_EXCEEDED: 'O limite de tentativas foi atingido. Solicite outro código.',
      INVALID_OTP_CODE: 'O código informado não confere.',
      ORIGIN_NOT_ALLOWED: 'Este endereço não está autorizado para entrar.',
    };
    return messages[code] || 'Não foi possível concluir o login. Tente novamente.';
  }

  async function requestJson(path, options = {}) {
    if (!apiBase || typeof fetchFn !== 'function') {
      throw Object.assign(new Error('Authentication service unavailable.'), { code: 'AUTH_UNAVAILABLE' });
    }

    let response;
    try {
      response = await fetchFn(`${apiBase}${path}`, {
        ...options,
        headers: {
          ...(options.body ? { 'content-type': 'application/json' } : {}),
          ...(options.headers || {}),
        },
      });
    } catch {
      throw Object.assign(new Error('Authentication service unavailable.'), { code: 'NETWORK_ERROR' });
    }

    let data = {};
    try {
      data = await response.json();
    } catch {
      data = {};
    }
    if (!response.ok || !data?.ok) {
      throw Object.assign(new Error(getErrorMessage(data?.code)), {
        code: data?.code || `HTTP_${response.status}`,
        message: getErrorMessage(data?.code),
      });
    }
    return data;
  }

  async function requestNonce() {
    return requestJson('/v1/identity/google/nonce', {
      method: 'POST',
      body: JSON.stringify({ channel }),
    });
  }

  async function verifyCredential(idToken) {
    const result = await requestJson('/v1/identity/google/verify', {
      method: 'POST',
      body: JSON.stringify({ idToken, channel }),
    });
    if (result.resolutionRequired) {
      pendingProofToken = result.proofToken;
      pendingOtpChallengeId = null;
      return {
        kind: 'account_resolution',
        accountHint: result.accountHint,
        expiresAt: result.expiresAt,
      };
    }
    return { kind: 'authenticated', session: result };
  }

  async function signInNative() {
    if (!clientId) throw Object.assign(new Error(getErrorMessage('GOOGLE_SIGNIN_NOT_CONFIGURED')), { code: 'GOOGLE_SIGNIN_NOT_CONFIGURED' });
    if (!isNativeAndroid || !nativeBridge?.signIn) {
      throw Object.assign(new Error('Native Google sign-in is unavailable.'), { code: 'NATIVE_SIGNIN_UNAVAILABLE' });
    }
    const { nonce } = await requestNonce();
    const credential = await nativeBridge.signIn({ serverClientId: clientId, nonce });
    if (!credential?.idToken) {
      throw Object.assign(new Error('Google did not return an identity token.'), { code: 'GOOGLE_ID_TOKEN_INVALID' });
    }
    return verifyCredential(credential.idToken);
  }

  async function waitForGoogleIdentityServices(timeoutMs = 10000) {
    const endAt = Date.now() + timeoutMs;
    while (Date.now() < endAt) {
      if (windowRef?.google?.accounts?.id) return windowRef.google.accounts.id;
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
    throw Object.assign(new Error('Google Identity Services did not load.'), { code: 'GOOGLE_SDK_UNAVAILABLE' });
  }

  async function renderWebButton(container, onResult, onError) {
    if (!clientId) {
      onError?.({ code: 'GOOGLE_SIGNIN_NOT_CONFIGURED', message: getErrorMessage('GOOGLE_SIGNIN_NOT_CONFIGURED') });
      return false;
    }
    if (!container || channel !== DISTRIBUTION_CHANNELS.WEB_GAME) {
      onError?.({ code: 'WEB_SIGNIN_UNAVAILABLE', message: 'Login Google indisponível neste canal.' });
      return false;
    }

    container.replaceChildren();
    try {
      const { nonce } = await requestNonce();
      const googleId = await waitForGoogleIdentityServices();
      googleId.initialize({
        client_id: clientId,
        nonce,
        auto_select: false,
        cancel_on_tap_outside: true,
        use_fedcm_for_button: true,
        callback: async (credentialResponse) => {
          if (!credentialResponse?.credential) {
            onError?.({ code: 'GOOGLE_ID_TOKEN_INVALID', message: getErrorMessage('GOOGLE_ID_TOKEN_INVALID') });
            return;
          }
          try {
            onResult?.(await verifyCredential(credentialResponse.credential));
          } catch (error) {
            onError?.({ code: error.code || 'AUTH_FAILED', message: error.message || getErrorMessage(error.code) });
          }
        },
      });
      googleId.renderButton(container, {
        type: 'standard',
        theme: 'outline',
        size: 'large',
        text: 'continue_with',
        shape: 'pill',
        locale: 'pt-BR',
        width: 280,
      });
      return true;
    } catch (error) {
      onError?.({ code: error.code || 'AUTH_FAILED', message: error.message || 'Não foi possível abrir o login Google.' });
      return false;
    }
  }

  async function createNewPlayer() {
    if (!pendingProofToken) throw Object.assign(new Error(getErrorMessage('GOOGLE_PROOF_INVALID_OR_EXPIRED')), { code: 'GOOGLE_PROOF_INVALID_OR_EXPIRED' });
    const session = await requestJson('/v1/identity/google/create-player', {
      method: 'POST',
      body: JSON.stringify({ proofToken: pendingProofToken }),
    });
    pendingProofToken = null;
    pendingOtpChallengeId = null;
    return session;
  }

  async function requestExistingAccountOtp(email) {
    if (!pendingProofToken) throw Object.assign(new Error(getErrorMessage('GOOGLE_PROOF_INVALID_OR_EXPIRED')), { code: 'GOOGLE_PROOF_INVALID_OR_EXPIRED' });
    const result = await requestJson('/v1/identity/otp/request', {
      method: 'POST',
      body: JSON.stringify({ email: String(email || '').trim(), channel }),
    });
    pendingOtpChallengeId = result.challengeId;
    return { accountHint: result.accountHint, expiresAt: result.expiresAt };
  }

  async function linkExistingAccount(code) {
    if (!pendingProofToken || !pendingOtpChallengeId) {
      throw Object.assign(new Error('Solicite um código antes de confirmar.'), { code: 'NO_PENDING_OTP' });
    }
    const session = await requestJson('/v1/identity/google/link-existing', {
      method: 'POST',
      body: JSON.stringify({
        proofToken: pendingProofToken,
        challengeId: pendingOtpChallengeId,
        code: String(code || '').trim(),
      }),
    });
    pendingProofToken = null;
    pendingOtpChallengeId = null;
    return session;
  }

  async function clearProviderState() {
    pendingProofToken = null;
    pendingOtpChallengeId = null;
    if (isNativeAndroid && nativeBridge?.signOut) {
      await nativeBridge.signOut();
      return;
    }
    windowRef?.google?.accounts?.id?.disableAutoSelect?.();
  }

  return {
    isConfigured: () => Boolean(clientId),
    signInNative,
    renderWebButton,
    createNewPlayer,
    requestExistingAccountOtp,
    linkExistingAccount,
    clearProviderState,
  };
}
