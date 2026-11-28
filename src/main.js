import './styles/main.css';
import { installThreeAssetUrlResolver } from './core/assetUrl.js';
installThreeAssetUrlResolver();
import { EventBus } from './core/EventBus.js';
import { Engine } from './core/Engine.js';
import { InputManager } from './core/InputManager.js';
import { createProceduralTextures } from './materials/ProceduralTextures.js';
import { MaterialLibrary } from './materials/MaterialLibrary.js';
import { TerrainBuilder } from './world/TerrainBuilder.js';
import { RegionStreamer } from './world/RegionStreamer.js';
import { WorldExpansion } from './world/WorldExpansion.js';
import { ASSET_CATALOG } from './assets/AssetCatalog.js';
import { AssetManager } from './assets/AssetManager.js';
import { CharacterAssetLoader, CHARACTER_ASSETS } from './assets/CharacterAssetLoader.js';
import { NavGrid } from './navigation/NavGrid.js';
import { buildEldoriaVillage } from './regions/EldoriaVillage.js';
import { buildOuterRegions } from './regions/OuterRegions.js';
import { LightingSystem } from './lighting/LightingSystem.js';
import { AtmosphereController } from './lighting/AtmosphereController.js';
import { LightPool } from './lighting/LightPool.js';
import { WaterSystem } from './water/WaterSystem.js';
import { VegetationSystem } from './vegetation/VegetationSystem.js';
import { IsometricCamera } from './camera/IsometricCamera.js';
import { PlayerController } from './player/PlayerController.js';
import { HUD } from './ui/HUD.js';
import { DialogueUI } from './ui/DialogueUI.js';
import { PortraitRenderer } from './ui/PortraitRenderer.js';
import { buildPlayableHero } from './hero/HeroAssembler.js';
import { CityAtmosphere } from './world/CityAtmosphere.js';
import { AmbientAudio } from './audio/AmbientAudio.js';
import { SystemsRegistry } from './systems/SystemsRegistry.js';
import { NPCSystem } from './npc/NPCSystem.js';
import { CombatSystem } from './combat/CombatSystem.js';
import { CombatFeedbackUI } from './combat/CombatFeedbackUI.js';
import { ProgressionSystem } from './progression/ProgressionSystem.js';
import { ProgressionFeedbackUI } from './progression/ProgressionFeedbackUI.js';
import { TalentSystem } from './talents/TalentSystem.js';
import { TalentTreeUI } from './talents/TalentTreeUI.js';
import { SkillSystem } from './skills/SkillSystem.js';
import { SkillBarUI } from './skills/SkillBarUI.js';
import { VFXSystem } from './vfx/VFXSystem.js';
import { SaveManager } from './save/SaveManager.js';
import { QuestSystem } from './quests/QuestSystem.js';
import { InventorySystem } from './items/InventorySystem.js';
import { LootSystem } from './items/LootTable.js';
import { InventoryUI } from './ui/InventoryUI.js';
import { InventoryHeroViewer } from './ui/InventoryHeroViewer.js';
import { ItemThumbnailRenderer } from './ui/ItemThumbnailRenderer.js';
import { PremiumHUD } from './ui/PremiumHUD.js';
import { TALENT_ICON_MANIFEST } from './talents/TalentAssetManifest.js';
import { REGIONS } from './regions/RegionConfig.js';
import { AuthoredWorldRuntime } from './world/AuthoredWorldRuntime.js';
import { buildBaseAuthoredWorldData } from './world/AuthoredWorldData.js';

