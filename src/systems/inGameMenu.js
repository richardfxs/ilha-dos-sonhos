import { APP_IDENTITY } from '../platform/version.js';
import { checkForOfficialUpdate } from '../platform/updater.js';
import { showDiscreetUpdatePopup } from '../platform/updatePopup.js';
import { isCapacitorAndroid } from '../platform/platform.js';
import { isCapacitorAndroid } from '../platform/platform.js';

/**
 * In-Game Settings & Control Menu Controller.
 * Reuses the official audio, saveManager, and graphics settings pipelines without duplication.
 */
export function createInGameMenuController({
  modalEl,
  titleEl,
  bodyEl,
  openBtn,
  closeBtn,
  saveManager,
  audio,
  onApplySettings,
  onSaveGame,
  onReturnToMainMenu,
  onShowToast,
}) {
  let open = false;

  function setOpen(next) {
    open = Boolean(next);
    modalEl.classList.toggle('open', open);
    modalEl.setAttribute('aria-hidden', String(!open));
    if (open) renderMainView();
  }

  function renderMainView() {
    titleEl.textContent = 'Menu da Partida';
    bodyEl.innerHTML = `
      <button type="button" class="ingame-opt-btn primary" id="igContinue">
        <svg viewBox="0 0 24 24"><polygon points="6 4 20 12 6 20 6 4"/></svg>
        <span>CONTINUAR</span>
      </button>
      <button type="button" class="ingame-opt-btn" id="igSettings">
        <svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.01a1.65 1.65 0 0 0 .99-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51h.01a1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.01a1.65 1.65 0 0 0 1.51.99H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>
        <span>CONFIGURAÇÕES</span>
      </button>
      <button type="button" class="ingame-opt-btn" id="igMainMenu">
        <svg viewBox="0 0 24 24"><path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/></svg>
        <span>VOLTAR AO MENU PRINCIPAL</span>
      </button>
      ${isCapacitorAndroid() ? `<button type="button" class="ingame-opt-btn" id="igCheckUpdate">
        <svg viewBox="0 0 24 24"><path d="M21 12a9 9 0 1 1-2.64-6.36"/><polyline points="21 3 21 9 15 9"/></svg>
        <span>ATUALIZAÇÕES (v${APP_IDENTITY.version})</span>
      </button>` : ''}
      <button type="button" class="ingame-opt-btn danger" id="igExit">
        <svg viewBox="0 0 24 24"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>
        <span>SAIR DO JOGO</span>
      </button>
    `;

    bodyEl.querySelector('#igContinue').addEventListener('click', () => {
      audio.playClick();
      setOpen(false);
    });
    bodyEl.querySelector('#igSettings').addEventListener('click', () => {
      audio.playClick();
      renderSettingsView();
    });
    bodyEl.querySelector('#igMainMenu').addEventListener('click', () => {
      audio.playClick();
      renderConfirmMainMenu();
    });
    bodyEl.querySelector('#igCheckUpdate')?.addEventListener('click', () => {
      audio.playClick();
      renderUpdateView();
    });
    bodyEl.querySelector('#igExit').addEventListener('click', () => {
      audio.playClick();
      renderConfirmExit();
    });
  }

  function renderSettingsView() {
    const settings = saveManager.loadSettings();
    const isFs = Boolean(document.fullscreenElement);
    titleEl.textContent = 'Configurações';
    bodyEl.innerHTML = `
      <div class="settings-grid">
        <div class="setting-row">
          <div><b>Música</b><small>Trilha musical de Ilha dos Sonhos</small></div>
          <label class="toggle-switch"><input type="checkbox" id="igMusicEn" ${settings.musicEnabled ? 'checked' : ''} /><span></span></label>
        </div>
        <div class="setting-row">
          <div><b>Volume da Música</b><small id="igValMus">${Math.round(settings.musicVolume * 100)}%</small></div>
          <input type="range" id="igMusicVol" min="0" max="100" value="${Math.round(settings.musicVolume * 100)}" />
        </div>
        <div class="setting-row">
          <div><b>Efeitos Sonoros</b><small>Cliques, confirmações e eventos</small></div>
          <label class="toggle-switch"><input type="checkbox" id="igSfxEn" ${settings.sfxEnabled ? 'checked' : ''} /><span></span></label>
        </div>
        <div class="setting-row">
          <div><b>Volume dos Efeitos</b><small id="igValSfx">${Math.round(settings.sfxVolume * 100)}%</small></div>
          <input type="range" id="igSfxVol" min="0" max="100" value="${Math.round(settings.sfxVolume * 100)}" />
        </div>
        <div class="setting-row">
          <div><b>Qualidade Gráfica</b><small>Sombras, distância, iluminação e nitidez</small></div>
          <div class="seg-group" id="igQualGroup">
            <button type="button" class="${settings.quality === 'low' ? 'active' : ''}" data-q="low">Baixo</button>
            <button type="button" class="${settings.quality === 'medium' ? 'active' : ''}" data-q="medium">Médio</button>
            <button type="button" class="${settings.quality === 'high' ? 'active' : ''}" data-q="high">Alto</button>
            <button type="button" class="${settings.quality === 'ultra' ? 'active' : ''}" data-q="ultra">Ultra</button>
          </div>
        </div>
        <div class="setting-row">
          <div><b>Escala de Resolução</b><small>Resolução interna de renderização 3D</small></div>
          <div class="seg-group" id="igResGroup">
            <button type="button" class="${Number(settings.resolutionScale) === 0.7 ? 'active' : ''}" data-r="0.7">70%</button>
            <button type="button" class="${Number(settings.resolutionScale) === 0.85 ? 'active' : ''}" data-r="0.85">85%</button>
            <button type="button" class="${Number(settings.resolutionScale) === 1.0 ? 'active' : ''}" data-r="1">100%</button>
          </div>
        </div>
        <div class="setting-row">
          <div><b>Tela Cheia</b><small>Alternar modo tela cheia</small></div>
          <button type="button" class="btn-secondary" id="igFsBtn">${isFs ? 'Sair da Tela Cheia' : 'Ativar Tela Cheia'}</button>
        </div>
        <div class="setting-row">
          <div><b>Pular Introdução</b><small>Abrir direto no menu principal</small></div>
          <label class="toggle-switch"><input type="checkbox" id="igSkipIntro" ${settings.skipIntro ? 'checked' : ''} /><span></span></label>
        </div>
        <div class="setting-row">
          <div><b>Sensibilidade da Câmera</b><small id="igValCamSens">${Math.round((settings.cameraSensitivity || 1) * 100)}%</small></div>
          <input type="range" id="igCamSens" min="50" max="180" value="${Math.round((settings.cameraSensitivity || 1) * 100)}" />
        </div>
        <div class="setting-row">
          <div><b>Velocidade do Zoom</b><small id="igValZoomSpd">${Math.round((settings.zoomSpeed || 1) * 100)}%</small></div>
          <input type="range" id="igZoomSpd" min="50" max="180" value="${Math.round((settings.zoomSpeed || 1) * 100)}" />
        </div>
        <div class="setting-row">
          <div><b>Velocidade de Movimento</b><small id="igValPanSpd">${Math.round((settings.panSpeed || 1) * 100)}%</small></div>
          <input type="range" id="igPanSpd" min="50" max="180" value="${Math.round((settings.panSpeed || 1) * 100)}" />
        </div>
        <div class="setting-row">
          <div><b>Inverter Vertical</b><small>Inverte a inclinação vertical na rotação</small></div>
          <label class="toggle-switch"><input type="checkbox" id="igInvVert" ${settings.invertVertical ? 'checked' : ''} /><span></span></label>
        </div>
      </div>
      <div class="modal-actions" style="margin-top:8px;">
        <button type="button" class="btn-secondary" id="igBackMain" style="flex:1">Voltar</button>
      </div>
    `;

    const persist = () => {
      saveManager.saveSettings(settings);
      audio.updateSettings(settings);
      onApplySettings(settings);
    };

    bodyEl.querySelector('#igMusicEn').addEventListener('change', (e) => { settings.musicEnabled = e.target.checked; persist(); audio.playClick(); });
    bodyEl.querySelector('#igMusicVol').addEventListener('input', (e) => {
      settings.musicVolume = Number(e.target.value) / 100;
      bodyEl.querySelector('#igValMus').textContent = `${e.target.value}%`;
      persist();
    });
    bodyEl.querySelector('#igSfxEn').addEventListener('change', (e) => { settings.sfxEnabled = e.target.checked; persist(); audio.playClick(); });
    bodyEl.querySelector('#igSfxVol').addEventListener('input', (e) => {
      settings.sfxVolume = Number(e.target.value) / 100;
      bodyEl.querySelector('#igValSfx').textContent = `${e.target.value}%`;
      persist();
    });
    bodyEl.querySelectorAll('#igQualGroup button').forEach((btn) => {
      btn.addEventListener('click', () => {
        settings.quality = btn.dataset.q;
        bodyEl.querySelectorAll('#igQualGroup button').forEach((b) => b.classList.toggle('active', b === btn));
        persist();
        audio.playClick();
      });
    });
    bodyEl.querySelectorAll('#igResGroup button').forEach((btn) => {
      btn.addEventListener('click', () => {
        settings.resolutionScale = Number(btn.dataset.r);
        bodyEl.querySelectorAll('#igResGroup button').forEach((b) => b.classList.toggle('active', b === btn));
        persist();
        audio.playClick();
      });
    });
    bodyEl.querySelector('#igFsBtn').addEventListener('click', () => {
      audio.playClick();
      if (!document.fullscreenElement) document.documentElement.requestFullscreen?.().catch(() => {});
      else document.exitFullscreen?.().catch(() => {});
      setTimeout(() => { if (open) renderSettingsView(); }, 180);
    });
    bodyEl.querySelector('#igSkipIntro').addEventListener('change', (e) => { settings.skipIntro = e.target.checked; persist(); audio.playClick(); });
    bodyEl.querySelector('#igCamSens').addEventListener('input', (e) => {
      settings.cameraSensitivity = Number(e.target.value) / 100;
      bodyEl.querySelector('#igValCamSens').textContent = `${e.target.value}%`;
      persist();
    });
    bodyEl.querySelector('#igZoomSpd').addEventListener('input', (e) => {
      settings.zoomSpeed = Number(e.target.value) / 100;
      bodyEl.querySelector('#igValZoomSpd').textContent = `${e.target.value}%`;
      persist();
    });
    bodyEl.querySelector('#igPanSpd').addEventListener('input', (e) => {
      settings.panSpeed = Number(e.target.value) / 100;
      bodyEl.querySelector('#igValPanSpd').textContent = `${e.target.value}%`;
      persist();
    });
    bodyEl.querySelector('#igInvVert').addEventListener('change', (e) => { settings.invertVertical = e.target.checked; persist(); audio.playClick(); });
    bodyEl.querySelector('#igBackMain').addEventListener('click', () => { audio.playBack(); renderMainView(); });
  }

  function renderConfirmMainMenu() {
    titleEl.textContent = 'Voltar ao Menu Principal';
    bodyEl.innerHTML = `
      <div class="alert-box sev-info">
        <b>Salvar e voltar ao menu?</b>
        <p>Seu progresso atual será salvo automaticamente no espaço ativo antes de retornar ao menu principal.</p>
      </div>
      <div class="modal-actions">
        <button type="button" class="btn-primary" id="igConfirmMenu">SALVAR E VOLTAR</button>
        <button type="button" class="btn-secondary" id="igCancelMenu">Cancelar</button>
      </div>
    `;
    bodyEl.querySelector('#igConfirmMenu').addEventListener('click', () => {
      audio.playConfirm();
      onSaveGame();
      setOpen(false);
      onReturnToMainMenu();
    });
    bodyEl.querySelector('#igCancelMenu').addEventListener('click', () => {
      audio.playBack();
      renderMainView();
    });
  }

  async function renderUpdateView() {
    titleEl.textContent = `Atualizações • v${APP_IDENTITY.version}`;
    bodyEl.innerHTML = `
      <div class="alert-box sev-info">
        <b>Verificando versão oficial...</b>
        <p>Consultando lançamentos oficiais de Ilha dos Sonhos. Seus saves e configurações são sempre preservados.</p>
      </div>
      <div class="modal-actions">
        <button type="button" class="btn-secondary" id="igUpdBack" style="flex:1">Voltar</button>
      </div>
    `;
    bodyEl.querySelector('#igUpdBack')?.addEventListener('click', () => { audio.playBack(); renderMainView(); });

    const res = await checkForOfficialUpdate();
    if (!open) return;

    if (res.status === 'update_available') {
      bodyEl.innerHTML = `
        <div class="alert-box sev-positive">
          <b>Atualização disponível: v${APP_IDENTITY.version} → v${res.latestVersion}</b>
          <p>${res.releaseNotes}</p>
          <p style="margin-top:6px;opacity:0.85;">Seus saves e configurações serão preservados durante a atualização oficial.</p>
        </div>
        <div class="modal-actions">
          <button type="button" class="btn-primary" id="igUpdDownload">ATUALIZAR PARA v${res.latestVersion}</button>
          <button type="button" class="btn-secondary" id="igUpdBack">Voltar</button>
        </div>
      `;
      bodyEl.querySelector('#igUpdDownload')?.addEventListener('click', () => {
        audio.playConfirm();
        setOpen(false);
        showDiscreetUpdatePopup(res, {
          mountTarget: document.body,
          autoStart: true,
          onBeforeWebReload: () => {
            try { onSaveGame?.(); } catch {}
          },
        });
      });
    } else if (res.status === 'up_to_date') {
      bodyEl.innerHTML = `
        <div class="alert-box sev-positive">
          <b>Você já está na versão mais recente (v${APP_IDENTITY.version})</b>
          <p>Nenhuma atualização pendente no momento.</p>
        </div>
        <div class="modal-actions">
          <button type="button" class="btn-secondary" id="igUpdBack" style="flex:1">Voltar</button>
        </div>
      `;
    } else {
      bodyEl.innerHTML = `
        <div class="alert-box sev-info">
          <b>Versão instalada: v${APP_IDENTITY.version}</b>
          <p>Não foi possível consultar atualizações agora (sem conexão ou consulta indisponível). Você pode continuar jogando normalmente.</p>
        </div>
        <div class="modal-actions">
          <button type="button" class="btn-secondary" id="igUpdBack" style="flex:1">Voltar</button>
        </div>
      `;
    }
    bodyEl.querySelector('#igUpdBack')?.addEventListener('click', () => { audio.playBack(); renderMainView(); });
  }

  function renderConfirmExit() {
    titleEl.textContent = 'Sair do Jogo';
    bodyEl.innerHTML = `
      <div class="alert-box sev-warning">
        <b>Encerrar sessão atual?</b>
        <p>Sua partida será salva automaticamente. Como o jogo roda no navegador, encerraremos a sessão com segurança para que você possa fechar a aba quando desejar.</p>
      </div>
      <div class="modal-actions">
        <button type="button" class="btn-danger" id="igConfirmExit">SALVAR E ENCERRAR SESSÃO</button>
        <button type="button" class="btn-secondary" id="igCancelExit">Cancelar</button>
      </div>
    `;
    bodyEl.querySelector('#igConfirmExit').addEventListener('click', () => {
      audio.playBack();
      onSaveGame();
      setOpen(false);
      onReturnToMainMenu();
      onShowToast('Progresso salvo! Você pode fechar a aba do navegador com segurança.');
      try { window.close(); } catch {}
    });
    bodyEl.querySelector('#igCancelExit').addEventListener('click', () => {
      audio.playBack();
      renderMainView();
    });
  }

  openBtn?.addEventListener('click', () => {
    audio.playClick();
    setOpen(!open);
  });
  closeBtn?.addEventListener('click', () => {
    audio.playBack();
    setOpen(false);
  });
  modalEl?.addEventListener('click', (e) => {
    if (e.target === modalEl) {
      audio.playBack();
      setOpen(false);
    }
  });

  return {
    open: () => setOpen(true),
    close: () => setOpen(false),
    isOpen: () => open,
  };
}
