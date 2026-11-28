# Inventário Completo de Assets 3D — Ilha dos Sonhos

Total de arquivos originais preservados em `../ILHA_DOS_SONHOS_ASSETS_VILA/ASSETS/`: **40 modelos GLB**
- **14 modelos Vinish.dev** (`60.271` triângulos totais, escala métrica `1.0`, texturas PBR embutidas).
- **26 modelos Shuriken Studio** (`131.354` triângulos totais, escala Roblox studs normalizada em runtime para `0.32–0.40`, materiais PBR sólidos enriquecidos proceduralmente pelo `ModelOptimizer.js`).

> Todos os arquivos originais permanecem intocados. Correções de escala, `minY`, recentralização de pivôs de kits, remoção de luzes embutidas (`KHR_lights_punctual`) e fusão de geometrias estáticas ocorrem exclusivamente em runtime.

---

## 1. Modelos Vinish.dev (14 GLBs — CC BY 4.0)

| # | Arquivo | KB | Dimensões Brutas (L×A×P m) | Escala | Dimensões Finais (m) | Pivô / minY | Nós / Meshes / Tris | Materiais / Imgs | Aplicação no Mapa |
|---|---------|----|---------------------------|--------|----------------------|-------------|---------------------|------------------|-------------------|
| 1 | `dovecote.glb` | 383 | 5.40 × 8.51 × 5.40 | 1.00 | 5.40 × 8.51 × 5.40 | Centro XZ, minY=0 | 1 / 1 / 1.805 | 7 mats / 8 imgs | Pombal junto às casas e fazendas de Eldoria |
| 2 | `gatehouse.glb` | 310 | 10.60 × 9.60 × 4.00 | 1.00 | 10.60 × 9.60 × 4.00 | Centro XZ, minY=0 | 3 / 3 / 3.064 (`Gate_Left`, `Gate_Right`) | 5 mats / 4 imgs | Portões Sul, Leste e Oeste da Vila de Eldoria |
| 3 | `granary.glb` | 432 | 4.70 × 5.28 × 4.74 | 1.00 | 4.70 × 5.28 × 4.74 | Centro XZ, minY=0 | 1 / 1 / 2.428 | 6 mats / 7 imgs | Celeiro elevado nas fazendas ao sul de Eldoria |
| 4 | `half-timbered-house.glb` | 925 | 7.10 × 9.11 × 6.75 | 1.00 | 7.10 × 9.11 × 6.75 | Centro XZ, minY=0 | 1 / 1 / 7.235 | 9 mats / 11 imgs | Casas enxaimel residenciais nas ruas de Eldoria |
| 5 | `market-cross.glb` | 32 | 4.07 × 6.60 × 4.07 | 1.00 | 4.07 × 6.60 × 4.07 | Centro XZ, minY=0 | 1 / 1 / 320 | 1 mat / 1 img | Marco histórico no lado norte da Praça Central |
| 6 | `post-windmill.glb` | 803 | 9.51 × 12.20 × 8.87 | 1.00 | 9.51 × 12.20 × 8.87 | Centro XZ, minY=0 | 2 / 2 / 5.546 (`Sails` animável) | 9 mats / 11 imgs | Moinho de vento de madeira na colina sudoeste |
| 7 | `smithy.glb` | 450 | 9.05 × 5.29 × 5.40 | 1.00 | 9.05 × 5.29 × 5.40 | Centro XZ, minY=0 | 1 / 1 / 2.053 | 10 mats / 9 imgs | Ferraria principal no distrito noroeste |
| 8 | `stable.glb` | 422 | 11.25 × 5.59 × 6.30 | 1.00 | 11.25 × 5.59 × 6.30 | Centro XZ, minY=0 | 1 / 1 / 1.387 | 8 mats / 8 imgs | Estábulo junto ao Portão Sul e estrada das fazendas |
| 9 | `stocks.glb` | 119 | 2.00 × 1.20 × 0.70 | 1.00 | 2.00 × 1.20 × 0.70 | Centro XZ, minY=0 | 1 / 1 / 800 | 2 mats / 2 imgs | Pelourinho medieval no lado oeste da praça |
| 10 | `stone-church.glb` | 447 | 7.40 × 16.01 × 18.08 | 1.00 | 7.40 × 16.01 × 18.08 | Centro XZ, minY=0 | 1 / 1 / 3.994 | 7 mats / 7 imgs | Igreja principal de pedra na elevação norte da vila |
| 11 | `thatched-cottage.glb` | 641 | 7.70 × 6.00 × 5.60 | 1.00 | 7.70 × 6.00 × 5.60 | Centro XZ, minY=0 | 1 / 1 / 4.667 | 9 mats / 11 imgs | Cabanas de colmo em Eldoria e cabana arruinada no Pântano |
| 12 | `tithe-barn.glb` | 353 | 18.80 × 9.55 × 9.10 | 1.00 | 18.80 × 9.55 × 9.10 | Centro XZ, minY=0 | 1 / 1 / 2.176 | 6 mats / 6 imgs | Grande celeiro de dízimos no distrito agrícola |
| 13 | `village-inn.glb` | 2012 | 9.80 × 12.61 × 8.70 | 1.00 | 9.80 × 12.61 × 8.70 | Centro XZ, minY=0 | 2 / 2 / 19.559 (`Inn_Sign`) | 10 mats / 12 imgs | Estalagem principal na esquina sudoeste da praça |
| 14 | `water-mill.glb` | 657 | 9.05 × 8.08 × 8.75 | 1.00 | 9.05 × 8.08 × 8.75 | Centro XZ, minY=0 | 2 / 2 / 5.237 (`Mill_Wheel` animável) | 9 mats / 9 imgs | Moinho d'água com roda giratória à margem do rio |

