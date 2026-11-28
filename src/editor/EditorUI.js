import { EDITOR_ASSET_CATEGORIES, editorAssetRegistry } from './EditorAssetCatalog.js';
import { REGION_LIST } from '../regions/RegionConfig.js';
import { TERRAIN_MATERIAL_CHANNELS } from '../world/TerrainEditLayer.js';

const RAD2DEG = 180 / Math.PI;

/**
 * Interface do Editor de Mundo 3D (em Português do Brasil).
 *
 * Contém:
 * - Barra superior: Seleção/Transformação, Escultura & Pintura de Terreno, Duplicar/Excluir,
 *   Desfazer/Refazer, Câmera, Grade/Snap, Teleporte por Região, Salvar/Exportar/Importar, Voltar ao Jogo.
 * - Painel esquerdo: Biblioteca de Assets com miniaturas 3D, filtros, drag-and-drop e prévia 3D.
 * - Painel direito: Painel de Pincel de Terreno (quando ativo), Inspetor de Objeto (com distinção clara
 *   Autorado vs Protegido vs Mundo Base) e Lista filtrável de Objetos Autorados com ações rápidas.
 */
export class EditorUI {
  constructor(editor) {
    this.editor = editor;
    this.activeCategory = 'all';
    this.searchQuery = '';
    this.outlinerSearch = '';
    this.outlinerNearbyOnly = true;
    this.isDraggingPreview = false;
    this._previewDragX = 0;
    this._previewDragY = 0;

    this.root = this._buildDOM();
    document.body.appendChild(this.root);
    this._cacheElements();
    this._bindEvents();
    this.renderFutureTools();
    this.syncTerrainToolUI();
    this.updateToolbarState();
  }

