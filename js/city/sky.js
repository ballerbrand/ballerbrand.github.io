import * as THREE from './three.js';
import { matte } from './render.js';
import { range } from './util.js';

const WRAP = 175; // clouds leave on the east side and come back in from the west

/** Low-poly clouds that drift across the scene on the wind. */
export function buildSky(rng) {
  const group = new THREE.Group();
  const material = matte({ color: '#ffffff', emissive: '#dfeaf5', emissiveIntensity: 0.35 });

  function puff(size) {
    const parts = [];
    const blobs = 4 + Math.floor(rng() * 3);
    for (let i = 0; i < blobs; i++) {
      const t = blobs === 1 ? 0 : i / (blobs - 1) - 0.5;
      const r = size * (1 - Math.abs(t) * 0.9) * range(rng, 0.8, 1.1);
      const g = new THREE.IcosahedronGeometry(r, 1);
      g.scale(1.25, 0.72, 1);
      g.translate(t * size * 3.1, r * 0.5, range(rng, -0.35, 0.35) * size);
      parts.push(g);
    }
    // A flat-ish base so it reads as a cloud rather than a string of balls.
    const base = new THREE.IcosahedronGeometry(size * 0.9, 1);
    base.scale(2.1, 0.45, 1.05);
    base.translate(0, size * 0.1, 0);
    parts.push(base);
    const mesh = new THREE.Mesh(THREE.mergeGeometries(parts, false), material);
    parts.forEach((p) => p.dispose());
    return mesh;
  }

  const clouds = [];
  function add(x, y, z, size, speed, shadow) {
    const mesh = puff(size);
    mesh.position.set(x, y, z);
    mesh.castShadow = shadow;
    group.add(mesh);
    clouds.push({ mesh, speed, y, phase: rng() * 6.28 });
  }

  // Big, slow clouds floating around the island, level with it and below.
  const around = [
    [-150, 6, -118, 9],
    [-60, -2, -128, 7],
    [40, 10, -122, 10],
    [130, 2, -112, 7],
    [-120, -8, 112, 8],
    [-20, -14, 124, 10],
    [80, -6, 116, 8],
    [160, -12, 128, 7],
    [-100, -22, 150, 9],
    [20, -26, 160, 8],
  ];
  for (const [x, y, z, size] of around) add(x, y, z, size, range(rng, 1.6, 3.0), false);

  // A few small, quicker ones high above the streets. These cast moving shadows.
  // Their lanes are picked so they drift between the landmarks rather than across them.
  const above = [
    [-110, 58, 52, 4.0],
    [-10, 64, -44, 4.6],
    [70, 60, 50, 3.4],
    [140, 66, 166, 4.4],
  ];
  for (const [x, y, z, size] of above) add(x, y, z, size, range(rng, 3.2, 4.6), true);

  return {
    group,
    update(t, dt) {
      for (const c of clouds) {
        c.mesh.position.x += c.speed * dt;
        if (c.mesh.position.x > WRAP) c.mesh.position.x -= WRAP * 2;
        c.mesh.position.y = c.y + Math.sin(t * 0.25 + c.phase) * 0.8;
        // Shrink to nothing near the wrap point so clouds never pop in or out.
        const edge = Math.min(1, Math.max(0.001, (WRAP - Math.abs(c.mesh.position.x)) / 30));
        c.mesh.scale.setScalar(edge * edge * (3 - 2 * edge));
      }
    },
  };
}
