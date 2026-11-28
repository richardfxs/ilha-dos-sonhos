import { WORLD_SIZE, WORLD_HALF, WORLD_POIS, REGION_LIST } from '../regions/RegionConfig.js';
import { WorldMapRenderer } from './WorldMapRenderer.js';

export class HUD {
  constructor(bus) {
    this.bus = bus;

    this.loadingScreen = document.getElementById('loading-screen');
    this.loadingBar = document.getElementById('loading-bar');
    this.loadingStatus = document.getElementById('loading-status');

    this.regionBanner = document.getElementById('region-banner');
    this.regionBannerTitle = document.getElementById('region-banner-title');
    this.regionBannerSub = document.getElementById('region-banner-sub');

    this.hudRegionName = document.getElementById('hud-region-name');
    this.hudCoords = document.getElementById('hud-coords');
    this.hudStats = document.getElementById('hud-stats');

    this.minimapCanvas = document.getElementById('minimap-canvas');
    this.minimapCtx = this.minimapCanvas.getContext('2d');
    this.minimapBody = document.getElementById('minimap-body');

    // Mapa do Mundo expansível (tecla M ou botão no cabeçalho do minimapa)
    this.worldMapOverlay = document.getElementById('world-map-overlay');
    this.worldMapCanvas = document.getElementById('world-map-canvas');
    this.worldMapCtx = this.worldMapCanvas ? this.worldMapCanvas.getContext('2d') : null;
    this.worldMapTooltip = document.getElementById('world-map-tooltip');
    this.worldMapOpen = false;
    this.mapView = { zoom: 1.0, panX: 0, panY: 0 };
    this._draggingMap = false;
    this._dragMoved = false;
    this._dragStart = { x: 0, y: 0, panX: 0, panY: 0 };
    this._hoveredPoi = null;

    this.mapRenderer = new WorldMapRenderer();

    this.sliderPitch = document.getElementById('slider-pitch');
    this.sliderZoom = document.getElementById('slider-zoom');
    this.selectQuality = document.getElementById('select-quality');
    this.regionPills = document.querySelectorAll('.region-pill');

    this._bannerTimeout = null;
    this._lastMiniX = Infinity;
    this._lastMiniZ = Infinity;
    this._lastHeading = 0;
    this._playerX = 0;
    this._playerZ = 24;
    this._bindEvents();
  }

