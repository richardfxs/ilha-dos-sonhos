import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import * as THREE from 'three';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Node.js Blob adapter for GLTFExporter binary GLB serialization.
if (typeof globalThis.FileReader === 'undefined') {
  globalThis.FileReader = class {
    readAsArrayBuffer(blob) {
      blob.arrayBuffer().then((result) => {
        this.result = result;
        this.onloadend?.({ target: this });
      }).catch((error) => this.onerror?.(error));
    }

    readAsDataURL(blob) {
      blob.arrayBuffer().then((result) => {
        this.result = `data:${blob.type};base64,${Buffer.from(result).toString('base64')}`;
        this.onloadend?.({ target: this });
      }).catch((error) => this.onerror?.(error));
    }
  };
}

export function addMesh(parent, geometry, material, name = 'Part', position = [0, 0, 0], rotation = [0, 0, 0], scale = [1, 1, 1]) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = name;
  mesh.position.set(...position);
  mesh.rotation.set(...rotation);
  mesh.scale.set(...scale);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

export function addBox(parent, size, material, name = 'Box', position = [0, 0, 0], rotation = [0, 0, 0]) {
  return addMesh(parent, new THREE.BoxGeometry(...size), material, name, position, rotation);
}

export function addCylinder(parent, rTop, rBot, height, segments, material, name = 'Cyl', position = [0, 0, 0], rotation = [0, 0, 0]) {
  return addMesh(parent, new THREE.CylinderGeometry(rTop, rBot, height, segments), material, name, position, rotation);
}

export function addSphere(parent, radius, wSeg, hSeg, material, name = 'Sphere', position = [0, 0, 0], scale = [1, 1, 1]) {
  return addMesh(parent, new THREE.SphereGeometry(radius, wSeg, hSeg), material, name, position, [0, 0, 0], scale);
}

export function addTorus(parent, radius, tube, rSeg, tSeg, material, name = 'Torus', position = [0, 0, 0], rotation = [0, 0, 0]) {
  return addMesh(parent, new THREE.TorusGeometry(radius, tube, rSeg, tSeg), material, name, position, rotation);
}

export function addCone(parent, radius, height, segments, material, name = 'Cone', position = [0, 0, 0], rotation = [0, 0, 0]) {
  return addMesh(parent, new THREE.ConeGeometry(radius, height, segments), material, name, position, rotation);
}

export function addTube(parent, points, radius, material, name = 'Tube', radialSegments = 8, closed = false) {
  const curve = new THREE.CatmullRomCurve3(points.map(([x, y, z]) => new THREE.Vector3(x, y, z)), closed);
  const segs = Math.max(12, points.length * 8);
  return addMesh(parent, new THREE.TubeGeometry(curve, segs, radius, radialSegments, closed), material, name);
}

export function addLathe(parent, profile, segments, material, name = 'Lathe', position = [0, 0, 0], rotation = [0, 0, 0]) {
  const pts = profile.map(([r, y]) => new THREE.Vector2(r, y));
  return addMesh(parent, new THREE.LatheGeometry(pts, segments), material, name, position, rotation);
}

export function addStripedAwning(parent, width, depth, slopeY, stripes, matA, matB, position = [0, 0, 0], rotation = [0, 0, 0]) {
  const g = new THREE.Group();
  g.position.set(...position);
  g.rotation.set(...rotation);
  const sw = width / stripes;
  const hyp = Math.hypot(depth, slopeY);
  const angle = Math.atan2(slopeY, depth);
  for (let i = 0; i < stripes; i++) {
    const x = -width / 2 + sw * (i + 0.5);
    const m = i % 2 === 0 ? matA : matB;
    addBox(g, [sw + 0.004, 0.055, hyp], m, 'AwningStrip', [x, 0, 0], [angle, 0, 0]);
    // Scalloped front valance
    addCylinder(g, sw * 0.48, sw * 0.48, 0.05, 8, m, 'Scallop', [x, -slopeY * 0.5 - 0.07, depth * 0.5], [Math.PI / 2, 0, 0]);
  }
  parent.add(g);
  return g;
}

export function addPitchedRoof(parent, width, depth, height, overhang, matRoof, matTrim, position = [0, 0, 0]) {
  const g = new THREE.Group();
  g.position.set(...position);
  const w = width + overhang * 2;
  const d = depth + overhang * 2;
  const shape = new THREE.Shape();
  shape.moveTo(-w / 2, 0);
  shape.lineTo(0, height);
  shape.lineTo(w / 2, 0);
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, { depth: d, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.03, bevelSegments: 2 });
  geo.translate(0, 0, -d / 2);
  addMesh(g, geo, matRoof, 'RoofBody');
  // Ridge beam
  addBox(g, [0.16, 0.14, d + 0.12], matTrim, 'RidgeBeam', [0, height + 0.04, 0]);
  parent.add(g);
  return g;
}

