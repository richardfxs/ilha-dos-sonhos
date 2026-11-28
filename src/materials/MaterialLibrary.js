import * as THREE from 'three';

export class MaterialLibrary {
  constructor(textures) {
    this.textures = textures;

    this.stoneDark = new THREE.MeshStandardMaterial({
      color: 0x5c5c62,
      roughness: 0.88,
      metalness: 0.08,
      map: textures.rock,
      bumpMap: textures.stoneBump,
      bumpScale: 0.08
    });

    this.basaltObsidian = new THREE.MeshStandardMaterial({
      color: 0x3b314a,
      roughness: 0.72,
      metalness: 0.22,
      map: textures.basalt,
      bumpMap: textures.stoneBump,
      bumpScale: 0.1
    });

    this.catacombFloor = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.85,
      metalness: 0.06,
      map: textures.catacombStone,
      bumpMap: textures.stoneBump,
      bumpScale: 0.12
    });

    this.sanctuaryFlagstone = new THREE.MeshStandardMaterial({
      color: 0xd0c6de,
      roughness: 0.72,
      metalness: 0.16,
      map: textures.basalt,
      bumpMap: textures.stoneBump,
      bumpScale: 0.1
    });

    this.mossyStone = new THREE.MeshStandardMaterial({
      color: 0x5c6b58,
      roughness: 0.9,
      metalness: 0.04,
      map: textures.rock,
      bumpMap: textures.stoneBump,
      bumpScale: 0.1
    });

    this.charredStone = new THREE.MeshStandardMaterial({
      color: 0x3b3330,
      roughness: 0.94,
      metalness: 0.05,
      map: textures.rock,
      bumpMap: textures.stoneBump,
      bumpScale: 0.11
    });

    this.woodAged = new THREE.MeshStandardMaterial({
      color: 0x5c422c,
      roughness: 0.86,
      metalness: 0.04,
      bumpMap: textures.woodBump,
      bumpScale: 0.06
    });

    this.woodWet = new THREE.MeshStandardMaterial({
      color: 0x3a2e22,
      roughness: 0.65,
      metalness: 0.08,
      bumpMap: textures.woodBump,
      bumpScale: 0.07
    });

    this.barkDark = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.92,
      metalness: 0.02,
      map: textures.bark,
      bumpMap: textures.woodBump,
      bumpScale: 0.08
    });

    this.corruptedFlora = new THREE.MeshStandardMaterial({
      color: 0x2c1e36,
      emissive: 0x260d3d,
      emissiveIntensity: 0.45,
      roughness: 0.82,
      map: textures.bark
    });

    this.ironForged = new THREE.MeshStandardMaterial({
      color: 0x30333a,
      roughness: 0.48,
      metalness: 0.78
    });

    this.emberGlow = new THREE.MeshStandardMaterial({
      color: 0xff6e24,
      emissive: 0xff5a18,
      emissiveIntensity: 2.2,
      roughness: 0.5
    });

    this.torchFlame = new THREE.MeshStandardMaterial({
      color: 0xffc055,
      emissive: 0xff6e18,
      emissiveIntensity: 2.6,
      roughness: 0.3
    });

    this.arcaneGlow = new THREE.MeshStandardMaterial({
      color: 0xa45cff,
      emissive: 0x8f44ff,
      emissiveIntensity: 2.3,
      roughness: 0.35
    });

    this.caveInterior = new THREE.MeshBasicMaterial({
      color: 0x050508
    });
  }
}
