import { APP_IDENTITY } from './version.js';
import { downloadUpdateWithProgress, formatBytes, isTrustedDownloadUrl } from './updater.js';
import { isAndroidBrowser, isCapacitorAndroid, openExternalDownload } from './platform.js';

/**
 * Discreet title-screen update pop-up for Ilha dos Sonhos.
 * - Only appears when an official update is available (never shows when up-to-date or offline).
 * - Non-intrusive corner card integrated into the title screen.
 * - Real streaming download progress bar (never fabricates percentage).
 * - Safe cancellation, retry on connection error, and official Android/Web handoff.
 */
export function showDiscreetUpdatePopup(updateInfo, { onBeforeWebReload } = {}) {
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

    const pctText = typeof percent === 'number' ? `${percent}%` : '';
    const isDeterminate = typeof percent === 'number';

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

  const renderAndroidReady = (downloadHref, usedDirectBlob) => {
    card.innerHTML = `
      <div class="up-header">
        <span class="up-badge">✅ DOWNLOAD CONCLUÍDO</span>
        <span class="up-versions">v${updateInfo.latestVersion}</span>
      </div>
      <h3 class="up-title">Pronto para instalar</h3>
      <p class="up-desc">Toque no botão abaixo se o instalador do Android não abrir automaticamente. Quando solicitado, autorize a instalação para atualizar <strong>${APP_IDENTITY.name}</strong> mantendo seus saves.</p>
      <div class="up-actions">
        <button type="button" class="up-btn-primary" id="upBtnInstall">INSTALAR APK</button>
        ${updateInfo.mandatory ? '' : '<button type="button" class="up-btn-later" id="upBtnClose">Fechar</button>'}
      </div>
    `;

    const triggerInstall = () => {
      if (usedDirectBlob && downloadHref) {
        const a = document.createElement('a');
        a.href = downloadHref;
        a.download = `ilha-dos-sonhos-v${updateInfo.latestVersion}.apk`;
        document.body.appendChild(a);
        a.click();
        a.remove();
      } else if (isTrustedDownloadUrl(downloadHref)) {
        openExternalDownload(downloadHref);
      }
    };

    card.querySelector('#upBtnInstall')?.addEventListener('click', triggerInstall);
    card.querySelector('#upBtnClose')?.addEventListener('click', () => {
      cleanupBlob();
      card.remove();
    });
    triggerInstall();
  };

  const renderError = (message, fallbackUrl) => {
    card.innerHTML = `
      <div class="up-header">
        <span class="up-badge">⚠️ CONEXÃO</span>
        <span class="up-versions">v${updateInfo.latestVersion}</span>
      </div>
      <h3 class="up-title">Falha ao baixar</h3>
      <p class="up-desc">${message}</p>
      <div class="up-actions">
        <button type="button" class="up-btn-primary" id="upBtnRetry">Tentar novamente</button>
        ${isTrustedDownloadUrl(fallbackUrl) ? '<button type="button" class="up-btn-later" id="upBtnExternal">Abrir no navegador</button>' : ''}
        ${updateInfo.mandatory ? '' : '<button type="button" class="up-btn-later" id="upBtnClose">Agora não</button>'}
      </div>
    `;

    card.querySelector('#upBtnRetry')?.addEventListener('click', handleStartUpdate);
    card.querySelector('#upBtnExternal')?.addEventListener('click', () => {
      openExternalDownload(fallbackUrl);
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

    // If only the release page is available (no direct .apk asset), open it safely
    if (!updateInfo.apkDownloadUrl) {
      renderAndroidReady(updateInfo.releaseUrl, false);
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
      renderAndroidReady(objectUrl, true);
      return;
    }

    // Graceful fallback if direct fetch was blocked by CORS or transient network error
    renderError(
      result.error || 'Não foi possível baixar a atualização agora.',
      updateInfo.apkDownloadUrl || updateInfo.releaseUrl,
    );
  }

  renderIdle();

  const host = document.getElementById('menuLayer') || document.body;
  host.appendChild(card);
  return card;
}