---

## 2. Modelos Shuriken Studio (26 GLBs — Licença Livre Shuriken Studio)

| # | Arquivo | KB | Dimensões Brutas (L×A×P) | Escala | Dimensões Finais (m) | Pivô / minY | Nós / Meshes / Tris | Materiais / Exts | Aplicação no Mapa |
|---|---------|----|--------------------------|--------|----------------------|-------------|---------------------|------------------|-------------------|
| 15 | `archery-range-set.glb` | 551 | 37.64 × 5.33 × 21.71 | 0.35 | 13.17 × 1.87 × 7.60 | Centro XZ, minY=0 | 8 / 8 / 7.544 | 9 mats / 0 imgs | Campo de treino de arqueiros na guarnição noroeste |
| 16 | `blacksmith-workshop.glb` | 448 | 29.09 × 19.70 × 20.93 | 0.36 | 10.47 × 7.09 × 7.53 | Deslocado, minY=0 | 16 / 14 / 7.640 | 11 mats / `KHR_lights_punctual` removida | Oficina aberta de forja ao lado da ferraria |
| 17 | `castle-gatehouse.glb` | 379 | 39.87 × 31.74 × 24.40 | 0.34 | 13.56 × 10.79 × 8.30 | Deslocado Z, minY=-0.04 | 130 / 127 / 6.190 | 12 mats / Emissive | Portão Norte fortificado rumo às Montanhas |
| 18 | `cloth-merchant-stall.glb` | 263 | 10.00 × 9.15 × 7.57 | 0.36 | 3.60 × 3.29 × 2.73 | Deslocado Z, minY=0 | 160 / 159 / 3.488 | 12 mats | Tenda de tecidos na feira leste da praça |
| 19 | `farm-sacks-and-bales.glb` | 235 | 20.69 × 4.94 × 14.83 | 0.36 | Kit (6 peças) | Kit multiparte, minY=0 | 6 / 6 / 4.746 | 8 mats | Kit: cestos de maçã, lenha, fardos e sacos na feira e fazendas |
| 20 | `fishmongers-market-stall.glb` | 260 | 14.32 × 9.52 × 5.33 | 0.36 | 5.16 × 3.43 × 1.92 | Deslocado Z, minY=0 | 111 / 110 / 3.846 | 11 mats / Emissive | Banca de peixeiro no mercado e junto ao rio |
| 21 | `half-timbered-tavern.glb` | 492 | 25.36 × 24.51 × 20.54 | 0.38 | 9.64 × 9.31 × 7.81 | Deslocado, minY=0 | 15 / 13 / 8.716 | 7 mats / `KHR_lights_punctual` removida | Taverna secundária / salão de festas na praça sul-oeste |
| 22 | `half-timbered-townhouse.glb` | 307 | 13.70 × 26.83 × 17.86 | 0.36 | 4.93 × 9.66 × 6.43 | Deslocado Z, minY=0 | 20 / 19 / 3.960 | 13 mats / Emissive | Sobrados estreitos na rua comercial de Eldoria |
| 23 | `knights-tent-camp.glb` | 174 | 17.11 × 14.01 × 22.74 | 0.36 | 6.16 × 5.04 × 8.19 | Deslocado Z, minY=-0.01 | 74 / 73 / 2.388 | 10 mats / Emissive | Tenda de cavaleiros na guarnição norte e acampamento avançado |
| 24 | `medieval-banners-set.glb` | 239 | 16.80 × 14.14 × 9.43 | 0.36 | Kit (5 peças) | Kit multiparte, minY=0 | 5 / 5 / 3.258 | 8 mats | Kit: estandartes nos portões, praça e Terras Devastadas |
| 25 | `medieval-bedroom-set.glb` | 246 | 17.40 × 8.03 × 18.10 | 0.35 | Kit (6 peças) | Kit multiparte, minY=0 | 96 / 89 / 4.414 | 10 mats / `KHR_lights_punctual` removida | Mobiliário do pavilhão do comandante e pátio da estalagem |
| 26 | `medieval-feast-table.glb` | 313 | 14.50 × 5.65 × 7.20 | 0.36 | 5.22 × 2.03 × 2.59 | Deslocado X, minY=0 | 108 / 104 / 5.068 | 6 mats / Emissive | Mesa de banquete sob pérgola externa da Taverna |
| 27 | `medieval-hay-cart.glb` | 255 | 5.89 × 8.15 × 10.68 | 0.36 | 2.12 × 2.93 × 3.84 | Deslocado Z, minY=0 | 35 / 34 / 4.264 | 5 mats | Carroça de feno nas estradas e fazendas |
| 28 | `medieval-horse-stable.glb` | 448 | 33.34 × 12.45 × 15.76 | 0.36 | 12.00 × 4.48 × 5.67 | Deslocado, minY=0 | 19 / 18 / 7.748 | 7 mats | Estábulo próximo ao Portão Oeste |
| 29 | `medieval-produce-stall.glb` | 322 | 11.09 × 9.13 × 7.60 | 0.36 | 3.99 × 3.29 × 2.74 | Deslocado, minY=-0.14 | 73 / 71 / 5.184 | 13 mats | Banca de hortifrúti e pão na feira leste |
| 30 | `medieval-stone-windmill.glb` | 276 | 24.78 × 28.00 × 13.46 | 0.38 | 9.42 × 10.64 × 5.11 | Deslocado, minY=0 | 19 / 18 / 4.638 | 11 mats | Moinho de pedra na colina nordeste de Eldoria |
| 31 | `medieval-water-sawmill.glb` | 458 | 48.00 × 18.75 × 30.00 | 0.34 | 16.32 × 6.38 × 10.20 | Centro XZ, minY=0 | 16 / 15 / 7.588 | 8 mats | Serraria fluvial à beira do rio ao sudeste |
| 32 | `medieval-weapon-rack.glb` | 260 | 11.53 × 7.40 × 2.60 | 0.36 | Kit (3 peças) | Kit multiparte, minY=0 | 13 / 13 / 4.144 | 8 mats | Racks de armas, barril de flechas e pedra de amolar na ferraria |
| 33 | `merchants-covered-wagon.glb` | 300 | 6.63 × 6.87 × 14.30 | 0.36 | 2.39 × 2.47 × 5.15 | Deslocado Z, minY=0 | 12 / 11 / 4.160 | 7 mats / Emissive | Carroça de mercador estacionada na feira e Portão Leste |
| 34 | `modular-castle-wall-kit.glb` | 359 | 58.03 × 21.00 × 33.31 | 0.35 | Kit (5 módulos) | Kit multiparte, minY=0 | 18 / 6 / 4.864 | 4 mats | Muralhas, torres redondas, cantos, escadas e ruínas em Eldoria/Terras Devastadas |
| 35 | `siege-catapult.glb` | 246 | 21.05 × 10.47 × 14.09 | 0.36 | 7.58 × 3.77 × 5.07 | Deslocado X, minY=-0.52 | 85 / 82 / 4.356 | 5 mats | Catapulta de cerco abandonada nas Terras Devastadas |
| 36 | `tavern-bar-counter.glb` | 321 | 17.50 × 11.00 × 10.65 | 0.36 | 6.30 × 3.96 × 3.83 | Deslocado, minY=0 | 197 / 191 / 4.466 | 16 mats / `KHR_lights_punctual` removida | Balcão de bebidas no terraço externo da Taverna |
| 37 | `thatched-storybook-cottage.glb` | 481 | 24.00 × 14.27 × 24.00 | 0.36 | 8.64 × 5.14 × 8.64 | Centro XZ, minY=0 | 296 / 289 / 5.610 | 14 mats | Casas de campo floridas nos limites oeste/sul de Eldoria |
| 38 | `village-chapel.glb` | 293 | 35.00 × 30.00 × 36.20 | 0.36 | 12.60 × 10.80 × 13.03 | Deslocado Z, minY=0 | 120 / 119 / 4.154 | 12 mats | Capela oeste da vila e versão corrompida no Santuário Proibido |
| 39 | `village-signs-set.glb` | 157 | 11.59 × 10.30 × 10.59 | 0.36 | Kit (5 peças) | Kit multiparte, minY=0 | 76 / 71 / 2.138 | 9 mats / Emissive | Kit: postes de lanterna, marcos de estrada, quadro de avisos, placas |
| 40 | `village-square-fountain.glb` | 423 | 26.97 × 12.76 × 26.97 | 0.35 | 9.44 × 4.47 × 9.44 | Centro XZ, minY=0 | 151 / 139 / 6.782 | 10 mats / Emissive | Fonte monumental no coração da Praça Central de Eldoria |

