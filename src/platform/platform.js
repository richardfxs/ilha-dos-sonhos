/**
 * Cross-platform runtime helpers for Web Desktop & Android Capacitor APK (Landscape-only).
 */

export function isCapacitorAndroid() {
  if (typeof window === 'undefined') return false;
  const cap = window.Capacitor;
  if (cap?.isNativePlatform?.()) return true;
  if (cap?.getPlatform?.() === 'android') return true;
  return false;
}

export function isAndroidBrowser() {
  if (typeof navigator === 'undefined') return false;
  return /Android/i.test(navigator.userAgent || '');
}

export function isTouchDevice() {
  if (typeof window === 'undefined') return false;
  return ('ontouchstart' in window) || (navigator.maxTouchPoints > 0) || matchMedia('(pointer: coarse)').matches;
}

export function getPlatformDefaultQuality() {
  if (typeof window === 'undefined') return { quality: 'high', resolutionScale: 1.0 };
  const mobile = isCapacitorAndroid() || isAndroidBrowser() || isTouchDevice();
  if (!mobile) {
    return { quality: 'high', resolutionScale: 1.0 };
  }
  const cores = Number(navigator.hardwareConcurrency) || 4;
  const mem = Number(navigator.deviceMemory) || 0;
  // Intelligent tiering: high-end phones get High, mid-range get Medium, entry-level get Low.
  // Players can freely override to Baixo / Médio / Alto / Ultra in Settings.
  if (cores >= 8 && (mem === 0 || mem >= 6)) {
    return { quality: 'high', resolutionScale: 1.0 };
  }
  if (cores >= 6 || mem >= 4) {
    return { quality: 'medium', resolutionScale: 0.85 };
  }
  return { quality: 'low', resolutionScale: 0.85 };
}

/**
 * Safely opens an external HTTPS URL (used for official APK download in Android browser/installer).
 */
export function openExternalDownload(url) {
  if (typeof window === 'undefined' || !url || !url.startsWith('https://')) return;
  try {
    window.open(url, '_blank', 'noopener,noreferrer');
  } catch {
    window.location.href = url;
  }
}

/**
 * Binds safe background/foreground lifecycle hooks (saves immediately & pauses/resumes audio).
 */
export function bindAppLifecycle({ onPause, onResume }) {
  if (typeof document === 'undefined') return () => {};
  const handleVisibility = () => {
    if (document.hidden) onPause?.();
    else onResume?.();
  };
  const handlePageHide = () => onPause?.();

  document.addEventListener('visibilitychange', handleVisibility);
  window.addEventListener('pagehide', handlePageHide);

  return () => {
    document.removeEventListener('visibilitychange', handleVisibility);
    window.removeEventListener('pagehide', handlePageHide);
  };
}
