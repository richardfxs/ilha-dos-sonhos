import * as THREE from 'three';

const NOISE_GLSL = /* glsl */ `
  float vfxHash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  float vfxNoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    float a = vfxHash(i);
    float b = vfxHash(i + vec2(1.0, 0.0));
    float c = vfxHash(i + vec2(0.0, 1.0));
    float d = vfxHash(i + vec2(1.0, 1.0));
    return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
  }

  float vfxFbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 4; i++) {
      v += a * vfxNoise(p);
      p = p * 2.03 + vec2(17.1, 31.7);
      a *= 0.5;
    }
    return v;
  }
`;

/**
 * Shader orgânico com ruído fBM deslizante, bordas esfumaçadas e erosão suave,
 * evitando geometria blocada ou aparência plástica.
 */
export function createNoiseScrollMaterial({
  colorA = 0xff6a1a,
  colorB = 0xffe28a,
  opacity = 0.9,
  speedU = 0.25,
  speedV = -1.1,
  noiseScale = 3.2,
  fresnelPower = 1.4,
  radialFade = 0.0,
  verticalFade = 1.0,
  blending = THREE.AdditiveBlending,
  texture = null
} = {}) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: opacity },
      uDissolve: { value: 0 },
      uColorA: { value: new THREE.Color(colorA) },
      uColorB: { value: new THREE.Color(colorB) },
      uSpeed: { value: new THREE.Vector2(speedU, speedV) },
      uNoiseScale: { value: noiseScale },
      uFresnelPower: { value: fresnelPower },
      uRadialFade: { value: radialFade },
      uVerticalFade: { value: verticalFade },
      uHasTex: { value: texture ? 1.0 : 0.0 },
      uTex: { value: texture }
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormalV;
      varying vec3 vViewPos;
      void main() {
        vUv = uv;
        vNormalV = normalize(normalMatrix * normal);
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vViewPos = -mv.xyz;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uOpacity;
      uniform float uDissolve;
      uniform vec3 uColorA;
      uniform vec3 uColorB;
      uniform vec2 uSpeed;
      uniform float uNoiseScale;
      uniform float uFresnelPower;
      uniform float uRadialFade;
      uniform float uVerticalFade;
      uniform float uHasTex;
      uniform sampler2D uTex;

      varying vec2 vUv;
      varying vec3 vNormalV;
      varying vec3 vViewPos;

      ${NOISE_GLSL}

      void main() {
        vec2 uv = vUv;
        float n1 = vfxFbm(uv * uNoiseScale + uTime * uSpeed);
        float n2 = vfxFbm(uv * (uNoiseScale * 1.8) - uTime * uSpeed * 0.7 + vec2(n1 * 0.65));
        float energy = clamp(n1 * 0.55 + n2 * 0.65, 0.0, 1.0);

        float vMask = 1.0;
        if (uVerticalFade > 0.5) {
          vMask = smoothstep(0.0, 0.22, uv.y) * smoothstep(1.0, 0.18, uv.y);
        }

        float rMask = 1.0;
        if (uRadialFade > 0.5) {
          float d = length(uv - 0.5) * 2.0;
          rMask = smoothstep(1.0, 0.25, d);
        }

        vec3 viewDir = normalize(vViewPos);
        float ndotv = abs(dot(normalize(vNormalV), viewDir));
        float edgeSoft = uFresnelPower > 0.0 ? pow(clamp(ndotv, 0.0, 1.0), uFresnelPower) : 1.0;

        float alpha = energy * vMask * rMask * edgeSoft;
        alpha = smoothstep(uDissolve, uDissolve + 0.35, alpha);

        if (uHasTex > 0.5) {
          vec4 texel = texture2D(uTex, uv);
          alpha *= max(texel.a, dot(texel.rgb, vec3(0.333)));
        }

        vec3 col = mix(uColorA, uColorB, smoothstep(0.25, 0.88, energy));
        float finalAlpha = clamp(alpha * uOpacity, 0.0, 1.0);
        if (finalAlpha < 0.004) discard;
        gl_FragColor = vec4(col * (0.9 + energy * 0.6), finalAlpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending
  });
}