  _buildDOM() {
    const el = document.createElement('div');
    el.id = 'world-editor-ui';
    el.className = 'we-root hidden';

    const regionOptions = REGION_LIST.map(
      (r) => `<option value="${r.id}">${r.name}</option>`
    ).join('');

    const categoryOptions = EDITOR_ASSET_CATEGORIES.map(
      (c) => `<option value="${c.id}">${c.label}</option>`
    ).join('');

    const materialButtons = TERRAIN_MATERIAL_CHANNELS.map(
      (ch) => `
        <button class="we-mat-btn" data-mat-channel="${ch.id}" title="Pintar ${ch.label}">
          <span class="we-mat-swatch" style="background:${ch.color}"></span>
          <span>${ch.label}</span>
        </button>
      `
    ).join('');

    el.innerHTML = `
      <!-- Barra Superior do Editor -->
      <header class="we-toolbar">
        <div class="we-toolbar-group we-brand">
          <span class="we-mode-badge">EDITOR 3D</span>
        </div>

        <div class="we-toolbar-group" role="group" aria-label="Ferramentas de Objeto">
          <button class="we-btn" data-tool="select" title="Selecionar (Q)">Selecionar</button>
          <button class="we-btn" data-tool="move" title="Mover (W)">Mover</button>
          <button class="we-btn" data-tool="rotate" title="Girar (E)">Girar</button>
          <button class="we-btn" data-tool="scale" title="Escalar (R)">Escalar</button>
        </div>

        <div class="we-toolbar-group" role="group" aria-label="Ferramentas de Terreno">
          <button class="we-btn we-btn-terrain" data-tool="sculpt_raise" title="Elevar Terreno (1)">Elevar</button>
          <button class="we-btn we-btn-terrain" data-tool="sculpt_lower" title="Rebaixar Terreno (2)">Rebaixar</button>
          <button class="we-btn we-btn-terrain" data-tool="sculpt_smooth" title="Suavizar Terreno (3)">Suavizar</button>
          <button class="we-btn we-btn-terrain" data-tool="sculpt_flatten" title="Nivelar Terreno (4)">Nivelar</button>
          <button class="we-btn we-btn-terrain" data-tool="terrain_paint" title="Pintar Materiais (5)">Pintar</button>
        </div>

        <div class="we-toolbar-group">
          <button class="we-btn" id="we-btn-duplicate" title="Duplicar Selecionado (Ctrl+D)" disabled>Duplicar</button>
          <button class="we-btn we-btn-danger" id="we-btn-delete" title="Excluir Selecionado (Del / Backspace)" disabled>Excluir</button>
        </div>

        <div class="we-toolbar-group">
          <button class="we-btn" id="we-btn-undo" title="Desfazer (Ctrl+Z)" disabled>Desfazer</button>
          <button class="we-btn" id="we-btn-redo" title="Refazer (Ctrl+Y)" disabled>Refazer</button>
        </div>

        <div class="we-toolbar-group">
          <button class="we-btn" id="we-btn-camera-mode" title="Alternar Câmera Órbita / Topo (T)">Órbita</button>
          <button class="we-btn" id="we-btn-grid" title="Mostrar/Ocultar Grade (G)">Grade: On</button>
          <button class="we-btn" id="we-btn-snap" title="Ativar/Desativar Alinhamento na Grade">Snap: Off</button>
          <select id="we-select-grid-step" class="we-select" title="Passo da Grade">
            <option value="0.5">0,5m</option>
            <option value="1" selected>1,0m</option>
            <option value="2">2,0m</option>
            <option value="4">4,0m</option>
          </select>
          <select id="we-select-region" class="we-select" title="Ir para Região">
            <option value="">Ir para Região...</option>
            ${regionOptions}
          </select>
        </div>

        <div class="we-toolbar-group we-toolbar-right">
          <button class="we-btn we-btn-primary" id="we-btn-save" title="Salvar Mundo do Editor (Ctrl+S)">Salvar</button>
          <button class="we-btn" id="we-btn-load" title="Recarregar Mundo Salvo">Carregar</button>
          <button class="we-btn" id="we-btn-export" title="Exportar Dados do Mundo (.json)">Exportar</button>
          <button class="we-btn" id="we-btn-import-json" title="Importar Dados do Mundo (.json)">Importar</button>
          <input type="file" id="we-input-import-json" accept=".json" hidden />
          <button class="we-btn we-btn-exit" id="we-btn-exit" title="Voltar ao Jogo">Voltar ao Jogo</button>
        </div>
      </header>

      <!-- Painel Esquerdo: Navegador de Assets -->
      <aside class="we-panel we-panel-left">
        <div class="we-panel-header">
          <span>BIBLIOTECA DE ASSETS</span>
          <span id="we-asset-count" class="we-badge">0</span>
        </div>

        <div class="we-asset-filters">
          <input id="we-asset-search" class="we-input" type="search" placeholder="Buscar modelos por nome..." />
          <select id="we-asset-category" class="we-select we-select-full">
            ${categoryOptions}
          </select>
          <button id="we-btn-import-model" class="we-btn we-btn-full" title="Importar modelo 3D local (.glb / .gltf)">+ Importar Modelo (.glb/.gltf)</button>
          <input type="file" id="we-input-import-model" accept=".glb,.gltf" hidden />
        </div>

        <div id="we-asset-grid" class="we-asset-grid"></div>

        <!-- Prévia 3D do Modelo Selecionado -->
        <div class="we-preview-box">
          <div class="we-preview-header">
            <span>PRÉVIA 3D</span>
            <span id="we-preview-format" class="we-badge">—</span>
          </div>
          <canvas id="we-preview-canvas" width="248" height="150" title="Arraste para girar a prévia"></canvas>
          <div id="we-preview-name" class="we-preview-name">Selecione um modelo</div>
          <div id="we-preview-license" class="we-preview-license">Clique ou arraste um modelo para o cenário 3D.</div>
          <button id="we-btn-place-selected" class="we-btn we-btn-primary we-btn-full" disabled>Posicionar no Mundo</button>
        </div>
      </aside>

      <!-- Painel Direito: Terreno, Inspetor de Objeto & Lista -->
      <aside class="we-panel we-panel-right">
        <!-- Painel de Pincel de Terreno (visível quando uma ferramenta de terreno está ativa) -->
        <section id="we-terrain-panel" class="we-terrain-panel hidden">
          <div class="we-panel-header">
            <span>PINCEL DE TERRENO</span>
            <span id="we-terrain-mode-badge" class="we-badge we-badge-authored">Elevar</span>
          </div>
          <div class="we-terrain-body">
            <div class="we-slider-row">
              <label><span>Tamanho do Pincel</span><strong id="we-brush-radius-val">10,0 m</strong></label>
              <input id="we-brush-radius" type="range" min="2" max="36" step="0.5" value="10" />
            </div>
            <div class="we-slider-row">
              <label><span>Força do Pincel</span><strong id="we-brush-strength-val">55%</strong></label>
              <input id="we-brush-strength" type="range" min="5" max="100" step="5" value="55" />
            </div>

            <div id="we-paint-palette-wrap" class="we-paint-palette-wrap hidden">
              <div class="we-section-title">Material do Terreno (PBR)</div>
              <div class="we-mat-grid">${materialButtons}</div>
              <label class="we-check">
                <input id="we-paint-erase" type="checkbox" />
                <span>Apagar Pintura (Restaurar Bioma)</span>
              </label>
            </div>

            <div class="we-terrain-actions">
              <button id="we-btn-exit-terrain" class="we-btn">Voltar para Seleção (Q)</button>
              <button id="we-btn-clear-terrain" class="we-btn we-btn-danger" title="Remove todas as esculturas e pinturas de terreno">Limpar Terreno</button>
            </div>
          </div>
        </section>

        <div class="we-panel-header">
          <span>INSPETOR DE OBJETO</span>
          <span id="we-selection-badge" class="we-badge">Nenhum</span>
        </div>

        <div id="we-inspector-empty" class="we-empty-state">
          Clique em um objeto no cenário 3D para editar ou excluir, arraste um modelo da biblioteca, ou selecione uma ferramenta de terreno (1–5).
        </div>

        <div id="we-inspector-body" class="we-inspector-body hidden">
          <div id="we-readonly-banner" class="we-readonly-banner hidden"></div>

          <div class="we-field">
            <label>Nome</label>
            <input id="we-insp-name" class="we-input" type="text" />
          </div>
          <div class="we-field we-meta-row">
            <span>ID do Asset:</span>
            <code id="we-insp-asset-id">—</code>
          </div>
          <div class="we-field we-meta-row">
            <span>Licença:</span>
            <span id="we-insp-license">—</span>
          </div>

          <div class="we-section-title">Posição (m)</div>
          <div class="we-vec3">
            <label><span>X</span><input id="we-pos-x" type="number" step="0.1" /></label>
            <label><span>Y</span><input id="we-pos-y" type="number" step="0.1" /></label>
            <label><span>Z</span><input id="we-pos-z" type="number" step="0.1" /></label>
          </div>

          <div class="we-section-title">Rotação (°)</div>
          <div class="we-vec3">
            <label><span>X</span><input id="we-rot-x" type="number" step="5" /></label>
            <label><span>Y</span><input id="we-rot-y" type="number" step="5" /></label>
            <label><span>Z</span><input id="we-rot-z" type="number" step="5" /></label>
          </div>

          <div class="we-section-title">Escala</div>
          <div class="we-vec3">
            <label><span>X</span><input id="we-scl-x" type="number" step="0.1" min="0.05" /></label>
            <label><span>Y</span><input id="we-scl-y" type="number" step="0.1" min="0.05" /></label>
            <label><span>Z</span><input id="we-scl-z" type="number" step="0.1" min="0.05" /></label>
          </div>

          <div class="we-section-title">Visibilidade &amp; Colisão</div>
          <label class="we-check">
            <input id="we-insp-visible" type="checkbox" checked />
            <span>Objeto Visível (H)</span>
          </label>
          <label class="we-check">
            <input id="we-insp-col-enabled" type="checkbox" checked />
            <span>Colisão Ativa (NavGrid)</span>
          </label>
          <div class="we-field we-inline-field">
            <label>Formato</label>
            <select id="we-insp-col-shape" class="we-select">
              <option value="box">Caixa</option>
              <option value="circle">Círculo</option>
              <option value="none">Nenhuma</option>
            </select>
          </div>

          <div class="we-section-title">Sobrescrita de Material</div>
          <div class="we-field we-inline-field">
            <label>Aparência</label>
            <select id="we-insp-tint-mode" class="we-select">
              <option value="">Padrão</option>
              <option value="weathered">Envelhecido</option>
              <option value="corrupted">Corrompido</option>
            </select>
          </div>
          <div class="we-field we-inline-field">
            <label>Tonalidade</label>
            <div class="we-color-row">
              <input id="we-insp-tint-color" type="color" value="#ffffff" />
              <button id="we-insp-tint-reset" class="we-btn we-btn-xs" title="Limpar tonalidade">Limpar</button>
            </div>
          </div>

          <div class="we-insp-actions">
            <button id="we-insp-ground" class="we-btn">Apoiar no Chão</button>
            <button id="we-insp-focus" class="we-btn">Focar (F)</button>
            <button id="we-insp-duplicate" class="we-btn">Duplicar</button>
            <button id="we-insp-delete" class="we-btn we-btn-danger">Excluir (Del)</button>
          </div>
        </div>

        <!-- Lista de Objetos Autorados -->
        <div class="we-panel-header we-subheader">
          <span>OBJETOS AUTORADOS</span>
          <span id="we-outliner-count" class="we-badge">0</span>
        </div>
        <div class="we-outliner-filter">
          <input id="we-outliner-search" class="we-input" type="search" placeholder="Filtrar objetos..." />
          <label class="we-check we-check-compact" title="Exibir apenas objetos próximos da câmera">
            <input id="we-outliner-nearby" type="checkbox" checked />
            <span>Próximos</span>
          </label>
        </div>
        <div id="we-outliner-list" class="we-outliner-list"></div>

        <!-- Arquitetura de Expansão Futura -->
        <details class="we-future-drawer">
          <summary>Ferramentas Futuras</summary>
          <div id="we-future-tools" class="we-future-tools"></div>
        </details>
      </aside>

      <!-- Barra de Status Inferior -->
      <footer class="we-statusbar">
        <span id="we-status-msg">Pronto.</span>
        <span class="we-controls-hint">Dir: Órbita · Meio/Shift+Dir/Setas: Mover · Q/W/E/R: Objetos · 1-5: Terreno · Del/Backspace: Excluir</span>
        <span id="we-cursor-coords" class="we-coords">X: 0.0 · Y: 0.0 · Z: 0.0</span>
      </footer>
    `;

    return el;
  }

