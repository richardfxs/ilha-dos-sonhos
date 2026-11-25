import { APP_IDENTITY } from './version.js';
import { downloadUpdateWithProgress, formatBytes, isTrustedDownloadUrl } from './updater.js';
import { isAndroidBrowser, isCapacitorAndroid, openExternalDownload } from './platform.js';

/**
 * Unified discreet update pop-up for Ilha dos Sonhos (used by both automatic boot check
 * and manual "Atualizações" button inside the in-game menu).
 *
 * - Only appears when an official update is available (never shows when up-to-date or offline).
 * - Real streaming download progress bar (never fabricates percentage).
 * - Safe cancellation, retry on connection error, and honest Android browser handoff on CORS/WebView blocks.
 * - On Web (Desktop): saves cleanly and reloads the game without redirecting to an external releases page.
 */
export function showDiscreetUpdatePopup(updateInfo, { onBeforeWebReload, mountTarget, autoStart = false } = {}) {
  if (typeof document === 'undefined' || !updateInfo?.hasUpdate) return null;

  const existing = document.getElementById('updatePopupCard');
  if (existing) existing.remove();

  const isAndroid = isCapacitorAndroid() || isAndroidBrowser();
  const card = document.createElement('aside');
  card.id = 'updatePopupCard';
  card.className = 'update-popup-card';
  card.setAttribute('role', 'dialog');
  card.setAttribute('aria-label', 'Atualização disponível');

  let abortController = null;
  let objectUrl = null;

  const cleanupBlob = () => {
    if (objectUrl) {
      try { URL.revokeObjectURL(objectUrl); } catch {}
      objectUrl = null;
    }
  };

  const renderIdle = () => {
    card.innerHTML = `
      <div class="up-header">
        <span class="up-badge">✨ NOVA VERSÃO</span>
        <span class="up-versions">v${updateInfo.currentVersion} → <strong>v${updateInfo.latestVersion}</strong></span>
      </div>
      <h3 class="up-title">Atualização disponível</h3>
      <p class="up-desc">${isAndroid
        ? 'Uma nova versão de Ilha dos Sonhos está pronta para o seu Android. Seus saves serão preservados.'
        : 'Uma nova versão de Ilha dos Sonhos está disponível para o navegador. Seus saves serão preservados.'}</p>
      <div class="up-actions">
        <button type="button" class="up-btn-primary" id="upBtnStart">ATUALIZAR</button>
        ${updateInfo.mandatory ? '' : '<button type="button" class="up-btn-later" id="upBtnLater">Agora não</button>'}
      </div>
    `;

    card.querySelector('#upBtnStart')?.addEventListener('click', handleStartUpdate);
    card.querySelector('#upBtnLater')?.addEventListener('click', () => {
      cleanupBlob();
      card.remove();
    });
  };

  const renderProgress = ({ phase, loadedBytes, totalBytes, percent }) => {
    const label = phase === 'preparing'
      ? 'Preparando atualização...'
      : phase === 'completed'
        ? 'Download concluído'
        : 'Baixando atualização...';

    const sizeText = loadedBytes > 0
      ? (totalBytes > 0 ? `${formatBytes(loadedBytes)} / ${formatBytes(totalBytes)}` : formatBytes(loadedBytes))
      : (totalBytes > 0 ? `Tamanho: ${formatBytes(totalBytes)}` : '');

    const isDeterminate = typeof percent === 'number';
    const pctText = isDeterminate ? `${percent}%` : '';

    card.innerHTML = `
      <div class="up-header">
        <span class="up-badge">⬇️ v${updateInfo.latestVersion}</span>
        <span class="up-versions">${pctText || (phase === 'completed' ? '100%' : 'Conectando')}</span>
      </div>
      <h3 class="up-title">${label}</h3>
      <div class="up-progress-track">
        <div class="up-progress-fill ${isDeterminate ? '' : 'indeterminate'}" style="${isDeterminate ? `width:${percent}%` : ''}"></div>
      </div>
      <div class="up-progress-meta">
        <span>${sizeText || 'Conexão segura HTTPS'}</span>
        <span>${pctText}</span>
      </div>
      <div class="up-actions">
        ${phase !== 'completed' ? '<button type="button" class="up-btn-later" id="upBtnCancel">Cancelar</button>' : ''}
      </div>
    `;

    card.querySelector('#upBtnCancel')?.addEventListener('click', () => {
      abortController?.abort();
    });
  };

  const renderAndroidDownloaded = (blobHref) => {
    card.innerHTML = `
      <div class="up-header">
        <span class="up-badge">✅ DOWNLOAD CONCLUÍDO</span>
        <span class="up-versions">v${updateInfo.latestVersion}</span>
      </div>
      <h3 class="up-title">Pronto para instalar</h3>
      <p class="up-desc">Se o instalador do Android não abrir automaticamente, toque abaixo. Quando solicitado, autorize a instalação para atualizar <strong>${APP_IDENTITY.name}</strong> mantendo seus saves.</p>
      <div class="up-actions">
        <button type="button" class="up-btn-primary" id="upBtnInstall">INSTALAR APK</button>
        ${updateInfo.mandatory ? '' : '<button type="button" class="up-btn-later" id="upBtnClose">Fechar</button>'}
      </div>
    `;

    const triggerBlobInstall = () => {
      const a = document.createElement('a');
      a.href = blobHref;
      a.download = `ilha-dos-sonhos-v${updateInfo.latestVersion}.apk`;
      document.body.appendChild(a);
      a.click();
      a.remove();
    };

    card.querySelector('#upBtnInstall')?.addEventListener('click', triggerBlobInstall);
    card.querySelector('#upBtnClose')?.addEventListener('click', () => {
      cleanupBlob();
      card.remove();
    });
    triggerBlobInstall();
  };

  const renderAndroidBrowserHandoff = (officialUrl, message) => {
    const safeUrl = isTrustedDownloadUrl(officialUrl) ? officialUrl : APP_IDENTITY.releasesPageUrl;
    card.innerHTML = `
      <div class="up-header">
        <span class="up-badge">🌐 DOWNLOAD OFICIAL</span>
        <span class="up-versions">v${updateInfo.latestVersion}</span>
      </div>
      <h3 class="up-title">Continuar no navegador</h3>
      <p class="up-desc">${message || 'Para concluir com segurança no seu Android, o download oficial do APK será aberto no navegador. Depois, toque no arquivo baixado e autorize a instalação para atualizar mantendo seus saves.'}</p>
      <div class="up-actions">
        <button type="button" class="up-btn-primary" id="upBtnOpenBrowser">ABRIR NO NAVEGADOR</button>
        <button type="button" class="up-btn-later" id="upBtnRetry">Tentar novamente</button>
        ${updateInfo.mandatory ? '' : '<button type="button" class="up-btn-later" id="upBtnClose">Agora não</button>'}
      </div>
    `;

    card.querySelector('#upBtnOpenBrowser')?.addEventListener('click', () => {
      if (isTrustedDownloadUrl(safeUrl)) {
        openExternalDownload(safeUrl);
      }
    });
    card.querySelector('#upBtnRetry')?.addEventListener('click', handleStartUpdate);
    card.querySelector('#upBtnClose')?.addEventListener('click', () => {
      cleanupBlob();
      card.remove();
    });
  };

  const renderError = (message, fallbackUrl) => {
    const safeUrl = isTrustedDownloadUrl(fallbackUrl) ? fallbackUrl : null;
    card.innerHTML = `
      <div class="up-header">
        <span class="up-badge">⚠️ CONEXÃO</span>
        <span class="up-versions">v${updateInfo.latestVersion}</span>
      </div>
      <h3 class="up-title">Falha ao baixar</h3>
      <p class="up-desc">${message}</p>
      <div class="up-actions">
        <button type="button" class="up-btn-primary" id="upBtnRetry">Tentar novamente</button>
        ${safeUrl ? '<button type="button" class="up-btn-later" id="upBtnExternal">Abrir no navegador</button>' : ''}
        ${updateInfo.mandatory ? '' : '<button type="button" class="up-btn-later" id="upBtnClose">Agora não</button>'}
      </div>
    `;

    card.querySelector('#upBtnRetry')?.addEventListener('click', handleStartUpdate);
    card.querySelector('#upBtnExternal')?.addEventListener('click', () => {
      if (safeUrl) openExternalDownload(safeUrl);
    });
    card.querySelector('#upBtnClose')?.addEventListener('click', () => {
      cleanupBlob();
      card.remove();
    });
  };

  async function handleStartUpdate() {
    if (!isAndroid) {
      renderProgress({ phase: 'preparing', loadedBytes: 0, totalBytes: 0, percent: null });
      try { onBeforeWebReload?.(); } catch {}
      setTimeout(() => {
        window.location.reload();
      }, 350);
      return;
    }

    const targetUrl = updateInfo.apkDownloadUrl || updateInfo.releaseUrl;
    if (!isTrustedDownloadUrl(targetUrl)) {
      renderError('Endereço oficial de atualização inválido.', APP_IDENTITY.releasesPageUrl);
      return;
    }

    // If release has no direct .apk asset URL, hand off honestly to the official releases page
    if (!updateInfo.apkDownloadUrl) {
      renderAndroidBrowserHandoff(
        updateInfo.releaseUrl,
        'O link oficial desta versão será aberto no navegador do Android para baixar o APK mantendo seus saves.',
      );
      return;
    }

    abortController = typeof AbortController !== 'undefined' ? new AbortController() : null;
    renderProgress({
      phase: 'preparing',
      loadedBytes: 0,
      totalBytes: updateInfo.apkSizeBytes || 0,
      percent: null,
    });

    const result = await downloadUpdateWithProgress({
      url: updateInfo.apkDownloadUrl,
      expectedSizeBytes: updateInfo.apkSizeBytes || 0,
      signal: abortController?.signal,
      onProgress: (prog) => renderProgress(prog),
    });

    abortController = null;

    if (result.cancelled) {
      renderIdle();
      return;
    }

    if (result.ok && result.blob) {
      cleanupBlob();
      objectUrl = URL.createObjectURL(result.blob);
      renderAndroidDownloaded(objectUrl);
      return;
    }

    // Honest handoff when Android WebView blocks cross-origin GitHub Releases redirect (CORS)
    if (result.corsBlocked) {
      renderAndroidBrowserHandoff(
        updateInfo.apkDownloadUrl,
        'O download direto foi redirecionado fora do aplicativo. Toque em ABRIR NO NAVEGADOR para baixar o APK oficial com segurança e instalar mantendo seus saves.',
      );
      return;
    }

    renderError(
      result.error || 'Não foi possível baixar a atualização agora.',
      updateInfo.apkDownloadUrl || updateInfo.releaseUrl,
    );
  }

  renderIdle();

  const menuLayer = document.getElementById('menuLayer');
  const host = mountTarget || (menuLayer && document.getElementById('game')?.classList.contains('in-menu') ? menuLayer : document.body);
  host.appendChild(card);

  if (autoStart) {
    handleStartUpdate();
  }

  return card;
}
