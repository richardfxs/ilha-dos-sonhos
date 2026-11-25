import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { createMaterialLibrary } from './builders/materials.mjs';
import { exportGLB } from './builders/helpers.mjs';
import {
  buildCarousel,
  buildDropTower,
  buildFerrisWheel,
  buildLagoonBoats,
  buildPendulumShip,
  buildRollerCoaster,
  buildTeacups,
} from './builders/attractions.mjs';
import {
  buildIslandGateway,
  buildKiosk,
  buildLagoonPier,
  buildRestaurant,
  buildRestroom,
  buildSouvenirShop,
  buildStaffCenter,
  buildTicketBooth,
} from './builders/buildings.mjs';
import {
  buildBeachProps,
  buildBeachUmbrella,
  buildBench,
  buildCliffRock,
  buildCruisingBoat,
  buildDecorativeKiosk,
  buildFenceSegment,
  buildFlowerBed,
  buildFountain,
  buildGazebo,
  buildLampPost,
  buildPalmCluster,
  buildPalmFan,
  buildPalmRoyal,
  buildPalmTall,
  buildParkSign,
  buildPatioTable,
  buildPlanterPot,
  buildTrashBin,
  buildTropicalBush,
  buildTropicalTree,
  buildWoodenBridge,
} from './builders/environment.mjs';
import {
  buildBeachClub,
  buildCentralPier,
  buildCrystalLagoonRide,
  buildEnchantedTreehouse,
  buildFirstAidPost,
  buildFoodCart,
  buildHarborHotel,
  buildHorizonLighthouse,
  buildHorizonPier,
  buildLavaCoaster,
  buildLightPavilion,
  buildLuminousTower,
  buildMarinaDocks,
  buildMaritimeTerminal,
  buildMarketPlaza,
  buildMiniShopping,
  buildObsidianArch,
  buildPassengerLiner,
  buildPhotoSpot,
  buildResortPool,
  buildSuspensionBridge,
  buildTempleRuins,
  buildTouristShip,
  buildVolcanoPeak,
  buildWaterfallCave,
  buildWaterSlide,
  buildZiplineAdventure,
} from './builders/regions.mjs';

const outputDir = resolve('public/assets/models');
const materials = createMaterialLibrary();

