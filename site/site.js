const DEFAULT_VERSION = '1.0.0';
const APK_SAME_ORIGIN_URL = './downloads/ilha-dos-sonhos.apk';
const META_SAME_ORIGIN_URL = './downloads/meta.json';

function detectDevice() {
  const ua = navigator.userAgent || '';
  if (/Android/i.test(ua)) return 'android';
  if (/iPhone|iPad|iPod/i.test(ua)) return 'ios';
  if (/Mobile|Tablet/i.test(ua)) return 'other_mobile';
  return 'desktop';
}

function formatSize(bytes) {
  const n = Number(bytes);
  if (!Number.isFinite(n) || n <= 0) return null;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(0)} KB`;
  return `${(n / (1024 * 1024)).toFixed(2).replace('.', ',')} MB`;
}

// 1. Version badges (updated dynamically if downloads/meta.json is present)
function applyVersion(ver) {
  const clean = String(ver || DEFAULT_VERSION).replace(/^v/i, '').trim();
  document.querySelectorAll('[data-app-version]').forEach((el) => {
    el.textContent = `v${clean}`;
  });
  const apkVersionEl = document.querySelector('#apkVersion');
  if (apkVersionEl) apkVersionEl.textContent = `v${clean}`;
}
applyVersion(DEFAULT_VERSION);

// 2. Sticky header scroll state + Mobile navigation drawer
const siteNav = document.querySelector('#siteNav');
const navToggle = document.querySelector('#navToggle');
const navLinks = document.querySelector('#navLinks');

if (siteNav) {
  const onScroll = () => siteNav.classList.toggle('scrolled', window.scrollY > 18);
  onScroll();
  window.addEventListener('scroll', onScroll, { passive: true });
}

if (navToggle && navLinks) {
  const closeNav = () => {
    navLinks.classList.remove('open');
    navToggle.setAttribute('aria-expanded', 'false');
  };
  navToggle.addEventListener('click', () => {
    const isOpen = navLinks.classList.toggle('open');
    navToggle.setAttribute('aria-expanded', String(isOpen));
  });
  navLinks.querySelectorAll('a').forEach((link) => link.addEventListener('click', closeNav));
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeNav();
  });
}

// 3. Primary JOGAR button (PRESERVED EXACTLY: Desktop -> ./jogar/, Android -> ./download.html, Others -> Guidance)
const btnPlay = document.querySelector('#btnPlayPrimary');
const btnPlayLabel = document.querySelector('#btnPlayLabel');
const hintEl = document.querySelector('#deviceHint');
const device = detectDevice();

if (btnPlay) {
  if (device === 'android' && btnPlayLabel) {
    btnPlayLabel.textContent = 'BAIXAR PARA ANDROID';
  }
  btnPlay.addEventListener('click', () => {
    if (device === 'desktop') {
      window.location.href = './jogar/';
    } else if (device === 'android') {
      window.location.href = './download.html';
    } else if (hintEl) {
      hintEl.textContent = 'A versão mobile oficial atual está disponível em APK para Android. No computador, você pode jogar diretamente pelo navegador!';
    }
  });
}

// 4. Interactive Island Showcase Tabs
const ISLAND_DATA = {
  jardim: {
    tag: 'ILHA INICIAL • BOAS-VINDAS',
    title: 'Ilhota Jardim',
    desc: 'O ponto de partida acolhedor do seu arquipélago, com atrações clássicas, jardins tropicais e os primeiros visitantes descobrindo o parque.',
    highlights: ['Xícaras Tropicais', 'Carrossel Encantado', 'Praça Central'],
  },
  central: {
    tag: 'TERMINAL MARÍTIMO • CONEXÃO',
    title: 'Ilha Central',
    desc: 'O grande coração logístico do arquipélago, abrigando o porto principal do navio Estrela dos Sonhos, pontes panorâmicas e comércio movimentado.',
    highlights: ['Porto Estrela dos Sonhos', 'Gastronomia', 'Conexão entre Ilhas'],
  },
  luzes: {
    tag: 'ESPETÁCULO NOTURNO • FESTIVAIS',
    title: 'Ilha das Luzes',
    desc: 'Brilha intensamente ao anoitecer com atrações iluminadas, eventos festivos e vista deslumbrante para o oceano estrelado.',
    highlights: ['Roda-Gigante Iluminada', 'Festivais Noturnos', 'Lagoa Turquesa'],
  },
  vulcanica: {
    tag: 'ADRENALINA • AVENTURA',
    title: 'Ilha Vulcânica',
    desc: 'Terreno dramático com atrações radicais de alta procura, recompensando gestores preparados com grande fluxo de visitantes.',
    highlights: ['Montanha-Russa Radical', 'Torre de Queda', 'Mirante Vulcânico'],
  },
  horizonte: {
    tag: 'EXPANSÃO FINAL • CINCO ESTRELAS',
    title: 'Ilha do Horizonte',
    desc: 'O destino definitivo para arquipélagos consolidados, combinando experiências exclusivas, visitantes VIP e paisagens paradisíacas.',
    highlights: ['Atrações Exclusivas', 'Visitantes VIP', 'Prestígio Máximo'],
  },
};

const tabButtons = document.querySelectorAll('.island-tab[data-island]');
if (tabButtons.length > 0) {
  const tagEl = document.querySelector('#islandDetailTag');
  const titleEl = document.querySelector('#islandDetailTitle');
  const descEl = document.querySelector('#islandDetailDesc');
  const listEl = document.querySelector('#islandDetailHighlights');

  tabButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const key = btn.getAttribute('data-island');
      const info = ISLAND_DATA[key];
      if (!info) return;
      tabButtons.forEach((b) => b.setAttribute('aria-selected', String(b === btn)));
      if (tagEl) tagEl.textContent = info.tag;
      if (titleEl) titleEl.textContent = info.title;
      if (descEl) descEl.textContent = info.desc;
      if (listEl) {
        listEl.innerHTML = info.highlights.map((item) => `<li>${item}</li>`).join('');
      }
    });
  });
}

// 5. Same-origin Direct APK Availability & Metadata Check (ZERO GitHub URLs)
const btnDownloadApk = document.querySelector('#btnDownloadApk');
const apkSizeEl = document.querySelector('#apkSize');
const apkStatusEl = document.querySelector('#apkStatus');

async function verifyDirectApk() {
  if (!btnDownloadApk) return;

  let version = DEFAULT_VERSION;
  let sizeBytes = 0;

  try {
    const metaRes = await fetch(META_SAME_ORIGIN_URL, { cache: 'no-cache' });
    if (metaRes.ok) {
      const meta = await metaRes.json();
      if (meta?.version) version = meta.version;
      if (meta?.sizeBytes) sizeBytes = Number(meta.sizeBytes) || 0;
    }
  } catch {}

  applyVersion(version);

  try {
    const headRes = await fetch(APK_SAME_ORIGIN_URL, { method: 'HEAD', cache: 'no-cache' });
    if (!headRes.ok) throw new Error(`HTTP ${headRes.status}`);

    const headerLen = Number(headRes.headers.get('content-length')) || 0;
    const finalSize = headerLen > 0 ? headerLen : sizeBytes;
    const formattedSize = formatSize(finalSize);

    if (apkSizeEl) apkSizeEl.textContent = formattedSize || 'Disponível';
    if (apkStatusEl) {
      apkStatusEl.classList.remove('warn');
      apkStatusEl.textContent = formattedSize
        ? `Arquivo oficial verificado (${formattedSize}) pronto para download direto.`
        : 'Arquivo oficial verificado e pronto para download direto.';
    }
    btnDownloadApk.setAttribute('href', APK_SAME_ORIGIN_URL);
    btnDownloadApk.setAttribute('download', 'ilha-dos-sonhos.apk');
    btnDownloadApk.removeAttribute('aria-disabled');
  } catch {
    btnDownloadApk.setAttribute('aria-disabled', 'true');
    btnDownloadApk.removeAttribute('href');
    if (apkSizeEl) apkSizeEl.textContent = 'Indisponível';
    if (apkStatusEl) {
      apkStatusEl.classList.add('warn');
      apkStatusEl.textContent = 'O arquivo APK está temporariamente indisponível para download. Tente novamente em alguns instantes ou jogue pelo navegador no computador.';
    }
  }
}
verifyDirectApk();

// 6. Scroll Reveal Animations (with prefers-reduced-motion respect)
const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const revealEls = document.querySelectorAll('[data-reveal]');

if (revealEls.length > 0) {
  if (prefersReducedMotion || !('IntersectionObserver' in window)) {
    revealEls.forEach((el) => el.classList.add('is-visible'));
  } else {
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.14 });
    revealEls.forEach((el) => observer.observe(el));
  }
}

// 7. Subtle Hero Parallax & Lightweight Ambient Light Particles (disabled on reduced motion)
const heroImg = document.querySelector('#heroParallaxImg');
if (heroImg && !prefersReducedMotion && device === 'desktop') {
  let ticking = false;
  window.addEventListener('scroll', () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => {
      const y = Math.min(window.scrollY, 640);
      heroImg.style.transform = `translate3d(0, ${y * 0.14}px, 0) scale(1.04)`;
      ticking = false;
    });
  }, { passive: true });
}

const canvas = document.querySelector('#ambientParticles');
if (canvas && !prefersReducedMotion) {
  const ctx = canvas.getContext('2d');
  if (ctx) {
    let w = 0;
    let h = 0;
    const count = device === 'desktop' ? 24 : 10;
    const particles = [];

    const resize = () => {
      w = canvas.width = window.innerWidth;
      h = canvas.height = window.innerHeight;
    };
    resize();
    window.addEventListener('resize', resize, { passive: true });

    for (let i = 0; i < count; i++) {
      particles.push({
        x: Math.random() * w,
        y: Math.random() * h,
        r: 1.1 + Math.random() * 2.1,
        vx: (Math.random() - 0.5) * 0.18,
        vy: -0.12 - Math.random() * 0.24,
        alpha: 0.22 + Math.random() * 0.45,
        gold: i % 3 === 0,
      });
    }

    let rafId = 0;
    const draw = () => {
      if (document.hidden) {
        rafId = requestAnimationFrame(draw);
        return;
      }
      ctx.clearRect(0, 0, w, h);
      for (const p of particles) {
        p.x += p.vx;
        p.y += p.vy;
        if (p.y < -10) { p.y = h + 10; p.x = Math.random() * w; }
        if (p.x < -10) p.x = w + 10;
        if (p.x > w + 10) p.x = -10;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = p.gold ? `rgba(255, 209, 102, ${p.alpha})` : `rgba(77, 224, 216, ${p.alpha})`;
        ctx.fill();
      }
      rafId = requestAnimationFrame(draw);
    };
    rafId = requestAnimationFrame(draw);
  }
}
