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

function formatDate(ts) {
  try {
    return new Intl.DateTimeFormat('pt-BR', {
      day: '2-digit', month: '2-digit', year: 'numeric',
      hour: '2-digit', minute: '2-digit',
    }).format(new Date(ts));
  } catch {
    return '';
  }
}

export function createIntroMenuController({
  rootEl,
  camera,
  saveManager,
  audio,
  onApplySettings,
  onStartSlot,
}) {
  let mode = 'intro'; // 'intro' | 'menu' | 'transitioning' | 'playing'
  let introElapsed = 0;
  let menuOrbitTime = 0;
  let settings = saveManager.loadSettings();

  const introSkipBtn = rootEl.querySelector('#introSkipBtn');
  const titleBlock = rootEl.querySelector('#menuTitleBlock');
  const menuPanel = rootEl.querySelector('#mainMenuPanel');
  const subOverlay = rootEl.querySelector('#menuSubOverlay');
  const subTitle = rootEl.querySelector('#menuSubTitle');
  const subBody = rootEl.querySelector('#menuSubBody');
  const btnContinue = rootEl.querySelector('#btnMenuContinue');
  const continueMeta = rootEl.querySelector('#continueMeta');
  const btnLoad = rootEl.querySelector('#btnMenuLoad');
  const btnNew = rootEl.querySelector('#btnMenuNew');
  const btnSettings = rootEl.querySelector('#btnMenuSettings');
  const btnCloseSub = rootEl.querySelector('#btnCloseMenuSub');

  function bindUiSounds(el) {
    el.addEventListener('pointerenter', () => audio.playHover());
  }
  [btnContinue, btnLoad, btnNew, btnSettings, introSkipBtn, btnCloseSub].forEach((b) => b && bindUiSounds(b));

  function refreshContinueButton() {
    const latest = saveManager.getLatestSlot();
    if (!latest) {
      btnContinue.disabled = true;
      continueMeta.textContent = 'Nenhuma partida salva';
    } else {
      btnContinue.disabled = false;
      const count = latest.data.unlockedRegions?.length || 1;
      const cash = Math.floor(latest.data.money || 0).toLocaleString('pt-BR');
      continueMeta.textContent = `${latest.name} • ${count}/${ISLANDS.length} ilhas • R$ ${cash}`;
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
    if (instant) {
      camera.position.set(58, 36, 62);
      camera.lookAt(4, 2, 2);
    }
  }

  function startIntro() {
    settings = saveManager.loadSettings();
    closeSubPanel();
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
  }

  // ---- BUTTON HANDLERS ----
  introSkipBtn.addEventListener('click', () => {
    audio.playClick();
    enterMenu(true);
  });

  btnContinue.addEventListener('click', () => {
    const latest = saveManager.getLatestSlot();
    if (!latest) return;
    saveManager.setActiveSlot(latest.id);
    launchGame(latest);
  });

  btnLoad.addEventListener('click', () => {
    audio.playClick();
    renderLoadPanel();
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

  function renderLoadPanel() {
    const slots = saveManager.listSlots();
    if (!slots.length) {
      openSubPanel('CARREGAR JOGO', `
        <div class="menu-empty">
          <b>Nenhuma partida salva encontrada</b>
          <p>Inicie um Novo Jogo para começar sua administração na Ilhota Jardim.</p>
        </div>
      `);
      return;
    }

    const cardsHtml = slots.map((slot) => {
      const unlocked = slot.data.unlockedRegions?.length || 1;
      const pct = Math.round((unlocked / ISLANDS.length) * 100);
      const cash = Math.floor(slot.data.money || 0).toLocaleString('pt-BR');
      const day = slot.data.dayCount || 1;
      const staffCount = slot.data.employees?.length || 0;
      return `
        <div class="save-slot-card">
          <div class="save-slot-main">
            <b>${slot.name}</b>
            <small>Salvo em ${formatDate(slot.updatedAt)}</small>
            <div class="save-slot-stats">
              <span>${unlocked}/${ISLANDS.length} ilhas (${pct}%)</span>
              <span>R$ ${cash}</span>
              <span>Dia ${day} • ${staffCount} func.</span>
            </div>
          </div>
          <div class="save-slot-actions">
            <button type="button" class="btn-primary" data-load-slot="${slot.id}">CARREGAR</button>
            <button type="button" class="btn-danger" data-del-slot="${slot.id}" title="Excluir espaço">Excluir</button>
          </div>
        </div>
      `;
    }).join('');

    openSubPanel('CARREGAR JOGO', `<div class="save-slot-list">${cardsHtml}</div>`);

    subBody.querySelectorAll('[data-load-slot]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const slot = saveManager.getSlotById(btn.dataset.loadSlot);
        if (slot) {
          saveManager.setActiveSlot(slot.id);
          launchGame(slot);
        }
      });
    });

    subBody.querySelectorAll('[data-del-slot]').forEach((btn) => {
      btn.addEventListener('click', () => {
        audio.playBack();
        saveManager.deleteSlot(btn.dataset.delSlot);
        refreshContinueButton();
        renderLoadPanel();
      });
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
    const tryCreate = () => {
      const chosenName = (nameInput?.value || '').trim();
      if (!chosenName) {
        audio.playBack();
        if (errEl) errEl.textContent = 'Digite um nome para criar sua partida.';
        nameInput?.focus();
        return;
      }
      const slot = saveManager.createNewSlot(chosenName);
      if (!slot) {
        if (errEl) errEl.textContent = 'Não foi possível criar a partida. Informe um nome válido.';
        return;
      }
      refreshContinueButton();
      launchGame(slot);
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

    openSubPanel('CONFIGURAÇÕES', `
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
    updateCamera,
    getMode: () => mode,
    isPlaying: () => mode === 'playing',
  };
}
