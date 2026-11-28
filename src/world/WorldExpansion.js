import * as THREE from 'three';
import { WORLD_POIS } from '../regions/RegionConfig.js';
import { getTerrainHeight, WATER_LEVEL } from './TerrainHeight.js';

/**
 * Complemento estrutural e atmosférico do Mundo Aberto (2400×2400m):
 *
 * Todos os edifícios, ruínas, torres, muralhas, carros e props 3D GLB das 6 regiões
 * agora vivem na camada autorada do Editor de Mundo (AuthoredWorldData.js -> WorldEditor),
 * permitindo edição, movimentação e exclusão direta pelo usuário.
 *
 * WorldExpansion.js mantém sob demanda por proximidade apenas:
 * - Passarelas de madeira, píeres e estacas de palafitas sobre as águas do Pântano das Sombras
 * - Sulcos de plantação e cercados rurais nas fazendas do Vale de Eldoria
 * - Braseiros iluminados com LightPool, monólitos rúnicos e lápides em lote do Cemitério
 * - Pré-aquecimento dos templates Vinish/Shuriken usados no mundo aberto
 */

const LOAD_RADIUS = 270;
const UNLOAD_RADIUS = 380;

// Templates do AssetManager pré-aquecidos antes de releaseRawCache()
const PREWARM_SPECS = [
  ['v_post_windmill', {}],
  ['v_water_mill', {}],
  ['v_tithe_barn', {}],
  ['v_thatched_cottage', {}],
  ['v_half_timbered_house', {}],
  ['v_village_inn', {}],
  ['v_stone_church', {}],
  ['v_smithy', {}],
  ['v_stable', {}],
  ['v_granary', {}],
  ['v_dovecote', {}],
  ['v_gatehouse', {}],
  ['v_market_cross', {}],
  ['v_stocks', {}],
  ['s_castle_gatehouse', {}],
  ['s_village_chapel', {}],
  ['s_half_timbered_tavern', {}],
  ['s_archery_range', {}],
  ['s_fountain', {}],
  ['s_cloth_stall', {}],
  ['s_produce_stall', {}],
  ['s_feast_table', {}],
  ['s_knights_tent_camp', {}],
  ['s_blacksmith_workshop', {}],
  ['s_half_timbered_townhouse', {}],
  ['s_storybook_cottage', {}],
  ['s_horse_stable', {}],
  ['s_stone_windmill', {}],
  ['s_water_sawmill', {}],
  ['s_fish_stall', {}],
  ['s_merchant_wagon', {}],
  ['s_hay_cart', {}],
  ['s_siege_catapult', {}],
  ['s_wall_kit', { piece: 'Tower_Round' }],
  ['s_wall_kit', { piece: 'Wall_Straight' }],
  ['s_wall_kit', { piece: 'Wall_Corner' }],
  ['s_wall_kit', { piece: 'Wall_Gate' }],
  ['s_signs_kit', { piece: 'LanternPost' }],
  ['s_signs_kit', { piece: 'Signpost' }],
  ['s_signs_kit', { piece: 'Milestone' }],
  ['s_banners_kit', { piece: 'Banner_TallPole' }],
  ['s_farm_sacks_kit', { piece: 'Firewood_Bundle' }],
  ['s_farm_sacks_kit', { piece: 'Sack_Grain' }],
  ['s_farm_sacks_kit', { piece: 'HayBale_Stack' }],
  ['s_weapon_rack_kit', { piece: 'WeaponRack' }]
];

export class WorldExpansion {
  constructor(scene, materials, navGrid, assets = null, lightPool = null) {
    this.scene = scene;
    this.materials = materials;
    this.navGrid = navGrid;
    this.assets = assets;
    this.lightPool = lightPool;

    this.group = new THREE.Group();
    this.group.name = 'WorldExpansionGroup';
    this.scene.add(this.group);

    this.loadedPOIs = new Map();
    this.registeredLights = new Set();
    this.bridgePickMeshes = [];

    this._initSharedMaterials();
  }

  prewarmTemplates() {
    if (!this.assets || !this.assets._buildTemplate) return;
    for (const [key, opts] of PREWARM_SPECS) {
      try {
        this.assets._buildTemplate(key, opts);
      } catch (err) {
        console.warn(`[WorldExpansion] Template indisponível (${key}):`, err.message);
      }
    }
  }