  _cacheElements() {
    const q = (sel) => this.root.querySelector(sel);
    this.toolButtons = Array.from(this.root.querySelectorAll('[data-tool]'));
    this.btnDuplicate = q('#we-btn-duplicate');
    this.btnDelete = q('#we-btn-delete');
    this.btnUndo = q('#we-btn-undo');
    this.btnRedo = q('#we-btn-redo');
    this.btnCameraMode = q('#we-btn-camera-mode');
    this.btnGrid = q('#we-btn-grid');
    this.btnSnap = q('#we-btn-snap');
    this.selectGridStep = q('#we-select-grid-step');
    this.selectRegion = q('#we-select-region');
    this.btnSave = q('#we-btn-save');
    this.btnLoad = q('#we-btn-load');
    this.btnExport = q('#we-btn-export');
    this.btnImportJson = q('#we-btn-import-json');
    this.inputImportJson = q('#we-input-import-json');
    this.btnExit = q('#we-btn-exit');

    this.assetSearch = q('#we-asset-search');
    this.assetCategory = q('#we-asset-category');
    this.assetCount = q('#we-asset-count');
    this.assetGrid = q('#we-asset-grid');
    this.btnImportModel = q('#we-btn-import-model');
    this.inputImportModel = q('#we-input-import-model');

    this.previewCanvas = q('#we-preview-canvas');
    this.previewName = q('#we-preview-name');
    this.previewFormat = q('#we-preview-format');
    this.previewLicense = q('#we-preview-license');
    this.btnPlaceSelected = q('#we-btn-place-selected');

    // Painel de Terreno
    this.terrainPanel = q('#we-terrain-panel');
    this.terrainModeBadge = q('#we-terrain-mode-badge');
    this.brushRadiusSlider = q('#we-brush-radius');
    this.brushRadiusVal = q('#we-brush-radius-val');
    this.brushStrengthSlider = q('#we-brush-strength');
    this.brushStrengthVal = q('#we-brush-strength-val');
    this.paintPaletteWrap = q('#we-paint-palette-wrap');
    this.matButtons = Array.from(this.root.querySelectorAll('[data-mat-channel]'));
    this.paintEraseCheck = q('#we-paint-erase');
    this.btnExitTerrain = q('#we-btn-exit-terrain');
    this.btnClearTerrain = q('#we-btn-clear-terrain');

    // Inspetor
    this.selectionBadge = q('#we-selection-badge');
    this.readonlyBanner = q('#we-readonly-banner');
    this.inspectorEmpty = q('#we-inspector-empty');
    this.inspectorBody = q('#we-inspector-body');
    this.inspName = q('#we-insp-name');
    this.inspAssetId = q('#we-insp-asset-id');
    this.inspLicense = q('#we-insp-license');
    this.posInputs = [q('#we-pos-x'), q('#we-pos-y'), q('#we-pos-z')];
    this.rotInputs = [q('#we-rot-x'), q('#we-rot-y'), q('#we-rot-z')];
    this.sclInputs = [q('#we-scl-x'), q('#we-scl-y'), q('#we-scl-z')];
    this.inspVisible = q('#we-insp-visible');
    this.inspColEnabled = q('#we-insp-col-enabled');
    this.inspColShape = q('#we-insp-col-shape');
    this.inspTintMode = q('#we-insp-tint-mode');
    this.inspTintColor = q('#we-insp-tint-color');
    this.inspTintReset = q('#we-insp-tint-reset');
    this.inspGround = q('#we-insp-ground');
    this.inspFocus = q('#we-insp-focus');
    this.inspDuplicate = q('#we-insp-duplicate');
    this.inspDelete = q('#we-insp-delete');

    // Outliner
    this.outlinerCount = q('#we-outliner-count');
    this.outlinerSearchInput = q('#we-outliner-search');
    this.outlinerNearbyCheck = q('#we-outliner-nearby');
    this.outlinerList = q('#we-outliner-list');
    this.futureToolsEl = q('#we-future-tools');

    this.statusMsg = q('#we-status-msg');
    this.cursorCoords = q('#we-cursor-coords');

    this.editor.assetLoader.attachPreviewCanvas(this.previewCanvas);
  }

