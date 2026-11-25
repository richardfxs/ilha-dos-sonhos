import { APP_IDENTITY } from './version.js';

const DISABLE_CHECK_KEY = 'ilha-dos-sonhos-disable-update-check';

const ALLOWED_DOWNLOAD_PREFIXES = [
  `https://github.com/${APP_IDENTITY.githubOwner}/${APP_IDENTITY.githubRepo}/releases/`,
  'https://objects.githubusercontent.com/',
  'https://release-assets.githubusercontent.com/',
];

/**
 * Parses a semantic version string (e.g. "v1.2.3" or "1.2.3") into [major, minor, patch].
 */
export function parseSemver(ver) {
  const clean = String(ver || '').trim().replace(/^v/i, '').split('-')[0];
  const parts = clean.split('.').map((n) => parseInt(n, 10));
  if (parts.length < 2 || parts.some((n) => !Number.isFinite(n) || n < 0)) return null;
  return [parts[0] || 0, parts[1] || 0, parts[2] || 0];
}

/**
 * Compares two semver strings: returns 1 if a > b, -1 if a < b, 0 if equal.
 * Returns null if either version is invalid.
 */
export function compareSemver(a, b) {
  const pa = parseSemver(a);
  const pb = parseSemver(b);
  if (!pa || !pb) return null;
  for (let i = 0; i < 3; i++) {
    if (pa[i] > pb[i]) return 1;
    if (pa[i] < pb[i]) return -1;
  }
  return 0;
}

/**
 * Validates that a download URL belongs strictly to official HTTPS GitHub Releases.
 */
export function isTrustedDownloadUrl(url) {
  if (typeof url !== 'string' || !url.startsWith('https://')) return false;
  return ALLOWED_DOWNLOAD_PREFIXES.some((prefix) => url.startsWith(prefix));
}

export function isUpdateCheckDisabled(storage = globalThis.localStorage) {
  if (!APP_IDENTITY.updateCheckEnabled) return true;
  try {
    return storage?.getItem(DISABLE_CHECK_KEY) === '1';
  } catch {
    return false;
  }
}

export function setUpdateCheckDisabled(disabled, storage = globalThis.localStorage) {
  try {
    if (disabled) storage?.setItem(DISABLE_CHECK_KEY, '1');
    else storage?.removeItem(DISABLE_CHECK_KEY);
  } catch {}
}

/**
 * Evaluates a GitHub Release JSON payload safely:
 * - Prevents accidental downgrades (remote <= local -> up-to-date)
 * - Rejects untrusted / non-HTTPS download URLs
 * - Selects the official .apk asset when present
 */
export function evaluateReleasePayload(payload, currentVersion = APP_IDENTITY.version) {
  if (!payload || typeof payload !== 'object' || !payload.tag_name) {
    return { status: 'error', reason: 'invalid_payload', hasUpdate: false };
  }
  const latestVersion = String(payload.tag_name).replace(/^v/i, '').trim();
  const cmp = compareSemver(latestVersion, currentVersion);
  if (cmp === null) {
    return { status: 'error', reason: 'invalid_semver', hasUpdate: false };
  }
  if (cmp <= 0) {
    return {
      status: 'up_to_date',
      hasUpdate: false,
      currentVersion,
      latestVersion,
    };
  }

  const assets = Array.isArray(payload.assets) ? payload.assets : [];
  const apkAsset = assets.find((a) =>
    a && typeof a.name === 'string' && a.name.toLowerCase().endsWith('.apk') && isTrustedDownloadUrl(a.browser_download_url),
  );
  const releaseUrl = isTrustedDownloadUrl(payload.html_url) ? payload.html_url : APP_IDENTITY.releasesPageUrl;

  return {
    status: 'update_available',
    hasUpdate: true,
    currentVersion,
    latestVersion,
    releaseNotes: String(payload.body || 'Nova versão disponível com melhorias e correções.').slice(0, 420),
    apkDownloadUrl: apkAsset ? apkAsset.browser_download_url : null,
    apkSizeBytes: apkAsset ? Number(apkAsset.size) || 0 : 0,
    releaseUrl,
  };
}

/**
 * Non-blocking official update check against GitHub Releases.
 * Never throws or blocks startup if offline, rate-limited, or disabled.
 */
export async function checkForOfficialUpdate({ fetchImpl = globalThis.fetch, timeoutMs = 5000 } = {}) {
  if (isUpdateCheckDisabled()) {
    return { status: 'disabled', hasUpdate: false, currentVersion: APP_IDENTITY.version };
  }
  if (typeof fetchImpl !== 'function') {
    return { status: 'offline', hasUpdate: false, currentVersion: APP_IDENTITY.version };
  }

  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;

  try {
    const res = await fetchImpl(APP_IDENTITY.releasesApiUrl, {
      headers: { Accept: 'application/vnd.github+json' },
      signal: controller?.signal,
    });
    if (!res.ok) {
      return { status: 'unavailable', httpStatus: res.status, hasUpdate: false, currentVersion: APP_IDENTITY.version };
    }
    const payload = await res.json();
    return evaluateReleasePayload(payload, APP_IDENTITY.version);
  } catch {
    return { status: 'offline', hasUpdate: false, currentVersion: APP_IDENTITY.version };
  } finally {
    if (timer) clearTimeout(timer);
  }
}
