import * as THREE from 'three';

const RAW_BASE = import.meta.env.BASE_URL || '/';
const NORMALIZED_BASE = RAW_BASE.endsWith('/') ? RAW_BASE : `${RAW_BASE}/`;

/**
 * Resolve caminhos absolutos `/assets/...` respeitando o `base` do Vite
 * (ex: `/` localmente e `/ilha-dos-sonhos/` no GitHub Pages).
 */
export function resolveAssetUrl(url) {
  if (typeof url !== 'string' || !url) return url;
  if (url.startsWith('/assets/')) {
    return `${NORMALIZED_BASE}${url.slice(1)}`;
  }
  return url;
}

/**
 * Configura o LoadingManager padrão do Three.js para que todos os GLTFLoader,
 * TextureLoader e FileLoader resolvam `/assets/...` sob o base path de produção.
 */
export function installThreeAssetUrlResolver() {
  THREE.DefaultLoadingManager.setURLModifier((url) => resolveAssetUrl(url));
}
