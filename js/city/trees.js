import * as THREE from './three.js';
import { matte } from './render.js';

const TONES = ['#4fb357', '#3f9f4d', '#66c25f', '#7fca55'];

/**
 * Draws every tree with three instanced meshes (trunk, big crown, small crown).
 * update(t) rocks the crowns a little so the city feels like it has a breeze.
 */
export function buildTrees(list) {
  const group = new THREE.Group();
  const n = list.length;

  const trunkGeo = new THREE.CylinderGeometry(0.2, 0.28, 1.7, 6).translate(0, 0.85, 0);
  const trunks = new THREE.InstancedMesh(
    trunkGeo,
    matte({ color: '#8a5a3b' }),
    n
  );
  const crownMat = matte();
  const crowns = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1.3, 1), crownMat, n);
  const tops = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.85, 1), crownMat, n);

  const m = new THREE.Matrix4();
  const color = new THREE.Color();
  const phases = new Float32Array(n);

  list.forEach((t, i) => {
    m.makeScale(t.s, t.s, t.s).setPosition(t.x, t.y, t.z);
    trunks.setMatrixAt(i, m);
    color.set(TONES[t.tone % TONES.length]);
    crowns.setColorAt(i, color);
    tops.setColorAt(i, color.offsetHSL(0, 0, 0.035));
    phases[i] = t.x * 0.09 + t.z * 0.05 + (i % 7) * 0.4;
  });

  function place(time) {
    for (let i = 0; i < n; i++) {
      const t = list[i];
      const sway = Math.sin(time * 1.5 + phases[i]);
      const gust = Math.sin(time * 0.43 + phases[i] * 0.6);
      const dx = (sway * 0.07 + gust * 0.09) * t.s;
      const dz = Math.cos(time * 1.2 + phases[i]) * 0.04 * t.s;
      m.makeScale(t.s, t.s * (1 + sway * 0.015), t.s).setPosition(t.x + dx, t.y + 2.45 * t.s, t.z + dz);
      crowns.setMatrixAt(i, m);
      m.makeScale(t.s, t.s, t.s).setPosition(t.x + 0.25 * t.s + dx * 1.9, t.y + 3.65 * t.s, t.z - 0.2 * t.s + dz * 1.9);
      tops.setMatrixAt(i, m);
    }
    crowns.instanceMatrix.needsUpdate = true;
    tops.instanceMatrix.needsUpdate = true;
  }
  place(0);

  for (const mesh of [trunks, crowns, tops]) {
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    group.add(mesh);
  }

  return { group, update: place };
}
