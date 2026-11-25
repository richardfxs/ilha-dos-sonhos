/**
 * Ilha dos Sonhos — Trilha Musical de Parque de Diversões & Áudio de UI
 * Composição original: "Manhã na Ilha dos Sonhos" (Valsa de Parque em Dó Maior, 3/4, 108 BPM)
 * Instrumentação simples e acolhedora: Piano Suave, Caixinha de Música / Sinos Leves e Acompanhamento de Valsa.
 * Licença: CC0 1.0 Universal (uso livre, inclusive comercial) — consulte AUDIO_LICENSE.md.
 */

const midiToHz = (m) => 440 * Math.pow(2, (m - 69) / 12);

// Paleta de notas em Dó Maior (alegre, leve e acolhedora)
const N = {
  C3: 48, D3: 50, E3: 52, F3: 53, G3: 55, A3: 57, B3: 59,
  C4: 60, D4: 62, E4: 64, F4: 65, G4: 67, A4: 69, B4: 71,
  C5: 72, D5: 74, E5: 76, F5: 77, G5: 79, A5: 81, B5: 83,
  C6: 84, D6: 86, E6: 88, G6: 91,
};

// Acompanhamento de valsa 3/4 (baixo no tempo 1 + acorde leve nos tempos 2 e 3)
const CHORDS = {
  C:  { bass: N.C3, chord: [N.E4, N.G4] },
  G:  { bass: N.G3, chord: [N.D4, N.B3] },
  G7: { bass: N.G3, chord: [N.D4, N.F4] },
  F:  { bass: N.F3, chord: [N.C4, N.A4] },
  Am: { bass: N.A3, chord: [N.C4, N.E4] },
  Dm: { bass: N.D3, chord: [N.F4, N.A4] },
  Em: { bass: N.E3, chord: [N.G4, N.B4] },
};

// 16 compassos em 3/4 (Seção A: 0–7 chegada alegre; Seção B: 8–15 passeio encantador)
// Cada compasso tem 6 colcheias (steps 0..5). Loop contínuo e suave (~26.7s por ciclo).
const WALTZ_BARS = [
  // Seção A — Chegada alegre ao parque
  { ch: 'C',  mel: [[0, N.E5, 2], [2, N.G5, 2], [4, N.C6, 2]], bell: [[0, N.C6]] },
  { ch: 'G',  mel: [[0, N.B5, 3], [3, N.A5, 1], [4, N.G5, 2]], bell: [[4, N.G6]] },
  { ch: 'Am', mel: [[0, N.A5, 2], [2, N.E5, 2], [4, N.G5, 2]], bell: [] },
  { ch: 'Em', mel: [[0, N.E5, 4], [4, N.D5, 2]],               bell: [[0, N.E6]] },
  { ch: 'F',  mel: [[0, N.C5, 2], [2, N.F5, 2], [4, N.A5, 2]], bell: [[4, N.A5]] },
  { ch: 'C',  mel: [[0, N.G5, 4], [4, N.E5, 2]],               bell: [] },
  { ch: 'Dm', mel: [[0, N.F5, 2], [2, N.E5, 2], [4, N.D5, 2]], bell: [] },
  { ch: 'G7', mel: [[0, N.D5, 4], [4, N.G5, 2]],               bell: [[0, N.D6]] },

  // Seção B — Passeio leve e mágico com retorno suave ao compasso 0
  { ch: 'C',  mel: [[0, N.E5, 2], [2, N.G5, 2], [4, N.C6, 2]], bell: [[0, N.E6]] },
  { ch: 'F',  mel: [[0, N.A5, 3], [3, N.G5, 1], [4, N.F5, 2]], bell: [[4, N.C6]] },
  { ch: 'G',  mel: [[0, N.G5, 2], [2, N.B5, 2], [4, N.D6, 2]], bell: [[4, N.G6]] },
  { ch: 'C',  mel: [[0, N.C6, 4], [4, N.G5, 2]],               bell: [[0, N.E6]] },
  { ch: 'F',  mel: [[0, N.A5, 2], [2, N.F5, 2], [4, N.A5, 2]], bell: [] },
  { ch: 'C',  mel: [[0, N.G5, 2], [2, N.E5, 2], [4, N.C5, 2]], bell: [[0, N.C6]] },
  { ch: 'G7', mel: [[0, N.D5, 2], [2, N.F5, 2], [4, N.E5, 1], [5, N.D5, 1]], bell: [] },
  { ch: 'C',  mel: [[0, N.C5, 6]],                             bell: [[0, N.C6], [2, N.E6], [4, N.G6]] },
];

