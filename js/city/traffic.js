import * as THREE from './three.js';
import { Batcher } from './batcher.js';
import { matte } from './render.js';
import { BLOCKS, LANE, RING, ROUNDABOUT } from './layout.js';
import { pick, range } from './util.js';
import { crossings } from './ground.js';
import { buildParking } from './parking.js';
import { Y } from './layout.js';

// Jakarta drives on the left. Every route below is a closed loop that only ever
// turns left, so routes never cross each other and nobody needs to give way:
//   - one loop around each block, on the lanes that touch it
//   - one loop around the outside of the city
//   - the inner lane of the roundabout
// The four blocks that touch the roundabout swing through its outer lane.

const STEP = 0.5;
const JAM_BLOCKS = ['c4', 'w1', 'dirgantara'];

// ---------- routes ----------

/**
 * Turns corner points into a smooth closed path sampled every STEP units.
 * Points flagged { raw: true } are used as they are (already part of a curve).
 */
function makePath(points, fillet) {
  const n = points.length;
  const dense = [];
  for (let i = 0; i < n; i++) {
    const p = points[i];
    if (p.raw) {
      dense.push([p.x, p.z]);
      continue;
    }
    const prev = points[(i + n - 1) % n];
    const next = points[(i + 1) % n];
    const lin = Math.hypot(p.x - prev.x, p.z - prev.z);
    const lout = Math.hypot(next.x - p.x, next.z - p.z);
    const r = Math.min(fillet, lin * 0.45, lout * 0.45);
    const a = [p.x - ((p.x - prev.x) / lin) * r, p.z - ((p.z - prev.z) / lin) * r];
    const b = [p.x + ((next.x - p.x) / lout) * r, p.z + ((next.z - p.z) / lout) * r];
    for (let k = 0; k <= 8; k++) {
      const t = k / 8;
      const u = 1 - t;
      dense.push([u * u * a[0] + 2 * u * t * p.x + t * t * b[0], u * u * a[1] + 2 * u * t * p.z + t * t * b[1]]);
    }
  }

  // Walk the dense outline and drop a sample every STEP units.
  const xs = [];
  const zs = [];
  let carry = 0;
  for (let i = 0; i < dense.length; i++) {
    const a = dense[i];
    const b = dense[(i + 1) % dense.length];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (len < 1e-6) continue;
    let d = carry;
    while (d < len) {
      xs.push(a[0] + ((b[0] - a[0]) * d) / len);
      zs.push(a[1] + ((b[1] - a[1]) * d) / len);
      d += STEP;
    }
    carry = d - len;
  }
  return { xs, zs, length: xs.length * STEP };
}

function sample(path, d, out) {
  const n = path.xs.length;
  let f = (d / STEP) % n;
  if (f < 0) f += n;
  const i = Math.floor(f);
  const j = (i + 1) % n;
  const t = f - i;
  out.x = path.xs[i] + (path.xs[j] - path.xs[i]) * t;
  out.z = path.zs[i] + (path.zs[j] - path.zs[i]) * t;
}

function blockPath(b) {
  // South-east corner first, then north, west, south: anticlockwise on the map.
  const corners = [
    { x: b.x1 + LANE, z: b.z1 + LANE },
    { x: b.x1 + LANE, z: b.z0 - LANE },
    { x: b.x0 - LANE, z: b.z0 - LANE },
    { x: b.x0 - LANE, z: b.z1 + LANE },
  ];
  if (!b.cut) return makePath(corners, 3);

  let nearest = 0;
  corners.forEach((c, i) => {
    if (Math.hypot(c.x, c.z) < Math.hypot(corners[nearest].x, corners[nearest].z)) nearest = i;
  });
  const c = corners[nearest];
  const prev = corners[(nearest + 3) % 4];
  const next = corners[(nearest + 1) % 4];
  const din = { x: Math.sign(c.x - prev.x), z: Math.sign(c.z - prev.z) };
  const dout = { x: Math.sign(next.x - c.x), z: Math.sign(next.z - c.z) };

  // Leave the lane, sweep a clockwise arc through the roundabout, rejoin the next lane.
  const pts = [{ x: c.x - din.x * 16, z: c.z - din.z * 16 }];
  const start = Math.atan2(-din.z, -din.x) + 0.37;
  for (let k = 0; k <= 10; k++) {
    const a = start + (k / 10) * (Math.PI / 2 - 0.74);
    pts.push({ x: Math.cos(a) * ROUNDABOUT.outerLane, z: Math.sin(a) * ROUNDABOUT.outerLane, raw: true });
  }
  pts.push({ x: c.x + dout.x * 16, z: c.z + dout.z * 16 });

  const all = [];
  corners.forEach((corner, i) => {
    if (i === nearest) all.push(...pts);
    else all.push(corner);
  });
  return makePath(all, 3);
}