  _bindEvents() {
    for (const btn of this.toolButtons) {
      btn.addEventListener('click', () => {
        this.editor.setTool(btn.dataset.tool);
        btn.blur();
      });
    }

    this.btnDuplicate.addEventListener('click', () => this.editor.duplicateSelected());
    this.btnDelete.addEventListener('click', () => this.editor.deleteSelected());
    this.btnUndo.addEventListener('click', () => this.editor.history.undo());
    this.btnRedo.addEventListener('click', () => this.editor.history.redo());
    this.btnCameraMode.addEventListener('click', () => this.editor.toggleCameraMode());
    this.btnGrid.addEventListener('click', () => this.editor.setGridVisible(!this.editor.gridVisible));
    this.btnSnap.addEventListener('click', () => this.editor.setSnapEnabled(!this.editor.snapEnabled));
    this.selectGridStep.addEventListener('change', () => this.editor.setGridStep(this.selectGridStep.value));
    this.selectRegion.addEventListener('change', () => {
      if (this.selectRegion.value) {
        this.editor.teleportCameraToRegion(this.selectRegion.value);
        this.selectRegion.value = '';
        this.selectRegion.blur();
      }
    });

    this.btnSave.addEventListener('click', () => this.editor.saveToLocalStorage());
    this.btnLoad.addEventListener('click', () => this.editor.loadFromLocalStorage());
    this.btnExport.addEventListener('click', () => this.editor.downloadWorldJson());
    this.btnImportJson.addEventListener('click', () => this.inputImportJson.click());
    this.inputImportJson.addEventListener('change', async () => {
      const file = this.inputImportJson.files?.[0];
      if (file) {
        try {
          await this.editor.importWorldJsonFile(file);
        } catch (err) {
          this.setStatus(`Erro ao importar JSON: ${err.message}`);
        }
      }
      this.inputImportJson.value = '';
    });

    this.btnExit.addEventListener('click', () => this.editor.exit());

    // Controles de Terreno
    this.brushRadiusSlider.addEventListener('input', () => {
      this.editor.setBrushRadius(this.brushRadiusSlider.value);
    });
    this.brushStrengthSlider.addEventListener('input', () => {
      this.editor.setBrushStrength(Number(this.brushStrengthSlider.value) / 100);
    });
    for (const mb of this.matButtons) {
      mb.addEventListener('click', () => {
        this.editor.setPaintMaterialChannel(Number(mb.dataset.matChannel));
      });
    }
    this.paintEraseCheck.addEventListener('change', () => {
      this.editor.setPaintEraseMode(this.paintEraseCheck.checked);
    });
    this.btnExitTerrain.addEventListener('click', () => this.editor.setTool('select'));
    this.btnClearTerrain.addEventListener('click', () => {
      if (window.confirm('Deseja limpar todas as edições manuais de relevo e pintura de terreno?')) {
        this.editor.clearAllTerrainEdits();
      }
    });

    // Busca e filtro de assets
    this.assetSearch.addEventListener('input', () => {
      this.searchQuery = this.assetSearch.value;
      this.renderAssetGrid();
    });
    this.assetCategory.addEventListener('change', () => {
      this.activeCategory = this.assetCategory.value;
      this.renderAssetGrid();
    });

    this.btnImportModel.addEventListener('click', () => this.inputImportModel.click());
    this.inputImportModel.addEventListener('change', () => {
      const file = this.inputImportModel.files?.[0];
      if (file) {
        this.editor.importLocalModelFile(file, {
          category: this.activeCategory === 'all' ? 'misc' : this.activeCategory
        });
      }
      this.inputImportModel.value = '';
    });

    // Prévia 3D interativa
    this.previewCanvas.addEventListener('pointerdown', (e) => {
      this.isDraggingPreview = true;
      this._previewDragX = e.clientX;
      this._previewDragY = e.clientY;
    });
    window.addEventListener('pointermove', (e) => {
      if (!this.isDraggingPreview) return;
      const dx = e.clientX - this._previewDragX;
      const dy = e.clientY - this._previewDragY;
      this._previewDragX = e.clientX;
      this._previewDragY = e.clientY;
      this.editor.assetLoader.rotatePreview(dx * 0.015, dy * 0.01);
    });
    window.addEventListener('pointerup', () => {
      this.isDraggingPreview = false;
    });

    this.btnPlaceSelected.addEventListener('click', () => {
      if (this.editor.selectedAssetId) {
        this.editor.startPlacementMode(this.editor.selectedAssetId);
      }
    });

    // Inspetor — edição direta
    const commitTransform = () => {
      this.editor.updateSelectedProperty({
        position: this.posInputs.map((i) => Number(i.value) || 0),
        rotationDeg: this.rotInputs.map((i) => Number(i.value) || 0),
        scale: this.sclInputs.map((i) => Math.max(0.05, Number(i.value) || 1))
      });
    };
    for (const inp of [...this.posInputs, ...this.rotInputs, ...this.sclInputs]) {
      inp.addEventListener('change', commitTransform);
    }

    this.inspName.addEventListener('change', () => {
      this.editor.updateSelectedProperty({ name: this.inspName.value });
    });
    this.inspVisible.addEventListener('change', () => {
      this.editor.updateSelectedProperty({ visible: this.inspVisible.checked });
    });
    this.inspColEnabled.addEventListener('change', () => {
      this.editor.updateSelectedProperty({ collision: { enabled: this.inspColEnabled.checked } });
    });
    this.inspColShape.addEventListener('change', () => {
      this.editor.updateSelectedProperty({ collision: { shape: this.inspColShape.value } });
    });
    this.inspTintMode.addEventListener('change', () => {
      this.editor.updateSelectedProperty({
        materialOverrides: { tintMode: this.inspTintMode.value || null }
      });
    });
    this.inspTintColor.addEventListener('change', () => {
      this.editor.updateSelectedProperty({
        materialOverrides: { tintHex: this.inspTintColor.value }
      });
    });
    this.inspTintReset.addEventListener('click', () => {
      this.inspTintColor.value = '#ffffff';
      this.inspTintMode.value = '';
      this.editor.updateSelectedProperty({
        materialOverrides: { tintHex: null, tintMode: null, roughness: null, metalness: null }
      });
    });

    this.inspGround.addEventListener('click', () => this.editor.snapSelectedToGround());
    this.inspFocus.addEventListener('click', () => this.editor.focusSelected());
    this.inspDuplicate.addEventListener('click', () => this.editor.duplicateSelected());
    this.inspDelete.addEventListener('click', () => this.editor.deleteSelected());

    // Filtros do Outliner
    this.outlinerSearchInput.addEventListener('input', () => {
      this.outlinerSearch = this.outlinerSearchInput.value.trim().toLowerCase();
      this.refreshOutliner();
    });
    this.outlinerNearbyCheck.addEventListener('change', () => {
      this.outlinerNearbyOnly = this.outlinerNearbyCheck.checked;
      this.refreshOutliner();
    });
  }

