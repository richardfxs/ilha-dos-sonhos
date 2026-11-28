import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { getTerrainHeight } from '../world/TerrainHeight.js';

/**
 * Constrói a Vila Medieval de Eldoria com urbanismo organizado em quarteirões,
 * ruas desobstruídas, praça central ampla, portões conectados às estradas
 * e zona rural integrada sem sobreposição de construções.
 */
export function buildEldoriaVillage(scene, assets, materials, lightPool, navGrid) {
  const group = new THREE.Group();
  group.name = 'Region_EldoriaVillage';
  scene.add(group);

  const torchPositions = [];
  const registerTorch = (x, z, yOffset = 2.6, color = 0xff7b28, intensity = 14) => {
    const ty = getTerrainHeight(x, z) + yOffset;
    torchPositions.push({ x, y: ty, z, color, intensity });
  };

  // === 1. PRAÇA CENTRAL (centro aberto em x=0, z=15) ===
  assets.place(group, 's_fountain', { x: 0, z: 15, rotY: 0, collisionRadius: 3.4 });
  assets.place(group, 'v_market_cross', { x: -6.5, z: 7.5, rotY: 0, collisionRadius: 1.45 });
  assets.place(group, 'v_stocks', { x: -7.2, z: 22.0, rotY: 0.45, collisionRadius: 0.95 });
  assets.place(group, 's_signs_kit', { piece: 'NoticeBoard', x: 6.5, z: 7.5, rotY: -0.65 });
  assets.place(group, 's_signs_kit', { piece: 'Signpost', x: 6.8, z: 22.0, rotY: -0.5 });

  const plazaLanterns = [
    [-9.5, 8.5], [9.5, 8.5], [-9.5, 21.5], [9.5, 21.5],
    [-19.5, 11.5], [19.5, 11.5], [-3.8, -5.0], [3.8, 35.0]
  ];
  for (const [lx, lz] of plazaLanterns) {
    assets.place(group, 's_signs_kit', {
      piece: 'LanternPost',
      x: lx,
      z: lz,
      rotY: lx > 0 ? -Math.PI / 2 : Math.PI / 2,
      collisionRadius: 0.55
    });
    registerTorch(lx, lz, 2.9, 0xff9238, 12);
  }

  assets.place(group, 's_banners_kit', { piece: 'Banner_TallPole', x: -4.2, z: 3.5, rotY: 0, collisionRadius: 0.45 });
  assets.place(group, 's_banners_kit', { piece: 'Banner_TallPole', x: 4.2, z: 3.5, rotY: 0, collisionRadius: 0.45 });

  // === 2. QUARTEIRÃO NORDESTE — IGREJA, POMBAL & GUARNIÇÃO ===
  assets.place(group, 'v_stone_church', { x: 13.5, z: -9.5, rotY: 0 });
  registerTorch(9.2, -0.5, 2.8, 0xffaa44, 15);
  registerTorch(17.8, -0.5, 2.8, 0xffaa44, 15);

  assets.place(group, 'v_dovecote', { x: 24.5, z: -14.5, rotY: 0.3 });
  assets.place(group, 's_knights_tent_camp', { x: 24.0, z: -2.5, rotY: -Math.PI * 0.5 });
  registerTorch(21.5, -2.5, 2.0, 0xff8030, 14);

  assets.place(group, 's_bedroom_kit', { piece: 'Table', x: 24.8, z: 4.2, rotY: -0.4, collisionRadius: 0.85, castShadow: false });
  assets.place(group, 's_bedroom_kit', { piece: 'Chest', x: 26.8, z: 3.6, rotY: -0.4, collisionRadius: 0.65, castShadow: false });

  // === 3. QUARTEIRÃO SUDESTE — MERCADO & SOBRADOS COMERCIAIS ===
  assets.place(group, 's_produce_stall', { x: 12.5, z: 22.5, rotY: -Math.PI / 2 });
  assets.place(group, 's_cloth_stall', { x: 12.5, z: 28.5, rotY: -Math.PI / 2 });
  assets.place(group, 's_fish_stall', { x: 20.5, z: 21.5, rotY: Math.PI });
  assets.place(group, 's_signs_kit', { piece: 'ShopSign', x: 9.8, z: 25.5, rotY: -Math.PI / 2, collisionRadius: 0.45 });
  assets.place(group, 's_merchant_wagon', { x: 26.0, z: 23.5, rotY: -0.2 });

  assets.place(group, 's_farm_sacks_kit', { piece: 'Basket_Apples', x: 10.6, z: 20.6, rotY: 0.4, collisionRadius: 0.6, castShadow: false });
  assets.place(group, 's_farm_sacks_kit', { piece: 'Sack_Grain', x: 14.8, z: 20.6, rotY: 0.9, collisionRadius: 0.6, castShadow: false });
  assets.place(group, 's_farm_sacks_kit', { piece: 'Sack_Open_Spilled', x: 14.8, z: 30.2, rotY: -0.6, collisionRadius: 0.65, castShadow: false });

  assets.place(group, 's_half_timbered_townhouse', { x: 11.5, z: 39.5, rotY: Math.PI });
  assets.place(group, 's_half_timbered_townhouse', { x: 19.5, z: 39.5, rotY: Math.PI });
  assets.place(group, 'v_half_timbered_house', { x: 25.5, z: 32.0, rotY: -Math.PI / 2 });

  // === 4. QUARTEIRÃO NOROESTE — FERRARIA, OFICINA & CAPELA ===
  assets.place(group, 'v_smithy', { x: -13.5, z: -2.5, rotY: 0 });
  assets.place(group, 's_blacksmith_workshop', { x: -14.0, z: -14.5, rotY: 0 });
  registerTorch(-14.0, -9.8, 2.1, 0xff5a16, 19);

  assets.place(group, 's_weapon_rack_kit', { piece: 'WeaponRack', x: -9.2, z: -8.5, rotY: 0.3, collisionRadius: 0.8, castShadow: false });
  assets.place(group, 's_weapon_rack_kit', { piece: 'ArrowBarrel', x: -18.2, z: -8.5, rotY: 0, collisionRadius: 0.55, castShadow: false });
  assets.place(group, 's_weapon_rack_kit', { piece: 'Stool_Whetstone', x: -16.8, z: -6.8, rotY: 0.9, collisionRadius: 0.55, castShadow: false });

  assets.place(group, 's_village_chapel', { x: -27.5, z: -11.5, rotY: Math.PI * 0.5 });
  assets.place(group, 's_storybook_cottage', { x: -27.5, z: 4.0, rotY: Math.PI * 0.5 });

  // === 5. QUARTEIRÃO SUDOESTE — ESTALAGEM, TAVERNA & RESIDÊNCIAS ===
  assets.place(group, 'v_village_inn', { x: -12.5, z: 25.5, rotY: Math.PI * 0.72 });
  assets.place(group, 's_feast_table', { x: -22.2, z: 21.8, rotY: 0 });
  assets.place(group, 's_tavern_bar', { x: -22.2, z: 28.5, rotY: Math.PI * 0.5 });
  assets.place(group, 's_half_timbered_tavern', { x: -30.2, z: 26.0, rotY: Math.PI * 0.5 });
  registerTorch(-19.5, 23.8, 2.7, 0xff8428, 15);

  assets.place(group, 'v_half_timbered_house', { x: -11.5, z: 39.5, rotY: Math.PI });
  assets.place(group, 'v_thatched_cottage', { x: -23.0, z: 39.5, rotY: Math.PI });
  assets.place(group, 's_farm_sacks_kit', { piece: 'Firewood_Bundle', x: -17.5, z: 36.2, rotY: 0.2, collisionRadius: 0.65, castShadow: false });

  // === 6. MURALHAS E PORTÕES FORTIFICADOS (x ∈ [-37, 32], z ∈ [-24, 48]) ===
  assets.place(group, 's_castle_gatehouse', { x: 0, z: -24.0, rotY: 0 });
  registerTorch(-3.2, -25.0, 3.6, 0xff7c26, 16);
  registerTorch(3.2, -25.0, 3.6, 0xff7c26, 16);

  assets.place(group, 'v_gatehouse', { x: 0, z: 48.0, rotY: Math.PI });
  registerTorch(-3.0, 48.5, 3.4, 0xff7c26, 15);
  registerTorch(3.0, 48.5, 3.4, 0xff7c26, 15);

  assets.place(group, 'v_gatehouse', { x: 32.0, z: 15.0, rotY: -Math.PI / 2 });
  registerTorch(33.0, 12.2, 3.4, 0xff7c26, 15);
  registerTorch(33.0, 17.8, 3.4, 0xff7c26, 15);

  assets.place(group, 'v_gatehouse', { x: -37.0, z: 15.0, rotY: Math.PI / 2 });

  const wallSegments = [
    // Parede Norte (z = -24)
    { piece: 'Tower_Round', x: -37.0, z: -24.0, rotY: 0, r: 3.1 },
    { piece: 'Wall_Straight', x: -31.2, z: -24.0, rotY: 0 },
    { piece: 'Wall_Straight', x: -25.6, z: -24.0, rotY: 0 },
    { piece: 'Wall_Straight', x: -20.0, z: -24.0, rotY: 0 },
    { piece: 'Wall_Straight', x: -14.4, z: -24.0, rotY: 0 },
    { piece: 'Wall_Straight', x: -8.8, z: -24.0, rotY: 0 },
    { piece: 'Wall_Straight', x: 8.8, z: -24.0, rotY: 0 },
    { piece: 'Wall_Straight', x: 14.4, z: -24.0, rotY: 0 },
    { piece: 'Wall_Straight', x: 20.0, z: -24.0, rotY: 0 },
    { piece: 'Wall_Straight', x: 25.8, z: -24.0, rotY: 0 },
    { piece: 'Tower_Round', x: 32.0, z: -24.0, rotY: 0, r: 3.1 },

    // Parede Leste (x = 32)
    { piece: 'Wall_Straight', x: 32.0, z: -18.2, rotY: Math.PI / 2 },
    { piece: 'Wall_Straight', x: 32.0, z: -12.6, rotY: Math.PI / 2 },
    { piece: 'Wall_Straight', x: 32.0, z: -7.0, rotY: Math.PI / 2 },
    { piece: 'Wall_Straight', x: 32.0, z: -1.4, rotY: Math.PI / 2 },
    { piece: 'Wall_Straight', x: 32.0, z: 4.2, rotY: Math.PI / 2 },
    { piece: 'Wall_Straight', x: 32.0, z: 8.8, rotY: Math.PI / 2 },
    { piece: 'Wall_Straight', x: 32.0, z: 21.2, rotY: Math.PI / 2 },
    { piece: 'Wall_Straight', x: 32.0, z: 26.8, rotY: Math.PI / 2 },
    { piece: 'Wall_Straight', x: 32.0, z: 32.4, rotY: Math.PI / 2 },
    { piece: 'Wall_Straight', x: 32.0, z: 38.0, rotY: Math.PI / 2 },
    { piece: 'Wall_Straight', x: 32.0, z: 42.6, rotY: Math.PI / 2 },
    { piece: 'Tower_Round', x: 32.0, z: 48.0, rotY: 0, r: 3.1 },

    // Parede Sul (z = 48)
    { piece: 'Wall_Straight', x: 25.8, z: 48.0, rotY: 0 },
    { piece: 'Wall_Straight', x: 20.0, z: 48.0, rotY: 0 },
    { piece: 'Wall_Straight', x: 14.4, z: 48.0, rotY: 0 },
    { piece: 'Wall_Straight', x: 8.8, z: 48.0, rotY: 0 },
    { piece: 'Wall_Straight', x: -8.8, z: 48.0, rotY: 0 },
    { piece: 'Wall_Straight', x: -14.4, z: 48.0, rotY: 0 },
    { piece: 'Wall_Straight', x: -20.0, z: 48.0, rotY: 0 },
    { piece: 'Wall_Straight', x: -25.6, z: 48.0, rotY: 0 },
    { piece: 'Wall_Straight', x: -31.2, z: 48.0, rotY: 0 },
    { piece: 'Tower_Round', x: -37.0, z: 48.0, rotY: 0, r: 3.1 },

    // Parede Oeste (x = -37)
    { piece: 'Wall_Straight', x: -37.0, z: 42.6, rotY: Math.PI / 2 },
    { piece: 'Wall_Straight', x: -37.0, z: 38.0, rotY: Math.PI / 2 },
    { piece: 'Wall_Straight', x: -37.0, z: 32.4, rotY: Math.PI / 2 },
    { piece: 'Wall_Straight', x: -37.0, z: 26.8, rotY: Math.PI / 2 },
    { piece: 'Wall_Straight', x: -37.0, z: 21.2, rotY: Math.PI / 2 },
    { piece: 'Wall_Straight', x: -37.0, z: 8.8, rotY: Math.PI / 2 },
    { piece: 'Wall_Straight', x: -37.0, z: 4.2, rotY: Math.PI / 2 },
    { piece: 'Wall_Straight', x: -37.0, z: -1.4, rotY: Math.PI / 2 },
    { piece: 'Wall_Straight', x: -37.0, z: -7.0, rotY: Math.PI / 2 },
    { piece: 'Wall_Straight', x: -37.0, z: -12.6, rotY: Math.PI / 2 },
    { piece: 'Wall_Straight', x: -37.0, z: -18.2, rotY: Math.PI / 2 }
  ];

  for (const w of wallSegments) {
    assets.place(group, 's_wall_kit', {
      piece: w.piece,
      x: w.x,
      z: w.z,
      rotY: w.rotY,
      sinkY: 0.12,
      collisionRadius: w.r ?? null
    });
  }

  assets.place(group, 's_banners_kit', { piece: 'Flag_SquareStand', x: 3.6, z: -26.8, rotY: 0, collisionRadius: 0.5 });
  assets.place(group, 's_banners_kit', { piece: 'Flag_SquareStand', x: -3.6, z: -26.8, rotY: 0, collisionRadius: 0.5 });
  assets.place(group, 's_banners_kit', { piece: 'Banner_Wall', x: 4.6, z: 49.5, rotY: 0, registerCollision: false });

  // === 7. ÁREA RURAL E ARREDORES DE ELDORIA (Fazendas, Moinhos, Campo de Treino) ===
  assets.place(group, 's_archery_range', { x: 16.0, z: -33.5, rotY: 0 });
  assets.place(group, 's_stone_windmill', { x: 25.5, z: -34.5, rotY: -0.6 });

  assets.place(group, 's_storybook_cottage', { x: -46.5, z: 5.5, rotY: Math.PI * 0.5 });
  assets.place(group, 's_horse_stable', { x: -45.5, z: 23.5, rotY: Math.PI * 0.5 });

  assets.place(group, 'v_water_mill', { x: 36.5, z: 29.0, rotY: Math.PI * 0.5, sinkY: 0.2 });
  assets.place(group, 's_water_sawmill', { x: 35.0, z: 52.5, rotY: -Math.PI * 0.5, sinkY: 0.15 });

  assets.place(group, 'v_stable', { x: -12.5, z: 56.5, rotY: Math.PI });
  assets.place(group, 'v_post_windmill', { x: -28.0, z: 58.0, rotY: 0.45 });
  assets.place(group, 'v_granary', { x: 9.0, z: 56.0, rotY: 0.3 });
  assets.place(group, 'v_tithe_barn', { x: 21.0, z: 58.0, rotY: -0.15 });
  assets.place(group, 's_hay_cart', { x: 13.5, z: 51.5, rotY: 1.1 });
  assets.place(group, 's_farm_sacks_kit', { piece: 'HayBale_Stack', x: 26.5, z: 51.5, rotY: 0.3, castShadow: false });
  assets.place(group, 's_farm_sacks_kit', { piece: 'HayBale_Round', x: -22.5, z: 55.5, rotY: 0.8, castShadow: false });

  // Cercas e lavouras em lote único (1-2 draw calls)
  buildFarmFencesAndFields(group, materials, navGrid);

  for (const t of torchPositions) {
    lightPool.addEmitter(t.x, t.y, t.z, t.color, t.intensity, 13.5, true);
  }

  return group;
}