function buildRoutes() {
  const routes = [];
  for (const [name, b] of Object.entries(BLOCKS)) {
    const jam = JAM_BLOCKS.includes(name);
    routes.push({ name, path: blockPath(b), spacing: jam ? 15 : 34, jam });
  }

  // Outer lane of the ring road, clockwise on the map.
  const o = RING + LANE;
  routes.push({
    path: makePath(
      [
        { x: -o, z: o },
        { x: -o, z: -o },
        { x: o, z: -o },
        { x: o, z: o },
      ],
      6
    ),
    spacing: 44,
    name: 'ring',
  });

  // Inner lane of the roundabout.
  const ring = [];
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * Math.PI * 2;
    ring.push({ x: Math.cos(a) * ROUNDABOUT.innerLane, z: Math.sin(a) * ROUNDABOUT.innerLane, raw: true });
  }
  routes.push({ name: 'roundabout', path: makePath(ring, 0), spacing: 22, speed: 5.2, small: true });
  return routes;
}

// ---------- vehicles (each drawn facing +x, wheels on y = 0) ----------

const PAINT = ['#e2574a', '#f2b632', '#3f8fd8', '#f6f3ec', '#35b0a2', '#f08a3c', '#7a64c8', '#4a5562', '#e86a92', '#59b86a'];
const GLASS = '#34495e';
const TYRE = '#2b2f36';

// A dark patch under each vehicle stands in for a real shadow, which would cost a
// second draw of every vehicle on every frame.
function blob(B, length, width) {
  B.box('#565a63', length + 0.35, 0.03, width + 0.35, 0, 0, 0);
}

function wheel(B, x, z, r = 0.36, w = 0.28) {
  const g = new THREE.CylinderGeometry(r, r, w, 10);
  g.rotateX(Math.PI / 2);
  B.geo(TYRE, g, new THREE.Matrix4().makeTranslation(x, r, z));
}

function lights(B, front, back, y, halfWidth) {
  for (const side of [-1, 1]) {
    B.box('#fff4c2', 0.08, 0.2, 0.34, front, y, side * halfWidth);
    B.box('#d93a32', 0.08, 0.2, 0.34, back, y, side * halfWidth);
  }
}

function car(B, rng) {
  const c = pick(rng, PAINT);
  B.box(c, 3.5, 0.72, 1.7, 0, 0.3, 0);
  B.box(GLASS, 1.95, 0.56, 1.5, -0.2, 1.02, 0);
  B.box(c, 1.85, 0.1, 1.42, -0.2, 1.58, 0);
  for (const x of [-1.1, 1.1]) for (const z of [-0.78, 0.78]) wheel(B, x, z);
  lights(B, 1.75, -1.75, 0.62, 0.55);
  blob(B, 3.5, 1.7);
  return 3.5;
}

function van(B, rng) {
  const c = pick(rng, ['#f6f3ec', '#f2b632', '#3f8fd8', '#e2574a', '#35b0a2']);
  B.box(c, 4.3, 1.75, 1.85, 0, 0.32, 0);
  B.box(GLASS, 0.1, 0.72, 1.6, 2.13, 1.12, 0);
  B.box(GLASS, 2.9, 0.6, 1.9, 0.5, 1.2, 0);
  for (const x of [-1.35, 1.35]) for (const z of [-0.86, 0.86]) wheel(B, x, z, 0.38);
  lights(B, 2.15, -2.15, 0.62, 0.62);
  blob(B, 4.3, 1.85);
  return 4.3;
}