  show() {
    this.root.classList.remove('hidden');
    this.renderAssetGrid();
    this.syncTerrainToolUI();
    this.updateToolbarState();
  }

  hide() {
    this.root.classList.add('hidden');
  }

  syncTerrainToolUI() {
    const isTerrain = this.editor.isTerrainToolActive();
    this.terrainPanel.classList.toggle('hidden', !isTerrain);
    if (!isTerrain) return;

    const modeLabels = {
      sculpt_raise: 'Elevar',
      sculpt_lower: 'Rebaixar',
      sculpt_smooth: 'Suavizar',
      sculpt_flatten: 'Nivelar',
      terrain_paint: 'Pintar Material'
    };
    this.terrainModeBadge.textContent = modeLabels[this.editor.activeTool] || 'Terreno';
    this.brushRadiusSlider.value = String(this.editor.brushRadius);
    this.brushRadiusVal.textContent = `${this.editor.brushRadius.toFixed(1).replace('.', ',')} m`;
    const pct = Math.round(this.editor.brushStrength * 100);
    this.brushStrengthSlider.value = String(pct);
    this.brushStrengthVal.textContent = `${pct}%`;

    const isPaint = this.editor.activeTool === 'terrain_paint';
    this.paintPaletteWrap.classList.toggle('hidden', !isPaint);
    this.paintEraseCheck.checked = this.editor.paintEraseMode;
    for (const mb of this.matButtons) {
      const ch = Number(mb.dataset.matChannel);
      mb.classList.toggle('active', !this.editor.paintEraseMode && ch === this.editor.paintMaterialChannel);
    }
  }

