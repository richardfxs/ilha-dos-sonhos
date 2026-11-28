import * as THREE from 'three';
import { TransformControls } from 'three/examples/jsm/controls/TransformControls.js';
import { getTerrainHeight, getBaseTerrainHeight, getWalkableHeight } from '../world/TerrainHeight.js';
import { terrainEditLayer, TERRAIN_MATERIAL_CHANNELS } from '../world/TerrainEditLayer.js';
import { REGIONS, getDominantRegion } from '../regions/RegionConfig.js';
import { editorAssetRegistry } from './EditorAssetCatalog.js';
import { ASSET_CATALOG } from '../assets/AssetCatalog.js';
import { EditorAssetLoader } from './EditorAssetLoader.js';
import { EditorCameraController } from './EditorCameraController.js';
import { EditorHistory } from './EditorHistory.js';
import { EditorToolRegistry } from './EditorToolRegistry.js';
import {
  createEmptyWorldData,
  generatePlacementId,
  normalizePlacementRecord,
  validateWorldData,
  saveWorldDataToStorage,
  loadWorldDataFromStorage
} from './WorldDataSchema.js';
import { EditorUI } from './EditorUI.js';

const DEG2RAD = Math.PI / 180;
const RAD2DEG = 180 / Math.PI;
const STREAM_CELL_SIZE = 80;
const STREAM_LOAD_RADIUS = 235;
const STREAM_UNLOAD_RADIUS = 320;

const TERRAIN_TOOLS = new Set([
  'sculpt_raise',
  'sculpt_lower',
  'sculpt_smooth',
  'sculpt_flatten',
  'terrain_paint'
]);

const TOOL_BRUSH_COLORS = {
  sculpt_raise: 0xf59e0b,
  sculpt_lower: 0xef4444,
  sculpt_smooth: 0x38bdf8,
  sculpt_flatten: 0x10b981,
  terrain_paint: 0xc084fc
};

/**
 * Editor de Mundo 3D Integrado para Ilha dos Sonhos.
 *
 * - Seleção confiável (editáveis autorados vs objetos protegidos de gameplay vs mundo base).
 * - Exclusão confiável (Delete, Backspace, barra superior, inspetor e outliner) com Undo/Redo completo.
 * - Transformação (mover/girar/escalar), duplicar, visibilidade e colisão sincronizada no NavGrid.
 * - Escultura de terreno (elevar, rebaixar, suavizar, nivelar) e pintura PBR com prévia 3D no relevo.
 * - Streaming por proximidade (células 80×80m) dos objetos autorados do mundo aberto sem carregar tudo de uma vez.
 * - Persistência automática isolada do save do personagem ('ilha_dos_sonhos_world_editor_v1').
 */
export class WorldEditor {
  constructor(deps) {
    this.engine = deps.engine;
    this.bus = deps.bus;
    this.input = deps.input;
    this.assets = deps.assets;
    this.terrainBuilder = deps.terrainBuilder;
    this.vegetation = deps.vegetation;
    this.worldExpansion = deps.worldExpansion;
    this.streamer = deps.streamer;
    this.navGrid = deps.navGrid;
    this.lighting = deps.lighting;
    this.atmosphere = deps.atmosphere;
    this.lightPool = deps.lightPool;
    this.water = deps.water;
    this.player = deps.player;
    this.npcSystem = deps.npcSystem || null;
    this.combat = deps.combat || null;
    this.eldoriaGroup = deps.eldoriaGroup;
    this.outerData = deps.outerData;

    this.isActive = false;
    this._initialized = false;
    this.activeTool = 'select'; // 'select'|'move'|'rotate'|'scale'|'place'|'sculpt_raise'|'sculpt_lower'|'sculpt_smooth'|'sculpt_flatten'|'terrain_paint'
    this.gridVisible = true;
    this.snapEnabled = false;
    this.gridStep = 1.0;
    this.rotationSnapDeg = 15;

    // Configuração do pincel de terreno (escultura e pintura)
    this.brushRadius = 10.0;
    this.brushStrength = 0.55;
    this.paintMaterialChannel = 0;
    this.paintEraseMode = false;

    // Estado de traço ativo de terreno (para Undo/Redo atômico por pincelada)
    this._isTerrainBrushing = false;
    this._brushStrokeMode = null;
    this._brushFlattenY = null;
    this._brushBeforeMap = null;
    this._brushDirtyBounds = null;
    this._lastBrushPoint = new THREE.Vector3();
    this._hasBrushCursor = false;

    // Grupo persistente na cena para objetos autorados (visível e transmitido por streaming no jogo e no editor)
    this.authoredRoot = new THREE.Group();
    this.authoredRoot.name = 'WorldEditor_AuthoredPlacements';
    this.engine.scene.add(this.authoredRoot);

    // Registros de objetos autorados: id -> { data, object3D: THREE.Object3D|null, cellKey: string, loading: boolean }
    this.placements = new Map();
    this._cellIndex = new Map(); // "cx,cz" -> Set<id>
    this._loadedIds = new Set();
    this._lastStreamFocus = new THREE.Vector3(Infinity, 0, Infinity);
    this.worldDataMeta = createEmptyWorldData();

    // Seleção atual: { type: 'authored' | 'protected' | 'existing', id, object3D, data?, name?, reason? }
    this.selection = null;
    this.selectedAssetId = null;
    this._placingAssetId = null;
    this._ghostMesh = null;
    this._draggingAssetId = null;

    this.assetLoader = new EditorAssetLoader(this.engine.renderer, this.assets);
    this.history = new EditorHistory(100);
    this.toolRegistry = new EditorToolRegistry();
    this._registerCoreTools();

    // Subsistemas exclusivos do modo editor
    this.editorHelpersGroup = null;
    this.cameraCtrl = null;
    this.gridHelper = null;
    this._selectionBoxAuthored = null;
    this._selectionBoxExisting = null;
    this._selectionBoxProtected = null;
    this.transformControls = null;
    this._tcHelper = null;
    this._brushPreview = null;
    this.ui = null;

    this._tcDragStartSnapshot = null;
    this._isGizmoDragging = false;
    this._gizmoPointerDown = false;

    // Auto-save debounced
    this._autoSaveTimer = null;
    this._isDirty = false;

    // Raycaster & ponteiro
    this._raycaster = new THREE.Raycaster();
    this._pointerNDC = new THREE.Vector2();
    this._cursorWorld = new THREE.Vector3();
    this._pointerDownPos = null;
    this._savedFogDensity = null;
    this._hiddenGameUI = [];

    this._onPointerDown = this._onPointerDown.bind(this);
    this._onPointerMove = this._onPointerMove.bind(this);
    this._onPointerUp = this._onPointerUp.bind(this);
    this._onKeyDown = this._onKeyDown.bind(this);
    this._onDragOver = this._onDragOver.bind(this);
    this._onDrop = this._onDrop.bind(this);
    this._onDragLeave = this._onDragLeave.bind(this);
    this._onBeforeUnload = this._onBeforeUnload.bind(this);

    window.addEventListener('beforeunload', this._onBeforeUnload);
  }

  _ensureInitialized() {
    if (this._initialized) return;
    this._initialized = true;

    this.editorHelpersGroup = new THREE.Group();
    this.editorHelpersGroup.name = 'WorldEditor_Helpers';
    this.editorHelpersGroup.visible = false;
    this.engine.scene.add(this.editorHelpersGroup);

    this.cameraCtrl = new EditorCameraController(this.engine.camera, this.engine.canvas);

    // Grade de referência no plano do terreno
    this.gridHelper = new THREE.GridHelper(120, 60, 0x38bdf8, 0x2a3548);
    this.gridHelper.material.transparent = true;
    this.gridHelper.material.opacity = 0.36;
    this.gridHelper.position.y = 6.02;
    this.editorHelpersGroup.add(this.gridHelper);

    // Contornos de seleção (Autorado = âmbar, Mundo Base = ciano, Protegido = vermelho-violeta)
    this._selectionBoxAuthored = new THREE.BoxHelper(new THREE.Object3D(), 0xf59e0b);
    this._selectionBoxAuthored.visible = false;
    this._selectionBoxExisting = new THREE.BoxHelper(new THREE.Object3D(), 0x38bdf8);
    this._selectionBoxExisting.visible = false;
    this._selectionBoxProtected = new THREE.BoxHelper(new THREE.Object3D(), 0xf43f5e);
    this._selectionBoxProtected.visible = false;
    this.editorHelpersGroup.add(
      this._selectionBoxAuthored,
      this._selectionBoxExisting,
      this._selectionBoxProtected
    );

    // Prévia 3D do pincel de terreno (anel externo + anel interno + pino central moldados ao relevo)
    this._brushPreview = this._createBrushPreview();
    this._brushPreview.group.visible = false;
    this.editorHelpersGroup.add(this._brushPreview.group);

    // TransformControls (gizmo 3D)
    this.transformControls = new TransformControls(this.engine.camera, this.engine.canvas);
    this.transformControls.setSize(0.85);
    this.transformControls.enabled = false;
    this._tcHelper = typeof this.transformControls.getHelper === 'function'
      ? this.transformControls.getHelper()
      : this.transformControls;
    this._tcHelper.visible = false;
    this.editorHelpersGroup.add(this._tcHelper);

    this._bindTransformControls();

    this.ui = new EditorUI(this);
    this.history.onChange((state) => this.ui?.updateHistoryButtons(state));
  }

