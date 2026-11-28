import * as THREE from 'three';

export class LightingSystem {
  constructor(scene, renderer) {
    this.scene = scene;
    this.renderer = renderer;

    // Luz hemisférica atmosférica
    this.hemiLight = new THREE.HemisphereLight(0x7689a8, 0x3a2f24, 0.72);
    this.scene.add(this.hemiLight);

    // Sol / Lua dramática com frustum de sombra seguindo o personagem
    this.sunLight = new THREE.DirectionalLight(0xffd7a3, 2.35);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    this.sunLight.shadow.camera.near = 6;
    this.sunLight.shadow.camera.far = 140;
    const d = 42;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.00055;
    this.sunLight.shadow.normalBias = 0.03;
    this._shadowHalfExtent = d;

    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    this.sunOffset = new THREE.Vector3(46, 62, 34);
    this._buildSkyDome();
    this._buildEnvironmentMap();
  }

  _buildSkyDome() {
    const geo = new THREE.SphereGeometry(240, 24, 16);
    this.skyUniforms = {
      uTopColor: { value: new THREE.Color(0x1e2838) },
      uHorizonColor: { value: new THREE.Color(0x5c4f44) }
    };
    const mat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: this.skyUniforms,
      vertexShader: `
        varying vec3 vPos;
        void main() {
          vPos = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 uTopColor;
        uniform vec3 uHorizonColor;
        varying vec3 vPos;
        void main() {
          float h = clamp(vPos.y * 1.4, 0.0, 1.0);
          vec3 col = mix(uHorizonColor, uTopColor, pow(h, 0.65));
          gl_FragColor = vec4(col, 1.0);
        }
      `
    });
    this.skyDome = new THREE.Mesh(geo, mat);
    this.scene.add(this.skyDome);
  }

  _buildEnvironmentMap() {
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const envScene = new THREE.Scene();
    envScene.background = new THREE.Color(0x282d38);
    const l1 = new THREE.DirectionalLight(0xffcc99, 2.0);
    l1.position.set(1, 2, 1);
    envScene.add(l1);
    const l2 = new THREE.AmbientLight(0x465266, 1.2);
    envScene.add(l2);
    const envRT = pmrem.fromScene(envScene, 0.04);
    this.scene.environment = envRT.texture;
    this.scene.environmentIntensity = 0.62;
    pmrem.dispose();
  }

  setShadowResolution(size) {
    if (this.sunLight.shadow.mapSize.x === size) return;
    this.sunLight.shadow.mapSize.set(size, size);
    if (this.sunLight.shadow.map) {
      this.sunLight.shadow.map.dispose();
      this.sunLight.shadow.map = null;
    }
  }

  update(playerPos) {
    this.skyDome.position.copy(playerPos);
    const texel = (this._shadowHalfExtent * 2) / this.sunLight.shadow.mapSize.x;
    const sx = Math.round(playerPos.x / texel) * texel;
    const sy = Math.round(playerPos.y / texel) * texel;
    const sz = Math.round(playerPos.z / texel) * texel;
    this.sunLight.target.position.set(sx, sy, sz);
    this.sunLight.position.set(sx + this.sunOffset.x, sy + this.sunOffset.y, sz + this.sunOffset.z);
  }
}