  _initSharedMaterials() {
    this.ashStoneMat = new THREE.MeshStandardMaterial({
      color: 0x625b58,
      roughness: 0.9,
      metalness: 0.06
    });
    this.obsidianMat = new THREE.MeshStandardMaterial({
      color: 0x423654,
      roughness: 0.65,
      metalness: 0.2
    });
    this.cropFurrowMat = new THREE.MeshStandardMaterial({
      color: 0x735b32,
      roughness: 0.94
    });
    this.emberMat = new THREE.MeshStandardMaterial({
      color: 0xff8032,
      emissive: 0xff4e14,
      emissiveIntensity: 1.85,
      roughness: 0.38
    });
    this.arcaneVioletMat = new THREE.MeshStandardMaterial({
      color: 0xc58cff,
      emissive: 0x8236eb,
      emissiveIntensity: 1.65,
      roughness: 0.28,
      metalness: 0.2
    });
    this.emeraldRuneMat = new THREE.MeshStandardMaterial({
      color: 0x66eb9f,
      emissive: 0x1fa660,
      emissiveIntensity: 1.45,
      roughness: 0.3
    });
    this.soulBlueMat = new THREE.MeshStandardMaterial({
      color: 0x7fd4ff,
      emissive: 0x2f90db,
      emissiveIntensity: 1.5,
      roughness: 0.3
    });
  }