export function addHipRoof(parent, width, depth, height, matRoof, matTrim, position = [0, 0, 0]) {
  const g = new THREE.Group();
  g.position.set(...position);
  const geo = new THREE.ConeGeometry(Math.max(width, depth) * 0.74, height, 4);
  geo.rotateY(Math.PI / 4);
  geo.scale(width / Math.max(width, depth), 1, depth / Math.max(width, depth));
  addMesh(g, geo, matRoof, 'HipRoof', [0, height / 2, 0]);
  addSphere(g, 0.12, 8, 6, matTrim, 'Finial', [0, height + 0.05, 0]);
  parent.add(g);
  return g;
}

export function addPlanterBox(parent, width, depth, height, matPot, matLeaf, matFlower, position = [0, 0, 0]) {
  const g = new THREE.Group();
  g.position.set(...position);
  addBox(g, [width, height, depth], matPot, 'Pot', [0, height / 2, 0]);
  const count = Math.max(3, Math.round(width * 3.5));
  for (let i = 0; i < count; i++) {
    const t = count === 1 ? 0 : (i / (count - 1) - 0.5) * (width * 0.72);
    const r = 0.16 + (i % 2) * 0.05;
    addSphere(g, r, 7, 6, matLeaf, 'Bush', [t, height + r * 0.65, ((i % 2) - 0.5) * depth * 0.25], [1, 0.8, 1]);
    if (matFlower && i % 2 === 0) {
      addSphere(g, 0.055, 6, 5, matFlower, 'Blossom', [t + 0.05, height + r * 1.15, 0.04]);
    }
  }
  parent.add(g);
  return g;
}

/**
 * Merges static meshes inside a group by material to keep draw calls ultra-low,
 * while preserving any child group whose name starts with `Anim_` as its own
 * intact sub-hierarchy so runtime Three.js animations can drive it directly!
 */
function optimizeGroup(group) {
  group.updateMatrixWorld(true);
  const invRoot = new THREE.Matrix4().copy(group.matrixWorld).invert();
  const batches = new Map();
  const preservedChildren = [];

  function collect(node) {
    for (const child of [...node.children]) {
      if (child.name && child.name.startsWith('Anim_')) {
        // Detach animated node, keep its local transform relative to parent group
        const localMatrix = new THREE.Matrix4().multiplyMatrices(invRoot, child.matrixWorld);
        const pos = new THREE.Vector3();
        const quat = new THREE.Quaternion();
        const scl = new THREE.Vector3();
        localMatrix.decompose(pos, quat, scl);
        child.parent?.remove(child);
        child.position.copy(pos);
        child.quaternion.copy(quat);
        child.scale.copy(scl);
        // Recursively optimize inside animated sub-group too!
        const optAnim = optimizeGroup(child);
        optAnim.name = child.name;
        optAnim.position.copy(pos);
        optAnim.quaternion.copy(quat);
        optAnim.scale.copy(scl);
        preservedChildren.push(optAnim);
      } else if (child.isMesh) {
        const material = Array.isArray(child.material) ? child.material[0] : child.material;
        const relMatrix = new THREE.Matrix4().multiplyMatrices(invRoot, child.matrixWorld);
        const geometry = child.geometry.clone().applyMatrix4(relMatrix);
        if (!geometry.getAttribute('normal')) geometry.computeVertexNormals();
        const position = geometry.getAttribute('position');
        if (!geometry.index) {
          geometry.setIndex(Array.from({ length: position.count }, (_, idx) => idx));
        }
        if (!geometry.getAttribute('uv')) {
          geometry.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(position.count * 2), 2));
        }
        if (material.vertexColors && !geometry.getAttribute('color')) {
          const colors = new Float32Array(position.count * 3);
          colors.fill(1);
          geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
        }
        if (!material.vertexColors && geometry.getAttribute('color')) {
          geometry.deleteAttribute('color');
        }
        const batch = batches.get(material.uuid) || { material, geometries: [] };
        batch.geometries.push(geometry);
        batches.set(material.uuid, batch);
      } else {
        collect(child);
      }
    }
  }

  collect(group);

  const out = new THREE.Group();
  out.name = group.name;
  for (const { material, geometries } of batches.values()) {
    const mergedGeo = mergeGeometries(geometries, false);
    if (!mergedGeo) {
      throw new Error(`Failed to merge geometry batch for material ${material.name}`);
    }
    mergedGeo.computeBoundingSphere();
    const mesh = new THREE.Mesh(mergedGeo, material);
    mesh.name = `Mesh_${material.name || material.color.getHexString()}`;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    out.add(mesh);
    geometries.forEach((g) => g.dispose());
  }

  for (const child of preservedChildren) {
    out.add(child);
  }
  return out;
}

export async function exportGLB(outputDir, relativePath, rootGroup) {
  const optimized = optimizeGroup(rootGroup);
  const scene = new THREE.Scene();
  scene.add(optimized);
  scene.updateMatrixWorld(true);

  const bytes = await new GLTFExporter().parseAsync(scene, { binary: true, onlyVisible: true });
  const filePath = resolve(outputDir, relativePath);
  await mkdir(dirname(filePath), { recursive: true });
  await writeFile(filePath, Buffer.from(bytes));
  console.log(`  [GLB] ${relativePath} (${(bytes.byteLength / 1024).toFixed(1)} KB)`);
  return { file: relativePath, bytes: bytes.byteLength };
}