  renderAssetGrid() {
    const items = editorAssetRegistry.search({
      category: this.activeCategory,
      query: this.searchQuery
    });
    this.assetCount.textContent = String(items.length);
    this.assetGrid.innerHTML = '';

    for (const item of items) {
      const card = document.createElement('div');
      card.className = 'we-asset-card';
      if (item.id === this.editor.selectedAssetId) card.classList.add('selected');
      card.dataset.assetId = item.id;
      card.draggable = true;
      card.title = `${item.name}\n${item.attribution}`;

      const thumbWrap = document.createElement('div');
      thumbWrap.className = 'we-asset-thumb';

      const cachedThumb = this.editor.assetLoader.getThumbnail(item.id);
      if (cachedThumb) {
        const img = document.createElement('img');
        img.src = cachedThumb;
        img.alt = item.name;
        thumbWrap.appendChild(img);
      } else {
        thumbWrap.innerHTML = `<span class="we-thumb-placeholder">${item.format.toUpperCase()}</span>`;
        this.editor.assetLoader.requestThumbnail(item.id, (id, dataUrl) => {
          const targetCard = this.assetGrid.querySelector(`[data-asset-id="${CSS.escape(id)}"] .we-asset-thumb`);
          if (targetCard) {
            targetCard.innerHTML = `<img src="${dataUrl}" alt="" />`;
          }
        });
      }

      const label = document.createElement('div');
      label.className = 'we-asset-name';
      label.textContent = item.name;

      card.append(thumbWrap, label);

      card.addEventListener('click', () => {
        this.editor.selectAssetForPreview(item.id);
      });
      card.addEventListener('dblclick', () => {
        this.editor.startPlacementMode(item.id);
      });
      card.addEventListener('dragstart', (e) => {
        e.dataTransfer.setData('text/ilha-asset-id', item.id);
        e.dataTransfer.effectAllowed = 'copy';
        this.editor.selectAssetForPreview(item.id);
        this.editor.beginAssetDrag(item.id);
      });

      this.assetGrid.appendChild(card);
    }
  }

  highlightAssetCard(assetId) {
    for (const el of this.assetGrid.querySelectorAll('.we-asset-card')) {
      el.classList.toggle('selected', el.dataset.assetId === assetId);
    }
  }