  _bindEvents() {
    this.sliderPitch.addEventListener('input', () => {
      this.bus.emit('camera:setPitch', Number(this.sliderPitch.value));
    });
    this.sliderZoom.addEventListener('input', () => {
      this.bus.emit('camera:setDistance', Number(this.sliderZoom.value));
    });
    document.getElementById('btn-reset-cam').addEventListener('click', () => {
      this.bus.emit('camera:reset');
    });
    this.selectQuality.addEventListener('change', () => {
      this.bus.emit('quality:request', this.selectQuality.value);
    });

    document.getElementById('btn-toggle-map').addEventListener('click', () => {
      this.minimapBody.classList.toggle('collapsed');
    });

    const openWorldMapBtn = document.getElementById('btn-open-world-map');
    if (openWorldMapBtn) {
      openWorldMapBtn.addEventListener('click', () => this.toggleWorldMap());
    }
    const closeWorldMapBtn = document.getElementById('btn-close-world-map');
    if (closeWorldMapBtn) {
      closeWorldMapBtn.addEventListener('click', () => this.setWorldMapOpen(false));
    }

    const camToggleBtn = document.getElementById('btn-toggle-cam-panel');
    const camPanelBody = document.getElementById('cam-panel-body');
    if (camToggleBtn && camPanelBody) {
      camToggleBtn.addEventListener('click', () => {
        const collapsed = camPanelBody.classList.toggle('collapsed');
        camToggleBtn.textContent = collapsed ? '▴' : '▾';
      });
    }

    this.bus.on('ui:toggleMinimap', () => {
      this.toggleWorldMap();
    });

    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && this.worldMapOpen) {
        this.setWorldMapOpen(false);
      }
    });

    this.regionPills.forEach((btn) => {
      btn.addEventListener('click', () => {
        this.bus.emit('player:teleportRegion', btn.dataset.region);
        if (this.worldMapOpen) this.setWorldMapOpen(false);
      });
    });

    // Clique no minimapa local abre o Mapa do Mundo completo para navegação precisa
    this.minimapCanvas.addEventListener('click', () => {
      this.toggleWorldMap(true);
    });

    this._bindWorldMapInteractions();

    const modal = document.getElementById('credits-modal');
    document.getElementById('btn-credits').addEventListener('click', () => modal.classList.remove('hidden'));
    document.getElementById('btn-close-credits').addEventListener('click', () => modal.classList.add('hidden'));

    this.bus.on('camera:uiSync', ({ pitch, distance }) => {
      this.sliderPitch.value = pitch;
      this.sliderZoom.value = distance;
    });

    this.bus.on('region:changed', (reg) => this.showRegionBanner(reg));
    this.bus.on('engine:stats', ({ fps, calls, triangles }) => {
      this.hudStats.textContent = `FPS: ${fps} · Draws: ${calls} · Tris: ${(triangles / 1000).toFixed(1)}k`;
    });
  }

  _bindWorldMapInteractions() {
    if (!this.worldMapCanvas) return;
    const canvas = this.worldMapCanvas;

    const screenToWorld = (clientX, clientY) => {
      const rect = canvas.getBoundingClientRect();
      const sx = ((clientX - rect.left) / rect.width) * canvas.width;
      const sy = ((clientY - rect.top) / rect.height) * canvas.height;
      const drawSize = Math.min(canvas.width, canvas.height) * this.mapView.zoom;
      const ox = (canvas.width - drawSize) * 0.5 + this.mapView.panX;
      const oy = (canvas.height - drawSize) * 0.5 + this.mapView.panY;
      const wx = ((sx - ox) / drawSize) * WORLD_SIZE - WORLD_HALF;
      const wz = ((sy - oy) / drawSize) * WORLD_SIZE - WORLD_HALF;
      return { sx, sy, wx, wz };
    };

    canvas.addEventListener('wheel', (e) => {
      e.preventDefault();
      const factor = e.deltaY < 0 ? 1.18 : 0.85;
      this.mapView.zoom = Math.max(1.0, Math.min(3.2, this.mapView.zoom * factor));
      if (this.mapView.zoom <= 1.02) {
        this.mapView.panX = 0;
        this.mapView.panY = 0;
      }
      this._renderWorldMap();
    }, { passive: false });

    canvas.addEventListener('mousedown', (e) => {
      this._draggingMap = true;
      this._dragMoved = false;
      this._dragStart = { x: e.clientX, y: e.clientY, panX: this.mapView.panX, panY: this.mapView.panY };
    });

    window.addEventListener('mousemove', (e) => {
      if (!this.worldMapOpen) return;
      if (this._draggingMap) {
        const dx = e.clientX - this._dragStart.x;
        const dy = e.clientY - this._dragStart.y;
        if (Math.hypot(dx, dy) > 4) this._dragMoved = true;
        const limit = (this.mapView.zoom - 1) * canvas.width * 0.45;
        this.mapView.panX = Math.max(-limit, Math.min(limit, this._dragStart.panX + dx));
        this.mapView.panY = Math.max(-limit, Math.min(limit, this._dragStart.panY + dy));
        this._renderWorldMap();
        return;
      }

      const { wx, wz } = screenToWorld(e.clientX, e.clientY);
      const hitDist = 48 / this.mapView.zoom;
      let best = null;
      let bestD = hitDist;
      for (const poi of WORLD_POIS) {
        const d = Math.hypot(poi.x - wx, poi.z - wz);
        if (d < bestD) {
          bestD = d;
          best = poi;
        }
      }
      if (best !== this._hoveredPoi) {
        this._hoveredPoi = best;
        this._renderWorldMap();
      }
      if (this.worldMapTooltip) {
        if (best) {
          const reg = REGION_LIST.find((r) => r.id === best.region);
          this.worldMapTooltip.textContent = `${best.name} — ${reg ? reg.name : ''} (${Math.round(best.x)}, ${Math.round(best.z)}) · Clique para viajar`;
          this.worldMapTooltip.classList.remove('hidden');
        } else {
          this.worldMapTooltip.classList.add('hidden');
        }
      }
    });

    window.addEventListener('mouseup', (e) => {
      if (!this._draggingMap) return;
      this._draggingMap = false;
      if (!this._dragMoved && this.worldMapOpen && e.target === canvas) {
        const { wx, wz } = screenToWorld(e.clientX, e.clientY);
        if (Math.abs(wx) <= WORLD_HALF && Math.abs(wz) <= WORLD_HALF) {
          const tx = this._hoveredPoi ? this._hoveredPoi.x : wx;
          const tz = this._hoveredPoi ? this._hoveredPoi.z : wz;
          this.bus.emit('player:teleportWorld', { x: tx, z: tz });
          this.setWorldMapOpen(false);
        }
      }
    });
  }

  toggleWorldMap(forceState = null) {
    const next = forceState !== null ? forceState : !this.worldMapOpen;
    this.setWorldMapOpen(next);
  }

  setWorldMapOpen(open) {
    if (!this.worldMapOverlay) return;
    this.worldMapOpen = open;
    this.worldMapOverlay.classList.toggle('hidden', !open);
    if (open) {
      this._renderWorldMap();
    } else if (this.worldMapTooltip) {
      this.worldMapTooltip.classList.add('hidden');
    }
  }

  _renderWorldMap() {
    if (!this.worldMapCtx || !this.worldMapOpen) return;
    this.mapRenderer.renderFullWorldMap(
      this.worldMapCtx,
      this.worldMapCanvas.width,
      this.worldMapCanvas.height,
      this.mapView,
      this._playerX,
      this._playerZ,
      this._lastHeading,
      this._hoveredPoi
    );
  }

  setLoadingProgress(pct, text) {
    this.loadingBar.style.width = `${Math.round(pct * 100)}%`;
    this.loadingStatus.textContent = text;
  }

  hideLoading() {
    this.loadingScreen.classList.add('fade-out');
    setTimeout(() => {
      this.loadingScreen.style.display = 'none';
    }, 600);
  }

  showRegionBanner(region) {
    this.hudRegionName.textContent = region.name;
    this.regionBannerTitle.textContent = region.name;
    this.regionBannerSub.textContent = region.subtitle;
    this.regionBanner.classList.remove('hidden');

    this.regionPills.forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.region === region.id);
    });

    if (this._bannerTimeout) clearTimeout(this._bannerTimeout);
    this._bannerTimeout = setTimeout(() => {
      this.regionBanner.classList.add('hidden');
    }, 3200);
  }

  bakeMinimapBackground() {
    this.mapRenderer.bakeAtlas();
    this._lastMiniX = Infinity;
    this._lastMiniZ = Infinity;
  }

  updatePlayerTelemetry(playerPos, heading = 0) {
    this._playerX = playerPos.x;
    this._playerZ = playerPos.z;
    this.hudCoords.textContent = `X: ${playerPos.x.toFixed(1)} · Z: ${playerPos.z.toFixed(1)} · Y: ${playerPos.y.toFixed(1)}m`;

    if (!this.mapRenderer.baked) return;
    const dx = playerPos.x - this._lastMiniX;
    const dz = playerPos.z - this._lastMiniZ;
    const dh = Math.abs(heading - this._lastHeading);
    if (dx * dx + dz * dz < 0.0625 && dh < 0.04) return;
    this._lastMiniX = playerPos.x;
    this._lastMiniZ = playerPos.z;
    this._lastHeading = heading;

    this.mapRenderer.renderLocalMinimap(
      this.minimapCtx,
      this.minimapCanvas.width,
      this.minimapCanvas.height,
      playerPos.x,
      playerPos.z,
      heading
    );

    if (this.worldMapOpen) {
      this._renderWorldMap();
    }
  }
}