/**
 * Material de partículas suaves baseado em Points + textura 512x512 com máscara
 * radial interna (elimina qualquer borda quadrada de sprite).
 */
export function createSoftParticleMaterial({
  texture = null,
  blending = THREE.AdditiveBlending
} = {}) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTex: { value: texture },
      uHasTex: { value: texture ? 1.0 : 0.0 },
      uPixelScale: { value: 290.0 }
    },
    vertexShader: /* glsl */ `
      attribute float aSize;
      attribute float aAlpha;
      attribute float aRotation;
      attribute vec3 aColor;

      varying float vAlpha;
      varying float vRotation;
      varying vec3 vColor;

      uniform float uPixelScale;

      void main() {
        vAlpha = aAlpha;
        vRotation = aRotation;
        vColor = aColor;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        float dist = max(1.0, -mv.z);
        gl_PointSize = clamp(aSize * (uPixelScale / dist), 2.0, 96.0);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uTex;
      uniform float uHasTex;

      varying float vAlpha;
      varying float vRotation;
      varying vec3 vColor;

      void main() {
        vec2 centered = gl_PointCoord - 0.5;
        float radialFalloff = smoothstep(0.5, 0.08, length(centered));

        float c = cos(vRotation);
        float s = sin(vRotation);
        vec2 rotUv = vec2(centered.x * c - centered.y * s, centered.x * s + centered.y * c) + 0.5;

        float texMask = radialFalloff;
        vec3 col = vColor;
        if (uHasTex > 0.5) {
          vec4 t = texture2D(uTex, rotUv);
          float luma = max(t.a, dot(t.rgb, vec3(0.333)));
          texMask *= luma;
          col *= mix(vec3(1.0), t.rgb + vec3(0.35), 0.35);
        }

        float outAlpha = clamp(texMask * vAlpha, 0.0, 1.0);
        if (outAlpha < 0.004) discard;
        gl_FragColor = vec4(col, outAlpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending
  });
}

/**
 * Material aditivo cintilante para arcos elétricos orgânicos e lâminas de energia.
 */
export function createLightningMaterial({
  colorCore = 0xf4fbff,
  colorGlow = 0x5aaeff,
  opacity = 1.0
} = {}) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: opacity },
      uColorCore: { value: new THREE.Color(colorCore) },
      uColorGlow: { value: new THREE.Color(colorGlow) }
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormalV;
      varying vec3 vViewPos;
      void main() {
        vUv = uv;
        vNormalV = normalize(normalMatrix * normal);
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vViewPos = -mv.xyz;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uOpacity;
      uniform vec3 uColorCore;
      uniform vec3 uColorGlow;
      varying vec2 vUv;
      varying vec3 vNormalV;
      varying vec3 vViewPos;

      void main() {
        float flicker = 0.65 + 0.35 * sin(uTime * 46.0 + vUv.x * 24.0);
        float tipFade = smoothstep(0.0, 0.12, vUv.x) * smoothstep(1.0, 0.85, vUv.x);
        float core = pow(abs(dot(normalize(vNormalV), normalize(vViewPos))), 1.2);
        vec3 col = mix(uColorGlow, uColorCore, smoothstep(0.25, 0.85, core));
        float alpha = clamp((0.35 + core * 0.65) * flicker * tipFade * uOpacity, 0.0, 1.0);
        if (alpha < 0.005) discard;
        gl_FragColor = vec4(col * 1.45, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending
  });
}

export function disposeVFXGroup(group) {
  if (!group) return;
  group.traverse((obj) => {
    if (obj.geometry) obj.geometry.dispose();
    if (obj.material) {
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of mats) m.dispose();
    }
  });
}
