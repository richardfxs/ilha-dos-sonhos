import * as THREE from 'three';
import { WATER_LEVEL } from '../regions/RegionConfig.js';
import { FOREST_STREAM_LEVEL, FOREST_STREAM_SPINE } from '../world/TerrainHeight.js';

// Plano de água com shader animado (ondas suaves, espuma sutil e neblina FogExp2 sincronizada)
// Cobre continuamente todo o canal do rio (Montanhas -> Eldoria -> Pântano) e as bacias do Pântano das Sombras.

export class WaterSystem {
  constructor(scene, textures) {
    this.scene = scene;
    this.time = 0;

    // Malha refinada cobrindo todo o vale fluvial + Pântano das Sombras (X: -80..1120, Z: -820..920)
    const geo = new THREE.PlaneGeometry(1200, 1740, 140, 180);
    geo.rotateX(-Math.PI / 2);

    this.uniforms = {
      uTime: { value: 0 },
      uNormalMap: { value: textures.waterNormal },
      uShallowColor: { value: new THREE.Color(0x2a5c63) },
      uDeepColor: { value: new THREE.Color(0x0f2530) },
      uSkyColor: { value: new THREE.Color(0x7c8ea8) },
      uSunDir: { value: new THREE.Vector3(0.45, 0.72, 0.42).normalize() },
      uFogColor: { value: new THREE.Color(0x3a322e) },
      uFogDensity: { value: 0.0068 }
    };

    const mat = new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      transparent: true,
      depthWrite: false,
      vertexShader: `
        uniform float uTime;
        varying vec3 vWorldPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          float wave = sin(wp.x * 0.24 + uTime * 1.45) * 0.032
                     + cos(wp.z * 0.20 - uTime * 1.15) * 0.028;
          wp.y += wave;
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform sampler2D uNormalMap;
        uniform vec3 uShallowColor;
        uniform vec3 uDeepColor;
        uniform vec3 uSkyColor;
        uniform vec3 uSunDir;
        uniform vec3 uFogColor;
        uniform float uFogDensity;

        varying vec3 vWorldPos;

        void main() {
          vec2 uv1 = vWorldPos.xz * 0.045 + vec2(uTime * 0.026, uTime * 0.018);
          vec2 uv2 = vWorldPos.xz * 0.072 - vec2(uTime * 0.02, -uTime * 0.028);

          vec3 n1 = texture2D(uNormalMap, uv1).rgb * 2.0 - 1.0;
          vec3 n2 = texture2D(uNormalMap, uv2).rgb * 2.0 - 1.0;
          vec3 normal = normalize(vec3((n1.x + n2.x) * 0.38, 1.0, (n1.y + n2.y) * 0.38));

          vec3 viewDir = normalize(cameraPosition - vWorldPos);
          float fresnel = pow(1.0 - max(dot(viewDir, normal), 0.0), 3.0);

          // Transição natural de rio claro em Eldoria para água esverdeada no Pântano das Sombras
          float swampTint = smoothstep(140.0, 420.0, vWorldPos.x);
          vec3 shallow = mix(uShallowColor, vec3(0.22, 0.33, 0.24), swampTint * 0.72);
          vec3 deep = mix(uDeepColor, vec3(0.09, 0.16, 0.12), swampTint * 0.72);

          vec3 baseCol = mix(deep, shallow, 0.48 + 0.28 * sin(vWorldPos.x * 0.05 + uTime * 0.8));
          baseCol = mix(baseCol, uSkyColor * 0.88, fresnel * 0.58);

          vec3 halfVec = normalize(uSunDir + viewDir);
          float spec = pow(max(dot(normal, halfVec), 0.0), 84.0);
          baseCol += vec3(1.0, 0.92, 0.78) * spec * 0.65;

          float foam = smoothstep(0.66, 0.94, (n1.x + n2.y) * 0.5 + 0.5);
          baseCol = mix(baseCol, vec3(0.76, 0.84, 0.86), foam * 0.14);

          // Neblina FogExp2 idêntica à cena Three.js (sem descontinuidade visual)
          float dist = length(cameraPosition - vWorldPos);
          float fogFactor = 1.0 - exp(-uFogDensity * uFogDensity * dist * dist);
          baseCol = mix(baseCol, uFogColor, clamp(fogFactor, 0.0, 1.0));

          gl_FragColor = vec4(baseCol, 0.84);
        }
      `
    });

    this.mesh = new THREE.Mesh(geo, mat);
    this.mesh.position.set(520, WATER_LEVEL, 50);
    this.mesh.renderOrder = 2;
    this.mesh.name = 'MainRiverAndSwampWater';
    this.scene.add(this.mesh);

    // Riacho da Floresta dos Sussurros + Lago da Cachoeira Oculta
    this.forestStreamMesh = this._buildForestStreamRibbon(mat);
    this.scene.add(this.forestStreamMesh);

    const pondGeo = new THREE.CircleGeometry(15.5, 32);
    pondGeo.rotateX(-Math.PI / 2);
    this.forestPondMesh = new THREE.Mesh(pondGeo, mat);
    this.forestPondMesh.position.set(-585, FOREST_STREAM_LEVEL, -340);
    this.forestPondMesh.renderOrder = 2;
    this.forestPondMesh.name = 'ForestWaterfallPond';
    this.scene.add(this.forestPondMesh);

    // Queda d'água na escarpa norte do lago da floresta
    const wfGeo = new THREE.PlaneGeometry(5.2, 6.4, 8, 12);
    this.forestWaterfallMesh = new THREE.Mesh(wfGeo, mat);
    this.forestWaterfallMesh.position.set(-585, FOREST_STREAM_LEVEL + 2.8, -354.5);
    this.forestWaterfallMesh.rotation.x = -0.18;
    this.forestWaterfallMesh.renderOrder = 3;
    this.forestWaterfallMesh.name = 'ForestWaterfallFall';
    this.scene.add(this.forestWaterfallMesh);
  }

  _buildForestStreamRibbon(waterMat) {
    const pts = FOREST_STREAM_SPINE.map(([x, z]) => new THREE.Vector3(x, FOREST_STREAM_LEVEL, z));
    const curve = new THREE.CatmullRomCurve3(pts);
    const samples = 72;
    const halfWidth = 6.2;

    const positions = [];
    const uvs = [];
    const indices = [];

    for (let i = 0; i <= samples; i++) {
      const t = i / samples;
      const p = curve.getPoint(t);
      const tan = curve.getTangent(t).normalize();
      const nx = -tan.z;
      const nz = tan.x;

      positions.push(p.x - nx * halfWidth, FOREST_STREAM_LEVEL, p.z - nz * halfWidth);
      positions.push(p.x + nx * halfWidth, FOREST_STREAM_LEVEL, p.z + nz * halfWidth);
      uvs.push(0, t * 24, 1, t * 24);

      if (i < samples) {
        const base = i * 2;
        indices.push(base, base + 1, base + 2);
        indices.push(base + 1, base + 3, base + 2);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();

    const mesh = new THREE.Mesh(geo, waterMat);
    mesh.renderOrder = 2;
    mesh.name = 'ForestStreamWater';
    return mesh;
  }

  update(dt, elapsed, sceneFog) {
    this.time = elapsed;
    this.uniforms.uTime.value = elapsed;
    if (sceneFog) {
      this.uniforms.uFogColor.value.copy(sceneFog.color);
      if (typeof sceneFog.density === 'number' && Number.isFinite(sceneFog.density)) {
        this.uniforms.uFogDensity.value = sceneFog.density;
      }
    }
  }
}