export const MUSIC_INFO = {
  title: 'Manhã na Ilha dos Sonhos',
  style: 'Valsa Clássica de Parque de Diversões',
  key: 'C Major',
  timeSignature: '3/4',
  bpm: 108,
  bars: WALTZ_BARS.length,
  instruments: ['Piano Suave', 'Caixinha de Música / Sinos Leves', 'Acompanhamento de Valsa'],
  license: 'CC0 1.0 Universal (Composição Original)',
};

export function createAudioManager(initialSettings) {
  let ctx = null;
  let musicGain = null;
  let modeGain = null;
  let sfxGain = null;
  let reverbNode = null;
  let reverbWet = null;

  let schedulerTimer = null;
  let isRunning = false;
  let disposed = false;
  let settings = { ...initialSettings };
  let musicMode = 'intro'; // 'intro' | 'menu' | 'gameplay' | 'silent'

  // Sequenciador em 3/4 a 108 BPM (1 colcheia = ~0.2778s, 6 colcheias/compasso)
  const BPM = 108;
  const EIGHTH_SEC = 60 / BPM / 2;
  let nextStepTime = 0;
  let barIdx = 0;
  let eighthIdx = 0;

  // Reverberação curta e suave para dar calor natural ao piano e à caixinha de música
  function buildSoftRoomImpulse(audioCtx, duration = 1.15, decay = 2.8) {
    const rate = audioCtx.sampleRate;
    const len = Math.floor(rate * duration);
    const impulse = audioCtx.createBuffer(2, len, rate);
    for (let ch = 0; ch < 2; ch++) {
      const data = impulse.getChannelData(ch);
      for (let i = 0; i < len; i++) {
        const t = i / len;
        const env = Math.min(1, i / (rate * 0.02)) * Math.pow(1 - t, decay);
        data[i] = (Math.random() * 2 - 1) * env;
      }
    }
    return impulse;
  }

  function ensureContext() {
    if (disposed || typeof window === 'undefined') return null;
    if (!ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      ctx = new AudioCtx();

      // Barramento de música independente
      musicGain = ctx.createGain();
      modeGain = ctx.createGain();
      musicGain.gain.value = 0.0001;
      modeGain.gain.value = 1.0;

      // Sala suave e discreta
      reverbNode = ctx.createConvolver();
      reverbNode.buffer = buildSoftRoomImpulse(ctx);
      reverbWet = ctx.createGain();
      reverbWet.gain.value = 0.18;

      const dryGain = ctx.createGain();
      dryGain.gain.value = 0.86;

      modeGain.connect(dryGain);
      dryGain.connect(musicGain);
      modeGain.connect(reverbNode);
      reverbNode.connect(reverbWet);
      reverbWet.connect(musicGain);
      musicGain.connect(ctx.destination);

      // Barramento de efeitos sonoros (UI) totalmente independente da música
      sfxGain = ctx.createGain();
      sfxGain.gain.value = settings.sfxEnabled ? (settings.sfxVolume ?? 0.7) * 0.35 : 0;
      sfxGain.connect(ctx.destination);

      applyVolumes(0.25);
    }
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function getModeMultiplier() {
    if (musicMode === 'silent') return 0;
    if (musicMode === 'gameplay') return 0.36; // Suave em segundo plano durante o jogo
    if (musicMode === 'intro') return 0.92;
    return 1.0; // Menu principal
  }

  function applyVolumes(rampSec = 0.25) {
    if (!ctx || !musicGain || !sfxGain) return;
    const now = ctx.currentTime;
    const musicTarget = settings.musicEnabled && isRunning
      ? Math.max(0.0001, (settings.musicVolume ?? 0.55) * 0.42)
      : 0.0001;
    const modeTarget = Math.max(0.0001, getModeMultiplier());
    const sfxTarget = settings.sfxEnabled ? (settings.sfxVolume ?? 0.7) * 0.35 : 0;

    musicGain.gain.cancelScheduledValues(now);
    musicGain.gain.setTargetAtTime(musicTarget, now, Math.max(0.05, rampSec * 0.45));

    modeGain.gain.cancelScheduledValues(now);
    modeGain.gain.setTargetAtTime(modeTarget, now, Math.max(0.06, rampSec * 0.45));

    sfxGain.gain.cancelScheduledValues(now);
    sfxGain.gain.setTargetAtTime(sfxTarget, now, 0.04);
  }

  // ---- VOZ 1: PIANO SUAVE (melodia principal e acompanhamento de valsa) ----
  function playPiano(midi, time, duration, volume = 0.26) {
    const freq = midiToHz(midi);
    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const env = ctx.createGain();

    osc1.type = 'triangle';
    osc2.type = 'sine';
    osc1.frequency.setValueAtTime(freq, time);
    osc2.frequency.setValueAtTime(freq * 2, time);

    const g1 = ctx.createGain();
    const g2 = ctx.createGain();
    g1.gain.value = 0.85;
    g2.gain.value = 0.16;

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(Math.min(2800, freq * 4.2), time);
    filter.frequency.exponentialRampToValueAtTime(Math.max(520, freq * 1.6), time + duration);

    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(volume, time + 0.015);
    env.gain.exponentialRampToValueAtTime(volume * 0.38, time + duration * 0.55);
    env.gain.exponentialRampToValueAtTime(0.0001, time + duration + 0.16);

    osc1.connect(g1);
    osc2.connect(g2);
    g1.connect(filter);
    g2.connect(filter);
    filter.connect(env);
    env.connect(modeGain);

    osc1.start(time);
    osc2.start(time);
    const end = time + duration + 0.2;
    osc1.stop(end);
    osc2.stop(end);
  }

  // ---- VOZ 2: CAIXINHA DE MÚSICA / SINOS LEVES (toque mágico de parque) ----
  function playMusicBox(midi, time, volume = 0.11) {
    const freq = midiToHz(midi);
    const osc = ctx.createOscillator();
    const overtone = ctx.createOscillator();
    const gOver = ctx.createGain();
    const env = ctx.createGain();

    osc.type = 'sine';
    overtone.type = 'sine';
    osc.frequency.setValueAtTime(freq, time);
    overtone.frequency.setValueAtTime(freq * 3, time);
    gOver.gain.value = 0.08;

    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(volume, time + 0.008);
    env.gain.exponentialRampToValueAtTime(0.0001, time + 1.05);

    osc.connect(env);
    overtone.connect(gOver);
    gOver.connect(env);
    env.connect(modeGain);

    osc.start(time);
    overtone.start(time);
    osc.stop(time + 1.1);
    overtone.stop(time + 0.35);
  }

  // ---- SEQUENCIADOR DE VALSA 3/4 ----
  function scheduleStep(time) {
    const bar = WALTZ_BARS[barIdx];
    const harmony = CHORDS[bar.ch];

    // Acompanhamento clássico de valsa ("um-pá-pá") suave na mão esquerda
    if (eighthIdx === 0) {
      playPiano(harmony.bass, time, EIGHTH_SEC * 2.2, 0.18);
    } else if (eighthIdx === 2 || eighthIdx === 4) {
      for (const note of harmony.chord) {
        playPiano(note, time, EIGHTH_SEC * 1.4, 0.095);
      }
    }

    // Melodia principal no piano suave
    for (const [step, note, len] of bar.mel) {
      if (step === eighthIdx) {
        playPiano(note, time, len * EIGHTH_SEC * 0.96, 0.24);
      }
    }

    // Pequenos toques de caixinha de música / sinos
    for (const [step, note] of bar.bell) {
      if (step === eighthIdx) {
        playMusicBox(note, time, 0.095);
      }
    }
  }

  function advanceStep() {
    nextStepTime += EIGHTH_SEC;
    eighthIdx++;
    if (eighthIdx >= 6) {
      eighthIdx = 0;
      barIdx = (barIdx + 1) % WALTZ_BARS.length;
    }
  }

  function schedulerTick() {
    if (!ctx || !isRunning || ctx.state !== 'running') return;
    while (nextStepTime < ctx.currentTime + 0.16) {
      scheduleStep(nextStepTime);
      advanceStep();
    }
  }

  function startSoundtrack() {
    if (disposed) return;
    const c = ensureContext();
    if (!c) return;
    if (isRunning) return; // Impede sobreposição de faixas

    barIdx = 0;
    eighthIdx = 0;
    nextStepTime = c.currentTime + 0.08;
    isRunning = true;
    applyVolumes(0.6);

    if (!schedulerTimer) {
      schedulerTimer = setInterval(schedulerTick, 50);
    }
  }

  function setMusicMode(newMode) {
    musicMode = newMode;
    applyVolumes(newMode === 'gameplay' ? 0.55 : 0.35);
  }

  function stopMusic(fadeSec = 0.45) {
    isRunning = false;
    if (schedulerTimer) {
      clearInterval(schedulerTimer);
      schedulerTimer = null;
    }
    if (ctx && musicGain) {
      const now = ctx.currentTime;
      musicGain.gain.cancelScheduledValues(now);
      musicGain.gain.setTargetAtTime(0.0001, now, fadeSec * 0.35);
    }
  }

  function dispose() {
    disposed = true;
    stopMusic(0.1);
    if (ctx && ctx.state !== 'closed') {
      ctx.close().catch(() => {});
    }
    ctx = null;
  }

  function suspendForBackground() {
    if (ctx && ctx.state === 'running') {
      ctx.suspend().catch(() => {});
    }
  }

  function resumeFromBackground() {
    if (!disposed && ctx && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
  }

  // ---- EFEITOS SONOROS DISCRETOS DE UI (BARRAMENTO INDEPENDENTE) ----
  function playUiTone(freq, duration, type = 'sine', vol = 0.45, slideTo = null) {
    if (!settings.sfxEnabled || settings.sfxVolume <= 0.01) return;
    const c = ensureContext();
    if (!c || !sfxGain) return;
    const now = c.currentTime;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, now + duration);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(vol, now + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(g);
    g.connect(sfxGain);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  function playHover() { playUiTone(587.33, 0.055, 'sine', 0.18, 659.25); }
  function playClick() { playUiTone(523.25, 0.085, 'triangle', 0.38, 740.0); }
  function playConfirm() {
    playUiTone(587.33, 0.12, 'triangle', 0.4, 739.99);
    setTimeout(() => playUiTone(880.0, 0.18, 'sine', 0.36), 65);
  }
  function playBack() { playUiTone(440, 0.09, 'sine', 0.3, 329.63); }

  function updateSettings(newSettings) {
    settings = { ...settings, ...newSettings };
    applyVolumes(0.1);
  }

  // Respeita política de autoplay dos navegadores: inicia suavemente na primeira interação
  if (typeof window !== 'undefined') {
    const unlock = () => {
      ensureContext();
      startSoundtrack();
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('keydown', unlock, { passive: true });
    window.addEventListener('beforeunload', dispose);
  }

  return {
    updateSettings,
    setMusicMode,
    startSoundtrack,
    stopMusic,
    dispose,
    suspendForBackground,
    resumeFromBackground,
    playHover,
    playClick,
    playConfirm,
    playBack,
    getState: () => ({ isRunning, musicMode, barIdx, eighthIdx, settings: { ...settings } }),
  };
}