const registry = [
  // Attractions (7)
  { id: 'ferris-wheel', category: 'attractions', file: 'attractions/ferris-wheel.glb', radius: 3.4, build: () => buildFerrisWheel(materials), animation: 'ferris' },
  { id: 'roller-coaster', category: 'attractions', file: 'attractions/roller-coaster.glb', radius: 5.3, build: () => buildRollerCoaster(materials), animation: 'coaster' },
  { id: 'carousel', category: 'attractions', file: 'attractions/carousel.glb', radius: 3.3, build: () => buildCarousel(materials), animation: 'carousel' },
  { id: 'drop-tower', category: 'attractions', file: 'attractions/drop-tower.glb', radius: 2.6, build: () => buildDropTower(materials), animation: 'drop' },
  { id: 'lagoon-boats', category: 'attractions', file: 'attractions/lagoon-boats.glb', radius: 3.9, build: () => buildLagoonBoats(materials), animation: 'boats' },
  { id: 'teacups', category: 'attractions', file: 'attractions/teacups.glb', radius: 3.0, build: () => buildTeacups(materials), animation: 'teacups' },
  { id: 'pendulum-ship', category: 'attractions', file: 'attractions/pendulum-ship.glb', radius: 3.6, build: () => buildPendulumShip(materials), animation: 'pendulum' },

  // Buildings (8)
  { id: 'island-gateway', category: 'buildings', file: 'buildings/island-gateway.glb', radius: 3.6, build: () => buildIslandGateway(materials) },
  { id: 'restaurant', category: 'buildings', file: 'buildings/restaurant.glb', radius: 2.8, build: () => buildRestaurant(materials) },
  { id: 'kiosk', category: 'buildings', file: 'buildings/kiosk.glb', radius: 1.7, build: () => buildKiosk(materials) },
  { id: 'souvenir-shop', category: 'buildings', file: 'buildings/souvenir-shop.glb', radius: 2.2, build: () => buildSouvenirShop(materials) },
  { id: 'ticket-booth', category: 'buildings', file: 'buildings/ticket-booth.glb', radius: 1.6, build: () => buildTicketBooth(materials) },
  { id: 'restroom', category: 'buildings', file: 'buildings/restroom.glb', radius: 1.9, build: () => buildRestroom(materials) },
  { id: 'staff-center', category: 'buildings', file: 'buildings/staff-center.glb', radius: 2.3, build: () => buildStaffCenter(materials) },
  { id: 'lagoon-pier', category: 'buildings', file: 'buildings/lagoon-pier.glb', radius: 4.2, build: () => buildLagoonPier(materials), animation: 'pier' },

  // Environment, Vegetation & Beach Props (22)
  { id: 'palm-tall', category: 'environment', file: 'environment/palm-tall.glb', radius: 1.1, build: () => buildPalmTall(materials) },
  { id: 'palm-fan', category: 'environment', file: 'environment/palm-fan.glb', radius: 1.15, build: () => buildPalmFan(materials) },
  { id: 'palm-royal', category: 'environment', file: 'environment/palm-royal.glb', radius: 1.2, build: () => buildPalmRoyal(materials) },
  { id: 'palm-cluster', category: 'environment', file: 'environment/palm-cluster.glb', radius: 1.4, build: () => buildPalmCluster(materials) },
  { id: 'tropical-tree', category: 'environment', file: 'environment/tropical-tree.glb', radius: 1.35, build: () => buildTropicalTree(materials) },
  { id: 'tropical-bush', category: 'environment', file: 'environment/tropical-bush.glb', radius: 0.9, build: () => buildTropicalBush(materials) },
  { id: 'flower-bed', category: 'environment', file: 'environment/flower-bed.glb', radius: 1.25, build: () => buildFlowerBed(materials) },
  { id: 'planter-pot', category: 'environment', file: 'environment/planter-pot.glb', radius: 0.65, build: () => buildPlanterPot(materials) },
  { id: 'beach-umbrella', category: 'environment', file: 'environment/beach-umbrella.glb', radius: 1.5, build: () => buildBeachUmbrella(materials) },
  { id: 'patio-table', category: 'environment', file: 'environment/patio-table.glb', radius: 1.45, build: () => buildPatioTable(materials) },
  { id: 'beach-props', category: 'environment', file: 'environment/beach-props.glb', radius: 1.1, build: () => buildBeachProps(materials) },
  { id: 'decorative-kiosk', category: 'environment', file: 'environment/decorative-kiosk.glb', radius: 1.35, build: () => buildDecorativeKiosk(materials) },
  { id: 'cruising-boat', category: 'environment', file: 'environment/cruising-boat.glb', radius: 1.8, build: () => buildCruisingBoat(materials) },
  { id: 'fountain', category: 'environment', file: 'environment/fountain.glb', radius: 2.4, build: () => buildFountain(materials), animation: 'fountain' },
  { id: 'gazebo', category: 'environment', file: 'environment/gazebo.glb', radius: 2.2, build: () => buildGazebo(materials) },
  { id: 'wooden-bridge', category: 'environment', file: 'environment/wooden-bridge.glb', radius: 3.2, build: () => buildWoodenBridge(materials) },
  { id: 'bench', category: 'environment', file: 'environment/bench.glb', radius: 0.8, build: () => buildBench(materials) },
  { id: 'lamp-post', category: 'environment', file: 'environment/lamp-post.glb', radius: 0.5, build: () => buildLampPost(materials) },
  { id: 'trash-bin', category: 'environment', file: 'environment/trash-bin.glb', radius: 0.45, build: () => buildTrashBin(materials) },
  { id: 'park-sign', category: 'environment', file: 'environment/park-sign.glb', radius: 0.65, build: () => buildParkSign(materials) },
  { id: 'fence-segment', category: 'environment', file: 'environment/fence-segment.glb', radius: 0.95, build: () => buildFenceSegment(materials) },
  { id: 'cliff-rock', category: 'environment', file: 'environment/cliff-rock.glb', radius: 1.5, build: () => buildCliffRock(materials) },

  // Regional Signature Assets (14) — Ilha da Aventura, Baía Aquática, Ilha Vulcânica, Porto das Maravilhas
  { id: 'temple-ruins', category: 'regions', file: 'regions/temple-ruins.glb', radius: 3.2, build: () => buildTempleRuins(materials) },
  { id: 'waterfall-cave', category: 'regions', file: 'regions/waterfall-cave.glb', radius: 3.6, build: () => buildWaterfallCave(materials), animation: 'waterfall' },
  { id: 'suspension-bridge', category: 'regions', file: 'regions/suspension-bridge.glb', radius: 6.5, build: () => buildSuspensionBridge(materials) },
  { id: 'zipline-adventure', category: 'regions', file: 'regions/zipline-adventure.glb', radius: 4.2, build: () => buildZiplineAdventure(materials), animation: 'zipline' },
  { id: 'water-slide', category: 'regions', file: 'regions/water-slide.glb', radius: 4.1, build: () => buildWaterSlide(materials), animation: 'waterslide' },
  { id: 'resort-pool', category: 'regions', file: 'regions/resort-pool.glb', radius: 4.2, build: () => buildResortPool(materials) },
  { id: 'beach-club', category: 'regions', file: 'regions/beach-club.glb', radius: 3.3, build: () => buildBeachClub(materials) },
  { id: 'volcano-peak', category: 'regions', file: 'regions/volcano-peak.glb', radius: 7.4, build: () => buildVolcanoPeak(materials), animation: 'volcano' },
  { id: 'lava-coaster', category: 'regions', file: 'regions/lava-coaster.glb', radius: 5.8, build: () => buildLavaCoaster(materials), animation: 'lavacoaster' },
  { id: 'obsidian-arch', category: 'regions', file: 'regions/obsidian-arch.glb', radius: 2.8, build: () => buildObsidianArch(materials) },
  { id: 'maritime-terminal', category: 'regions', file: 'regions/maritime-terminal.glb', radius: 3.8, build: () => buildMaritimeTerminal(materials) },
  { id: 'harbor-hotel', category: 'regions', file: 'regions/harbor-hotel.glb', radius: 3.8, build: () => buildHarborHotel(materials) },
  { id: 'marina-docks', category: 'regions', file: 'regions/marina-docks.glb', radius: 5.2, build: () => buildMarinaDocks(materials) },
  { id: 'market-plaza', category: 'regions', file: 'regions/market-plaza.glb', radius: 3.5, build: () => buildMarketPlaza(materials) },

  // Mega Expansion Signature Assets (6) — Grand Tourist Ship + 4 New Islands (51 + 6 = 57 total GLBs)
  { id: 'tourist-ship', category: 'regions', file: 'regions/tourist-ship.glb', radius: 4.5, build: () => buildTouristShip(materials), animation: 'ship' },
  { id: 'crystal-lagoon-ride', category: 'regions', file: 'regions/crystal-lagoon-ride.glb', radius: 4.6, build: () => buildCrystalLagoonRide(materials), animation: 'boats' },
  { id: 'enchanted-treehouse', category: 'regions', file: 'regions/enchanted-treehouse.glb', radius: 4.2, build: () => buildEnchantedTreehouse(materials) },
  { id: 'light-pavilion', category: 'regions', file: 'regions/light-pavilion.glb', radius: 4.7, build: () => buildLightPavilion(materials), animation: 'lightpavilion' },
  { id: 'horizon-lighthouse', category: 'regions', file: 'regions/horizon-lighthouse.glb', radius: 4.2, build: () => buildHorizonLighthouse(materials), animation: 'lighthouse' },
  { id: 'horizon-pier', category: 'regions', file: 'regions/horizon-pier.glb', radius: 5.5, build: () => buildHorizonPier(materials) },

  // Central Terminal Liner & Expanded Ilha das Luzes Assets (3) + Commercial/Service Assets (4) -> 64 Total GLBs!
  { id: 'passenger-liner', category: 'regions', file: 'regions/passenger-liner.glb', radius: 5.0, build: () => buildPassengerLiner(materials) },
  { id: 'central-pier', category: 'regions', file: 'regions/central-pier.glb', radius: 5.5, build: () => buildCentralPier(materials) },
  { id: 'luminous-tower', category: 'regions', file: 'regions/luminous-tower.glb', radius: 4.0, build: () => buildLuminousTower(materials), animation: 'skyring' },
  { id: 'mini-shopping', category: 'buildings', file: 'buildings/mini-shopping.glb', radius: 4.2, build: () => buildMiniShopping(materials) },
  { id: 'food-cart', category: 'buildings', file: 'buildings/food-cart.glb', radius: 1.2, build: () => buildFoodCart(materials) },
  { id: 'first-aid-post', category: 'buildings', file: 'buildings/first-aid-post.glb', radius: 2.0, build: () => buildFirstAidPost(materials) },
  { id: 'photo-spot', category: 'environment', file: 'environment/photo-spot.glb', radius: 1.4, build: () => buildPhotoSpot(materials) },
];

console.log(`Generating ${registry.length} commercial-grade park GLB assets...`);
await mkdir(outputDir, { recursive: true });

const manifestAssets = [];
let totalBytes = 0;

for (const entry of registry) {
  const model = entry.build();
  const res = await exportGLB(outputDir, entry.file, model);
  totalBytes += res.bytes;
  manifestAssets.push({
    id: entry.id,
    category: entry.category,
    file: entry.file,
    bytes: res.bytes,
    radius: entry.radius,
    animation: entry.animation || null,
  });
}

await writeFile(
  resolve(outputDir, 'manifest.json'),
  `${JSON.stringify({
    unit: 'meter',
    coordinateSystem: 'right-handed, Y up, Z forward',
    generatedBy: 'node scripts/generate-assets.mjs',
    assetCount: manifestAssets.length,
    totalBytes,
    assets: manifestAssets,
  }, null, 2)}\n`,
);

console.log(`Done! Exported ${manifestAssets.length} GLBs (${(totalBytes / 1024).toFixed(1)} KB total).`);
