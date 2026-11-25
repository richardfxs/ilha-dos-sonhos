import { APP_IDENTITY } from './version.js';
import { formatBytes, isTrustedDownloadUrl } from './updater.js';
import { isAndroidBrowser, isCapacitorAndroid } from './platform.js';

function getNativeUpdater() {
  if (typeof window === 'undefined') return null;
  return window.Capacitor?.Plugins?.NativeUpdater || null;
}

/**
 * Unified discreet update pop-up for Ilha dos Sonhos (boot check & in-game menu).
 * - On Capacitor Android: 100% native in-app HTTPS download via NativeUpdaterPlugin
 *   (no browser, no Custom Tabs, real progress, APK package/version verification,
 *   private cache storage + FileProvider URI handoff to Android's system installer).
 * - On Web (Desktop): saves active slot and reloads cleanly.
 */
export function showDiscreetUpdatePopup(updateInfo, { onBeforeWebReload, mountTarget, autoStart = false } = {}) {
  if (typeof document === 'undefined' || !updateInfo?.hasUpdate) return null;

  const existing = document.getElementById('updatePopupCard');
  if (existing) existing.remove();

  const isNativeAndroid = isCapacitorAndroid() && Boolean(getNativeUpdater());
  const isAndroid = isNativeAndroid || isAndroidBrowser();
  const card = document.createElement('aside');
  card.id = 'updatePopupCard';
  card.className = 'update-popup-card';
  card.setAttribute('role', 'dialog');
  card.setAttribute('aria-label', 'Atualização disponível');

  let progressListenerHandle = null;
  let isBusy = false;

  const detachListener = async () => {
    if (progressListenerHandle?.remove) {
      try { await progressListenerHandle.remove(); } catch {}
    }
    progressListenerHandle = null;
  };

  const renderIdle = () => {
    card.innerHTML = `
      <div class="up-header">
        <span class="up-badge">NOVA VERSÃO</span>
        <span class="up-versions">v${updateInfo.currentVersion} → <strong>v${updateInfo.latestVersion}</strong></span>
      </div>
      <h3 class="up-title">Atualização disponível</h3>
      <p class="up-desc">${isAndroid
        ? 'Uma nova versão de Ilha dos Sonhos está pronta. O download acontece dentro do aplicativo mantendo todos os seus saves.'
        : 'Uma nova versão de Ilha dos Sonhos está disponível para o navegador. Seus saves serão preservados.'}</p>
      <div class="up-actions">
        <button type="button" class="up-btn-primary" id="upBtnStart">ATUALIZAR</button>
        ${updateInfo.mandatory ? '' : '<button type="button" class="up-btn-later" id="upBtnLater">Agora não</button>'}
      </div>
    `;

    card.querySelector('#upBtnStart')?.addEventListener('click', handleStartUpdate);
    card.querySelector('#upBtnLater')?.addEventListener('click', () => {
      detachListener();
      card.remove();
    });
  };

  const renderProgress = ({ phase, loadedBytes = 0, totalBytes = 0, percent = null }) => {
    const label = phase === 'preparing'
      ? 'Preparando atualização...'
      : phase === 'completed'
        ? 'Download concluído'
        : 'Baixando atualização...';

    const sizeText = loadedBytes > 0
      ? (totalBytes > 0 ? `${formatBytes(loadedBytes)} / ${formatBytes(totalBytes)}` : formatBytes(loadedBytes))
      : (totalBytes > 0 ? `Tamanho: ${formatBytes(totalBytes)}` : 'Conexão segura HTTPS');

    const isDeterminate = typeof percent === 'number' && Number.isFinite(percent);
    const pctText = isDeterminate ? `${percent}%` : '';

    card.innerHTML = `
      <div class="up-header">
        <span class="up-badge">v${updateInfo.latestVersion}</span>
        <span class="up-versions">${pctText || (phase === 'completed' ? '100%' : 'Conectando')}</span>
      </div>
      <h3 class="up-title">${label}</h3>
      <div class="up-progress-track">
        <div class="up-progress-fill ${isDeterminate ? '' : 'indeterminate'}" style="${isDeterminate ? `width:${percent}%` : ''}"></div>
      </div>
      <div class="up-progress-meta">
        <span>${sizeText}</span>
        <span>${pctText}</span>
      </div>
      <div class="up-actions">
        ${phase !== 'completed' ? '<button type="button" class="up-btn-later" id="upBtnCancel">Cancelar</button>' : ''}
      </div>
    `;

    card.querySelector('#upBtnCancel')?.addEventListener('click', async () => {
      const nativeUpdater = getNativeUpdater();
      if (nativeUpdater) {
        try { await nativeUpdater.cancelDownload(); } catch {}
      }
    });
  };

  const renderPermissionNeeded = () => {
    card.innerHTML = `
      <div class="up-header">
        <span class="up-badge">PERMISSÃO ANDROID</span>
        <span class="up-versions">v${updateInfo.latestVersion}</span>
      </div>
      <h3 class="up-title">Autorizar instalação</h3>
      <p class="up-desc">O download oficial foi concluído e verificado. Para concluir, autorize <strong>${APP_IDENTITY.name}</strong> nas configurações do Android a instalar atualizações e depois toque em <strong>INSTALAR AGORA</strong>.</p>
      <div class="up-actions">
        <button type="button" class="up-btn-primary" id="upBtnOpenPerm">AUTORIZAR NO ANDROID</button>
        <button type="button" class="up-btn-later" id="upBtnInstallNow">INSTALAR AGORA</button>
        ${updateInfo.mandatory ? '' : '<button type="button" class="up-btn-later" id="upBtnClose">Depois</button>'}
      </div>
    `;

    card.querySelector('#upBtnOpenPerm')?.addEventListener('click', async () => {
      try { await getNativeUpdater()?.openInstallPermissionSettings(); } catch {}
    });
    card.querySelector('#upBtnInstallNow')?.addEventListener('click', launchNativeInstaller);
    card.querySelector('#upBtnClose')?.addEventListener('click', () => {
      detachListener();
      card.remove();
    });
  };

  const renderReadyToInstall = () => {
    card.innerHTML = `
      <div class="up-header">
        <span class="up-badge">VERIFICADO</span>
        <span class="up-versions">v${updateInfo.latestVersion}</span>
      </div>
      <h3 class="up-title">Download concluído</h3>
      <p class="up-desc">A atualização oficial de <strong>${APP_IDENTITY.name}</strong> foi verificada e está pronta. Confirme a instalação na tela do Android — seus saves serão preservados.</p>
      <div class="up-actions">
        <button type="button" class="up-btn-primary" id="upBtnInstall">INSTALAR AGORA</button>
        ${updateInfo.mandatory ? '' : '<button type="button" class="up-btn-later" id="upBtnClose">Fechar</button>'}
      </div>
    `;

    card.querySelector('#upBtnInstall')?.addEventListener('click', launchNativeInstaller);
    card.querySelector('#upBtnClose')?.addEventListener('click', () => {
      detachListener();
      card.remove();
    });
  };

  const renderError = (message) => {
    card.innerHTML = `
      <div class="up-header">
        <span class="up-badge">ATUALIZAÇÃO</span>
        <span class="up-versions">v${updateInfo.latestVersion}</span>
      </div>
      <h3 class="up-title">Não foi possível concluir</h3>
      <p class="up-desc">${message}</p>
      <div class="up-actions">
        <button type="button" class="up-btn-primary" id="upBtnRetry">Tentar novamente</button>
        ${updateInfo.mandatory ? '' : '<button type="button" class="up-btn-later" id="upBtnClose">Agora não</button>'}
      </div>
    `;

    card.querySelector('#upBtnRetry')?.addEventListener('click', handleStartUpdate);
    card.querySelector('#upBtnClose')?.addEventListener('click', () => {
      detachListener();
      card.remove();
    });
  };

  async function launchNativeInstaller() {
    const nativeUpdater = getNativeUpdater();
    if (!nativeUpdater) return;
    try {
      const res = await nativeUpdater.installDownloadedApk();
      if (res?.needsInstallPermission) {
        renderPermissionNeeded();
      } else {
        renderReadyToInstall();
      }
    } catch (err) {
      renderError(err?.message || 'Não foi possível abrir o instalador do Android.');
    }
  }

  async function handleStartUpdate() {
    if (isBusy) return;

    if (!isAndroid) {
      renderProgress({ phase: 'preparing', loadedBytes: 0, totalBytes: 0, percent: null });
      try { onBeforeWebReload?.(); } catch {}
      setTimeout(() => {
        window.location.reload();
      }, 350);
      return;
    }

    const nativeUpdater = getNativeUpdater();
    if (!nativeUpdater) {
      renderError('Atualização direta dentro do aplicativo disponível apenas no aplicativo Android instalado.');
      return;
    }

    const targetUrl = updateInfo.apkDownloadUrl;
    if (!targetUrl || !isTrustedDownloadUrl(targetUrl)) {
      renderError('Nenhum pacote APK oficial verificado foi encontrado para esta versão.');
      return;
    }

    isBusy = true;
    renderProgress({
      phase: 'preparing',
      loadedBytes: 0,
      totalBytes: updateInfo.apkSizeBytes || 0,
      percent: null,
    });

    try {
      await detachListener();
      progressListenerHandle = await nativeUpdater.addListener('downloadProgress', (prog) => {
        renderProgress(prog || {});
      });

      const result = await nativeUpdater.downloadAndVerifyApk({ url: targetUrl });
      await detachListener();
      isBusy = false;

      if (result?.cancelled) {
        renderIdle();
        return;
      }
      if (!result?.ok) {
        renderError('Não foi possível verificar o arquivo de atualização.');
        return;
      }

      if (result.needsInstallPermission) {
        renderPermissionNeeded();
      } else {
        renderReadyToInstall();
        await launchNativeInstaller();
      }
    } catch (err) {
      await detachListener();
      isBusy = false;
      renderError(err?.message || 'Falha de conexão durante o download. Verifique sua internet e tente novamente.');
    }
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