function bus(B, rng) {
  const c = pick(rng, ['#f08a24', '#2fa36b', '#2f6fc4']);
  B.box(c, 7.4, 2.25, 2.25, 0, 0.36, 0);
  B.box('#f6f3ec', 7.42, 0.3, 2.27, 0, 0.72, 0);
  B.box(GLASS, 6.5, 0.82, 2.3, 0.05, 1.42, 0);
  B.box(GLASS, 0.1, 1.05, 1.9, 3.68, 1.22, 0);
  B.box('#e9ecef', 2.6, 0.26, 1.4, -0.6, 2.61, 0);
  for (const x of [-2.5, 2.3]) for (const z of [-1.02, 1.02]) wheel(B, x, z, 0.44, 0.32);
  lights(B, 3.7, -3.7, 0.62, 0.8);
  blob(B, 7.4, 2.25);
  return 7.4;
}

function bajaj(B) {
  const c = '#2f74d6';
  B.box(c, 1.55, 1.2, 1.4, -0.3, 0.3, 0);
  B.box(c, 0.85, 0.75, 1.0, 0.85, 0.3, 0);
  B.box(GLASS, 0.08, 0.6, 0.95, 0.5, 1.05, 0);
  B.box('#1f2b3a', 2.0, 0.12, 1.46, -0.1, 1.72, 0);
  for (const z of [-0.62, 0.62]) B.box('#1f2b3a', 0.1, 0.5, 0.1, 0.5, 1.26, z);
  wheel(B, 1.0, 0, 0.3, 0.24);
  for (const z of [-0.66, 0.66]) wheel(B, -0.7, z, 0.3, 0.24);
  B.box('#fff4c2', 0.08, 0.18, 0.3, 1.29, 0.8, 0);
  blob(B, 2.2, 1.4);
  return 2.4;
}


// ---------- motorbikes, drawn as instances (white parts take the instance colour) ----------

const MOTO_COLORS = ['#2fb457', '#e2574a', '#f2b632', '#3f8fd8', '#f6f3ec', '#e86a92', '#7a64c8', '#f08a3c', '#35b0a2', '#4a5562'];

function motorbike() {
  const B = new Batcher();
  wheel(B, 0.65, 0, 0.32, 0.16);
  wheel(B, -0.65, 0, 0.32, 0.16);
  B.box('#ffffff', 1.1, 0.42, 0.34, -0.05, 0.35, 0);
  B.box('#ffffff', 0.3, 0.5, 0.34, 0.5, 0.45, 0);
  B.box('#333a44', 0.1, 0.1, 0.7, 0.62, 1.0, 0);
  B.seg('#333a44', [0.65, 0.32, 0], [0.58, 1.0, 0], 0.08);
  B.box('#2b2f36', 0.7, 0.14, 0.32, -0.25, 0.77, 0);
  B.box('#2f3d5c', 0.36, 0.5, 0.42, 0.0, 0.6, 0);
  B.box('#f0f0f0', 0.34, 0.72, 0.46, -0.28, 0.9, 0);
  B.sphere('#ffffff', 0.24, -0.2, 1.78, 0, { detail: 1 });
  B.seg('#f0f0f0', [-0.15, 1.45, -0.22], [0.58, 1.05, -0.28], 0.12);
  B.seg('#f0f0f0', [-0.15, 1.45, 0.22], [0.58, 1.05, 0.28], 0.12);
  B.box('#d93a32', 0.06, 0.12, 0.2, -0.62, 0.65, 0);
  B.box('#fff4c2', 0.06, 0.14, 0.2, 0.67, 0.7, 0);
  B.box('#565a63', 1.9, 0.03, 0.6, 0, 0, 0);
  return B.build(matte({ vertexColors: true })).geometry;
}

// ---------- traffic lights ----------

const LIGHT = {
  red: new THREE.MeshBasicMaterial({ color: '#ff3b30' }),
  amber: new THREE.MeshBasicMaterial({ color: '#ffb300' }),
  green: new THREE.MeshBasicMaterial({ color: '#2ee66b' }),
};
const CYCLE = 14;

