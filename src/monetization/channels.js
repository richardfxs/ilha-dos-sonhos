/**
 * Distribution Channel Detection & Billing Capability Guard.
 * Explicitly separates:
 *  - android_play       (Google Play Store distribution)
 *  - android_direct_apk (Direct APK downloaded from ilhadossonhos.online — NEVER assumes Google Play Billing!)
 *  - web_game           (Browser game at /jogar/)
 *  - website            (Institutional site at ilhadossonhos.online)
 */

import { isCapacitorAndroid } from '../platform/platform.js';
import { MONETIZATION_RUNTIME } from './config.js';

export const DISTRIBUTION_CHANNELS = Object.freeze({
  ANDROID_PLAY: 'android_play',
  ANDROID_DIRECT_APK: 'android_direct_apk',
  WEB_GAME: 'web_game',
  WEBSITE: 'website',
});

/**
 * Detects the active distribution channel cleanly without ever assuming
 * Google Play Billing is available on a side-loaded / direct-site APK.
 */
export function getDistributionChannel(env = {}) {
  const win = env.window ?? (typeof window !== 'undefined' ? window : null);
  const isCapAndroid = typeof env.isCapacitorAndroid === 'boolean'
    ? env.isCapacitorAndroid
    : isCapacitorAndroid();

  if (isCapAndroid) {
    // Only treat as Google Play build when explicitly marked by a Play Store build flag / native installer check.
    const explicitChannel = env.buildChannel ?? win?.__ILHA_DISTRIBUTION_CHANNEL__ ?? '';
    if (explicitChannel === DISTRIBUTION_CHANNELS.ANDROID_PLAY) {
      return DISTRIBUTION_CHANNELS.ANDROID_PLAY;
    }
    return DISTRIBUTION_CHANNELS.ANDROID_DIRECT_APK;
  }

  const pathname = env.pathname ?? win?.location?.pathname ?? '/';
  if (pathname.includes('/jogar') || win?.document?.querySelector?.('#scene')) {
    return DISTRIBUTION_CHANNELS.WEB_GAME;
  }

  return DISTRIBUTION_CHANNELS.WEBSITE;
}

/**
 * Returns the exact billing & rewarded-ad capabilities for the current channel.
 * Guarantees that direct APK never claims Play Billing support and no provider is active in safe mode.
 */
export function getChannelCapabilities(channel = getDistributionChannel(), runtime = MONETIZATION_RUNTIME) {
  const hasBackend = Boolean(runtime?.backendBaseUrl && runtime.backendBaseUrl.startsWith('https://'));

  if (channel === DISTRIBUTION_CHANNELS.ANDROID_PLAY) {
    const billingReady = hasBackend && Boolean(runtime?.providers?.googlePlayBilling);
    const adsReady = hasBackend && Boolean(runtime?.providers?.admobRewarded);
    return {
      channel,
      channelLabel: 'Android (Google Play)',
      billingProvider: 'google_play_billing',
      billingAvailable: billingReady,
      billingReason: billingReady
        ? 'Google Play Billing pronto.'
        : 'Loja em modo de preparação segura. As compras via Google Play serão ativadas após a configuração oficial da conta e validação no servidor.',
      adProvider: 'admob_rewarded',
      adsAvailable: adsReady,
      adsReason: adsReady
        ? 'Anúncios recompensados AdMob disponíveis.'
        : 'Os anúncios recompensados nos barcos serão ativados após a integração e aprovação oficial do AdMob.',
    };
  }

  if (channel === DISTRIBUTION_CHANNELS.ANDROID_DIRECT_APK) {
    // Direct APK from site MUST NOT assume Google Play Billing works!
    const adsReady = hasBackend && Boolean(runtime?.providers?.admobRewarded);
    return {
      channel,
      channelLabel: 'Android (APK Oficial do Site)',
      billingProvider: 'none_direct_apk',
      billingAvailable: false,
      billingReason: 'Compras de moedas no aplicativo Android exigem a versão distribuída pela Google Play Store (ou conta vinculada na versão Web). Esta instalação via APK direto permanece 100% gratuita e em modo seguro.',
      adProvider: 'admob_rewarded',
      adsAvailable: adsReady,
      adsReason: adsReady
        ? 'Anúncios recompensados disponíveis.'
        : 'Os anúncios recompensados nos barcos estão em preparação e serão ativados somente após a aprovação oficial.',
    };
  }

  if (channel === DISTRIBUTION_CHANNELS.WEB_GAME) {
    const billingReady = hasBackend && Boolean(runtime?.providers?.webCheckout);
    const adsReady = hasBackend && Boolean(runtime?.providers?.webHtml5Rewarded);
    const isSandbox = runtime?.mode === 'staging_sandbox';
    return {
      channel,
      channelLabel: isSandbox ? 'Versão Web (Homologação Sandbox)' : 'Versão Web (Navegador)',
      billingProvider: 'web_checkout',
      billingAvailable: billingReady,
      billingReason: billingReady
        ? (isSandbox
          ? 'Ambiente de homologação ativo (Mercado Pago Sandbox — sem cobranças reais). Vincule sua conta por e-mail para testar compras ou recuperar créditos.'
          : 'Checkout Web seguro pronto.')
        : 'Loja em modo de preparação segura. As compras na Web serão ativadas após a configuração do provedor de pagamentos e validação no servidor.',
      adProvider: 'web_html5_rewarded',
      adsAvailable: adsReady,
      adsReason: adsReady
        ? 'Anúncios recompensados Web disponíveis.'
        : 'Anúncios recompensados na Web serão ativados somente após aprovação de provedor compatível com jogos HTML5.',
    };
  }

  return {
    channel: DISTRIBUTION_CHANNELS.WEBSITE,
    channelLabel: 'Site Oficial',
    billingProvider: 'none',
    billingAvailable: false,
    billingReason: 'Compras são realizadas apenas dentro do jogo conectado ao servidor oficial.',
    adProvider: 'adsense_editorial',
    adsAvailable: false,
    adsReason: 'Publicidade editorial do site aguardando aprovação do Google AdSense.',
  };
}
