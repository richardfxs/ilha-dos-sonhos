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

export function formatBytes(bytes) {
  const n = Number(bytes);
  if (!Number.isFinite(n) || n <= 0) return '';
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / (1024 * 1024)).toFixed(1)} MB`;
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
 * - Detects optional mandatory flag in release body ([OBRIGATORIA] / [MANDATORY])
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
  const rawBody = String(payload.body || '');
  const mandatory = /\[(OBRIGATORIA|OBRIGATÓRIA|MANDATORY)\]/i.test(rawBody);

  return {
    status: 'update_available',
    hasUpdate: true,
    mandatory,
    currentVersion,
    latestVersion,
    releaseNotes: rawBody.replace(/\[(OBRIGATORIA|OBRIGATÓRIA|MANDATORY)\]/gi, '').trim().slice(0, 420)
      || 'Nova versão disponível com melhorias e correções.',
    apkDownloadUrl: apkAsset ? apkAsset.browser_download_url : null,
    apkSizeBytes: apkAsset ? Number(apkAsset.size) || 0 : 0,
    releaseUrl,
  };
}

/**
 * Non-blocking official update check against public GitHub Releases.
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

/**
 * Downloads an official APK using streaming fetch when supported, reporting ONLY real progress.
 * Never fabricates percentages: if total size is unknown, percent is reported as null.
 * Supports safe cancellation via AbortSignal.
 */
export async function downloadUpdateWithProgress({
  url,
  expectedSizeBytes = 0,
  onProgress,
  signal,
  fetchImpl = globalThis.fetch,
}) {
  if (!isTrustedDownloadUrl(url)) {
    return { ok: false, error: 'Endereço de download não autorizado.' };
  }
  if (typeof fetchImpl !== 'function') {
    return { ok: false, error: 'Download direto indisponível neste ambiente.', fallbackExternal: true };
  }

  try {
    onProgress?.({ phase: 'preparing', loadedBytes: 0, totalBytes: expectedSizeBytes || 0, percent: null });
    const res = await fetchImpl(url, { signal });
    if (!res.ok) {
      return { ok: false, error: `Falha ao baixar (HTTP ${res.status}).`, fallbackExternal: true };
    }

    const headerTotal = Number(res.headers?.get?.('content-length')) || 0;
    const totalBytes = headerTotal > 0 ? headerTotal : (expectedSizeBytes > 0 ? expectedSizeBytes : 0);

    if (!res.body || typeof res.body.getReader !== 'function') {
      const blob = await res.blob();
      onProgress?.({ phase: 'completed', loadedBytes: blob.size, totalBytes: blob.size, percent: 100 });
      return { ok: true, blob, loadedBytes: blob.size, totalBytes: blob.size };
    }

    const reader = res.body.getReader();
    const chunks = [];
    let loadedBytes = 0;

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value) {
        chunks.push(value);
        loadedBytes += value.byteLength;
        const percent = totalBytes > 0 ? Math.min(100, Math.round((loadedBytes / totalBytes) * 100)) : null;
        onProgress?.({ phase: 'downloading', loadedBytes, totalBytes, percent });
      }
    }

    const blob = new Blob(chunks, { type: 'application/vnd.android.package-archive' });
    onProgress?.({ phase: 'completed', loadedBytes, totalBytes: totalBytes || loadedBytes, percent: 100 });
    return { ok: true, blob, loadedBytes, totalBytes: totalBytes || loadedBytes };
  } catch (err) {
    if (err?.name === 'AbortError') {
      return { ok: false, cancelled: true };
    }
    const isCorsOrNetwork = err instanceof TypeError || /cors|failed to fetch|network/i.test(String(err?.message || ''));
    return {
      ok: false,
      corsBlocked: isCorsOrNetwork,
      error: isCorsOrNetwork
        ? 'O download direto não pôde ser concluído dentro do aplicativo. Continue o download oficial pelo navegador do Android.'
        : 'Não foi possível concluir o download agora. Verifique sua conexão e tente novamente.',
      fallbackExternal: true,
    };
  }
}