  updateAssetPreviewMeta(entry) {
    if (!entry) {
      this.previewName.textContent = 'Selecione um modelo';
      this.previewFormat.textContent = '—';
      this.previewLicense.textContent = 'Clique ou arraste um modelo para o cenário 3D.';
      this.btnPlaceSelected.disabled = true;
      return;
    }
    this.previewName.textContent = entry.name;
    this.previewFormat.textContent = entry.format.toUpperCase();
    this.previewLicense.textContent = `${entry.license} · ${entry.attribution}`;
    this.btnPlaceSelected.disabled = false;
  }

  updateToolbarState() {
    for (const btn of this.toolButtons) {
      btn.classList.toggle('active', btn.dataset.tool === this.editor.activeTool);
    }
    const canEditSel = this.editor.selection?.type === 'authored';
    this.btnDuplicate.disabled = !canEditSel;
    this.btnDelete.disabled = !canEditSel;
    this.btnDelete.title = canEditSel
      ? `Excluir ${this.editor.selection.data?.name || 'selecionado'} (Del / Backspace)`
      : 'Selecione um objeto autorado para excluir (Del / Backspace)';

    this.btnCameraMode.textContent =
      this.editor.cameraCtrl.mode === 'topdown' ? 'Topo' : 'Órbita';
    this.btnCameraMode.classList.toggle('active', this.editor.cameraCtrl.mode === 'topdown');

    this.btnGrid.textContent = this.editor.gridVisible ? 'Grade: On' : 'Grade: Off';
    this.btnGrid.classList.toggle('active', this.editor.gridVisible);

    this.btnSnap.textContent = this.editor.snapEnabled ? 'Snap: On' : 'Snap: Off';
    this.btnSnap.classList.toggle('active', this.editor.snapEnabled);
  }

  updateHistoryButtons({ canUndo, canRedo, undoLabel, redoLabel }) {
    this.btnUndo.disabled = !canUndo;
    this.btnRedo.disabled = !canRedo;
    this.btnUndo.title = undoLabel ? `Desfazer: ${undoLabel} (Ctrl+Z)` : 'Desfazer (Ctrl+Z)';
    this.btnRedo.title = redoLabel ? `Refazer: ${redoLabel} (Ctrl+Y)` : 'Refazer (Ctrl+Y)';
  }

  syncInspectorFromSelection() {
    const sel = this.editor.selection;
    if (!sel) {
      this.selectionBadge.textContent = 'Nenhum';
      this.selectionBadge.className = 'we-badge';
      this.readonlyBanner.classList.add('hidden');
      this.inspectorEmpty.classList.remove('hidden');
      this.inspectorBody.classList.add('hidden');
      return;
    }

    this.inspectorEmpty.classList.add('hidden');
    this.inspectorBody.classList.remove('hidden');

    const isEditable = sel.type === 'authored';
    const isProtected = sel.type === 'protected';

    if (isEditable) {
      this.selectionBadge.textContent = 'Autorado';
      this.selectionBadge.className = 'we-badge we-badge-authored';
      this.readonlyBanner.classList.add('hidden');
    } else if (isProtected) {
      this.selectionBadge.textContent = 'Protegido';
      this.selectionBadge.className = 'we-badge we-badge-protected';
      this.readonlyBanner.textContent = sel.reason || 'Objeto protegido de gameplay (somente leitura).';
      this.readonlyBanner.className = 'we-readonly-banner we-readonly-protected';
    } else {
      this.selectionBadge.textContent = 'Mundo Base';
      this.selectionBadge.className = 'we-badge we-badge-existing';
      this.readonlyBanner.textContent = sel.reason || 'Objeto do mundo base em modo somente leitura.';
      this.readonlyBanner.className = 'we-readonly-banner';
    }

    const obj = sel.object3D;
    this.posInputs[0].value = obj.position.x.toFixed(2);
    this.posInputs[1].value = obj.position.y.toFixed(2);
    this.posInputs[2].value = obj.position.z.toFixed(2);

    this.rotInputs[0].value = (obj.rotation.x * RAD2DEG).toFixed(1);
    this.rotInputs[1].value = (obj.rotation.y * RAD2DEG).toFixed(1);
    this.rotInputs[2].value = (obj.rotation.z * RAD2DEG).toFixed(1);

    this.sclInputs[0].value = obj.scale.x.toFixed(2);
    this.sclInputs[1].value = obj.scale.y.toFixed(2);
    this.sclInputs[2].value = obj.scale.z.toFixed(2);

    if (isEditable) {
      const d = sel.data;
      this.inspName.value = d.name;
      this.inspAssetId.textContent = d.assetId;
      this.inspLicense.textContent = d.metadata?.license || '—';
      this.inspVisible.checked = d.visible !== false;
      this.inspColEnabled.checked = Boolean(d.collision?.enabled);
      this.inspColShape.value = d.collision?.shape || 'box';
      this.inspTintMode.value = d.materialOverrides?.tintMode || '';
      this.inspTintColor.value = d.materialOverrides?.tintHex || '#ffffff';
    } else {
      this.inspName.value = sel.name || obj.name || 'Objeto do Mundo';
      this.inspAssetId.textContent = isProtected ? 'protegido_gameplay' : 'mundo_base';
      this.inspLicense.textContent = 'Conteúdo preservado do jogo';
      this.inspVisible.checked = obj.visible;
      this.inspColEnabled.checked = true;
      this.inspColShape.value = 'box';
      this.inspTintMode.value = '';
      this.inspTintColor.value = '#ffffff';
    }

    const editControls = [
      this.inspName, ...this.posInputs, ...this.rotInputs, ...this.sclInputs,
      this.inspVisible, this.inspColEnabled, this.inspColShape,
      this.inspTintMode, this.inspTintColor, this.inspTintReset,
      this.inspGround, this.inspDuplicate, this.inspDelete
    ];
    for (const c of editControls) c.disabled = !isEditable;
  }