  _placeBrazier(group, x, z, glowMat = this.emberMat, scale = 1.0, lightHex = 0xff7b28) {
    const y = getTerrainHeight(x, z);
    const b = new THREE.Group();
    b.name = 'Braseiro';
    b.position.set(x, y, z);

    const stand = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32 * scale, 0.44 * scale, 0.9 * scale, 7),
      this.ashStoneMat
    );
    stand.position.y = 0.45 * scale;
    stand.castShadow = true;
    stand.receiveShadow = true;
    b.add(stand);

    const flame = new THREE.Mesh(new THREE.OctahedronGeometry(0.32 * scale, 1), glowMat);
    flame.position.y = 1.05 * scale;
    flame.scale.set(1, 1.35, 1);
    b.add(flame);

    group.add(b);
    if (this.lightPool && !this.registeredLights.has(group.userData.poiId)) {
      this.lightPool.addEmitter(x, y + 1.5 * scale, z, lightHex, 15, 17, true);
    }
  }

  _placeMonolith(group, x, z, height = 5.4, rotY = 0, runeMat = this.arcaneVioletMat) {
    const y = getTerrainHeight(x, z);
    const m = new THREE.Group();
    m.name = 'Monólito Rúnico';
    m.position.set(x, y, z);
    m.rotation.y = rotY;

    const stone = new THREE.Mesh(
      new THREE.CylinderGeometry(0.45, 0.84, height, 6),
      this.obsidianMat
    );
    stone.position.y = height * 0.5 - 0.15;
    stone.castShadow = true;
    stone.receiveShadow = true;
    m.add(stone);

    const runeBand = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.24, 1.02), runeMat);
    runeBand.position.y = height * 0.58;
    m.add(runeBand);

    group.add(m);
  }

  _placeTombstone(group, x, z, rotY = 0, tall = false) {
    const y = getTerrainHeight(x, z);
    const h = tall ? 1.65 : 1.08;
    const w = tall ? 0.72 : 0.58;
    const slab = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.2), this.ashStoneMat);
    slab.position.set(x, y + h * 0.45, z);
    slab.rotation.set(Math.sin(x * 3.1) * 0.09, rotY, Math.cos(z * 2.7) * 0.08);
    slab.castShadow = true;
    slab.receiveShadow = true;
    group.add(slab);
  }

  /**
   * Constrói passarela / deck de madeira elevado sobre palafitas cravadas no leito do pântano.
   */
  _placeBoardwalk(group, x1, z1, x2, z2, width = 3.2, deckY = WATER_LEVEL + 0.72) {
    const dx = x2 - x1;
    const dz = z2 - z1;
    const len = Math.hypot(dx, dz);
    if (len < 0.5) return;

    const bw = new THREE.Group();
    bw.name = 'Passarela_Pantano';
    bw.position.set((x1 + x2) * 0.5, 0, (z1 + z2) * 0.5);
    bw.rotation.y = Math.atan2(dx, dz);

    const plankMat = this.materials?.woodWet || this.ashStoneMat;
    const postMat = this.materials?.woodAged || this.ashStoneMat;

    // Tábuas do deck
    const deck = new THREE.Mesh(new THREE.BoxGeometry(width, 0.18, len), plankMat);
    deck.position.y = deckY;
    deck.castShadow = true;
    deck.receiveShadow = true;
    bw.add(deck);

    // Estacas laterais cravadas fundo no charco
    const postCount = Math.max(2, Math.round(len / 3.4) + 1);
    const postGeo = new THREE.CylinderGeometry(0.11, 0.14, 2.8, 6);
    for (let i = 0; i < postCount; i++) {
      const t = postCount === 1 ? 0.5 : i / (postCount - 1);
      const lz = -len * 0.5 + t * len;
      for (const sx of [-width * 0.44, width * 0.44]) {
        const post = new THREE.Mesh(postGeo, postMat);
        post.position.set(sx, deckY - 0.85, lz);
        post.castShadow = true;
        bw.add(post);
      }
    }

    group.add(bw);
  }

  _placeCropField(group, cx, cz, rows = 6, length = 14, rotY = 0) {
    const field = new THREE.Group();
    field.name = 'Lavoura_Rural';
    field.position.set(cx, 0, cz);
    field.rotation.y = rotY;
    const geo = new THREE.BoxGeometry(length, 0.18, 0.65);

    for (let r = 0; r < rows; r++) {
      const lz = (r - (rows - 1) * 0.5) * 1.35;
      const wx = cx + Math.sin(rotY) * lz;
      const wz = cz + Math.cos(rotY) * lz;
      const fy = getTerrainHeight(wx, wz);
      const m = new THREE.Mesh(geo, this.cropFurrowMat);
      m.position.set(0, fy + 0.04, lz);
      m.receiveShadow = true;
      field.add(m);
    }
    group.add(field);
  }

  _buildPOI(poi) {
    const g = new THREE.Group();
    g.name = `POI_Accents_${poi.id}`;
    g.userData.poiId = poi.id;
    this.group.add(g);

    const { x, z } = poi;

    switch (poi.id) {
      // ==================== VALE DE ELDORIA ====================
      case 'eldoria_destroyed_cart':
        this._placeBrazier(g, x + 3.8, z + 1.5, this.emberMat, 0.85, 0xff8c36);
        break;

      case 'eldoria_south_bandit_camp':
        this._placeBrazier(g, x, z + 0.5, this.emberMat, 0.95, 0xff7b28);
        break;

      case 'eldoria_south_inn':
        this._placeBrazier(g, x + 2, z + 2, this.emberMat, 0.9, 0xff9238);
        break;

      case 'eldoria_farms':
        this._placeCropField(g, x - 24, z + 21, 7, 16, 0.12);
        this._placeCropField(g, x + 22, z + 20, 6, 15, -0.18);
        this._placeBrazier(g, x + 2, z + 1, this.emberMat, 0.9, 0xff9238);
        break;

      case 'eldoria_east_mill':
        this._placeCropField(g, x + 16, z - 2, 5, 11, 0.25);
        this._placeBrazier(g, x + 2, z - 1, this.emberMat, 0.85, 0xff9036);
        break;

      case 'eldoria_ribeiraverde':
        this._placeCropField(g, x + 26, z + 18, 6, 15, -0.15);
        this._placeBrazier(g, x - 4, z + 4, this.emberMat, 0.95, 0xff9438);
        this._placeBrazier(g, x + 10, z - 8, this.emberMat, 0.9, 0xff9438);
        break;

      case 'eldoria_hills_crypt':
        this._placeBrazier(g, x - 5, z + 10, this.soulBlueMat, 1.05, 0x70c7ff);
        this._placeBrazier(g, x + 5, z + 10, this.soulBlueMat, 1.05, 0x70c7ff);
        break;

      case 'eldoria_west_post':
        this._placeBrazier(g, x + 1, z + 1, this.emberMat, 0.95, 0xff8830);
        break;

      case 'eldoria_saint_valerio_abbey':
        this._placeBrazier(g, x - 7, z + 14, this.emberMat, 1.0, 0xffa042);
        this._placeBrazier(g, x + 7, z + 14, this.emberMat, 1.0, 0xffa042);
        break;

      case 'eldoria_north_tower':
        this._placeBrazier(g, x + 3, z - 6, this.emberMat, 1.05, 0xff8028);
        break;

      case 'eldoria_roadside_chapel':
        this._placeBrazier(g, x + 2, z + 2, this.emberMat, 0.9, 0xff8830);
        break;

      case 'eldoria_golden_shrine':
        this._placeBrazier(g, x, z + 3, this.emberMat, 0.9, 0xffb84c);
        break;

      // ==================== FLORESTA DOS SUSSURROS ====================
      case 'forest_hunter_camp':
        this._placeBrazier(g, x, z + 1, this.emberMat, 0.9, 0xff8830);
        break;

      case 'forest_lumber_village':
        this._placeBrazier(g, x - 3, z + 1, this.emberMat, 0.95, 0xff8830);
        this._placeBrazier(g, x + 9, z + 8, this.emberMat, 0.9, 0xff8830);
        break;

      case 'forest_silvaguarda':
        this._placeCropField(g, x - 24, z + 18, 5, 13, 0.2);
        this._placeBrazier(g, x - 5, z + 6, this.emberMat, 1.0, 0xff8830);
        this._placeBrazier(g, x + 7, z - 4, this.emberMat, 0.95, 0xff8830);
        break;

      case 'forest_waterfall_glade':
        this._placeBrazier(g, x + 14, z + 12, this.emeraldRuneMat, 0.95, 0x5be39d);
        break;

      case 'forest_glade_shrine':
        this._placeMonolith(g, x, z, 5.2, 0.4, this.emeraldRuneMat);
        this._placeBrazier(g, x - 5.5, z + 5.5, this.emeraldRuneMat, 0.95, 0x5be39d);
        this._placeBrazier(g, x + 5.5, z + 5.5, this.emeraldRuneMat, 0.95, 0x5be39d);
        break;

      case 'forest_stone_circle':
        this._placeMonolith(g, x, z - 3.5, 4.6, 0.2, this.emeraldRuneMat);
        this._placeBrazier(g, x, z + 2.5, this.emeraldRuneMat, 1.15, 0x5be39d);
        break;

      case 'forest_root_catacombs':
        this._placeMonolith(g, x - 12, z + 14, 5.0, 0.3, this.emeraldRuneMat);
        this._placeMonolith(g, x + 12, z + 14, 5.0, -0.3, this.emeraldRuneMat);
        this._placeBrazier(g, x - 6, z + 14, this.emeraldRuneMat, 1.1, 0x5be39d);
        this._placeBrazier(g, x + 6, z + 14, this.emeraldRuneMat, 1.1, 0x5be39d);
        break;

      case 'forest_west_hunters':
        this._placeBrazier(g, x, z + 2, this.emberMat, 0.95, 0xff8830);
        break;

      case 'forest_witch_clearing':
        this._placeBrazier(g, x + 2, z + 3, this.emeraldRuneMat, 0.9, 0x6dff9a);
        break;

      // ==================== PÂNTANO DAS SOMBRAS (PALAFITAS & PASSARELAS) ====================
      case 'swamp_rotting_pier':
        this._placeBoardwalk(g, x - 6, z + 1, x + 12, z + 6, 3.4, WATER_LEVEL + 0.72);
        this._placeBoardwalk(g, x + 4, z + 4, x + 6, z + 15, 2.8, WATER_LEVEL + 0.68);
        this._placeBrazier(g, x + 1, z + 4, this.emeraldRuneMat, 0.95, 0x7eff9a);
        break;

      case 'swamp_delta_village':
        this._placeBoardwalk(g, x - 15, z - 2, x + 15, z - 2, 3.2, WATER_LEVEL + 0.7);
        this._placeBoardwalk(g, x - 4, z - 14, x - 4, z + 14, 3.0, WATER_LEVEL + 0.7);
        this._placeBrazier(g, x + 2, z + 3, this.emberMat, 0.95, 0xff9238);
        break;

      case 'swamp_stilt_village':
        // Passarelas conectando o núcleo da vila palafita às cabanas sobre o charco
        this._placeBoardwalk(g, x - 18, z - 6, x + 18, z - 6, 3.3, WATER_LEVEL + 0.68);
        this._placeBoardwalk(g, x - 16, z + 8, x + 16, z + 8, 3.1, WATER_LEVEL + 0.68);
        this._placeBoardwalk(g, x, z - 20, x, z + 18, 3.5, WATER_LEVEL + 0.7);
        this._placeBrazier(g, x + 2, z + 2, this.emeraldRuneMat, 1.0, 0x7eff9a);
        this._placeBrazier(g, x - 8, z - 6, this.emeraldRuneMat, 0.9, 0x7eff9a);
        break;

      case 'swamp_boardwalk_ruin':
        this._placeBoardwalk(g, x - 16, z - 10, x + 16, z + 10, 3.2, WATER_LEVEL + 0.66);
        this._placeBrazier(g, x, z + 2, this.emeraldRuneMat, 0.95, 0x7eff9a);
        break;

      case 'swamp_sunken_temple':
        this._placeBoardwalk(g, x - 8, z + 18, x + 8, z + 18, 3.8, WATER_LEVEL + 0.68);
        this._placeBoardwalk(g, x, z + 18, x, z + 28, 3.6, WATER_LEVEL + 0.68);
        this._placeBrazier(g, x - 6, z + 12, this.emeraldRuneMat, 1.15, 0x7eff9a);
        this._placeBrazier(g, x + 6, z + 12, this.emeraldRuneMat, 1.15, 0x7eff9a);
        break;

      case 'swamp_blackmarsh_fort':
        this._placeBoardwalk(g, x - 26, z + 18, x - 12, z + 18, 3.4, WATER_LEVEL + 0.72);
        this._placeBrazier(g, x - 6, z + 18, this.emberMat, 1.1, 0xff7b28);
        this._placeBrazier(g, x + 6, z + 18, this.emberMat, 1.1, 0xff7b28);
        break;

      case 'swamp_mist_crypt':
        this._placeBoardwalk(g, x, z + 15, x, z + 26, 3.2, WATER_LEVEL + 0.68);
        this._placeBrazier(g, x - 5, z + 14, this.emeraldRuneMat, 1.1, 0x6dff9a);
        this._placeBrazier(g, x + 5, z + 14, this.emeraldRuneMat, 1.1, 0x6dff9a);
        break;

      case 'swamp_marsh_outpost':
        this._placeBrazier(g, x + 2, z + 1, this.emberMat, 0.95, 0xff842c);
        break;

      case 'swamp_fisher_refuge':
        this._placeBoardwalk(g, x - 9, z + 1, x + 11, z + 2, 2.8, WATER_LEVEL + 0.64);
        this._placeBrazier(g, x + 1, z - 2, this.emeraldRuneMat, 0.88, 0x7eff9a);
        break;

      case 'swamp_totem_island':
        this._placeBrazier(g, x, z, this.emeraldRuneMat, 1.05, 0x6dff9a);
        break;

      // ==================== MONTANHAS DE FERRO ====================
      case 'mountains_collapsed_mine':
        this._placeBrazier(g, x, z + 2, this.emberMat, 1.05, 0xff7b28);
        break;

      case 'mountains_mining_hamlet':
        this._placeBrazier(g, x, z - 2, this.emberMat, 1.15, 0xff7b28);
        this._placeBrazier(g, x - 12, z - 4, this.emberMat, 1.0, 0xff7b28);
        this._placeBrazier(g, x + 14, z + 8, this.emberMat, 1.0, 0xff7b28);
        break;

      case 'mountains_east_mine_pass':
        this._placeBrazier(g, x + 1, z + 1, this.emberMat, 1.0, 0xff7b28);
        break;

      case 'mountains_blackiron_mine':
        this._placeBrazier(g, x - 7, z + 14, this.emberMat, 1.15, 0xff7b28);
        this._placeBrazier(g, x + 7, z + 14, this.emberMat, 1.15, 0xff7b28);
        break;

      case 'mountains_dwarven_fortress':
        this._placeBrazier(g, x - 7, z + 23, this.emberMat, 1.3, 0xff7b28);
        this._placeBrazier(g, x + 7, z + 23, this.emberMat, 1.3, 0xff7b28);
        this._placeBrazier(g, x - 6, z - 2, this.emberMat, 1.15, 0xff7b28);
        this._placeBrazier(g, x + 6, z - 2, this.emberMat, 1.15, 0xff7b28);
        break;

      case 'mountains_gelovale':
        this._placeBrazier(g, x - 4, z + 4, this.emberMat, 1.05, 0xff8a30);
        this._placeBrazier(g, x + 8, z - 6, this.emberMat, 1.0, 0xff8a30);
        break;

      case 'mountains_frost_tower':
        this._placeBrazier(g, x, z + 6.5, this.soulBlueMat, 1.25, 0x78ceff);
        break;

      case 'mountains_snow_monastery':
        this._placeBrazier(g, x - 6, z + 14, this.soulBlueMat, 1.2, 0x78ceff);
        this._placeBrazier(g, x + 6, z + 14, this.soulBlueMat, 1.2, 0x78ceff);
        break;

      case 'mountains_cliff_cave':
        this._placeBrazier(g, x - 4.5, z - 4.5, this.emberMat, 1.05, 0xff7b28);
        this._placeBrazier(g, x + 4.5, z - 4.5, this.emberMat, 1.05, 0xff7b28);
        break;

      case 'mountains_ice_lair':
        this._placeBrazier(g, x, z + 4, this.soulBlueMat, 1.1, 0x78ceff);
        break;

      // ==================== TERRAS DEVASTADAS ====================
      case 'wastes_survivors_bastion':
        this._placeBrazier(g, x + 2, z + 3, this.emberMat, 1.05, 0xff8c30);
        break;

      case 'wastes_burned_farm':
        this._placeBrazier(g, x - 1, z + 2, this.emberMat, 0.95, 0xff5a18);
        break;

      case 'wastes_ashvale_village':
        this._placeBrazier(g, x - 3, z + 1, this.emberMat, 1.15, 0xff5a18);
        this._placeBrazier(g, x + 6, z + 6, this.emberMat, 1.0, 0xff5a18);
        break;

      case 'wastes_west_burned_church':
        this._placeBrazier(g, x + 3, z + 5, this.emberMat, 1.0, 0xff5a18);
        break;

      case 'wastes_battlefield':
        this._placeBrazier(g, x - 6, z + 2, this.emberMat, 1.2, 0xff5a18);
        this._placeBrazier(g, x + 7, z + 4, this.emberMat, 1.15, 0xff5a18);
        break;

      case 'wastes_pedracinza_city':
        this._placeBrazier(g, x - 8, z + 8, this.emberMat, 1.2, 0xff5a18);
        this._placeBrazier(g, x + 10, z - 6, this.emberMat, 1.15, 0xff5a18);
        break;

      case 'wastes_cemetery':
        this._placeBrazier(g, x - 4.5, z + 14, this.soulBlueMat, 1.05, 0x70c7ff);
        this._placeBrazier(g, x + 4.5, z + 14, this.soulBlueMat, 1.05, 0x70c7ff);
        break;

      case 'wastes_morvath_castle':
        this._placeBrazier(g, x - 5.5, z - 2, this.emberMat, 1.35, 0xff5a18);
        this._placeBrazier(g, x + 5.5, z - 2, this.emberMat, 1.35, 0xff5a18);
        this._placeBrazier(g, x - 8, z + 26, this.emberMat, 1.25, 0xff5a18);
        this._placeBrazier(g, x + 8, z + 26, this.emberMat, 1.25, 0xff5a18);
        break;

      case 'wastes_ash_catacombs':
        this._placeBrazier(g, x - 6, z + 15, this.soulBlueMat, 1.2, 0x70c7ff);
        this._placeBrazier(g, x + 6, z + 15, this.soulBlueMat, 1.2, 0x70c7ff);
        break;

      // ==================== SANTUÁRIO PROIBIDO ====================
      case 'sanctuary_corrupted_obelisk':
        this._placeMonolith(g, x, z, 7.8, 0.35, this.arcaneVioletMat);
        this._placeBrazier(g, x - 4.5, z + 4.5, this.arcaneVioletMat, 1.15, 0xb85cff);
        this._placeBrazier(g, x + 4.5, z - 4.5, this.arcaneVioletMat, 1.15, 0xb85cff);
        break;

      case 'sanctuary_abyss_monastery':
        this._placeMonolith(g, x - 12, z + 10, 6.2, 0.3, this.arcaneVioletMat);
        this._placeBrazier(g, x - 5, z + 12, this.arcaneVioletMat, 1.1, 0xb85cff);
        this._placeBrazier(g, x + 5, z + 12, this.arcaneVioletMat, 1.1, 0xb85cff);
        break;

      case 'sanctuary_pilgrim_ruins':
        this._placeMonolith(g, x, z, 5.2, 0.3, this.arcaneVioletMat);
        this._placeBrazier(g, x - 5, z + 3, this.arcaneVioletMat, 1.05, 0xb85cff);
        this._placeBrazier(g, x + 5, z + 3, this.arcaneVioletMat, 1.05, 0xb85cff);
        break;

      case 'sanctuary_pillar_corridor':
        this._placeBrazier(g, x - 5, z + 5, this.arcaneVioletMat, 1.1, 0xb85cff);
        this._placeBrazier(g, x + 5, z - 5, this.arcaneVioletMat, 1.1, 0xb85cff);
        break;

      case 'sanctuary_ritual_arena':
        this._placeMonolith(g, x - 7, z - 7, 5.8, 0.7, this.arcaneVioletMat);
        this._placeMonolith(g, x + 7, z + 7, 5.8, -0.7, this.arcaneVioletMat);
        this._placeBrazier(g, x, z, this.arcaneVioletMat, 1.45, 0xb85cff);
        break;

      case 'sanctuary_ancients_citadel':
        this._placeMonolith(g, x - 15, z + 15, 7.6, 0.4, this.arcaneVioletMat);
        this._placeMonolith(g, x + 15, z + 15, 7.6, -0.4, this.arcaneVioletMat);
        this._placeBrazier(g, x - 6, z + 14, this.arcaneVioletMat, 1.3, 0xb85cff);
        this._placeBrazier(g, x + 6, z + 14, this.arcaneVioletMat, 1.3, 0xb85cff);
        break;

      case 'sanctuary_forbidden_temple':
        this._placeMonolith(g, x - 16, z + 13, 8.6, 0.4, this.arcaneVioletMat);
        this._placeMonolith(g, x + 16, z + 13, 8.6, -0.4, this.arcaneVioletMat);
        this._placeBrazier(g, x - 6.5, z + 13, this.arcaneVioletMat, 1.35, 0xb85cff);
        this._placeBrazier(g, x + 6.5, z + 13, this.arcaneVioletMat, 1.35, 0xb85cff);
        break;

      case 'sanctuary_shadow_labyrinth':
        this._placeMonolith(g, x - 14, z + 14, 6.8, 0.5, this.arcaneVioletMat);
        this._placeMonolith(g, x + 14, z + 14, 6.8, -0.5, this.arcaneVioletMat);
        this._placeBrazier(g, x, z + 14, this.arcaneVioletMat, 1.3, 0xb85cff);
        break;

      case 'sanctuary_forgotten_altar':
        this._placeMonolith(g, x, z - 1.5, 5.6, 0.2, this.arcaneVioletMat);
        this._placeBrazier(g, x - 4.5, z + 3.5, this.arcaneVioletMat, 1.1, 0xb85cff);
        this._placeBrazier(g, x + 4.5, z + 3.5, this.arcaneVioletMat, 1.1, 0xb85cff);
        break;
    }

    this.registeredLights.add(poi.id);
    this.loadedPOIs.set(poi.id, g);
  }

  _unloadPOI(poiId) {
    const g = this.loadedPOIs.get(poiId);
    if (!g) return;
    this.group.remove(g);
    this.loadedPOIs.delete(poiId);
  }

  updateAround(playerPos, immediate = false) {
    for (let i = 0; i < WORLD_POIS.length; i++) {
      const poi = WORLD_POIS[i];
      const d = Math.hypot(playerPos.x - poi.x, playerPos.z - poi.z);
      const isLoaded = this.loadedPOIs.has(poi.id);
      if (!isLoaded && d <= LOAD_RADIUS) {
        this._buildPOI(poi);
        if (!immediate) break;
      } else if (isLoaded && d > UNLOAD_RADIUS) {
        this._unloadPOI(poi.id);
      }
    }
  }
}