---

## 3. Kits Multiparte Extraídos em Runtime

- `modular-castle-wall-kit.glb` (`scale=0.35`): `Tower_Round` (6.5×7.35×6.5m), `Wall_Corner` (3.85×5.95×3.85m), `Wall_Gate` (5.6×5.95×1.61m), `Wall_Stairs` (5.04×5.11×1.51m), `Wall_Straight` (5.6×5.95×1.61m)
- `village-signs-set.glb` (`scale=0.36`): `LanternPost`, `Milestone`, `NoticeBoard`, `ShopSign`, `Signpost`
- `medieval-banners-set.glb` (`scale=0.36`): `Banner_TallPole`, `Banner_Wall`, `Flag_SquareStand`, `Flags_Crossed`, `Pennant_Spear`
- `farm-sacks-and-bales.glb` (`scale=0.36`): `Basket_Apples`, `Firewood_Bundle`, `HayBale_Round`, `HayBale_Stack`, `Sack_Grain`, `Sack_Open_Spilled`
- `medieval-weapon-rack.glb` (`scale=0.36`): `WeaponRack`, `ArrowBarrel`, `Stool_Whetstone`
- `medieval-bedroom-set.glb` (`scale=0.35`): `Bed`, `Chest`, `Table`, `Wardrobe`, `Rug_Fur`, `Rug_Round`
