import * as THREE from 'three';
import { ISLANDS } from '../data/parkData.js';

const INTRO_DURATION = 8.5; // Smooth, cinematic 8.5s opening flight

// Smooth ocean-to-archipelago cinematic spline
const INTRO_POS_CURVE = new THREE.CatmullRomCurve3([
  new THREE.Vector3(112, 13, 98),   // 1. Wide ocean horizon approach
  new THREE.Vector3(68, 17, 56),    // 2. Approaching Ilhota Jardim & Porto Sul
  new THREE.Vector3(24, 15, 36),    // 3. Gliding past beaches, pier & attractions
  new THREE.Vector3(-22, 24, 48),   // 4. Sweeping reveal of the archipelago
  new THREE.Vector3(58, 36, 62),    // 5. Elevated golden-hour framing for Main Menu
]);

const INTRO_LOOK_CURVE = new THREE.CatmullRomCurve3([
  new THREE.Vector3(16, 2, 14),
  new THREE.Vector3(18, 3, 6),
  new THREE.Vector3(2, 4, 2),
  new THREE.Vector3(0, 3, -2),
  new THREE.Vector3(4, 2, 2),
]);

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (char) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  })[char]);
}

export function createIntroMenuController({
  rootEl,
  camera,
  saveManager,
  audio,
  googleIdentityService,
  walletService,
  cloudSaveService,
  isNativeAndroid = false,
  onSessionReady,
  onLogout,
  onApplySettings,
  onStartSlot,
}) {
  let mode = 'intro'; // 'intro' | 'menu' | 'transitioning' | 'playing'
  let introElapsed = 0;
  let menuOrbitTime = 0;
  let settings = saveManager.loadSettings();
  let authenticated = false;
  let activeCloudSlot = null;
  let authBusy = false;

  const introSkipBtn = rootEl.querySelector('#introSkipBtn');
  const titleBlock = rootEl.querySelector('#menuTitleBlock');
  const menuPanel = rootEl.querySelector('#mainMenuPanel');
  const authPanel = rootEl.querySelector('#authMenuPanel');
  const authenticatedPanel = rootEl.querySelector('#authenticatedMenuPanel');
  const authStatus = rootEl.querySelector('#authMenuStatus');
  const googleButtonContainer = rootEl.querySelector('#googleSignInContainer');
  const webGoogleFallback = rootEl.querySelector('#googleWebSignInFallback');
  const nativeGoogleButton = rootEl.querySelector('#googleNativeSignInBtn');
  const subOverlay = rootEl.querySelector('#menuSubOverlay');
  const subTitle = rootEl.querySelector('#menuSubTitle');
  const subBody = rootEl.querySelector('#menuSubBody');
  const btnContinue = rootEl.querySelector('#btnMenuContinue');
  const continueMeta = rootEl.querySelector('#continueMeta');
  const btnNew = rootEl.querySelector('#btnMenuNew');
  const btnSettings = rootEl.querySelector('#btnMenuSettings');
  const btnCloseSub = rootEl.querySelector('#btnCloseMenuSub');

  function bindUiSounds(el) {
    el.addEventListener('pointerenter', () => audio.playHover());
  }
  [btnContinue, btnNew, btnSettings, introSkipBtn, btnCloseSub].forEach((b) => b && bindUiSounds(b));

  function refreshContinueButton() {
    if (!authenticated || !activeCloudSlot) {
      btnContinue.disabled = true;
      continueMeta.textContent = authenticated ? 'Nenhuma partida ativa na nuvem' : 'Conecte-se para continuar';
    } else {
      btnContinue.disabled = false;
      const count = activeCloudSlot.data.unlockedRegions?.length || 1;
      const cash = Math.floor(activeCloudSlot.data.money || 0).toLocaleString('pt-BR');
      continueMeta.textContent = `${activeCloudSlot.name} • ${count}/${ISLANDS.length} ilhas • R$ ${cash}`;
    }
  }

  function setAuthStatus(message, isError = false) {
    if (!authStatus) return;
    authStatus.textContent = message || '';
    authStatus.dataset.error = isError ? 'true' : 'false';
  }

  function setAuthenticated(value) {
    authenticated = Boolean(value);
    authPanel.hidden = authenticated;
    authenticatedPanel.hidden = !authenticated;
    refreshContinueButton();
  }

  async function establishSession(session) {
    setAuthStatus('Carregando seu progresso seguro...');
    authBusy = true;
    nativeGoogleButton.disabled = true;
    try {
      const result = await onSessionReady(session);
      if (!result?.ok) {
        throw Object.assign(new Error(result?.message || 'Não foi possível consultar o progresso da conta.'), {
          code: result?.code || 'CLOUD_SAVE_LOAD_FAILED',
        });
      }
      activeCloudSlot = result.slot || null;
      setAuthenticated(true);
      setAuthStatus(result.message || 'Conta conectada. Seus saves locais continuam preservados.');
      if (result.code) {
        continueMeta.textContent = result.message || 'Não foi possível recuperar a partida ativa.';
      }
    } catch (error) {
      setAuthStatus(error.message || 'Não foi possível validar a conta. Tente novamente.', true);
    } finally {
      authBusy = false;
      nativeGoogleButton.disabled = !googleIdentityService.isConfigured();
    }
  }

  async function handleGoogleResult(result) {
    if (result?.kind === 'account_resolution') {
      renderAccountResolution(result.accountHint);
      return;
    }
    if (result?.kind === 'authenticated') {
      await establishSession(result.session);
    }
  }

  function showGoogleError(error) {
    setAuthStatus(error?.message || 'Não foi possível iniciar o login Google.', true);
    if (!isNativeAndroid && ['GOOGLE_NONCE_EXPIRED', 'GOOGLE_NONCE_REPLAYED', 'GOOGLE_NONCE_INVALID'].includes(error?.code)) {
      void renderWebSignIn();
    }
  }

  async function renderWebSignIn() {
    webGoogleFallback.hidden = false;
    webGoogleFallback.disabled = true;
    const rendered = await googleIdentityService.renderWebButton(
      googleButtonContainer,
      handleGoogleResult,
      showGoogleError,
    );
    if (rendered) webGoogleFallback.hidden = true;
  }

  async function restoreSession() {
    setAuthStatus('Verificando sua sessão...');
    try {
      const result = await onSessionReady(null);
      if (!result?.ok) throw Object.assign(new Error(result?.message || 'Sessão não disponível.'), { code: result?.code });
      activeCloudSlot = result.slot || null;
      setAuthenticated(true);
      setAuthStatus(result.message || 'Sessão restaurada.');
      if (result.code) continueMeta.textContent = result.message;
    } catch (error) {
      setAuthenticated(false);
      setAuthStatus(error.message || 'Conecte-se com o Google para continuar.', Boolean(error?.code && error.code !== 'AUTH_REQUIRED'));
    }
  }

  function closeSubPanel() {
    subOverlay.classList.remove('open');
    subOverlay.setAttribute('aria-hidden', 'true');
  }

  function openSubPanel(title, html) {
    subTitle.textContent = title;
    subBody.innerHTML = html;
    subOverlay.classList.add('open');
    subOverlay.setAttribute('aria-hidden', 'false');
  }

  function enterMenu(instant = false) {
    mode = 'menu';
    menuOrbitTime = 0;
    audio.setMusicMode('menu');
    rootEl.classList.remove('mode-intro', 'mode-playing');
    rootEl.classList.add('mode-menu');
    titleBlock.classList.add('visible');
    menuPanel.classList.add('visible');
    introSkipBtn.hidden = true;
    refreshContinueButton();
    if (!isNativeAndroid && !authenticated) {
      void renderWebSignIn();
    }
    if (instant) {
      camera.position.set(58, 36, 62);
      camera.lookAt(4, 2, 2);
    }
  }

  function startIntro() {
    settings = saveManager.loadSettings();
    closeSubPanel();
    setAuthenticated(false);
    if (walletService.getSnapshot().hasActiveSession) {
      void restoreSession();
    }
    if (settings.skipIntro) {
      enterMenu(true);
      return;
    }
    mode = 'intro';
    introElapsed = 0;
    audio.setMusicMode('intro');
    rootEl.classList.remove('mode-menu', 'mode-playing');
    rootEl.classList.add('mode-intro');
    titleBlock.classList.remove('visible');
    menuPanel.classList.remove('visible');
    introSkipBtn.hidden = false;
  }

  function launchGame(slot) {
    if (!slot) return;
    audio.playConfirm();
    audio.setMusicMode('gameplay');
    closeSubPanel();
    mode = 'transitioning';
    rootEl.classList.remove('mode-menu', 'mode-intro');
    rootEl.classList.add('mode-playing');
    setTimeout(() => {
      mode = 'playing';
      onStartSlot(slot);
    }, 320);
  }

  function returnToMenu() {
    audio.playBack();
    closeSubPanel();
    enterMenu(false);
    if (authenticated) void refreshCloudProgress();
  }

  async function refreshCloudProgress() {
    activeCloudSlot = null;
    refreshContinueButton();
    try {
      const result = await cloudSaveService.continueActive(saveManager);
      if (!result.ok) {
        const message = 'Conflito de sincronização. O save local foi preservado; importe-o como uma cópia em Configurações.';
        continueMeta.textContent = message;
        setAuthStatus(message, true);
        return;
      }
      activeCloudSlot = result.slot || null;
      refreshContinueButton();
    } catch (error) {
      if (!walletService.getSnapshot().hasActiveSession) {
        setAuthenticated(false);
        activeCloudSlot = null;
        setAuthStatus('Sua sessão expirou ou foi revogada. Conecte-se novamente.', true);
        return;
      }
      const message = error.message || 'Não foi possível atualizar o progresso da nuvem.';
      continueMeta.textContent = message;
      setAuthStatus(message, true);
    }
  }

  // ---- BUTTON HANDLERS ----
  introSkipBtn.addEventListener('click', () => {
    audio.playClick();
    enterMenu(true);
  });

  btnContinue.addEventListener('click', () => {
    if (!authenticated || !activeCloudSlot) return;
    saveManager.setActiveSlot(activeCloudSlot.id);
    launchGame(activeCloudSlot);
  });

  btnNew.addEventListener('click', () => {
    audio.playClick();
    renderNewGameConfirm();
  });

  btnSettings.addEventListener('click', () => {
    audio.playClick();
    renderSettingsPanel();
  });

  btnCloseSub.addEventListener('click', () => {
    audio.playBack();
    closeSubPanel();
  });

  nativeGoogleButton.addEventListener('click', async () => {
    if (authBusy) return;
    authBusy = true;
    nativeGoogleButton.disabled = true;
    setAuthStatus('Aguardando autenticação do Google...');
    try {
      await handleGoogleResult(await googleIdentityService.signInNative());
    } catch (error) {
      showGoogleError(error);
    } finally {
      authBusy = false;
      nativeGoogleButton.disabled = !googleIdentityService.isConfigured();
    }
  });

  nativeGoogleButton.hidden = !isNativeAndroid;
  nativeGoogleButton.disabled = !googleIdentityService.isConfigured();
  webGoogleFallback.hidden = isNativeAndroid;

  function renderAccountResolution(accountHint) {
    openSubPanel('CONECTAR CONTA', `
      <div class="menu-confirm-box">
        <p>Esta identidade Google ainda não está associada a um jogador.</p>
        <p class="muted-note">Você pode criar uma nova conta ou provar que já controla uma conta Ilha dos Sonhos existente para preservar o mesmo playerId e carteira.</p>
        <div id="googleAccountHint" class="auth-menu-status"></div>
        <div class="modal-actions">
          <button type="button" class="btn-primary" id="createGooglePlayerBtn">CRIAR NOVA CONTA</button>
          <button type="button" class="btn-secondary" id="linkGooglePlayerBtn">VINCULAR CONTA EXISTENTE</button>
          <button type="button" class="btn-secondary" id="cancelGoogleResolutionBtn">Cancelar</button>
        </div>
        <small class="auth-menu-status" id="googleResolutionError" aria-live="polite"></small>
      </div>
    `);
    subBody.querySelector('#googleAccountHint').textContent = accountHint || 'Conta Google';
    const errorEl = subBody.querySelector('#googleResolutionError');
    subBody.querySelector('#createGooglePlayerBtn').addEventListener('click', async (event) => {
      event.currentTarget.disabled = true;
      try {
        await establishSession(await googleIdentityService.createNewPlayer());
        closeSubPanel();
      } catch (error) {
        errorEl.textContent = error.message || 'Não foi possível criar a conta.';
      } finally {
        event.currentTarget.disabled = false;
      }
    });
    subBody.querySelector('#linkGooglePlayerBtn').addEventListener('click', renderExistingAccountOtp);
    subBody.querySelector('#cancelGoogleResolutionBtn').addEventListener('click', () => {
      void googleIdentityService.clearProviderState();
      closeSubPanel();
    });
  }

  function renderExistingAccountOtp() {
    openSubPanel('VINCULAR CONTA EXISTENTE', `
      <div class="menu-confirm-box">
        <p>Informe o e-mail já associado à conta Ilha dos Sonhos. Enviaremos um código único para comprovar que você controla essa conta.</p>
        <label class="menu-input-label">
          <span>E-mail da conta existente</span>
          <input type="email" id="existingAccountEmail" autocomplete="email" required />
        </label>
        <small class="auth-menu-status" id="existingAccountError" aria-live="polite"></small>
        <div class="modal-actions">
          <button type="button" class="btn-primary" id="requestExistingOtpBtn">ENVIAR CÓDIGO</button>
          <button type="button" class="btn-secondary" id="backGoogleResolutionBtn">Voltar</button>
        </div>
      </div>
    `);
    const emailInput = subBody.querySelector('#existingAccountEmail');
    const errorEl = subBody.querySelector('#existingAccountError');
    subBody.querySelector('#requestExistingOtpBtn').addEventListener('click', async (event) => {
      const email = emailInput.value.trim();
      if (!emailInput.reportValidity()) return;
      event.currentTarget.disabled = true;
      try {
        const result = await googleIdentityService.requestExistingAccountOtp(email);
        renderExistingOtpCode(result.accountHint);
      } catch (error) {
        errorEl.textContent = error.message || 'Não foi possível enviar o código.';
        event.currentTarget.disabled = false;
      }
    });
    subBody.querySelector('#backGoogleResolutionBtn').addEventListener('click', () => renderAccountResolution('Conta Google'));
  }

  function renderExistingOtpCode(accountHint) {
    openSubPanel('CONFIRMAR CONTA EXISTENTE', `
      <div class="menu-confirm-box">
        <p>Informe o código enviado para <b id="existingOtpHint"></b>. Ele será usado somente para vincular esta identidade Google à conta que você já controla.</p>
        <label class="menu-input-label">
          <span>Código de verificação</span>
          <input type="text" id="existingAccountOtp" inputmode="numeric" autocomplete="one-time-code" maxlength="6" pattern="[0-9]{6}" required />
        </label>
        <small class="auth-menu-status" id="existingOtpError" aria-live="polite"></small>
        <div class="modal-actions">
          <button type="button" class="btn-primary" id="verifyExistingOtpBtn">CONFIRMAR VÍNCULO</button>
          <button type="button" class="btn-secondary" id="cancelExistingOtpBtn">Cancelar</button>
        </div>
      </div>
    `);
    subBody.querySelector('#existingOtpHint').textContent = accountHint || 'seu e-mail';
    const codeInput = subBody.querySelector('#existingAccountOtp');
    const errorEl = subBody.querySelector('#existingOtpError');
    subBody.querySelector('#verifyExistingOtpBtn').addEventListener('click', async (event) => {
      if (!codeInput.reportValidity()) return;
      event.currentTarget.disabled = true;
      try {
        await establishSession(await googleIdentityService.linkExistingAccount(codeInput.value));
        codeInput.value = '';
        closeSubPanel();
      } catch (error) {
        codeInput.value = '';
        errorEl.textContent = error.message || 'Não foi possível confirmar o vínculo.';
        event.currentTarget.disabled = false;
      }
    });
    subBody.querySelector('#cancelExistingOtpBtn').addEventListener('click', () => {
      void googleIdentityService.clearProviderState();
      closeSubPanel();
    });
  }

  function renderNewGameConfirm() {
    openSubPanel('NOVO JOGO', `
      <div class="menu-confirm-box">
        <p>Você começará uma nova jornada administrativa na <strong>Ilhota Jardim</strong>.</p>
        <p class="muted-note">Suas partidas salvas anteriores serão preservadas em espaços independentes e nunca são apagadas automaticamente.</p>
        <label class="menu-input-label">
          <span>Nome da nova partida</span>
          <input type="text" id="newSlotName" maxlength="28" value="" placeholder="Digite o nome da sua partida..." autocomplete="off" />
          <small class="menu-input-error" id="newSlotError" aria-live="polite"></small>
        </label>
        <div class="modal-actions">
          <button type="button" class="btn-primary" id="confirmNewGameBtn">INICIAR NOVA PARTIDA</button>
          <button type="button" class="btn-secondary" id="cancelNewGameBtn">Cancelar</button>
        </div>
      </div>
    `);

    const nameInput = subBody.querySelector('#newSlotName');
    const errEl = subBody.querySelector('#newSlotError');
    const tryCreate = async () => {
      if (!authenticated || authBusy) return;
      const chosenName = (nameInput?.value || '').trim();
      if (!chosenName) {
        audio.playBack();
        if (errEl) errEl.textContent = 'Digite um nome para criar sua partida.';
        nameInput?.focus();
        return;
      }
      authBusy = true;
      const createButton = subBody.querySelector('#confirmNewGameBtn');
      createButton.disabled = true;
      try {
        const slot = await cloudSaveService.createNewGame(chosenName, saveManager);
        activeCloudSlot = slot;
        refreshContinueButton();
        launchGame(slot);
      } catch (error) {
        if (errEl) errEl.textContent = error.message || 'Não foi possível criar a partida na nuvem.';
      } finally {
        authBusy = false;
        createButton.disabled = false;
      }
    };

    nameInput?.addEventListener('input', () => {
      if (errEl && errEl.textContent) errEl.textContent = '';
    });
    nameInput?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        tryCreate();
      }
    });
    subBody.querySelector('#confirmNewGameBtn').addEventListener('click', tryCreate);
    subBody.querySelector('#cancelNewGameBtn').addEventListener('click', () => {
      audio.playBack();
      closeSubPanel();
    });
    setTimeout(() => nameInput?.focus(), 60);
  }

  function renderSettingsPanel() {
    settings = saveManager.loadSettings();
    const isFs = Boolean(document.fullscreenElement);
    const localSlots = saveManager.listSlots();
    const importCards = localSlots.length
      ? localSlots.map((slot) => `
        <div class="cloud-save-import-card">
          <b>${escapeHtml(slot.name)}</b>
          <label><input type="checkbox" data-import-consent="${escapeHtml(slot.id)}" /> Copiar este save para a nuvem. O original local não será removido.</label>
          <div class="modal-actions"><button type="button" class="btn-primary" data-load-local-slot="${escapeHtml(slot.id)}">CARREGAR SAVE</button><button type="button" class="btn-secondary" data-import-slot="${escapeHtml(slot.id)}">IMPORTAR CÓPIA</button><button type="button" class="btn-secondary" data-delete-local-slot="${escapeHtml(slot.id)}">EXCLUIR LOCAL</button></div>
        </div>
      `).join('')
      : '<p>Nenhum save local disponível para importação.</p>';

    openSubPanel('CONFIGURAÇÕES', `
      <section class="cloud-save-imports">
        <div class="setting-row">
          <div><b>Conta conectada</b><small>Progresso na nuvem separado da carteira.</small></div>
          <button type="button" class="btn-secondary" id="signOutGoogleBtn">SAIR DA CONTA</button>
        </div>
        <p>Os saves locais existentes não foram enviados nem vinculados automaticamente. Para migrar, marque o consentimento no save escolhido; a nuvem criará uma nova cópia e preservará o original.</p>
        <h3>PARTIDAS NA NUVEM</h3>
        <p>Carregue qualquer partida salva pela sua conta em outro computador ou celular. Excluir aqui remove a cópia da nuvem e dos dispositivos vinculados.</p>
        <div id="cloudSaveList"><p>Carregando partidas da nuvem...</p></div>
        <h3>PARTIDAS NESTE DISPOSITIVO</h3>
        <div id="cloudImportList">${importCards}</div>
        <small class="auth-menu-status" id="cloudImportStatus" aria-live="polite"></small>
      </section>
      <div class="settings-grid">
        <div class="setting-row">
          <div><b>Música</b><small>Trilha ambiente tropical</small></div>
          <label class="toggle-switch">
            <input type="checkbox" id="setMusicEnabled" ${settings.musicEnabled ? 'checked' : ''} />
            <span></span>
          </label>
        </div>
        <div class="setting-row">
          <div><b>Volume da Música</b><small id="valMusicVol">${Math.round(settings.musicVolume * 100)}%</small></div>
          <input type="range" id="setMusicVol" min="0" max="100" value="${Math.round(settings.musicVolume * 100)}" />
        </div>
        <div class="setting-row">
          <div><b>Efeitos Sonoros</b><small>Sons discretos de interface</small></div>
          <label class="toggle-switch">
            <input type="checkbox" id="setSfxEnabled" ${settings.sfxEnabled ? 'checked' : ''} />
            <span></span>
          </label>
        </div>
        <div class="setting-row">
          <div><b>Volume dos Efeitos</b><small id="valSfxVol">${Math.round(settings.sfxVolume * 100)}%</small></div>
          <input type="range" id="setSfxVol" min="0" max="100" value="${Math.round(settings.sfxVolume * 100)}" />
        </div>
        <div class="setting-row">
          <div><b>Qualidade Gráfica</b><small>Sombras, distância, iluminação e nitidez</small></div>
          <div class="seg-group" id="setQualGroup">
            <button type="button" class="${settings.quality === 'low' ? 'active' : ''}" data-q="low">Baixo</button>
            <button type="button" class="${settings.quality === 'medium' ? 'active' : ''}" data-q="medium">Médio</button>
            <button type="button" class="${settings.quality === 'high' ? 'active' : ''}" data-q="high">Alto</button>
            <button type="button" class="${settings.quality === 'ultra' ? 'active' : ''}" data-q="ultra">Ultra</button>
          </div>
        </div>
        <div class="setting-row">
          <div><b>Escala de Resolução</b><small>Resolução interna de renderização 3D</small></div>
          <div class="seg-group" id="setResGroup">
            <button type="button" class="${Number(settings.resolutionScale) === 0.7 ? 'active' : ''}" data-r="0.7">70%</button>
            <button type="button" class="${Number(settings.resolutionScale) === 0.85 ? 'active' : ''}" data-r="0.85">85%</button>
            <button type="button" class="${Number(settings.resolutionScale) === 1.0 ? 'active' : ''}" data-r="1">100%</button>
          </div>
        </div>
        <div class="setting-row">
          <div><b>Tela Cheia</b><small>Alternar modo tela cheia</small></div>
          <button type="button" class="btn-secondary" id="setFullscreenBtn">${isFs ? 'Sair da Tela Cheia' : 'Ativar Tela Cheia'}</button>
        </div>
        <div class="setting-row">
          <div><b>Pular Introdução</b><small>Ir direto ao menu ao abrir</small></div>
          <label class="toggle-switch">
            <input type="checkbox" id="setSkipIntro" ${settings.skipIntro ? 'checked' : ''} />
            <span></span>
          </label>
        </div>
        <div class="setting-row">
          <div><b>Sensibilidade da Câmera</b><small id="valCamSens">${Math.round((settings.cameraSensitivity || 1) * 100)}%</small></div>
          <input type="range" id="setCamSens" min="50" max="180" value="${Math.round((settings.cameraSensitivity || 1) * 100)}" />
        </div>
        <div class="setting-row">
          <div><b>Velocidade do Zoom</b><small id="valZoomSpd">${Math.round((settings.zoomSpeed || 1) * 100)}%</small></div>
          <input type="range" id="setZoomSpd" min="50" max="180" value="${Math.round((settings.zoomSpeed || 1) * 100)}" />
        </div>
        <div class="setting-row">
          <div><b>Velocidade de Movimento</b><small id="valPanSpd">${Math.round((settings.panSpeed || 1) * 100)}%</small></div>
          <input type="range" id="setPanSpd" min="50" max="180" value="${Math.round((settings.panSpeed || 1) * 100)}" />
        </div>
        <div class="setting-row">
          <div><b>Inverter Vertical</b><small>Inverte a inclinação vertical na rotação</small></div>
          <label class="toggle-switch">
            <input type="checkbox" id="setInvVert" ${settings.invertVertical ? 'checked' : ''} />
            <span></span>
          </label>
        </div>
      </div>
    `);

    const cloudListEl = subBody.querySelector('#cloudSaveList');
    const cloudImportStatus = subBody.querySelector('#cloudImportStatus');
    const renderCloudSaveList = async () => {
      cloudListEl.innerHTML = '<p>Atualizando lista de partidas...</p>';
      try {
        const cloudSaves = await cloudSaveService.listCloudSaves();
        if (!cloudSaves.length) { cloudListEl.innerHTML = '<p>Nenhuma partida encontrada na nuvem desta conta.</p>'; return; }
        cloudListEl.innerHTML = cloudSaves.map((save) => '<div class="cloud-save-import-card"><b>' + escapeHtml(save.name) + '</b><small>R$ ' + Math.floor(save.data?.money || 0).toLocaleString('pt-BR') + ' · ' + new Date(save.updatedAt || Date.now()).toLocaleString('pt-BR') + (save.active ? ' · ATIVA' : '') + '</small><div class="modal-actions"><button type="button" class="btn-primary" data-load-cloud-save="' + escapeHtml(save.id) + '">CARREGAR SAVE</button><button type="button" class="btn-secondary" data-delete-cloud-save="' + escapeHtml(save.id) + '">EXCLUIR SAVE</button></div></div>').join('');
        cloudListEl.querySelectorAll('[data-load-cloud-save]').forEach((button) => button.addEventListener('click', async () => {
          button.disabled = true;
          try { const slot = await cloudSaveService.loadCloudSave(button.dataset.loadCloudSave, saveManager); activeCloudSlot = slot; refreshContinueButton(); launchGame(slot); }
          catch (error) { cloudImportStatus.textContent = error.message || 'Não foi possível carregar esta partida.'; }
          finally { button.disabled = false; }
        }));
        cloudListEl.querySelectorAll('[data-delete-cloud-save]').forEach((button) => button.addEventListener('click', async () => {
          const save = cloudSaves.find((item) => item.id === button.dataset.deleteCloudSave);
          if (!save || !window.confirm('Excluir definitivamente a partida "' + save.name + '" da nuvem? Esta ação não pode ser desfeita.')) return;
          button.disabled = true;
          try { await cloudSaveService.deleteCloudSave(save.id, saveManager); cloudImportStatus.textContent = 'Partida excluída da nuvem.'; renderSettingsPanel(); }
          catch (error) { cloudImportStatus.textContent = error.message || 'Não foi possível excluir a partida.'; button.disabled = false; }
        }));
      } catch (error) { cloudListEl.innerHTML = '<p>' + escapeHtml(error.message || 'Não foi possível carregar a lista da nuvem.') + '</p>'; }
    };
    void renderCloudSaveList();
    subBody.querySelector('#signOutGoogleBtn').addEventListener('click', async (event) => {
      event.currentTarget.disabled = true;
      try {
        const result = await onLogout();
        activeCloudSlot = null;
        setAuthenticated(false);
        closeSubPanel();
        setAuthStatus(result?.ok === false
          ? 'Sessão encerrada neste dispositivo, mas a revogação no servidor não foi confirmada.'
          : 'Sessão encerrada.');
        if (result?.ok === false) authStatus.dataset.error = 'true';
        try {
          await googleIdentityService.clearProviderState();
        } catch {
          setAuthStatus('Sessão encerrada, mas o estado do provedor Google não pôde ser limpo neste dispositivo.', true);
        }
      } catch (error) {
        setAuthStatus(error.message || 'Não foi possível encerrar a sessão Google.', true);
      } finally {
        event.currentTarget.disabled = false;
      }
    });

    subBody.querySelectorAll('[data-load-local-slot]').forEach((button) => button.addEventListener('click', () => {
      const slot = saveManager.getSlotById(button.dataset.loadLocalSlot);
      if (slot) launchGame(slot);
    }));
    subBody.querySelectorAll('[data-delete-local-slot]').forEach((button) => button.addEventListener('click', () => {
      const slot = saveManager.getSlotById(button.dataset.deleteLocalSlot);
      if (!slot || !window.confirm('Excluir a partida local "' + slot.name + '" deste dispositivo? A cópia na nuvem, se existir, será preservada.')) return;
      saveManager.deleteSlot(slot.id);
      renderSettingsPanel();
    }));
    subBody.querySelectorAll('[data-import-slot]').forEach((button) => {
      const slotId = button.dataset.importSlot;
      const consent = Array.from(subBody.querySelectorAll('[data-import-consent]'))
        .find((checkbox) => checkbox.dataset.importConsent === slotId);
      const status = subBody.querySelector('#cloudImportStatus');
      consent.addEventListener('change', () => { button.disabled = !consent.checked; });
      button.disabled = !consent.checked;
      button.addEventListener('click', async () => {
        if (!consent.checked) return;
        button.disabled = true;
        status.textContent = 'Criando uma cópia segura na nuvem...';
        try {
          const localSlot = saveManager.getSlotById(slotId);
          await cloudSaveService.importLocalSlot(localSlot, saveManager, consent.checked);
          status.textContent = 'Cópia importada. O save local original foi preservado.';
          activeCloudSlot = saveManager.getSlotById(slotId);
          refreshContinueButton();
        } catch (error) {
          status.textContent = error.message || 'Não foi possível importar o save.';
          button.disabled = false;
        }
      });
    });

    const applyAndSave = () => {
      saveManager.saveSettings(settings);
      audio.updateSettings(settings);
      onApplySettings(settings);
    };

    subBody.querySelector('#setMusicEnabled').addEventListener('change', (e) => {
      settings.musicEnabled = e.target.checked;
      applyAndSave();
      audio.playClick();
    });
    subBody.querySelector('#setMusicVol').addEventListener('input', (e) => {
      settings.musicVolume = Number(e.target.value) / 100;
      subBody.querySelector('#valMusicVol').textContent = `${e.target.value}%`;
      applyAndSave();
    });
    subBody.querySelector('#setSfxEnabled').addEventListener('change', (e) => {
      settings.sfxEnabled = e.target.checked;
      applyAndSave();
      audio.playClick();
    });
    subBody.querySelector('#setSfxVol').addEventListener('input', (e) => {
      settings.sfxVolume = Number(e.target.value) / 100;
      subBody.querySelector('#valSfxVol').textContent = `${e.target.value}%`;
      applyAndSave();
    });
    subBody.querySelectorAll('#setQualGroup button').forEach((btn) => {
      btn.addEventListener('click', () => {
        settings.quality = btn.dataset.q;
        subBody.querySelectorAll('#setQualGroup button').forEach((b) => b.classList.toggle('active', b === btn));
        applyAndSave();
        audio.playClick();
      });
    });
    subBody.querySelectorAll('#setResGroup button').forEach((btn) => {
      btn.addEventListener('click', () => {
        settings.resolutionScale = Number(btn.dataset.r);
        subBody.querySelectorAll('#setResGroup button').forEach((b) => b.classList.toggle('active', b === btn));
        applyAndSave();
        audio.playClick();
      });
    });
    subBody.querySelector('#setSkipIntro').addEventListener('change', (e) => {
      settings.skipIntro = e.target.checked;
      applyAndSave();
      audio.playClick();
    });
    subBody.querySelector('#setCamSens').addEventListener('input', (e) => {
      settings.cameraSensitivity = Number(e.target.value) / 100;
      subBody.querySelector('#valCamSens').textContent = `${e.target.value}%`;
      applyAndSave();
    });
    subBody.querySelector('#setZoomSpd').addEventListener('input', (e) => {
      settings.zoomSpeed = Number(e.target.value) / 100;
      subBody.querySelector('#valZoomSpd').textContent = `${e.target.value}%`;
      applyAndSave();
    });
    subBody.querySelector('#setPanSpd').addEventListener('input', (e) => {
      settings.panSpeed = Number(e.target.value) / 100;
      subBody.querySelector('#valPanSpd').textContent = `${e.target.value}%`;
      applyAndSave();
    });
    subBody.querySelector('#setInvVert').addEventListener('change', (e) => {
      settings.invertVertical = e.target.checked;
      applyAndSave();
      audio.playClick();
    });
    subBody.querySelector('#setFullscreenBtn').addEventListener('click', async () => {
      audio.playClick();
      try {
        if (!document.fullscreenElement) {
          await document.documentElement.requestFullscreen?.();
        } else {
          await document.exitFullscreen?.();
        }
        renderSettingsPanel();
      } catch {
        // Fullscreen unsupported in embedded browser
      }
    });
  }

  const tmpPos = new THREE.Vector3();
  const tmpLook = new THREE.Vector3();

  function updateCamera(dt) {
    if (mode === 'intro') {
      introElapsed += dt;
      const rawT = Math.min(1, introElapsed / INTRO_DURATION);
      // Smooth S-curve easing for gentle cinematic motion
      const t = rawT * rawT * (3 - 2 * rawT);

      INTRO_POS_CURVE.getPointAt(t, tmpPos);
      INTRO_LOOK_CURVE.getPointAt(t, tmpLook);
      camera.position.copy(tmpPos);
      camera.lookAt(tmpLook);

      if (rawT >= 0.62) titleBlock.classList.add('visible');
      if (rawT >= 1.0) enterMenu(false);
      return true;
    }

    if (mode === 'menu') {
      menuOrbitTime += dt * 0.055;
      const radius = 84;
      const baseAngle = Math.PI * 0.26 + Math.sin(menuOrbitTime) * 0.34;
      const elev = 35 + Math.sin(menuOrbitTime * 0.7) * 3.5;
      camera.position.set(
        4 + Math.cos(baseAngle) * radius,
        elev,
        2 + Math.sin(baseAngle) * radius
      );
      camera.lookAt(4, 2.5, 2);
      return true;
    }

    return false;
  }

  return {
    startIntro,
    returnToMenu,
    refreshCloudProgress,
    updateCamera,
    getMode: () => mode,
    isPlaying: () => mode === 'playing',
  };
}
