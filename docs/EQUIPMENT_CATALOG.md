# Catálogo de Equipamentos, Personagens e Habilidades — Ilha dos Sonhos

Catálogo técnico organizado para o sistema de inventário, equipamentos visíveis no corpo, habilidades e conjuntos. Veja também [PROJECT_CONTEXT.md](file:///c:/Users/Particular/Desktop/Nova%20pasta/ilha-dos-sonhos/docs/PROJECT_CONTEXT.md).

---

## 1. Status Real dos Arquivos Baixados & Testados

| Categoria | Pasta | Quantidade | Formato | Origem & Licença | Atribuição | Status |
|---|---|---|---|---|---|---|
| **Armas (Espadas, Machados, Martelos, Adagas, Lança, Foice, Arcos)** | `public/assets/models/equipment/weapons/` | **21 GLBs** | `.glb` | Quaternius (`medieval_weapons_pack` + `rpg_items_pack`) · **CC0 1.0** | Não obrigatória | **Baixado e testado** |
| **Escudos** | `public/assets/models/equipment/shields/` | **5 GLBs** | `.glb` | Quaternius (`medieval_weapons_pack`) · **CC0 1.0** | Não obrigatória | **Baixado e testado** |
| **Acessórios & Consumíveis (Anéis, Amuletos, Poções, Pergaminhos)** | `public/assets/models/equipment/accessories/` | **16 GLBs** | `.glb` | Quaternius (`rpg_items_pack`) · **CC0 1.0** | Não obrigatória | **Baixado e testado** |
| **Sentinelas de Eldoria corrigidas** | `public/assets/models/characters/` | **2 modelos** (`npc-merchant.glb` sem mochila + `npc-guard-east.glb`) | `.glb` | Quaternius (`Ultimate Modular Men/Women`) · **CC0 1.0** | Não obrigatória | **Baixado e testado** |
| **Universal Base Characters (Standard)** | `public/assets/models/hero/Base Characters/Godot - UE/` e `Hairstyles/` | **2 corpos** (`Superhero_Male_FullBody`, `Superhero_Female_FullBody`) + **8 cabelos/barbas rigados** | `.gltf` + `.bin` + `.png` | Quaternius (`Universal Base Characters - Standard`) · **CC0 1.0** | Não obrigatória | **Baixado, URIs corrigidos e testado (65/65 ossos = 100%)** |
| **Modular Character Outfits - Fantasy (Standard)** | `public/assets/models/hero/outfits/Exports/glTF (Godot-Unreal)/` | **4 trajes completos** (`Male_Ranger`, `Male_Peasant`, `Female_Ranger`, `Female_Peasant`) + **20 peças modulares** + **texturas Ranger/Peasant** | `.gltf` + `.bin` + `.png` | Quaternius (`Modular Character Outfits - Fantasy Standard`) · **CC0 1.0** | Não obrigatória | **Baixado e testado (65/65 ossos e hierarquia = 100%, anti-clipping validado)** |
| **Bibliotecas de Animações UAL 1 & UAL 2 (Rig 65 ossos)** | `public/assets/models/hero/animations/` | **43 clipes** (`UAL1_Standard.glb`) + **43 clipes** (`UAL2_Standard.glb`) | `.glb` | Quaternius (`Universal Animation Library 1 & 2`) · **CC0 1.0** | Não obrigatória | **Baixado e testado (65/65 ossos = 100%)** |
| **Sprites VFX (Kenney Particle Pack)** | `public/assets/vfx/` | **24 sprites** (fogo, fumaça, faísca, magia, impacto, corte) | `.png` | Kenney (`Particle Pack`) · **CC0 1.0** | Não obrigatória | **Baixado e testado** |
| **Ícones de Habilidades (Fogo, Gelo, Raio, Sombra, Combate)** | `public/assets/icons/skills/` | **16 SVGs** | `.svg` | Game-Icons.net (autor: **Lorc**) · **CC BY 3.0** | **Sim** (creditar Lorc / Game-Icons.net) | **Baixado e testado** |

---

## 2. Itens Não Incluídos nos Pacotes Gratuitos Standard (Itch.io)

| Item Solicitado / Futuro | Situação Real Verificada | Observação |
|---|---|---|
| **`Male_Regular` (`Universal Base Characters`)** | **Ausente no pacote gratuito Standard** (`License_Standard.txt` contém `Superhero_Male_FullBody` e `Superhero_Female_FullBody`) | Exclusivo da versão Source (paga) no site Quaternius; comparação automática ativará se adicionado manualmente. |
| **Demais 10 trajes de `Modular Character Outfits - Fantasy` (ex.: Knight, Paladin, Wizard, Noble)** | **Ausentes no pacote gratuito Standard** (`outfits/License_Standard.txt` traz `Male_Ranger`, `Female_Ranger`, `Male_Peasant`, `Female_Peasant`) | Apenas os 4 trajes Standard (e 20 peças modulares) existem no pacote gratuito. |
| **Cajados & Grimórios PBR (`Sketchfab`)** | **Opcional / Pendente** | Requer login/atribuição CC BY 4.0 se adicionado futuramente. |

---

## 3. Conjuntos de Armadura — Cobertura Honesta

| Conjunto | Armas / Escudos / Acessórios Testados | Peças de Armadura (5+ slots) | Status |
|---|---|---|---|
| **Patrulheiro de Eldoria (`Male_Ranger` real)** | `Claymore.glb`, `Sword.glb`, `Shield_Heater.glb`, `Bow_Evil.glb` | **Completo e testado** (`Head_Hood`, `Body`+cintos, `Acc_Pauldron`, `Arms`+braçadeiras, `Legs`, `Feet_Boots` + variações `T_Ranger_BaseColor` / `T_Ranger_3_BaseColor`) | **Encaixado e testado na prévia (`HeroPreviewStage`, aguardando aprovação visual)** |
| **Camponês (`Male_Peasant` real)** | Acessórios gerais | **Completo** (`Body`, `Arms`, `Legs`, `Feet`) | **Validado 65/65 ossos (adequado a NPCs/início leve)** |
| **8 Conjuntos Conceituais (`EquipmentSchema.js`)** | Armas, escudos, anéis e amuletos testados | Armaduras pesadas/mágicas específicas (Knight/Paladin/Ash Lord/Ruin Knight) ausentes do Standard gratuito | **Parcial (armas/escudos/acessórios apenas — 0/8 armaduras pesadas exclusivas)** |