  _createBrushPreview() {
    const group = new THREE.Group();
    group.name = 'TerrainBrushPreview';
    const outerSegs = 48;
    const innerSegs = 32;

    const outerGeo = new THREE.BufferGeometry();
    outerGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array((outerSegs + 1) * 3), 3));
    const outerMat = new THREE.LineBasicMaterial({
      color: 0xf59e0b,
      transparent: true,
      opacity: 0.95,
      depthTest: false
    });
    const outerLine = new THREE.Line(outerGeo, outerMat);
    outerLine.renderOrder = 999;

    const innerGeo = new THREE.BufferGeometry();
    innerGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array((innerSegs + 1) * 3), 3));
    const innerMat = new THREE.LineBasicMaterial({
      color: 0xfef3c7,
      transparent: true,
      opacity: 0.55,
      depthTest: false
    });
    const innerLine = new THREE.Line(innerGeo, innerMat);
    innerLine.renderOrder = 999;

    const fillGeo = new THREE.CircleGeometry(1, 32);
    fillGeo.rotateX(-Math.PI / 2);
    const fillMat = new THREE.MeshBasicMaterial({
      color: 0xf59e0b,
      transparent: true,
      opacity: 0.14,
      depthWrite: false,
      depthTest: false,
      side: THREE.DoubleSide
    });
    const fillDisc = new THREE.Mesh(fillGeo, fillMat);
    fillDisc.renderOrder = 998;

    const pinGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0, 2.2, 0)
    ]);
    const pinMat = new THREE.LineBasicMaterial({ color: 0xffffff, depthTest: false });
    const pinLine = new THREE.Line(pinGeo, pinMat);
    pinLine.renderOrder = 999;

    group.add(fillDisc, outerLine, innerLine, pinLine);
    return { group, outerLine, innerLine, fillDisc, pinLine, outerSegs, innerSegs, outerMat, fillMat };
  }

  _updateBrushPreviewVisual(worldPos) {
    if (!this._brushPreview || !this.isTerrainToolActive()) {
      if (this._brushPreview) this._brushPreview.group.visible = false;
      return;
    }
    if (!worldPos) {
      this._brushPreview.group.visible = false;
      return;
    }

    const bp = this._brushPreview;
    bp.group.visible = true;

    let colorHex = TOOL_BRUSH_COLORS[this.activeTool] || 0xf59e0b;
    if (this.activeTool === 'terrain_paint') {
      if (this.paintEraseMode) {
        colorHex = 0x94a3b8;
      } else {
        const ch = TERRAIN_MATERIAL_CHANNELS[this.paintMaterialChannel];
        if (ch) colorHex = new THREE.Color(ch.color).getHex();
      }
    }
    bp.outerMat.color.setHex(colorHex);
    bp.fillMat.color.setHex(colorHex);

    const cx = worldPos.x;
    const cz = worldPos.z;
    const r = this.brushRadius;
    const cy = getTerrainHeight(cx, cz);

    const updateRing = (line, segs, radius) => {
      const pos = line.geometry.attributes.position;
      for (let i = 0; i <= segs; i++) {
        const ang = (i / segs) * Math.PI * 2;
        const px = cx + Math.cos(ang) * radius;
        const pz = cz + Math.sin(ang) * radius;
        const py = getTerrainHeight(px, pz) + 0.16;
        pos.setXYZ(i, px, py, pz);
      }
      pos.needsUpdate = true;
      line.geometry.computeBoundingSphere();
    };

    updateRing(bp.outerLine, bp.outerSegs, r);
    updateRing(bp.innerLine, bp.innerSegs, r * 0.5);

    bp.fillDisc.position.set(cx, cy + 0.12, cz);
    bp.fillDisc.scale.set(r, 1, r);

    bp.pinLine.position.set(cx, cy + 0.12, cz);
  }

  _registerCoreTools() {
    this.toolRegistry.register({ id: 'select', label: 'Selecionar', shortcut: 'Q' });
    this.toolRegistry.register({ id: 'move', label: 'Mover', shortcut: 'W' });
    this.toolRegistry.register({ id: 'rotate', label: 'Girar', shortcut: 'E' });
    this.toolRegistry.register({ id: 'scale', label: 'Escalar', shortcut: 'R' });
    this.toolRegistry.register({ id: 'place', label: 'Posicionar', shortcut: 'P' });
    this.toolRegistry.register({ id: 'sculpt_raise', label: 'Elevar Terreno', shortcut: '1' });
    this.toolRegistry.register({ id: 'sculpt_lower', label: 'Rebaixar Terreno', shortcut: '2' });
    this.toolRegistry.register({ id: 'sculpt_smooth', label: 'Suavizar Terreno', shortcut: '3' });
    this.toolRegistry.register({ id: 'sculpt_flatten', label: 'Nivelar Terreno', shortcut: '4' });
    this.toolRegistry.register({ id: 'terrain_paint', label: 'Pintar Materiais', shortcut: '5' });
  }

  isTerrainToolActive() {
    return TERRAIN_TOOLS.has(this.activeTool);
  }

  _bindTransformControls() {
    this.transformControls.addEventListener('dragging-changed', (e) => {
      this._isGizmoDragging = Boolean(e.value);
      if (this.selection?.type !== 'authored') return;

      if (e.value) {
        this._tcDragStartSnapshot = this._captureTransform(this.selection.object3D);
      } else if (this._tcDragStartSnapshot) {
        const rec = this.placements.get(this.selection.id);
        if (rec && rec.object3D) {
          const before = this._tcDragStartSnapshot;
          const after = this._captureTransform(rec.object3D);
          if (!this._transformsEqual(before, after)) {
            this._syncRecordFromObject(rec);
            this._updatePlacementCell(rec);
            this._syncPlacementCollision(rec.data);
            this._scheduleAutoSave();
            this.history.push({
              label: `Transformar ${rec.data.name}`,
              undo: () => this._applyTransformToPlacement(rec.data.id, before),
              redo: () => this._applyTransformToPlacement(rec.data.id, after)
            });
          }
        }
        this._tcDragStartSnapshot = null;
      }
    });

    this.transformControls.addEventListener('objectChange', () => {
      if (this.selection?.type === 'authored') {
        const rec = this.placements.get(this.selection.id);
        if (rec && rec.object3D) {
          this._syncRecordFromObject(rec);
          this._updateSelectionBox();
          this.ui?.syncInspectorFromSelection();
        }
      }
    });
  }

  // =========================================================================
  // ENTRADA / SAÍDA DO MODO EDITOR (NÃO-DESTRUTIVO)
  // =========================================================================
  enter() {
    if (this.isActive) return;
    this._ensureInitialized();
    this.isActive = true;

    if (this.input) this.input.enabled = false;
    this._hideGameplayHUD();

    if (this.engine.scene.fog && 'density' in this.engine.scene.fog) {
      this._savedFogDensity = this.engine.scene.fog.density;
      this.engine.scene.fog.density = Math.min(this.engine.scene.fog.density, 0.0022);
    }

    const focus = this.player?.position
      ? { x: this.player.position.x, y: this.player.position.y, z: this.player.position.z }
      : { x: 0, y: 6, z: 15 };
    this.cameraCtrl.activate(focus);

    this.editorHelpersGroup.visible = true;
    this.gridHelper.visible = this.gridVisible;
    this._updateGridPosition();
    this.transformControls.enabled = true;

    this._bindViewportEvents();
    this.updateStreaming(focus, true);
    this.ui.show();
    this.ui.refreshOutliner();
    this.ui.syncInspectorFromSelection();
    this.ui.updateToolbarState();
    this.ui.setStatus('Modo Editor de Mundo ativo — edite objetos (Q/W/E/R, Del) ou esculpa terreno (1-5).');
  }

  exit() {
    if (!this.isActive) return;
    this._finishTerrainStroke();
    this.flushAutoSave();
    this.isActive = false;

    this.cancelPlacementMode(false);
    this.clearSelection();
    this._unbindViewportEvents();

    this.transformControls.detach();
    this.transformControls.enabled = false;
    this._tcHelper.visible = false;
    if (this._brushPreview) this._brushPreview.group.visible = false;
    this.editorHelpersGroup.visible = false;

    this.cameraCtrl.deactivate();

    if (this._savedFogDensity !== null && this.engine.scene.fog && 'density' in this.engine.scene.fog) {
      this.engine.scene.fog.density = this._savedFogDensity;
      this._savedFogDensity = null;
    }

    // Reajusta altura do jogador e streaming local ao voltar ao jogo
    if (this.player?.position) {
      this.player.position.y = getWalkableHeight(this.player.position.x, this.player.position.z);
      this.terrainBuilder?.updateAround(this.player.position, true, null, 1);
      this.vegetation?.updateAround(this.player.position, true, null, 1);
      this.worldExpansion?.updateAround(this.player.position, true);
      this.updateStreaming(this.player.position, true);
      this.streamer?.updateImmediate(this.player.position);
    }

    this.ui.hide();
    this._restoreGameplayHUD();

    if (this.input) this.input.enabled = true;
  }

  toggle() {
    if (this.isActive) this.exit();
    else this.enter();
  }

  _hideGameplayHUD() {
    this._hiddenGameUI = [];
    const root = document.getElementById('game-root');
    if (!root) return;
    for (const child of root.children) {
      if (child.id === 'game-canvas' || child.id === 'world-editor-ui') continue;
      if (child.style.display !== 'none') {
        this._hiddenGameUI.push({ el: child, prevDisplay: child.style.display });
        child.style.display = 'none';
      }
    }
    const extraSelectors = [
      '#premium-hud',
      '#skill-bar-ui',
      '#inventory-overlay',
      '#talent-tree-overlay',
      '#combat-feedback-layer',
      '#hero-preview-toggle',
      '#hero-preview-ui'
    ];
    for (const sel of extraSelectors) {
      const el = document.querySelector(sel);
      if (el && el.style.display !== 'none') {
        this._hiddenGameUI.push({ el, prevDisplay: el.style.display });
        el.style.display = 'none';
      }
    }
  }

  _restoreGameplayHUD() {
    for (const item of this._hiddenGameUI) {
      item.el.style.display = item.prevDisplay;
    }
    this._hiddenGameUI = [];
  }

  // =========================================================================
  // LOOP POR FRAME NO MODO EDITOR & STREAMING DE OBJETOS AUTORADOS
  // =========================================================================
  update(dt, elapsed) {
    if (!this.isActive) return;

    this.cameraCtrl.update(dt);
    const focus = this.cameraCtrl.target;

    this.lighting?.update(focus);
    this.atmosphere?.update(dt, elapsed, focus);
    this.lightPool?.update(elapsed, focus, dt);
    this.water?.update(dt, elapsed, this.engine.scene.fog);
    this.assets?.updateAnimations(dt);

    const didTerrain = this.terrainBuilder?.updateAround(focus, false);
    if (!didTerrain) {
      this.vegetation?.updateAround(focus, false);
    }
    this.worldExpansion?.updateAround(focus);
    this.updateStreaming(focus, false);
    this.streamer?.update(focus);

    // Pincel contínuo de escultura / pintura enquanto botão esquerdo está pressionado
    if (this._isTerrainBrushing && this._hasBrushCursor && this.isTerrainToolActive()) {
      this._applyTerrainBrushStep(this._lastBrushPoint, dt);
      this._updateBrushPreviewVisual(this._lastBrushPoint);
    }

    this._updateGridPosition();
    this._updateSelectionBox();

    this.assetLoader.processThumbnailQueue();
    this.assetLoader.renderPreviewIfNeeded(dt, !this.ui.isDraggingPreview);
  }

  _cellCoords(x, z) {
    return `${Math.floor(x / STREAM_CELL_SIZE)},${Math.floor(z / STREAM_CELL_SIZE)}`;
  }

  _indexPlacementCell(id, cellKey) {
    let set = this._cellIndex.get(cellKey);
    if (!set) {
      set = new Set();
      this._cellIndex.set(cellKey, set);
    }
    set.add(id);
  }

  _unindexPlacementCell(id, cellKey) {
    if (!cellKey) return;
    const set = this._cellIndex.get(cellKey);
    if (!set) return;
    set.delete(id);
    if (set.size === 0) this._cellIndex.delete(cellKey);
  }

  _updatePlacementCell(rec) {
    const nextKey = this._cellCoords(rec.data.position[0], rec.data.position[2]);
    if (nextKey !== rec.cellKey) {
      this._unindexPlacementCell(rec.data.id, rec.cellKey);
      rec.cellKey = nextKey;
      this._indexPlacementCell(rec.data.id, nextKey);
    }
  }

  /**
   * Transmite sob demanda os modelos 3D dos objetos autorados em torno de focusPos
   * (usado tanto no gameplay quanto no modo editor — nunca carrega o mundo inteiro de uma vez).
   */
  updateStreaming(focusPos, immediate = false) {
    if (!focusPos || this.placements.size === 0) return;

    const fx = focusPos.x;
    const fz = focusPos.z;
    const loadRSq = STREAM_LOAD_RADIUS * STREAM_LOAD_RADIUS;
    const unloadRSq = STREAM_UNLOAD_RADIUS * STREAM_UNLOAD_RADIUS;

    const cellRad = Math.ceil(STREAM_LOAD_RADIUS / STREAM_CELL_SIZE);
    const centerCX = Math.floor(fx / STREAM_CELL_SIZE);
    const centerCZ = Math.floor(fz / STREAM_CELL_SIZE);

    let budget = immediate ? 60 : 5;
    for (let dz = -cellRad; dz <= cellRad && budget > 0; dz++) {
      for (let dx = -cellRad; dx <= cellRad && budget > 0; dx++) {
        const ids = this._cellIndex.get(`${centerCX + dx},${centerCZ + dz}`);
        if (!ids) continue;
        for (const id of ids) {
          if (budget <= 0) break;
          const rec = this.placements.get(id);
          if (!rec || rec.object3D || rec.loading) continue;
          const px = rec.data.position[0];
          const pz = rec.data.position[2];
          const dSq = (px - fx) * (px - fx) + (pz - fz) * (pz - fz);
          if (dSq <= loadRSq) {
            this._streamLoadPlacement(rec);
            budget--;
          }
        }
      }
    }

    // Descarrega malhas distantes mantendo seus dados intactos em this.placements
    for (const id of Array.from(this._loadedIds)) {
      if (this.selection?.type === 'authored' && this.selection.id === id) continue;
      const rec = this.placements.get(id);
      if (!rec || !rec.object3D) {
        this._loadedIds.delete(id);
        continue;
      }
      const px = rec.data.position[0];
      const pz = rec.data.position[2];
      const dSq = (px - fx) * (px - fx) + (pz - fz) * (pz - fz);
      if (dSq > unloadRSq) {
        this.authoredRoot.remove(rec.object3D);
        rec.object3D = null;
        this._loadedIds.delete(id);
      }
    }

    this._lastStreamFocus.set(fx, 0, fz);
    if (this.isActive && this.ui?.outlinerNearbyOnly) {
      if (!this._lastOutlinerFocus || Math.hypot(fx - this._lastOutlinerFocus.x, fz - this._lastOutlinerFocus.z) > 45) {
        this._lastOutlinerFocus = { x: fx, z: fz };
        this.ui.refreshOutliner();
      }
    }
  }

  async _streamLoadPlacement(rec) {
    if (rec.loading || rec.object3D) return null;
    rec.loading = true;
    try {
      const inst = await this.assetLoader.createInstance(rec.data.assetId);
      // Garante que o registro não foi excluído enquanto o GLB carregava
      if (!this.placements.has(rec.data.id) || rec.object3D) {
        return rec.object3D;
      }
      this._attachInstanceToRecord(rec, inst);
      return inst;
    } catch (err) {
      console.warn(`[WorldEditor] Falha ao carregar objeto autorado (${rec.data.assetId}):`, err);
      return null;
    } finally {
      rec.loading = false;
    }
  }

  async _ensurePlacementLoaded(id) {
    const rec = this.placements.get(id);
    if (!rec) return null;
    if (rec.object3D) return rec.object3D;
    return this._streamLoadPlacement(rec);
  }

  _attachInstanceToRecord(rec, inst) {
    const data = rec.data;
    inst.name = `authored_${data.id}`;
    inst.userData.editorPlacementId = data.id;
    inst.userData.editorSource = 'authored';
    inst.userData.assetId = data.assetId;

    const fp = inst.userData.footprint;
    let footprintUpdated = false;
    if (fp && (!data.collision.halfW || data.collision.halfW === 1.5)) {
      data.collision.halfW = Math.max(0.4, fp.halfW - 0.22);
      data.collision.halfD = Math.max(0.4, fp.halfD - 0.22);
      footprintUpdated = true;
    }

    inst.position.set(data.position[0], data.position[1], data.position[2]);
    inst.rotation.set(data.rotation[0], data.rotation[1], data.rotation[2]);
    inst.scale.set(data.scale[0], data.scale[1], data.scale[2]);
    inst.visible = data.visible !== false;

    this._applyMaterialOverrides(inst, data.materialOverrides);
    this.authoredRoot.add(inst);
    rec.object3D = inst;
    this._loadedIds.add(data.id);

    if (footprintUpdated) {
      this._syncPlacementCollision(data);
    }
  }

  _updateGridPosition() {
    if (!this.gridVisible) return;
    const step = Math.max(1, this.gridStep);
    const gx = Math.round(this.cameraCtrl.target.x / step) * step;
    const gz = Math.round(this.cameraCtrl.target.z / step) * step;
    const gy = getTerrainHeight(gx, gz) + 0.06;
    this.gridHelper.position.set(gx, gy, gz);
  }

  // =========================================================================
  // FERRAMENTAS E CONFIGURAÇÕES DO VIEWPORT
  // =========================================================================
  setTool(toolId) {
    this._finishTerrainStroke();
    if (toolId !== 'place') {
      this.cancelPlacementMode(false);
    }
    this.activeTool = toolId;

    if (this.isTerrainToolActive()) {
      this.transformControls?.detach();
      if (this._tcHelper) this._tcHelper.visible = false;
      if (this._hasBrushCursor) this._updateBrushPreviewVisual(this._lastBrushPoint);
    } else {
      if (this._brushPreview) this._brushPreview.group.visible = false;
      if (toolId === 'move' || toolId === 'rotate' || toolId === 'scale') {
        const modeMap = { move: 'translate', rotate: 'rotate', scale: 'scale' };
        this.transformControls.setMode(modeMap[toolId]);
        this._applySnapToTransformControls();
        if (this.selection?.type === 'authored' && this.selection.object3D) {
          this.transformControls.attach(this.selection.object3D);
          this._tcHelper.visible = true;
        }
      } else {
        this.transformControls?.detach();
        if (this._tcHelper) this._tcHelper.visible = false;
      }
    }

    this.ui?.updateToolbarState();
    this.ui?.syncTerrainToolUI();

    const labels = {
      select: 'Ferramenta: Selecionar (Q)',
      move: 'Ferramenta: Mover (W)',
      rotate: 'Ferramenta: Girar (E)',
      scale: 'Ferramenta: Escalar (R)',
      sculpt_raise: 'Terreno: Elevar (1) — clique e arraste no terreno. [ / ] ajusta tamanho.',
      sculpt_lower: 'Terreno: Rebaixar (2) — clique e arraste no terreno. [ / ] ajusta tamanho.',
      sculpt_smooth: 'Terreno: Suavizar (3) — suaviza picos e transições bruscas.',
      sculpt_flatten: 'Terreno: Nivelar (4) — nivela à altura do ponto inicial do clique.',
      terrain_paint: 'Terreno: Pintar Materiais (5) — escolha o material PBR e pinte no terreno.'
    };
    if (labels[toolId]) this.ui?.setStatus(labels[toolId]);
  }

  setBrushRadius(radius) {
    const val = Number(radius);
    if (!Number.isFinite(val)) return;
    this.brushRadius = THREE.MathUtils.clamp(val, 2, 36);
    if (this._hasBrushCursor && this.isTerrainToolActive()) {
      this._updateBrushPreviewVisual(this._lastBrushPoint);
    }
    this.ui?.syncTerrainToolUI();
  }

  setBrushStrength(strength) {
    const val = Number(strength);
    if (!Number.isFinite(val)) return;
    this.brushStrength = THREE.MathUtils.clamp(val, 0.05, 1.0);
    this.ui?.syncTerrainToolUI();
  }

  setPaintMaterialChannel(channelIdx) {
    this.paintMaterialChannel = Math.max(0, Math.min(7, Number(channelIdx) | 0));
    this.paintEraseMode = false;
    if (this._hasBrushCursor && this.isTerrainToolActive()) {
      this._updateBrushPreviewVisual(this._lastBrushPoint);
    }
    this.ui?.syncTerrainToolUI();
  }

  setPaintEraseMode(flag) {
    this.paintEraseMode = Boolean(flag);
    if (this._hasBrushCursor && this.isTerrainToolActive()) {
      this._updateBrushPreviewVisual(this._lastBrushPoint);
    }
    this.ui?.syncTerrainToolUI();
  }

  clearAllTerrainEdits() {
    if (!terrainEditLayer.hasHeightEdits() && !terrainEditLayer.hasMaterialEdits()) {
      this.ui?.setStatus('Nenhuma edição de terreno para limpar.');
      return;
    }
    const beforeEdits = terrainEditLayer.exportEdits();
    terrainEditLayer.clear();
    this.terrainBuilder?.refreshAllLoaded();
    this.navGrid?.invalidateAll();
    this._scheduleAutoSave();

    this.history.push({
      label: 'Limpar edições de terreno',
      undo: () => {
        terrainEditLayer.importEdits(beforeEdits);
        this.terrainBuilder?.refreshAllLoaded();
        this.navGrid?.invalidateAll();
        this._scheduleAutoSave();
      },
      redo: () => {
        terrainEditLayer.clear();
        this.terrainBuilder?.refreshAllLoaded();
        this.navGrid?.invalidateAll();
        this._scheduleAutoSave();
      }
    });
    this.ui?.setStatus('Todas as edições de escultura e pintura de terreno foram limpas.');
  }

  setGridVisible(flag) {
    this.gridVisible = Boolean(flag);
    this.gridHelper.visible = this.gridVisible;
    this.ui.updateToolbarState();
  }

  setSnapEnabled(flag) {
    this.snapEnabled = Boolean(flag);
    this._applySnapToTransformControls();
    this.ui.updateToolbarState();
  }

  setGridStep(step) {
    const val = Number(step);
    if (!Number.isFinite(val) || val <= 0) return;
    this.gridStep = val;
    this._applySnapToTransformControls();
    this.ui.updateToolbarState();
  }

  _applySnapToTransformControls() {
    this.transformControls.setTranslationSnap(this.snapEnabled ? this.gridStep : null);
    this.transformControls.setRotationSnap(this.snapEnabled ? this.rotationSnapDeg * DEG2RAD : null);
    this.transformControls.setScaleSnap(this.snapEnabled ? 0.1 : null);
  }

  toggleCameraMode() {
    const mode = this.cameraCtrl.toggleMode();
    this.ui.updateToolbarState();
    this.ui.setStatus(mode === 'topdown' ? 'Câmera: Modo Topo (Planta)' : 'Câmera: Modo Órbita 3D');
  }

  teleportCameraToRegion(regionKey) {
    const reg = REGIONS[regionKey];
    if (!reg) return;
    const pt = reg.spawn || reg.center || { x: 0, z: 15 };
    const y = getTerrainHeight(pt.x, pt.z);
    const target = { x: pt.x, y, z: pt.z };
    this.cameraCtrl.focusOn(target, 52);
    this.terrainBuilder?.updateAround(target, true, null, 1);
    this.vegetation?.updateAround(target, true, null, 1);
    this.worldExpansion?.updateAround(target, true);
    this.updateStreaming(target, true);
    this.streamer?.updateImmediate(target);
    this.ui?.refreshOutliner();
    this.ui?.setStatus(`Câmera movida para ${reg.name}`);
  }

  async focusSelected() {
    if (!this.selection) return;
    if (this.selection.type === 'authored' && !this.selection.object3D) {
      const rec = this.placements.get(this.selection.id);
      if (rec) {
        this.cameraCtrl.focusOn(
          { x: rec.data.position[0], y: rec.data.position[1], z: rec.data.position[2] },
          24
        );
        await this._ensurePlacementLoaded(rec.data.id);
        this.selectAuthored(rec.data.id);
        return;
      }
    }
    if (!this.selection?.object3D) return;
    const box = new THREE.Box3().setFromObject(this.selection.object3D);
    if (box.isEmpty()) {
      this.cameraCtrl.focusOn(this.selection.object3D.position, 18);
      return;
    }
    const center = new THREE.Vector3();
    const sphere = new THREE.Sphere();
    box.getCenter(center);
    box.getBoundingSphere(sphere);
    this.cameraCtrl.focusOn(center, Math.max(10, sphere.radius * 3.2));
  }

  // =========================================================================
  // ESCULTURA E PINTURA DE TERRENO (TRAÇOS COM UNDO/REDO E SYNC DE NAVGRID)
  // =========================================================================
  _startTerrainStroke(worldPos) {
    if (!worldPos || !this.isTerrainToolActive()) return;
    this._isTerrainBrushing = true;
    this._brushStrokeMode = this.activeTool;
    this._brushFlattenY = getTerrainHeight(worldPos.x, worldPos.z);
    this._brushBeforeMap = new Map();
    this._brushDirtyBounds = null;
    this._lastBrushPoint.copy(worldPos);
    this._hasBrushCursor = true;

    // Aplica um toque imediato para que cliques únicos também funcionem
    this._applyTerrainBrushStep(worldPos, 0.045);
    this._updateBrushPreviewVisual(worldPos);
  }

  _applyTerrainBrushStep(worldPos, dt) {
    if (!this._isTerrainBrushing || !worldPos) return;
    let bounds = null;

    if (this._brushStrokeMode === 'terrain_paint') {
      bounds = terrainEditLayer.applyMaterialBrush({
        channel: this.paintMaterialChannel,
        erase: this.paintEraseMode,
        x: worldPos.x,
        z: worldPos.z,
        radius: this.brushRadius,
        strength: this.brushStrength,
        dt,
        recordBefore: this._brushBeforeMap
      });
    } else {
      const modeMap = {
        sculpt_raise: 'raise',
        sculpt_lower: 'lower',
        sculpt_smooth: 'smooth',
        sculpt_flatten: 'flatten'
      };
      const mode = modeMap[this._brushStrokeMode];
      if (!mode) return;
      bounds = terrainEditLayer.applySculptBrush({
        mode,
        x: worldPos.x,
        z: worldPos.z,
        radius: this.brushRadius,
        strength: this.brushStrength,
        dt,
        flattenY: this._brushFlattenY,
        getBaseHeight: getBaseTerrainHeight,
        recordBefore: this._brushBeforeMap
      });
    }

    if (bounds) {
      this.terrainBuilder?.refreshRegion(bounds.minX, bounds.maxX, bounds.minZ, bounds.maxZ);
      if (!this._brushDirtyBounds) {
        this._brushDirtyBounds = { ...bounds };
      } else {
        this._brushDirtyBounds.minX = Math.min(this._brushDirtyBounds.minX, bounds.minX);
        this._brushDirtyBounds.maxX = Math.max(this._brushDirtyBounds.maxX, bounds.maxX);
        this._brushDirtyBounds.minZ = Math.min(this._brushDirtyBounds.minZ, bounds.minZ);
        this._brushDirtyBounds.maxZ = Math.max(this._brushDirtyBounds.maxZ, bounds.maxZ);
      }
    }
  }

  _finishTerrainStroke() {
    if (!this._isTerrainBrushing) return;
    const mode = this._brushStrokeMode;
    const beforeMap = this._brushBeforeMap;
    const dirtyBounds = this._brushDirtyBounds;

    this._isTerrainBrushing = false;
    this._brushStrokeMode = null;
    this._brushFlattenY = null;
    this._brushBeforeMap = null;
    this._brushDirtyBounds = null;

    if (!beforeMap || beforeMap.size === 0 || !dirtyBounds) return;

    const isPaint = mode === 'terrain_paint';
    const afterMap = new Map();

    if (isPaint) {
      for (const k of beforeMap.keys()) {
        const entry = terrainEditLayer.materialPaints.get(k);
        afterMap.set(k, entry ? { weights: Array.from(entry.weights), alpha: entry.alpha } : null);
      }
    } else {
      for (const k of beforeMap.keys()) {
        afterMap.set(k, terrainEditLayer.heightDeltas.get(k) || 0);
      }
      // Atualiza navegação e vegetação afetada pela escultura
      this.navGrid?.invalidateRegion(dirtyBounds.minX, dirtyBounds.maxX, dirtyBounds.minZ, dirtyBounds.maxZ);
      this.vegetation?.refreshRegion(dirtyBounds.minX, dirtyBounds.maxX, dirtyBounds.minZ, dirtyBounds.maxZ);
    }

    const labelMap = {
      sculpt_raise: 'Elevar terreno',
      sculpt_lower: 'Rebaixar terreno',
      sculpt_smooth: 'Suavizar terreno',
      sculpt_flatten: 'Nivelar terreno',
      terrain_paint: this.paintEraseMode ? 'Apagar pintura de terreno' : 'Pintar material de terreno'
    };

    const applyPatchAndSync = (patch) => {
      const b = isPaint
        ? terrainEditLayer.applyMaterialPatch(patch)
        : terrainEditLayer.applyHeightPatch(patch);
      if (b) {
        this.terrainBuilder?.refreshRegion(b.minX, b.maxX, b.minZ, b.maxZ);
        if (!isPaint) {
          this.navGrid?.invalidateRegion(b.minX, b.maxX, b.minZ, b.maxZ);
          this.vegetation?.refreshRegion(b.minX, b.maxX, b.minZ, b.maxZ);
        }
      }
      this._scheduleAutoSave();
    };

    this.history.push({
      label: labelMap[mode] || 'Editar terreno',
      undo: () => applyPatchAndSync(beforeMap),
      redo: () => applyPatchAndSync(afterMap)
    });

    this._scheduleAutoSave();
  }

  // =========================================================================
  // MODO DE POSICIONAMENTO & DRAG-AND-DROP
  // =========================================================================
  async selectAssetForPreview(assetId) {
    this.selectedAssetId = assetId;
    this.ui.highlightAssetCard(assetId);
    const entry = editorAssetRegistry.getById(assetId);
    this.ui.updateAssetPreviewMeta(entry);
    try {
      await this.assetLoader.setPreviewAsset(assetId);
    } catch (err) {
      console.warn('[WorldEditor] Falha ao pré-visualizar modelo:', assetId, err);
      this.ui.setStatus(`Erro ao carregar prévia de ${entry?.name || assetId}`);
    }
  }

  async startPlacementMode(assetId) {
    const entry = editorAssetRegistry.getById(assetId);
    if (!entry) return;
    await this.selectAssetForPreview(assetId);
    this.cancelPlacementMode(false);

    this._placingAssetId = assetId;
    this.activeTool = 'place';
    this.transformControls.detach();
    this._tcHelper.visible = false;
    if (this._brushPreview) this._brushPreview.group.visible = false;
    this.ui.updateToolbarState();
    this.ui.syncTerrainToolUI();
    this.ui.setStatus(`Posicionar: ${entry.name} — Clique no terreno para colocar (Shift mantém modo, ESC cancela).`);

    await this._spawnGhost(assetId);
  }

  cancelPlacementMode(restoreSelect = true) {
    this._placingAssetId = null;
    this._draggingAssetId = null;
    if (this._ghostMesh) {
      this.editorHelpersGroup.remove(this._ghostMesh);
      this._ghostMesh = null;
    }
    if (restoreSelect && this.activeTool === 'place') {
      this.setTool('select');
    }
  }

  async _spawnGhost(assetId) {
    if (this._ghostMesh) {
      this.editorHelpersGroup.remove(this._ghostMesh);
      this._ghostMesh = null;
    }
    try {
      const ghost = await this.assetLoader.createInstance(assetId);
      if (this._placingAssetId !== assetId && this._draggingAssetId !== assetId) return;
      ghost.traverse((o) => {
        if (o.isMesh) {
          o.material = new THREE.MeshBasicMaterial({
            color: 0x38bdf8,
            transparent: true,
            opacity: 0.42,
            depthWrite: false
          });
          o.castShadow = false;
          o.receiveShadow = false;
        }
      });
      ghost.visible = false;
      this._ghostMesh = ghost;
      this.editorHelpersGroup.add(ghost);
    } catch (err) {
      console.warn('[WorldEditor] Falha ao criar prévia fantasma:', err);
    }
  }

  beginAssetDrag(assetId) {
    this._draggingAssetId = assetId;
    this._spawnGhost(assetId);
  }

  // =========================================================================
  // COLOCAÇÃO, DUPLICAÇÃO, EXCLUSÃO E PROPRIEDADES
  // =========================================================================
  _registerPlacementRecordOnly(rawData) {
    const data = normalizePlacementRecord(rawData);
    if (!data) return null;
    const cellKey = this._cellCoords(data.position[0], data.position[2]);
    const rec = { data, object3D: null, cellKey, loading: false };
    this.placements.set(data.id, rec);
    this._indexPlacementCell(data.id, cellKey);
    this._syncPlacementCollision(data);
    return rec;
  }

  async placeAssetAt(assetId, worldPos, { recordHistory = true, customData = null, autoSelect = true, autoSave = true } = {}) {
    const entry = editorAssetRegistry.getById(assetId);
    if (!entry) {
      this.ui?.setStatus(`Asset desconhecido: ${assetId}`);
      return null;
    }

    const pos = [
      this._snapVal(worldPos.x),
      Number.isFinite(worldPos.y) ? worldPos.y : getTerrainHeight(worldPos.x, worldPos.z),
      this._snapVal(worldPos.z)
    ];

    const inst = await this.assetLoader.createInstance(assetId);
    const fp = inst.userData.footprint || { halfW: 1.5, halfD: 1.5, height: 2.0 };
    const region = getDominantRegion(pos[0], pos[2]);

    const data = customData
      ? normalizePlacementRecord(customData)
      : normalizePlacementRecord({
          id: generatePlacementId(),
          assetId: entry.id,
          name: entry.name,
          category: entry.category,
          source: 'authored',
          position: pos,
          rotation: [0, 0, 0],
          scale: [1, 1, 1],
          visible: true,
          collision: {
            enabled: entry.defaultCollision?.enabled ?? true,
            shape: entry.defaultCollision?.shape || 'box',
            radius: entry.defaultCollision?.radius || Math.max(fp.halfW, fp.halfD),
            halfW: fp.halfW,
            halfD: fp.halfD
          },
          metadata: {
            region: region?.id || '',
            tags: [...(entry.tags || [])],
            notes: '',
            license: entry.license || '',
            attribution: entry.attribution || ''
          }
        });

    const cellKey = this._cellCoords(data.position[0], data.position[2]);
    const rec = { data, object3D: null, cellKey, loading: false };
    this.placements.set(data.id, rec);
    this._indexPlacementCell(data.id, cellKey);
    this._attachInstanceToRecord(rec, inst);
    this._syncPlacementCollision(data);

    if (recordHistory) {
      const snapshot = structuredClone(data);
      this.history.push({
        label: `Colocar ${data.name}`,
        undo: () => this.deletePlacement(snapshot.id, { recordHistory: false }),
        redo: async () => {
          await this.placeAssetAt(snapshot.assetId, {
            x: snapshot.position[0],
            y: snapshot.position[1],
            z: snapshot.position[2]
          }, { recordHistory: false, customData: snapshot });
        }
      });
    }

    if (autoSave) this._scheduleAutoSave();

    if (this._initialized) {
      if (autoSelect) this.selectAuthored(data.id);
      this.ui?.refreshOutliner();
      this.ui?.setStatus(`Colocado: ${data.name} (${data.position[0].toFixed(1)}, ${data.position[2].toFixed(1)})`);
    }
    return data;
  }

  _collisionTag(id) {
    return `editor:${id}`;
  }

  _syncPlacementCollision(data) {
    if (!this.navGrid || !data?.id) return;
    const tag = this._collisionTag(data.id);
    this.navGrid.removeObstaclesByTag(tag);

    if (data.visible === false || !data.collision?.enabled || data.collision.shape === 'none') {
      return;
    }
    const sx = Math.abs(data.scale[0] || 1);
    const sz = Math.abs(data.scale[2] || 1);
    const scaleMul = Math.max(sx, sz);
    const x = data.position[0];
    const z = data.position[2];
    const rotY = data.rotation[1] || 0;

    // Preserva vão central caminhável em portões e arcos (ex: Gatehouses, portais de castelo e masmorra)
    const entry = editorAssetRegistry.getById(data.assetId);
    const catEntry = entry?.catalogKey ? ASSET_CATALOG[entry.catalogKey] : null;
    if (catEntry?.splitPillars && !entry.piece) {
      const cos = Math.cos(rotY);
      const sin = Math.sin(rotY);
      for (const p of catEntry.splitPillars) {
        const wx = x + p.dx * scaleMul * cos + p.dz * scaleMul * sin;
        const wz = z - p.dx * scaleMul * sin + p.dz * scaleMul * cos;
        this.navGrid.addCircleObstacle(wx, wz, p.r * scaleMul, tag);
      }
      return;
    }

    if (
      data.assetId === 'dungeon:wall_arched' ||
      data.assetId === 'dungeon:wall_doorway' ||
      data.assetId === 'dungeon:wall_gated' ||
      data.assetId === 'shuriken:s_wall_gate'
    ) {
      const offset = 1.85 * sx;
      const cos = Math.cos(rotY);
      const sin = Math.sin(rotY);
      const r = 0.65 * Math.min(scaleMul, 1.5);
      this.navGrid.addCircleObstacle(x - offset * cos, z + offset * sin, r, tag);
      this.navGrid.addCircleObstacle(x + offset * cos, z - offset * sin, r, tag);
      return;
    }

    if (data.collision.shape === 'circle') {
      const r = (data.collision.radius || 1.2) * scaleMul;
      if (r > 0.1) this.navGrid.addCircleObstacle(x, z, r, tag);
    } else {
      const hw = Math.max(0.35, (data.collision.halfW || 1.2) * sx);
      const hd = Math.max(0.35, (data.collision.halfD || 1.2) * sz);
      this.navGrid.addBoxObstacle(x, z, hw, hd, rotY, tag);
    }
  }

  async duplicateSelected() {
    if (this.selection?.type !== 'authored') {
      this.ui?.setStatus('Selecione um objeto autorado para duplicar.');
      return;
    }
    const rec = this.placements.get(this.selection.id);
    if (!rec) return;

    const cloneData = structuredClone(rec.data);
    cloneData.id = generatePlacementId();
    cloneData.position[0] += Math.max(1.5, this.gridStep);
    cloneData.position[2] += Math.max(1.5, this.gridStep);
    cloneData.position[1] = getTerrainHeight(cloneData.position[0], cloneData.position[2]);

    await this.placeAssetAt(cloneData.assetId, {
      x: cloneData.position[0],
      y: cloneData.position[1],
      z: cloneData.position[2]
    }, { recordHistory: true, customData: cloneData });
  }

  deletePlacement(id, { recordHistory = true, autoSave = true } = {}) {
    const rec = this.placements.get(id);
    if (!rec) return false;

    const snapshot = structuredClone(rec.data);
    if (this.selection?.type === 'authored' && this.selection.id === id) {
      this.clearSelection();
    }

    if (rec.object3D) {
      this.authoredRoot.remove(rec.object3D);
      rec.object3D = null;
    }
    this._loadedIds.delete(id);
    this._unindexPlacementCell(id, rec.cellKey);
    this.placements.delete(id);
    this.navGrid?.removeObstaclesByTag(this._collisionTag(id));

    if (recordHistory) {
      this.history.push({
        label: `Excluir ${snapshot.name}`,
        undo: async () => {
          await this.placeAssetAt(snapshot.assetId, {
            x: snapshot.position[0],
            y: snapshot.position[1],
            z: snapshot.position[2]
          }, { recordHistory: false, customData: snapshot, autoSelect: true });
        },
        redo: () => this.deletePlacement(snapshot.id, { recordHistory: false })
      });
    }

    if (autoSave) this._scheduleAutoSave();
    this.ui?.refreshOutliner();
    this.ui?.updateToolbarState();
    this.ui?.setStatus(`Excluído: ${snapshot.name} (Ctrl+Z para desfazer).`);
    return true;
  }

  deleteSelected() {
    if (!this.selection) {
      this.ui?.setStatus('Nenhum objeto selecionado para excluir.');
      return false;
    }
    if (this.selection.type === 'authored') {
      return this.deletePlacement(this.selection.id, { recordHistory: true });
    }
    if (this.selection.type === 'protected') {
      this.ui?.setStatus(`Objeto protegido (${this.selection.name}) não pode ser excluído.`);
      return false;
    }
    this.ui?.setStatus(`"${this.selection.name}" faz parte do mundo base (somente leitura) e não pode ser excluído.`);
    return false;
  }

  togglePlacementVisibility(id) {
    const rec = this.placements.get(id);
    if (!rec) return;
    const prevVis = rec.data.visible !== false;
    const nextVis = !prevVis;
    const applyVis = (val) => {
      const r = this.placements.get(id);
      if (!r) return;
      r.data.visible = val;
      if (r.object3D) r.object3D.visible = val;
      this._syncPlacementCollision(r.data);
      this._scheduleAutoSave();
      this._updateSelectionBox();
      this.ui?.refreshOutliner();
      this.ui?.syncInspectorFromSelection();
    };

    applyVis(nextVis);
    this.history.push({
      label: `${nextVis ? 'Mostrar' : 'Ocultar'} ${rec.data.name}`,
      undo: () => applyVis(prevVis),
      redo: () => applyVis(nextVis)
    });
  }

  snapSelectedToGround() {
    if (this.selection?.type !== 'authored') return;
    const rec = this.placements.get(this.selection.id);
    if (!rec || !rec.object3D) return;
    const before = this._captureTransform(rec.object3D);
    const groundY = getTerrainHeight(rec.object3D.position.x, rec.object3D.position.z);
    rec.object3D.position.y = groundY;
    this._syncRecordFromObject(rec);
    this._syncPlacementCollision(rec.data);
    this._scheduleAutoSave();
    const after = this._captureTransform(rec.object3D);
    this.history.push({
      label: `Apoiar ${rec.data.name} no terreno`,
      undo: () => this._applyTransformToPlacement(rec.data.id, before),
      redo: () => this._applyTransformToPlacement(rec.data.id, after)
    });
    this._updateSelectionBox();
    this.ui.syncInspectorFromSelection();
  }

  updateSelectedProperty(patch) {
    if (this.selection?.type !== 'authored') return;
    const rec = this.placements.get(this.selection.id);
    if (!rec || !rec.object3D) return;

    const beforeData = structuredClone(rec.data);
    const obj = rec.object3D;

    if (patch.position) {
      obj.position.set(patch.position[0], patch.position[1], patch.position[2]);
    }
    if (patch.rotationDeg) {
      obj.rotation.set(
        patch.rotationDeg[0] * DEG2RAD,
        patch.rotationDeg[1] * DEG2RAD,
        patch.rotationDeg[2] * DEG2RAD
      );
    }
    if (patch.scale) {
      obj.scale.set(
        Math.max(0.05, patch.scale[0]),
        Math.max(0.05, patch.scale[1]),
        Math.max(0.05, patch.scale[2])
      );
    }
    if (patch.visible !== undefined) {
      obj.visible = Boolean(patch.visible);
      rec.data.visible = obj.visible;
    }
    if (patch.name !== undefined) {
      rec.data.name = String(patch.name).trim() || rec.data.name;
    }
    if (patch.collision) {
      rec.data.collision = { ...rec.data.collision, ...patch.collision };
    }
    if (patch.materialOverrides) {
      rec.data.materialOverrides = { ...rec.data.materialOverrides, ...patch.materialOverrides };
      this._applyMaterialOverrides(obj, rec.data.materialOverrides);
    }

    this._syncRecordFromObject(rec);
    this._updatePlacementCell(rec);
    this._syncPlacementCollision(rec.data);
    this._scheduleAutoSave();

    const afterData = structuredClone(rec.data);

    this.history.push({
      label: `Editar ${rec.data.name}`,
      undo: () => this._applyFullDataToPlacement(rec.data.id, beforeData),
      redo: () => this._applyFullDataToPlacement(rec.data.id, afterData)
    });

    this._updateSelectionBox();
    this.ui.refreshOutliner();
    this.ui.syncInspectorFromSelection();
  }

  _applyFullDataToPlacement(id, dataSnapshot) {
    const rec = this.placements.get(id);
    if (!rec) return;
    rec.data = structuredClone(dataSnapshot);
    this._updatePlacementCell(rec);
    const obj = rec.object3D;
    if (obj) {
      obj.position.set(...rec.data.position);
      obj.rotation.set(...rec.data.rotation);
      obj.scale.set(...rec.data.scale);
      obj.visible = rec.data.visible !== false;
      this._applyMaterialOverrides(obj, rec.data.materialOverrides);
    }
    this._syncPlacementCollision(rec.data);
    this._scheduleAutoSave();
    this._updateSelectionBox();
    this.ui?.refreshOutliner();
    this.ui?.syncInspectorFromSelection();
  }

  _applyMaterialOverrides(root, overrides) {
    if (!overrides) return;
    const hasOverride = Boolean(
      overrides.tintHex ||
      (overrides.roughness !== null && overrides.roughness !== undefined) ||
      (overrides.metalness !== null && overrides.metalness !== undefined) ||
      overrides.tintMode
    );

    root.traverse((o) => {
      if (!o.isMesh || !o.material) return;
      if (!o.userData._origMat) {
        o.userData._origMat = o.material;
      }
      if (!hasOverride) {
        o.material = o.userData._origMat;
        return;
      }
      const origList = Array.isArray(o.userData._origMat) ? o.userData._origMat : [o.userData._origMat];
      const cloned = origList.map((m) => {
        const cm = m.clone();
        if (overrides.tintHex && cm.color) {
          cm.color.multiply(new THREE.Color(overrides.tintHex));
        }
        if (overrides.tintMode === 'corrupted' && cm.color) {
          cm.color.multiply(new THREE.Color(0x88769e));
        } else if (overrides.tintMode === 'weathered' && cm.color) {
          cm.color.multiply(new THREE.Color(0x9a9085));
        }
        if (overrides.roughness !== null && overrides.roughness !== undefined && 'roughness' in cm) {
          cm.roughness = THREE.MathUtils.clamp(Number(overrides.roughness), 0, 1);
        }
        if (overrides.metalness !== null && overrides.metalness !== undefined && 'metalness' in cm) {
          cm.metalness = THREE.MathUtils.clamp(Number(overrides.metalness), 0, 1);
        }
        cm.needsUpdate = true;
        return cm;
      });
      o.material = Array.isArray(o.userData._origMat) ? cloned : cloned[0];
    });
  }

  // =========================================================================
  // SELEÇÃO DE OBJETOS (AUTORADOS VS PROTEGIDOS VS MUNDO BASE)
  // =========================================================================
  async selectAuthored(id) {
    const rec = this.placements.get(id);
    if (!rec) {
      this.clearSelection();
      return;
    }

    if (!rec.object3D) {
      await this._ensurePlacementLoaded(id);
    }
    if (!this.placements.has(id) || !rec.object3D) {
      this.clearSelection();
      return;
    }

    this.selection = { type: 'authored', id, object3D: rec.object3D, data: rec.data };
    this._selectionBoxExisting.visible = false;
    this._selectionBoxProtected.visible = false;
    this._selectionBoxAuthored.setFromObject(rec.object3D);
    this._selectionBoxAuthored.visible = true;

    if (this.activeTool === 'move' || this.activeTool === 'rotate' || this.activeTool === 'scale') {
      this.transformControls.attach(rec.object3D);
      this._tcHelper.visible = true;
    } else {
      this.transformControls.detach();
      this._tcHelper.visible = false;
    }

    this.ui?.syncInspectorFromSelection();
    this.ui?.updateToolbarState();
    this.ui?.highlightOutlinerItem(id);
  }

  selectRuntimeObject(obj, { isProtected = false, reason = '' } = {}) {
    this.transformControls.detach();
    this._tcHelper.visible = false;
    this._selectionBoxAuthored.visible = false;

    this.selection = {
      type: isProtected ? 'protected' : 'existing',
      id: obj.uuid,
      object3D: obj,
      name: obj.name || (isProtected ? 'Objeto Protegido do Jogo' : 'Objeto do Mundo Base'),
      reason:
        reason ||
        (isProtected
          ? 'Elemento protegido de gameplay (Eldoria, NPC, Jogador, Ponte ou Inimigo).'
          : 'Elemento estrutural do mundo base em modo somente leitura.')
    };

    if (isProtected) {
      this._selectionBoxExisting.visible = false;
      this._selectionBoxProtected.setFromObject(obj);
      this._selectionBoxProtected.visible = true;
    } else {
      this._selectionBoxProtected.visible = false;
      this._selectionBoxExisting.setFromObject(obj);
      this._selectionBoxExisting.visible = true;
    }

    this.ui?.syncInspectorFromSelection();
    this.ui?.updateToolbarState();
    this.ui?.highlightOutlinerItem(null);
  }

  clearSelection() {
    this.selection = null;
    if (this.transformControls) this.transformControls.detach();
    if (this._tcHelper) this._tcHelper.visible = false;
    if (this._selectionBoxAuthored) this._selectionBoxAuthored.visible = false;
    if (this._selectionBoxExisting) this._selectionBoxExisting.visible = false;
    if (this._selectionBoxProtected) this._selectionBoxProtected.visible = false;
    this.ui?.syncInspectorFromSelection();
    this.ui?.updateToolbarState();
    this.ui?.highlightOutlinerItem(null);
  }

  _updateSelectionBox() {
    if (!this.selection?.object3D) return;
    if (this.selection.type === 'authored') {
      this._selectionBoxAuthored.setFromObject(this.selection.object3D);
    } else if (this.selection.type === 'protected') {
      this._selectionBoxProtected.setFromObject(this.selection.object3D);
    } else if (this.selection.type === 'existing') {
      this._selectionBoxExisting.setFromObject(this.selection.object3D);
    }
  }

  // =========================================================================
  // SALVAMENTO, CARREGAMENTO, EXPORTAÇÃO, IMPORTAÇÃO & AUTO-SAVE
  // =========================================================================
  _scheduleAutoSave() {
    this._isDirty = true;
    if (this._autoSaveTimer) clearTimeout(this._autoSaveTimer);
    this._autoSaveTimer = setTimeout(() => {
      this._autoSaveTimer = null;
      this.flushAutoSave();
    }, 500);
  }

  flushAutoSave() {
    if (this._autoSaveTimer) {
      clearTimeout(this._autoSaveTimer);
      this._autoSaveTimer = null;
    }
    if (!this._isDirty) return;
    try {
      const data = this.exportWorldDataObject();
      saveWorldDataToStorage(data);
      this.worldDataMeta = data;
      this._isDirty = false;
    } catch (err) {
      console.warn('[WorldEditor] Falha ao salvar automaticamente:', err);
    }
  }

  _onBeforeUnload() {
    this._finishTerrainStroke();
    this.flushAutoSave();
  }

  exportWorldDataObject() {
    const placements = [];
    for (const rec of this.placements.values()) {
      if (rec.object3D) this._syncRecordFromObject(rec);
      placements.push(structuredClone(rec.data));
    }
    const { terrainEdits, terrainMaterials } = terrainEditLayer.exportEdits();
    return validateWorldData({
      ...this.worldDataMeta,
      savedAt: new Date().toISOString(),
      placements,
      layers: {
        ...(this.worldDataMeta.layers || {}),
        terrainEdits,
        terrainMaterials
      }
    });
  }

  saveToLocalStorage() {
    const data = this.exportWorldDataObject();
    saveWorldDataToStorage(data);
    this.worldDataMeta = data;
    this._isDirty = false;
    const hCount = data.layers.terrainEdits.length;
    const mCount = data.layers.terrainMaterials.length;
    this.ui?.setStatus(
      `Mundo salvo (${data.placements.length} objetos, ${hCount} células de relevo, ${mCount} pinturas).`
    );
    return data;
  }

  async loadFromLocalStorage({ silent = false } = {}) {
    const data = loadWorldDataFromStorage();
    if (!data) {
      if (!silent) this.ui?.setStatus('Nenhum dado salvo do Editor de Mundo encontrado.');
      return 0;
    }
    return this.applyWorldData(data, { silent, autoSave: false });
  }

  /**
   * Restaura dados salvos do Editor no boot ou inicializa a camada autorada
   * com o mundo construído de 6 regiões (preservando objetos/edições prévias do usuário).
   */
  async restoreWorldOnBoot(baseWorldBuilder = null, focusPos = { x: 0, z: 24 }) {
    try {
      const saved = loadWorldDataFromStorage();
      const baseData = typeof baseWorldBuilder === 'function' ? baseWorldBuilder() : null;
      const baseVersion = baseData?.metadata?.baseWorldVersion || 0;

      if (saved && (saved.metadata?.baseWorldVersion || 0) >= baseVersion) {
        await this.applyWorldData(saved, { silent: true, focusPos, autoSave: false });
        return;
      }

      if (baseData) {
        // Mescla não-destrutivamente objetos/edições personalizados do usuário (plc_*) sobre a nova versão base
        const merged = structuredClone(baseData);
        if (saved) {
          const existingIds = new Set(merged.placements.map((p) => p.id));
          for (const p of saved.placements || []) {
            if (p.id && !p.id.startsWith('world_') && !existingIds.has(p.id)) {
              merged.placements.push(p);
              existingIds.add(p.id);
            }
          }
          if (saved.layers?.terrainEdits?.length && (saved.metadata?.baseWorldVersion || 0) === 0) {
            merged.layers.terrainEdits = [...(merged.layers.terrainEdits || []), ...saved.layers.terrainEdits];
          }
        }
        await this.applyWorldData(merged, { silent: true, focusPos, autoSave: false });
        // Persiste o snapshot inicial para que edições/exclusões futuras sempre persistam corretamente
        try {
          saveWorldDataToStorage(this.exportWorldDataObject());
        } catch (err) {
          console.warn('[WorldEditor] Armazenamento local cheio ao salvar mundo base:', err);
        }
      } else if (saved) {
        await this.applyWorldData(saved, { silent: true, focusPos, autoSave: false });
      }
    } catch (err) {
      console.warn('[WorldEditor] Erro ao restaurar mundo autorado no boot:', err);
    }
  }

  async applyWorldData(rawData, { silent = false, focusPos = null, autoSave = true } = {}) {
    const data = validateWorldData(rawData);
    this.clearSelection();
    this.history.clear();

    // Limpa apenas a camada autorada (nunca toca na vila aprovada de Eldoria nem em saves de personagem!)
    for (const [id, rec] of this.placements.entries()) {
      if (rec.object3D) this.authoredRoot.remove(rec.object3D);
      this.navGrid?.removeObstaclesByTag(this._collisionTag(id));
    }
    this.placements.clear();
    this._cellIndex.clear();
    this._loadedIds.clear();
    this.worldDataMeta = data;

    // Aplica camada de terreno (relevo + materiais) e atualiza chunks e navegação
    terrainEditLayer.importEdits({
      terrainEdits: data.layers?.terrainEdits || [],
      terrainMaterials: data.layers?.terrainMaterials || []
    });
    this.terrainBuilder?.refreshAllLoaded();
    this.navGrid?.invalidateAll();

    // Registra todos os placements no índice espacial e no NavGrid sem carregar malhas distantes
    for (const item of data.placements) {
      this._registerPlacementRecordOnly(item);
    }

    const focus = focusPos || this.cameraCtrl?.target || this.player?.position || { x: 0, z: 24 };
    this.updateStreaming(focus, true);

    if (autoSave) this._scheduleAutoSave();

    this.clearSelection();
    this.ui?.refreshOutliner();
    if (!silent) {
      this.ui?.setStatus(
        `Carregados ${data.placements.length} objeto(s) e ${(data.layers?.terrainEdits || []).length} edições de terreno.`
      );
    }
    return data.placements.length;
  }

  downloadWorldJson() {
    const data = this.exportWorldDataObject();
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ilha-dos-sonhos-mundo-v${data.version}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    this.ui.setStatus(`Exportado JSON com ${data.placements.length} objeto(s).`);
  }

  async importWorldJsonFile(file) {
    if (!file) return;
    const text = await file.text();
    const parsed = JSON.parse(text);
    await this.applyWorldData(parsed, { silent: false, autoSave: true });
  }

  importLocalModelFile(file, { name, category = 'misc', license = 'Personalizado', attribution = '' } = {}) {
    if (!file) return null;
    const lower = file.name.toLowerCase();
    const format = lower.endsWith('.gltf') ? 'gltf' : 'glb';
    const objectUrl = URL.createObjectURL(file);
    const cleanName = (name || file.name.replace(/\.(glb|gltf)$/i, '')).trim();
    const id = `custom:${cleanName.toLowerCase().replace(/[^a-z0-9_-]+/g, '_')}_${Date.now().toString(36)}`;

    const entry = editorAssetRegistry.registerAsset({
      id,
      name: cleanName,
      category,
      url: objectUrl,
      format,
      pack: 'custom',
      license,
      attribution: attribution || `Modelo local: ${file.name}`
    });

    this.ui.renderAssetGrid();
    this.selectAssetForPreview(entry.id);
    this.ui.setStatus(`Modelo importado: ${entry.name} (${format.toUpperCase()})`);
    return entry;
  }

  // =========================================================================
  // EVENTOS DO VIEWPORT 3D
  // =========================================================================
  _bindViewportEvents() {
    const dom = this.engine.canvas;
    dom.addEventListener('pointerdown', this._onPointerDown);
    window.addEventListener('pointermove', this._onPointerMove);
    window.addEventListener('pointerup', this._onPointerUp);
    window.addEventListener('keydown', this._onKeyDown);
    dom.addEventListener('dragover', this._onDragOver);
    dom.addEventListener('drop', this._onDrop);
    dom.addEventListener('dragleave', this._onDragLeave);
  }

  _unbindViewportEvents() {
    const dom = this.engine.canvas;
    dom.removeEventListener('pointerdown', this._onPointerDown);
    window.removeEventListener('pointermove', this._onPointerMove);
    window.removeEventListener('pointerup', this._onPointerUp);
    window.removeEventListener('keydown', this._onKeyDown);
    dom.removeEventListener('dragover', this._onDragOver);
    dom.removeEventListener('drop', this._onDrop);
    dom.removeEventListener('dragleave', this._onDragLeave);
  }

  _updateNDC(clientX, clientY) {
    const rect = this.engine.canvas.getBoundingClientRect();
    this._pointerNDC.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this._pointerNDC.y = -((clientY - rect.top) / rect.height) * 2 + 1;
  }

  _raycastTerrain(clientX, clientY) {
    this._updateNDC(clientX, clientY);
    this._raycaster.setFromCamera(this._pointerNDC, this.engine.camera);

    const chunks = [];
    if (this.terrainBuilder?.chunks) {
      for (const c of this.terrainBuilder.chunks) {
        if (c?.mesh && c.mesh.visible) chunks.push(c.mesh);
      }
    }

    if (chunks.length > 0) {
      const hits = this._raycaster.intersectObjects(chunks, false);
      if (hits.length > 0) {
        this._cursorWorld.copy(hits[0].point);
        return this._cursorWorld;
      }
    }

    const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -this.cameraCtrl.target.y);
    const out = new THREE.Vector3();
    if (this._raycaster.ray.intersectPlane(plane, out)) {
      out.y = getTerrainHeight(out.x, out.z);
      this._cursorWorld.copy(out);
      return this._cursorWorld;
    }
    return null;
  }

  _onPointerDown(e) {
    if (!this.isActive || e.button !== 0 || e.altKey) return;

    // Ferramentas de terreno (escultura / pintura)
    if (this.isTerrainToolActive()) {
      const hit = this._raycastTerrain(e.clientX, e.clientY);
      if (hit) {
        this._startTerrainStroke(hit);
      }
      return;
    }

    // Impede desseleção acidental ao clicar diretamente no gizmo 3D
    if (this._isGizmoDragging || (this.transformControls?.axis !== null && this.transformControls?.axis !== undefined)) {
      this._gizmoPointerDown = true;
      return;
    }
    this._gizmoPointerDown = false;
    this._pointerDownPos = { x: e.clientX, y: e.clientY };
  }

  _onPointerMove(e) {
    if (!this.isActive) return;

    const hit = this._raycastTerrain(e.clientX, e.clientY);
    if (hit) {
      this.ui.updateCursorCoords(hit.x, hit.y, hit.z);
      this._lastBrushPoint.copy(hit);
      this._hasBrushCursor = true;

      if (this.isTerrainToolActive()) {
        this._updateBrushPreviewVisual(hit);
      }

      if (this._ghostMesh && (this._placingAssetId || this._draggingAssetId)) {
        const sx = this._snapVal(hit.x);
        const sz = this._snapVal(hit.z);
        const sy = getTerrainHeight(sx, sz);
        this._ghostMesh.position.set(sx, sy, sz);
        this._ghostMesh.visible = true;
      }
    } else if (this.isTerrainToolActive()) {
      this._hasBrushCursor = false;
      this._updateBrushPreviewVisual(null);
    }
  }

  _onPointerUp(e) {
    if (!this.isActive || e.button !== 0) return;

    if (this._isTerrainBrushing) {
      this._finishTerrainStroke();
      return;
    }

    if (this._gizmoPointerDown) {
      this._gizmoPointerDown = false;
      this._pointerDownPos = null;
      return;
    }

    if (!this._pointerDownPos) return;
    const dist = Math.hypot(e.clientX - this._pointerDownPos.x, e.clientY - this._pointerDownPos.y);
    this._pointerDownPos = null;
    if (dist > 6 || this._isGizmoDragging) return;

    if (this.activeTool === 'place' && this._placingAssetId) {
      const hit = this._raycastTerrain(e.clientX, e.clientY);
      if (hit) {
        const assetToPlace = this._placingAssetId;
        this.placeAssetAt(assetToPlace, hit).then(() => {
          if (!e.shiftKey) {
            this.cancelPlacementMode(true);
            this.setTool('move');
          }
        });
      }
      return;
    }

    this._pickObjectInViewport(e.clientX, e.clientY);
  }

  _isObjectHierarchyVisible(obj) {
    let cur = obj;
    while (cur) {
      if (cur.visible === false) return false;
      cur = cur.parent;
    }
    return true;
  }

  _pickObjectInViewport(clientX, clientY) {
    this._updateNDC(clientX, clientY);
    this._raycaster.setFromCamera(this._pointerNDC, this.engine.camera);

    // 1. Prioriza objetos autorados visíveis (editáveis e excluíveis)
    const authoredHits = this._raycaster.intersectObjects(this.authoredRoot.children, true);
    for (const hit of authoredHits) {
      if (!this._isObjectHierarchyVisible(hit.object)) continue;
      const id = this._findPlacementIdUpwards(hit.object);
      if (id) {
        this.selectAuthored(id);
        return;
      }
    }

    // 2. Objetos protegidos de gameplay (Vila de Eldoria aprovada, Pontes, NPCs, Protagonista, Inimigos)
    const protectedRoots = [];
    if (this.eldoriaGroup?.visible) {
      protectedRoots.push({ root: this.eldoriaGroup, reason: 'Vila aprovada de Eldoria (protegida contra alterações acidentais).' });
    }
    if (this.outerData?.group?.visible) {
      protectedRoots.push({ root: this.outerData.group, reason: 'Ponte ou marco estrutural protegido para manter a navegação.' });
    }
    if (this.npcSystem?.group?.visible) {
      protectedRoots.push({ root: this.npcSystem.group, reason: 'NPC de gameplay protegido.' });
    }
    if (this.player?.playerMesh?.root?.visible) {
      protectedRoots.push({ root: this.player.playerMesh.root, reason: 'Protagonista jogável protegido.' });
    }
    if (this.combat?.group?.visible) {
      protectedRoots.push({ root: this.combat.group, reason: 'Inimigo de combate em tempo de execução (protegido).' });
    }

    if (protectedRoots.length > 0) {
      const rootObjs = protectedRoots.map((r) => r.root);
      const protHits = this._raycaster.intersectObjects(rootObjs, true);
      for (const hit of protHits) {
        if (!this._isObjectHierarchyVisible(hit.object)) continue;
        // Ignora caixas invisíveis de BridgePick
        if (hit.object.name && hit.object.name.startsWith('BridgePick_')) continue;
        const target = this._findTopModelUnderRoots(hit.object, rootObjs);
        if (target) {
          const matched = protectedRoots.find((r) => this._isDescendantOf(target, r.root));
          this.selectRuntimeObject(target, { isProtected: true, reason: matched?.reason || '' });
          return;
        }
      }
    }

    // 3. Elementos estruturais do mundo base (palafitas, passarelas, braseiros de WorldExpansion) — somente leitura
    const existingRoots = [];
    if (this.worldExpansion?.group?.visible) existingRoots.push(this.worldExpansion.group);

    if (existingRoots.length > 0) {
      const existingHits = this._raycaster.intersectObjects(existingRoots, true);
      for (const hit of existingHits) {
        if (!this._isObjectHierarchyVisible(hit.object)) continue;
        const target = this._findTopModelUnderRoots(hit.object, existingRoots);
        if (target) {
          this.selectRuntimeObject(target, {
            isProtected: false,
            reason: 'Estrutura auxiliar do mundo base (passarela, fogueira ou detalhe procedural) — somente leitura.'
          });
          return;
        }
      }
    }

    this.clearSelection();
  }

  _findPlacementIdUpwards(obj) {
    let cur = obj;
    while (cur && cur !== this.authoredRoot) {
      if (cur.userData?.editorPlacementId) return cur.userData.editorPlacementId;
      cur = cur.parent;
    }
    return null;
  }

  _findTopModelUnderRoots(obj, roots) {
    let cur = obj;
    while (cur && cur.parent && !roots.includes(cur.parent)) {
      cur = cur.parent;
    }
    return cur || obj;
  }

  _isDescendantOf(obj, ancestor) {
    let cur = obj;
    while (cur) {
      if (cur === ancestor) return true;
      cur = cur.parent;
    }
    return false;
  }

  _onDragOver(e) {
    if (!this.isActive) return;
    const assetId = this._draggingAssetId || e.dataTransfer?.getData('text/ilha-asset-id');
    if (!assetId) return;
    e.preventDefault();
    if (e.dataTransfer) e.dataTransfer.dropEffect = 'copy';

    const hit = this._raycastTerrain(e.clientX, e.clientY);
    if (hit && this._ghostMesh) {
      const sx = this._snapVal(hit.x);
      const sz = this._snapVal(hit.z);
      this._ghostMesh.position.set(sx, getTerrainHeight(sx, sz), sz);
      this._ghostMesh.visible = true;
    }
  }

  _onDrop(e) {
    if (!this.isActive) return;
    const assetId = e.dataTransfer?.getData('text/ilha-asset-id') || this._draggingAssetId;
    if (!assetId) return;
    e.preventDefault();

    const hit = this._raycastTerrain(e.clientX, e.clientY);
    this.cancelPlacementMode(false);
    if (hit) {
      this.placeAssetAt(assetId, hit).then(() => {
        this.setTool('move');
      });
    }
  }

  _onDragLeave() {
    if (this._draggingAssetId && this._ghostMesh) {
      this._ghostMesh.visible = false;
    }
  }

  _onKeyDown(e) {
    if (!this.isActive) return;
    const tag = e.target?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || e.target?.isContentEditable) return;

    const key = (e.key || '').toLowerCase();
    const code = e.code || '';

    if ((e.ctrlKey || e.metaKey) && key === 'z' && !e.shiftKey) {
      e.preventDefault();
      this.history.undo();
      return;
    }
    if ((e.ctrlKey || e.metaKey) && (key === 'y' || (key === 'z' && e.shiftKey))) {
      e.preventDefault();
      this.history.redo();
      return;
    }
    if ((e.ctrlKey || e.metaKey) && key === 'd') {
      e.preventDefault();
      this.duplicateSelected();
      return;
    }
    if ((e.ctrlKey || e.metaKey) && key === 's') {
      e.preventDefault();
      this.saveToLocalStorage();
      return;
    }

    if (e.ctrlKey || e.metaKey || e.altKey) return;

    if (key === 'q') this.setTool('select');
    else if (key === 'w') this.setTool('move');
    else if (key === 'e') this.setTool('rotate');
    else if (key === 'r') this.setTool('scale');
    else if (key === '1') this.setTool('sculpt_raise');
    else if (key === '2') this.setTool('sculpt_lower');
    else if (key === '3') this.setTool('sculpt_smooth');
    else if (key === '4') this.setTool('sculpt_flatten');
    else if (key === '5') this.setTool('terrain_paint');
    else if (key === '[' && this.isTerrainToolActive()) this.setBrushRadius(this.brushRadius - 2);
    else if (key === ']' && this.isTerrainToolActive()) this.setBrushRadius(this.brushRadius + 2);
    else if (key === 'g') this.setGridVisible(!this.gridVisible);
    else if (key === 't') this.toggleCameraMode();
    else if (key === 'f') this.focusSelected();
    else if (key === 'h' && this.selection?.type === 'authored') {
      this.togglePlacementVisibility(this.selection.id);
    } else if (key === 'delete' || key === 'backspace' || code === 'Delete' || code === 'Backspace') {
      e.preventDefault();
      this.deleteSelected();
    } else if (key === 'escape') {
      if (this._placingAssetId) this.cancelPlacementMode(true);
      else if (this.isTerrainToolActive()) this.setTool('select');
      else this.clearSelection();
    }
  }

  // =========================================================================
  // AUXILIARES DE TRANSFORMAÇÃO
  // =========================================================================
  _snapVal(v) {
    if (!this.snapEnabled || this.gridStep <= 0) return v;
    return Math.round(v / this.gridStep) * this.gridStep;
  }

  _captureTransform(obj) {
    return {
      position: [obj.position.x, obj.position.y, obj.position.z],
      rotation: [obj.rotation.x, obj.rotation.y, obj.rotation.z],
      scale: [obj.scale.x, obj.scale.y, obj.scale.z]
    };
  }

  _transformsEqual(a, b) {
    for (let i = 0; i < 3; i++) {
      if (Math.abs(a.position[i] - b.position[i]) > 1e-4) return false;
      if (Math.abs(a.rotation[i] - b.rotation[i]) > 1e-4) return false;
      if (Math.abs(a.scale[i] - b.scale[i]) > 1e-4) return false;
    }
    return true;
  }

  _syncRecordFromObject(rec) {
    const o = rec.object3D;
    if (!o) return;
    rec.data.position = [Number(o.position.x.toFixed(3)), Number(o.position.y.toFixed(3)), Number(o.position.z.toFixed(3))];
    rec.data.rotation = [Number(o.rotation.x.toFixed(4)), Number(o.rotation.y.toFixed(4)), Number(o.rotation.z.toFixed(4))];
    rec.data.scale = [Number(o.scale.x.toFixed(3)), Number(o.scale.y.toFixed(3)), Number(o.scale.z.toFixed(3))];
  }

  _applyTransformToPlacement(id, tf) {
    const rec = this.placements.get(id);
    if (!rec) return;
    rec.data.position = [...tf.position];
    rec.data.rotation = [...tf.rotation];
    rec.data.scale = [...tf.scale];
    if (rec.object3D) {
      rec.object3D.position.set(...tf.position);
      rec.object3D.rotation.set(...tf.rotation);
      rec.object3D.scale.set(...tf.scale);
      this._syncRecordFromObject(rec);
    }
    this._updatePlacementCell(rec);
    this._syncPlacementCollision(rec.data);
    this._scheduleAutoSave();
    this._updateSelectionBox();
    this.ui?.syncInspectorFromSelection();
  }

  static radToDeg(r) {
    return Number((r * RAD2DEG).toFixed(1));
  }
}