async function bootstrap() {
  const bus = new EventBus();
  const hud = new HUD(bus);
  const canvas = document.getElementById('game-canvas');

  hud.setLoadingProgress(0.05, 'Inicializando motor Three.js...');
  const engine = new Engine(canvas, bus);
  const input = new InputManager(canvas, bus);

  const lighting = new LightingSystem(engine.scene, engine.renderer);
  const atmosphere = new AtmosphereController(engine.scene, lighting);
  const lightPool = new LightPool(engine.scene, 4);

  hud.setLoadingProgress(0.12, 'Gerando texturas PBR e terreno aberto 2,4×2,4 km...');
  const textures = createProceduralTextures();
  const materials = new MaterialLibrary(textures);

  const terrainBuilder = new TerrainBuilder(textures);
  const terrainGroup = terrainBuilder.build(REGIONS.eldoria.spawn);
  engine.scene.add(terrainGroup);

  const water = new WaterSystem(engine.scene, textures);
  const navGrid = new NavGrid(1.0);
  const assets = new AssetManager(textures, navGrid);
  const characterLoader = new CharacterAssetLoader(textures);

  // Carregamento paralelo dos 40 GLBs de cenário, 14 personagens/equipamentos e protagonista 3D
  const allKeys = Object.keys(ASSET_CATALOG);
  const totalPreload = allKeys.length + CHARACTER_ASSETS.length;
  let preloadDone = 0;

  const heroPromise = buildPlayableHero().catch((err) => {
    console.warn('Falha ao montar herói aprovado, usando fallback knight.glb:', err);
    return null;
  });

  await Promise.all([
    assets.preloadKeys(allKeys, (_d, _t, key) => {
      preloadDone++;
      const pct = 0.16 + (preloadDone / totalPreload) * 0.66;
      hud.setLoadingProgress(pct, `Carregando mundo 3D (${preloadDone}/${totalPreload}): ${ASSET_CATALOG[key].file}`);
    }),
    characterLoader.preloadAll((_d, _t, file) => {
      preloadDone++;
      const pct = 0.16 + (preloadDone / totalPreload) * 0.66;
      hud.setLoadingProgress(pct, `Carregando mundo 3D (${preloadDone}/${totalPreload}): ${file}`);
    })
  ]);

  hud.setLoadingProgress(0.83, 'Erguendo a Vila Medieval de Eldoria...');
  const eldoriaGroup = buildEldoriaVillage(engine.scene, assets, materials, lightPool, navGrid);
  const cityAtmosphere = new CityAtmosphere(eldoriaGroup);

  hud.setLoadingProgress(0.88, 'Construindo pontes e assentamentos regionais...');
  const outerData = buildOuterRegions(engine.scene, assets, materials, lightPool, navGrid);
  const worldExpansion = new WorldExpansion(engine.scene, materials, navGrid, assets, lightPool);
  worldExpansion.prewarmTemplates();

  hud.setLoadingProgress(0.92, 'Semeando biomas, personagens e malha de navegação...');
  const vegetation = new VegetationSystem(engine.scene, navGrid, textures, materials);
  vegetation.build(REGIONS.eldoria.spawn);
  assets.releaseRawCache();

  const npcSystem = new NPCSystem(engine.scene, bus, navGrid, characterLoader);
  npcSystem.spawnAll();
  navGrid.bake();
  npcSystem.initPatrols();

  hud.setLoadingProgress(0.96, 'Finalizando minimapa e câmera isométrica...');
  hud.bakeMinimapBackground();

  const player = new PlayerController(
    engine.scene,
    engine.camera,
    navGrid,
    bus,
    {
      terrainChunks: terrainBuilder.chunks,
      bridgePickMeshes: [...outerData.bridgePickMeshes, ...worldExpansion.bridgePickMeshes]
    },
    npcSystem
  );

  let activeHero = await heroPromise;
  if (!activeHero) {
    activeHero = characterLoader.instantiateCharacter('knight.glb', {
      roleKey: 'hero_knight',
      targetHeight: 1.86,
      palette: {
        Armor: 0x303540,
        Boots: 0x261d17
      },
      attachments: [
        {
          file: 'equip-helmet-hero.glb',
          bones: ['Head'],
          targetSize: 0.44,
          centerPivot: true,
          offset: [0, 0.06, 0.01],
          palette: { Grey: 0x3b414e, DarkGrey: 0x1d2028 }
        },
        {
          file: 'equip-pauldrons.glb',
          bones: ['Torso', 'Chest'],
          targetSize: 0.86,
          centerPivot: true,
          offset: [0, 0.14, 0],
          palette: { Grey: 0x454b59 }
        },
        {
          file: 'equip-sword.glb',
          bones: ['MiddleHand.R', 'Hand.R'],
          targetSize: 1.08,
          offset: [0, 0.02, 0.12],
          palette: { Red: 0x6e1a18, Gold: 0xb89048, Metal: 0xc2cbd6, Brown: 0x3b2618 }
        }
      ]
    });
  }
  player.playerMesh.mountCharacter(activeHero);

  const isoCamera = new IsometricCamera(engine.camera, bus);
  isoCamera.snapTo(player.position);

  const streamer = new RegionStreamer(
    terrainBuilder.chunks,
    [
      { id: 'eldoria', group: eldoriaGroup, x: 0, z: 12, radius: 78 },
      ...outerData.regionGroups
    ],
    vegetation.sectors
  );
  streamer.updateImmediate(player.position);

  const systems = new SystemsRegistry(bus);
  systems.register('npcs', npcSystem);

  const combat = new CombatSystem(engine.scene, bus, navGrid, characterLoader, player);
  player.setCombatSystem(combat);
  combat.spawnEncounters();
  systems.register('combat', combat);

  const vfx = new VFXSystem(engine.scene);
  systems.register('vfx', vfx);

  const combatFeedback = new CombatFeedbackUI(bus, engine.camera, combat, player);
  const progression = new ProgressionSystem(bus);
  systems.register('progression', progression);
  const progressionFeedback = new ProgressionFeedbackUI(engine.scene, bus, engine.camera, player, progression, vfx);

  const talents = new TalentSystem(bus, progression, vfx, player);
  combat.setTalentSystem(talents, vfx);
  systems.register('talents', talents);
  const talentTreeUI = new TalentTreeUI(bus, talents);

  const inventory = new InventorySystem(bus, progression, combat);
  talents.setInventorySystem(inventory);

  // Restaura progressão, talentos, inventário e equipamentos ANTES do SkillSystem validar slots
  const saveManager = new SaveManager(bus, { progression, talents, inventory });
  const { skillSlots: savedSkillSlots } = saveManager.loadAndRestoreCharacter();
  systems.register('inventory', inventory);

  const loot = new LootSystem(bus, inventory, progression);

  // Sincroniza equipamentos visíveis no protagonista 3D (inicia em roupas comuns se nada equipado)
  player.playerMesh.applyEquipment(inventory.getEquippedMap());
  bus.on('equipment:changed', ({ equipped }) => {
    player.playerMesh.applyEquipment(equipped);
  });

  const skills = new SkillSystem(engine.scene, bus, combat, talents, player, vfx, { savedSlots: savedSkillSlots });
  systems.register('skills', skills);
  const skillBarUI = new SkillBarUI(bus, skills, talents);
  const quests = new QuestSystem(bus, progression);
  systems.register('quests', quests);
  saveManager.attachSkills(skills);
  saveManager.attachQuests(quests);
  saveManager.enableAutoSave();

  const portraitRenderer = new PortraitRenderer(engine.renderer);
  const dialogueUI = new DialogueUI(bus, engine.camera, npcSystem, portraitRenderer, quests);

  const inventoryHeroViewer = new InventoryHeroViewer(engine.renderer, bus, inventory);
  const itemThumbnailRenderer = new ItemThumbnailRenderer(engine.renderer);
  const inventoryUI = new InventoryUI(bus, inventory, talents, progression, inventoryHeroViewer, itemThumbnailRenderer);
  const premiumHUD = new PremiumHUD(bus, {
    combat,
    progression,
    talents,
    inventory,
    skillBarUI,
    inventoryUI,
    talentTreeUI,
    thumbnailRenderer: itemThumbnailRenderer
  });
  const ambientAudio = new AmbientAudio(bus);

  // Em produção usa apenas o streamer somente-leitura do mundo autorado.
  // O Editor de Mundo 3D existe exclusivamente em desenvolvimento local (import.meta.env.DEV).
  let worldEditor = null;
  let authoredWorldStreamer = null;

  if (import.meta.env.DEV) {
    const [, { WorldEditor }] = await Promise.all([
      import('./editor/editor.css'),
      import('./editor/WorldEditor.js')
    ]);
    worldEditor = new WorldEditor({
      engine,
      bus,
      input,
      assets,
      terrainBuilder,
      vegetation,
      worldExpansion,
      streamer,
      navGrid,
      lighting,
      atmosphere,
      lightPool,
      water,
      player,
      npcSystem,
      combat,
      eldoriaGroup,
      outerData
    });
    authoredWorldStreamer = worldEditor;
  } else {
    authoredWorldStreamer = new AuthoredWorldRuntime({
      engine,
      assets,
      terrainBuilder,
      navGrid
    });
  }

  bus.on('quality:request', (key) => engine.setQuality(key));
  bus.on('quality:changed', ({ preset }) => {
    lighting.setShadowResolution(preset.shadowSize);
    vegetation.setDensity(preset.vegDensity);
    streamer.setDrawDistance(preset.drawDistance);
  });

  // No teleporte carrega imediatamente apenas os 3x3 chunks/setores locais (240x240m);
  // o anel externo é preenchido progressivamente em background sem travar.
  const syncWorldOnTeleport = () => {
    terrainBuilder.updateAround(player.position, true, null, 1);
    terrainBuilder._pendingComplete = false;
    vegetation.updateAround(player.position, true, null, 1);
    vegetation._pendingComplete = false;
    worldExpansion.updateAround(player.position, true);
    authoredWorldStreamer.updateStreaming(player.position, true);
    streamer.updateImmediate(player.position);
  };

  // No boot, os 3x3 chunks iniciais já foram criados por terrainBuilder.build() e vegetation.build()
  worldExpansion.updateAround(player.position, true);
  streamer.updateImmediate(player.position);

  bus.on('player:teleportRegion', syncWorldOnTeleport);
  bus.on('player:teleportWorld', syncWorldOnTeleport);

  const moveDir = { x: 0, z: 0 };
  let prevStreamX = player.position.x;
  let prevStreamZ = player.position.z;

  engine.register((dt, elapsed) => {
    if (import.meta.env.DEV && worldEditor?.isActive) {
      worldEditor.update(dt, elapsed);
      return;
    }

    input.update(dt);
    player.update(dt);
    isoCamera.update(dt, player.position);
    lighting.update(player.position);
    atmosphere.update(dt, elapsed, player.position);
    lightPool.update(elapsed, player.position, dt);
    water.update(dt, elapsed, engine.scene.fog);
    assets.updateAnimations(dt);
    if (eldoriaGroup.visible) cityAtmosphere.update(elapsed);

    // Estima direção de deslocamento para pré-carregar chunks à frente do jogador
    const mdx = player.position.x - prevStreamX;
    const mdz = player.position.z - prevStreamZ;
    const mLen = Math.hypot(mdx, mdz);
    if (mLen > 0.01) {
      moveDir.x = mdx / mLen;
      moveDir.z = mdz / mLen;
      prevStreamX = player.position.x;
      prevStreamZ = player.position.z;
    }

    // Orçamento coordenado por frame: no máximo 1 trabalho pesado de geração (terreno OU vegetação OU nav-chunk)
    const didTerrain = terrainBuilder.updateAround(player.position, false, moveDir);
    if (!didTerrain) {
      const didVeg = vegetation.updateAround(player.position, false, moveDir);
      if (!didVeg) {
        navGrid.prewarmAround(player.position, moveDir);
      }
    }
    worldExpansion.updateAround(player.position);
    authoredWorldStreamer.updateStreaming(player.position, false);
    streamer.update(player.position);
    systems.update(dt, elapsed, player.position);
    combatFeedback.update(dt);
    progressionFeedback.update(dt);
    skillBarUI.update();
    inventoryHeroViewer.update(dt);
    dialogueUI.update(player.position);
    ambientAudio.update(dt, player.position);
    hud.updatePlayerTelemetry(player.position, player.heading);
  });

  hud.setLoadingProgress(1.0, `Mundo pronto (${allKeys.length} cenário + ${CHARACTER_ASSETS.length} personagens GLB)!`);
  lighting.update(player.position);
  atmosphere.update(10, 0, player.position);
  lightPool.update(0, player.position, 0.15);
  hud.updatePlayerTelemetry(player.position, player.heading);
  hud.showRegionBanner(REGIONS.eldoria);
  hud.hideLoading();

  engine.start();

  // Carrega a camada autorada de mundo (6 regiões) sob demanda
  if (import.meta.env.DEV && worldEditor) {
    worldEditor.restoreWorldOnBoot(buildBaseAuthoredWorldData, player.position);
    const hudTopLeft = document.getElementById('hud-top-left');
    if (hudTopLeft && !document.getElementById('btn-open-world-editor')) {
      const openEditorBtn = document.createElement('button');
      openEditorBtn.id = 'btn-open-world-editor';
      openEditorBtn.className = 'btn-open-world-editor';
      openEditorBtn.title = 'Abrir Editor de Mundo 3D (F9)';
      openEditorBtn.textContent = 'Editor de Mundo [F9]';
      openEditorBtn.addEventListener('click', () => worldEditor.enter());
      hudTopLeft.appendChild(openEditorBtn);
    }
    window.addEventListener('keydown', (e) => {
      if (e.key === 'F9') {
        e.preventDefault();
        worldEditor.toggle();
      }
    });
  } else {
    authoredWorldStreamer.loadWorld(buildBaseAuthoredWorldData, player.position);
  }

  window.__ILHA__ = {
    engine,
    player,
    isoCamera,
    assets,
    characterLoader,
    navGrid,
    terrainBuilder,
    worldExpansion,
    streamer,
    vegetation,
    npcSystem,
    combat,
    progression,
    talents,
    skills,
    quests,
    atmosphere,
    inventory,
    loot,
    saveManager,
    vfx,
    talentManifest: TALENT_ICON_MANIFEST,
    dialogueUI,
    inventoryUI,
    premiumHUD,
    portraitRenderer,
    ambientAudio,
    regions: REGIONS,
    ...(import.meta.env.DEV && worldEditor ? { worldEditor } : {})
  };
}

bootstrap().catch((err) => {
  console.error('Erro fatal ao iniciar Ilha dos Sonhos:', err);
  const status = document.getElementById('loading-status');
  if (status) status.textContent = `Erro ao carregar: ${err.message}`;
});