  refreshOutliner() {
    const all = Array.from(this.editor.placements.values());
    const focus = this.editor.cameraCtrl?.target || { x: 0, z: 15 };
    const q = this.outlinerSearch;

    let filtered = all.filter((rec) => {
      if (q) {
        const match =
          rec.data.name.toLowerCase().includes(q) ||
          rec.data.assetId.toLowerCase().includes(q) ||
          (rec.data.metadata?.region || '').toLowerCase().includes(q);
        if (!match) return false;
      }
      if (this.outlinerNearbyOnly && !q) {
        const dx = rec.data.position[0] - focus.x;
        const dz = rec.data.position[2] - focus.z;
        if (dx * dx + dz * dz > 260 * 260) return false;
      }
      return true;
    });

    // Ordena por distância da câmera para facilitar edição local
    filtered.sort((a, b) => {
      const da = Math.hypot(a.data.position[0] - focus.x, a.data.position[2] - focus.z);
      const db = Math.hypot(b.data.position[0] - focus.x, b.data.position[2] - focus.z);
      return da - db;
    });

    this.outlinerCount.textContent = `${filtered.length}/${all.length}`;
    this.outlinerList.innerHTML = '';

    if (filtered.length === 0) {
      this.outlinerList.innerHTML =
        '<div class="we-outliner-empty">Nenhum objeto autorado nesta área. Desmarque "Próximos" para ver o mundo todo.</div>';
      return;
    }

    const limit = Math.min(filtered.length, 120);
    for (let i = 0; i < limit; i++) {
      const rec = filtered[i];
      const row = document.createElement('div');
      row.className = 'we-outliner-row';
      if (rec.data.visible === false) row.classList.add('is-hidden');
      row.dataset.id = rec.data.id;
      if (this.editor.selection?.id === rec.data.id) row.classList.add('selected');

      const nameEl = document.createElement('span');
      nameEl.className = 'we-outliner-name';
      nameEl.textContent = rec.data.name;
      nameEl.title = `${rec.data.name} (${rec.data.position[0].toFixed(0)}, ${rec.data.position[2].toFixed(0)})`;

      const actions = document.createElement('span');
      actions.className = 'we-outliner-actions';

      const visBtn = document.createElement('button');
      visBtn.className = 'we-row-btn';
      visBtn.textContent = rec.data.visible === false ? '○' : '●';
      visBtn.title = rec.data.visible === false ? 'Mostrar objeto' : 'Ocultar objeto';
      visBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.editor.togglePlacementVisibility(rec.data.id);
      });

      const delBtn = document.createElement('button');
      delBtn.className = 'we-row-btn we-row-del';
      delBtn.textContent = '✕';
      delBtn.title = `Excluir ${rec.data.name}`;
      delBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.editor.deletePlacement(rec.data.id, { recordHistory: true });
      });

      actions.append(visBtn, delBtn);
      row.append(nameEl, actions);

      row.addEventListener('click', () => {
        this.editor.selectAuthored(rec.data.id);
      });
      row.addEventListener('dblclick', () => {
        this.editor.selectAuthored(rec.data.id).then(() => this.editor.focusSelected());
      });
      this.outlinerList.appendChild(row);
    }

    if (filtered.length > limit) {
      const more = document.createElement('div');
      more.className = 'we-outliner-empty';
      more.textContent = `+ ${filtered.length - limit} objetos (use o filtro acima)`;
      this.outlinerList.appendChild(more);
    }
  }

  highlightOutlinerItem(id) {
    for (const row of this.outlinerList.querySelectorAll('.we-outliner-row')) {
      row.classList.toggle('selected', row.dataset.id === id);
    }
  }

  renderFutureTools() {
    const planned = this.editor.toolRegistry.getPlannedTools();
    this.futureToolsEl.innerHTML = planned
      .map((t) => `<span class="we-future-pill" title="${t.description}">${t.label}</span>`)
      .join('');
  }

  setStatus(msg) {
    this.statusMsg.textContent = msg;
  }

  updateCursorCoords(x, y, z) {
    this.cursorCoords.textContent = `X: ${x.toFixed(1)} · Y: ${y.toFixed(1)} · Z: ${z.toFixed(1)}`;
  }
}