function makeSignals(routes, rng, material) {
  const spots = crossings().filter((c) => !c.round && Object.values(c.arms).filter(Boolean).length >= 3);
  const signals = [];
  const a = { x: 0, z: 0 };
  const b = { x: 0, z: 0 };
  for (const route of routes) {
    if (route.small || rng() > 0.8) continue;
    const { xs, zs } = route.path;
    const options = [];
    for (const c of spots) {
      let best = 0;
      let bestD = Infinity;
      for (let i = 0; i < xs.length; i++) {
        const d = Math.hypot(xs[i] - c.x, zs[i] - c.z);
        if (d < bestD) {
          bestD = d;
          best = i;
        }
      }
      if (bestD < 3.6) options.push(best);
    }
    if (!options.length) continue;
    const idx = pick(rng, options);
    const stop = (((idx - 8.5 / STEP) % xs.length) + xs.length) % xs.length * STEP;
    sample(route.path, stop - 1, a);
    sample(route.path, stop + 1, b);
    const B = new Batcher();
    B.box('#ffffff', 0.4, 0.05, 3.6, 0, 0, 0);
    B.box('#4a5562', 0.18, 4.6, 0.18, 0, Y.walk, -2.7);
    B.box('#4a5562', 0.14, 0.14, 1.5, 0, 4.8, -2.0);
    B.box('#2b2f36', 0.36, 0.9, 0.4, 0, 3.9, -1.3);
    const group = new THREE.Group();
    group.position.set((a.x + b.x) / 2, 0, (a.z + b.z) / 2);
    group.rotation.y = Math.atan2(-(b.z - a.z), b.x - a.x);
    group.add(B.build(material));
    const top = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.3, 0.62), LIGHT.green);
    top.position.set(0, 4.95, -1.3);
    const face = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.5, 0.26), LIGHT.green);
    face.position.set(-0.22, 4.3, -1.3);
    group.add(top, face);
    const signal = { stop, off: rng() * CYCLE, state: 'green', top, face, group };
    route.signal = signal;
    signals.push(signal);
  }
  return signals;
}

// ---------- traffic police ----------

function buildPolice(routes) {
  const group = new THREE.Group();
  const material = matte({ vertexColors: true });
  const SKIN = '#e0a67a';
  const SHIRT = '#6fc3e6';
  const spots = [
    [-40, -32, 1, 1],
    [40, -32, -1, 1],
    [40, 0, -1, 1],
    [-40, 32, 1, -1],
    [0, 32, -1, -1],
    [40, 32, -1, -1],
    [-40, 0, 1, 1],
    [0, -32, 1, 1],
  ];
  const cops = [];
  spots.forEach(([cx, cz, sx, sz], i) => {
    const B = new Batcher();
    for (const side of [-1, 1]) {
      B.box('#2f4f9a', 0.3, 1.0, 0.3, side * 0.17, 0.1, 0);
      B.box('#222222', 0.32, 0.12, 0.45, side * 0.17, 0, 0.06);
    }
    B.box(SHIRT, 0.8, 0.95, 0.44, 0, 1.0, 0);
    B.box('#222222', 0.82, 0.14, 0.46, 0, 1.0, 0);
    B.sphere(SKIN, 0.3, 0, 2.3, 0, { detail: 1 });
    B.cyl('#2b5fb3', 0.31, 0.33, 0.14, 10, 0, 2.5, 0);
    B.box('#2b5fb3', 0.4, 0.04, 0.25, 0, 2.5, 0.3);
    B.seg(SHIRT, [-0.48, 1.85, 0], [-0.7, 1.45, 0.1], 0.2);
    B.seg(SHIRT, [-0.7, 1.45, 0.1], [-0.4, 1.2, 0.22], 0.18);
    const armB = new Batcher();
    armB.box(SHIRT, 0.22, 0.8, 0.22, 0, 0, 0);
    armB.box('#ffffff', 0.24, 0.22, 0.24, 0, 0.8, 0);
    const pivot = new THREE.Group();
    pivot.position.set(0.5, 1.85, 0);
    pivot.add(armB.build(material));
    const cop = new THREE.Group();
    cop.scale.setScalar(1.0);
    cop.add(B.build(material), pivot);
    group.add(cop);

    // Every lane that passes through this junction can be held up by the officer.
    const blocker = { active: false };
    for (const route of routes) {
      if (route.small) continue;
      const { xs, zs } = route.path;
      let best = 0;
      let bestD = Infinity;
      for (let k = 0; k < xs.length; k++) {
        const d = Math.hypot(xs[k] - cx, zs[k] - cz);
        if (d < bestD) {
          bestD = d;
          best = k;
        }
      }
      if (bestD < 3.6) (route.blockers ||= []).push({ d: (best * STEP - 3 + route.path.length) % route.path.length, cop: blocker });
    }

    const home = { x: cx + sx * 5, z: cz + sz * 5 };
    const heading = Math.atan2(cx - home.x, cz - home.z);
    cops.push({ cop, pivot, home, cx, cz, heading, blocker, phase: i * 2.3 });
  });

  const smooth = (u) => u * u * (3 - 2 * u);
  return {
    group,
    update(t) {
      for (const c of cops) {
        const p = (t + c.phase) % 18;
        let prog;
        let mode;
        if (p < 3) [prog, mode] = [smooth(p / 3), 'out'];
        else if (p < 10) [prog, mode] = [1, 'stand'];
        else if (p < 13) [prog, mode] = [1 - smooth((p - 10) / 3), 'back'];
        else [prog, mode] = [0, 'rest'];
        c.blocker.active = prog > 0.3;
        c.cop.position.set(
          c.home.x + (c.cx - c.home.x) * prog,
          Y.walk * (1 - Math.min(1, prog * 3)),
          c.home.z + (c.cz - c.home.z) * prog
        );
        const walking = mode === 'out' || mode === 'back';
        c.cop.position.y += walking ? Math.abs(Math.sin(t * 9)) * 0.1 : 0;
        if (walking) {
          c.cop.rotation.y = c.heading + (mode === 'back' ? Math.PI : 0);
          c.pivot.rotation.z = Math.PI - 0.15 + Math.sin(t * 9) * 0.45;
        } else if (mode === 'stand') {
          c.cop.rotation.y = c.heading + Math.sin(t * 0.7 + c.phase) * 1.6;
          c.pivot.rotation.z = -0.3 + Math.sin(t * 4.2 + c.phase) * 0.55;
        } else {
          c.cop.rotation.y = c.heading;
          c.pivot.rotation.z = Math.PI - 0.1;
        }
      }
    },
  };
}