function buildFarmFencesAndFields(parent, materials, navGrid) {
  const postBase = new THREE.CylinderGeometry(0.08, 0.1, 1.05, 6);
  const railBase = new THREE.BoxGeometry(2.2, 0.08, 0.07);
  const parts = [];
  const mat4 = new THREE.Matrix4();
  const quat = new THREE.Quaternion();
  const euler = new THREE.Euler();
  const pos = new THREE.Vector3();
  const scale = new THREE.Vector3(1, 1, 1);

  const lines = [
    [[7, 62], [27, 62]],
    [[27, 62], [27, 50]],
    [[-33, 53], [-20, 63]]
  ];

  for (const [a, b] of lines) {
    const dx = b[0] - a[0];
    const dz = b[1] - a[1];
    const len = Math.hypot(dx, dz);
    const steps = Math.max(2, Math.floor(len / 2.2));
    const angle = Math.atan2(dx, dz);

    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const px = a[0] + dx * t;
      const pz = a[1] + dz * t;
      const py = getTerrainHeight(px, pz);

      const post = postBase.clone();
      pos.set(px, py + 0.45, pz);
      quat.identity();
      mat4.compose(pos, quat, scale);
      post.applyMatrix4(mat4);
      parts.push(post.toNonIndexed());

      if (i < steps) {
        const nx = a[0] + dx * ((i + 0.5) / steps);
        const nz = a[1] + dz * ((i + 0.5) / steps);
        const ny = getTerrainHeight(nx, nz);

        euler.set(0, angle + Math.PI / 2, 0);
        quat.setFromEuler(euler);
        for (const hOff of [0.38, 0.72]) {
          const rail = railBase.clone();
          pos.set(nx, ny + hOff, nz);
          mat4.compose(pos, quat, scale);
          rail.applyMatrix4(mat4);
          parts.push(rail.toNonIndexed());
        }
        navGrid.addCircleObstacle(nx, nz, 0.55);
      }
    }
  }

  postBase.dispose();
  railBase.dispose();

  if (parts.length > 0) {
    const merged = mergeGeometries(parts, false);
    parts.forEach((p) => p.dispose());
    const fenceMesh = new THREE.Mesh(merged, materials.woodAged);
    fenceMesh.name = 'Merged_FarmFences';
    fenceMesh.castShadow = true;
    fenceMesh.receiveShadow = true;
    parent.add(fenceMesh);
  }

  // Sulcos de plantação dourada junto às fazendas
  const furrowParts = [];
  const furrowBase = new THREE.BoxGeometry(11.0, 0.14, 0.55);
  for (let row = 0; row < 5; row++) {
    const fz = 64.0 + row * 1.15;
    const fx = 17.0;
    const fy = getTerrainHeight(fx, fz);
    const furrow = furrowBase.clone();
    furrow.translate(fx, fy + 0.03, fz);
    furrowParts.push(furrow.toNonIndexed());
  }
  furrowBase.dispose();

  if (furrowParts.length > 0) {
    const mergedFurrows = mergeGeometries(furrowParts, false);
    furrowParts.forEach((p) => p.dispose());
    const cropMat = new THREE.MeshStandardMaterial({ color: 0x6b562e, roughness: 0.94 });
    const cropMesh = new THREE.Mesh(mergedFurrows, cropMat);
    cropMesh.name = 'Merged_FarmFurrows';
    cropMesh.receiveShadow = true;
    parent.add(cropMesh);
  }
}