// ---------- the traffic itself ----------

export function buildTraffic(rng) {
  const group = new THREE.Group();
  const material = matte({ vertexColors: true });
  const routes = buildRoutes();
  const signals = makeSignals(routes, rng, material);
  for (const s of signals) group.add(s.group);

  const lanes = []; // each lane is a queue of vehicles that follow one another
  const cars = [];
  const bikes = [];

  for (const route of routes) {
    const L = route.path.length;
    const baseSpeed = route.speed ?? range(rng, 7.5, 10.5);
    if (route.jam) route.zone = { a: L * 0.35, b: L * 0.35 + 36 };

    const spawn = (spacing, off, make) => {
      const count = Math.max(1, Math.round(L / spacing));
      const slot = L / count;
      const start = rng() * slot;
      const list = [];
      for (let i = 0; i < count; i++) {
        const v = make();
        v.route = route;
        v.lane = list;
        v.off = off;
        v.d = start + i * slot + range(rng, -0.12, 0.12) * slot;
        v.speed = 0;
        list.push(v);
      }
      lanes.push(list);
    };

    spawn(route.spacing, 0, () => {
      const B = new Batcher();
      const roll = rng();
      let length;
      let kind = 'other';
      if (route.small) length = roll < 0.6 ? car(B, rng) : bajaj(B);
      else if (roll < 0.5) [length, kind] = [car(B, rng), 'car'];
      else if (roll < 0.62) length = bus(B, rng);
      else if (roll < 0.82) length = bajaj(B);
      else length = van(B, rng);
      const mesh = B.build(material, { cast: false, receive: false });
      group.add(mesh);
      const v = { kind, mesh, len: length, reach: length * 0.32, want: baseSpeed * range(rng, 0.94, 1.04), gap: 1.2, zoneF: 0.1 };
      cars.push(v);
      return v;
    });

    const bikeGap = route.jam ? 11 : 17;
    const offsets = route.small ? [1.3] : [-1.5, 1.5];
    offsets.forEach((off, k) => {
      spawn(route.small ? 20 : bikeGap, off, () => {
        const v = { kind: 'bike', index: bikes.length, len: 1.9, reach: 0.6, want: baseSpeed * range(rng, 1.05, 1.25), gap: 0.5, zoneF: 0.45 };
        bikes.push(v);
        return v;
      });
    });
  }

  const bikeMesh = new THREE.InstancedMesh(motorbike(), material, bikes.length);
  const color = new THREE.Color();
  bikes.forEach((v, i) => bikeMesh.setColorAt(i, color.set(pick(rng, MOTO_COLORS))));
  bikeMesh.castShadow = false;
  bikeMesh.frustumCulled = false;
  group.add(bikeMesh);

  const police = buildPolice(routes);
  group.add(police.group);

  // Customers of the Indomaret come off the lane past its forecourt, and go back on it.
  const shopRoute = routes.find((r) => r.name === 'ne');
  const parking = buildParking({
    route: shopRoute,
    lanes: lanes.filter((list) => list[0].route === shopRoute),
    lanePose,
    show,
    colorOf: (v, out) => bikeMesh.getColorAt(v.index, out),
    distanceAt(x, z) {
      const { xs, zs } = shopRoute.path;
      let best = 0;
      for (let k = 1; k < xs.length; k++) {
        if (Math.hypot(xs[k] - x, zs[k] - z) < Math.hypot(xs[best] - x, zs[best] - z)) best = k;
      }
      return best * STEP;
    },
  });
  group.add(parking.group);

  const front = { x: 0, z: 0 };
  const back = { x: 0, z: 0 };
  const dummy = new THREE.Object3D();
  const pose = { x: 0, y: 0, z: 0, ry: 0, scale: 1 };
  /** Where `v` is on its lane: position and the way it faces. */
  function lanePose(v) {
    sample(v.route.path, v.d + v.reach, front);
    sample(v.route.path, v.d - v.reach, back);
    const dx = front.x - back.x;
    const dz = front.z - back.z;
    const n = Math.hypot(dx, dz) || 1;
    pose.x = (front.x + back.x) / 2 - (v.off * dz) / n;
    pose.y = 0;
    pose.z = (front.z + back.z) / 2 + (v.off * dx) / n;
    pose.ry = Math.atan2(-dz, dx);
    pose.scale = 1;
    return pose;
  }
  /** Draws `v` at `p`; a scale of 0 hides it. */
  function show(v, p) {
    if (v.mesh) {
      v.mesh.position.set(p.x, p.y, p.z);
      v.mesh.rotation.y = p.ry;
      v.mesh.visible = p.scale > 0;
    } else {
      dummy.position.set(p.x, p.y, p.z);
      dummy.rotation.y = p.ry;
      dummy.scale.setScalar(p.scale);
      dummy.updateMatrix();
      bikeMesh.setMatrixAt(v.index, dummy.matrix);
    }
  }
  const place = (v) => show(v, lanePose(v));
  lanes.flat().forEach(place);
  bikeMesh.instanceMatrix.needsUpdate = true;

  let time = 0;
  return {
    group,
    update(dt) {
      time += dt;
      for (const s of signals) {
        const p = (time + s.off) % CYCLE;
        s.state = p < 7.5 ? 'green' : p < 8.5 ? 'amber' : 'red';
        s.top.material = s.face.material = LIGHT[s.state];
      }
      for (const list of lanes) {
        const n = list.length;
        const route = list[0].route;
        const L = route.path.length;
        const sig = route.signal;
        for (let i = 0; i < n; i++) {
          const v = list[i];
          if (v.away) continue; // pulled off into the Indomaret car park
          let target = v.want;
          const z = route.zone;
          if (z && v.d > z.a && v.d < z.b) target *= v.zoneF;
          let lead = null;
          for (let k = 1; k < n && !lead; k++) if (!list[(i + k) % n].away) lead = list[(i + k) % n];
          if (lead) {
            let dist = lead.d - v.d;
            if (dist <= 0) dist += L;
            target = Math.min(target, Math.max(0, (dist - (v.len + lead.len) / 2 - v.gap) * 1.5));
          }
          if (sig && sig.state !== 'green') {
            const df = (((sig.stop - (v.d + v.len / 2)) % L) + L) % L;
            if (df < 28 && (sig.state === 'red' || df > 4)) target = Math.min(target, Math.max(0, (df - 0.3) * 1.5));
          }
          if (route.blockers) {
            for (const bl of route.blockers) {
              if (!bl.cop.active) continue;
              const df = (((bl.d - (v.d + v.len / 2)) % L) + L) % L;
              if (df < 28) target = Math.min(target, Math.max(0, (df - 0.3) * 1.5));
            }
          }
          v.speed += Math.max(-26 * dt, Math.min(5 * dt, target - v.speed));
          v.d += v.speed * dt;
          if (v.d >= L) v.d -= L;
          place(v);
        }
      }
      parking.update(dt, time);
      bikeMesh.instanceMatrix.needsUpdate = true;
      police.update(time);
    },
  };
}
