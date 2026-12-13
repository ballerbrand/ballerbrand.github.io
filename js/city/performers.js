import * as THREE from './three.js';
import { Batcher } from './batcher.js';
import { BLOCKS, Y } from './layout.js';
import { matte } from './render.js';

// Ondel-ondel buskers: a person inside a giant Betawi puppet costume, swaying
// along the pavement while a helper pushes a little cart with a speaker
// playing gambang kromong and a bucket for coins. They walk round and round a
// block, stopping now and then to dance for the shops.

const GOLD = '#f2b632';
const SKIN = '#c98d63';

/** One ondel-ondel puppet facing +z with its feet at y = 0, about 10.7 tall with its crown. */
export function ondel(B, o) {
  // Sarong, in horizontal bands; the man's gets vertical stripes too, for a check.
  const SKIRT = 3.6;
  o.skirt.forEach((color, i) => {
    const h = SKIRT / o.skirt.length;
    B.cyl(color, 1.15, 1.15, h, 12, 0, i * h, 0);
  });
  if (o.check) {
    for (let k = 0; k < 12; k++) {
      const a = ((k + 0.5) / 12) * Math.PI * 2;
      const d = 1.13;
      B.box(o.check, 0.16, SKIRT, 0.05, Math.sin(a) * d, 0, Math.cos(a) * d, a);
    }
  }
  B.cyl(o.belt, 1.2, 1.2, 0.45, 12, 0, SKIRT, 0);
  if (o.buckle) B.box(o.buckle, 0.5, 0.36, 0.1, 0, SKIRT + 0.05, 1.18);

  // Body, shoulders and hanging sleeves.
  B.box(o.top, 2.4, 2.3, 1.7, 0, 4.0, 0);
  B.pyramid(o.top, 2.4, 0.4, 1.7, 0, 6.3, 0, 0.72);
  for (const side of [-1, 1]) {
    B.seg(o.top, [side * 1.3, 6.4, 0], [side * 1.55, 4.5, 0.15], 0.5);
    B.sphere(o.face, 0.26, side * 1.58, 4.25, 0.2, { detail: 0 });
  }
  if (o.lapel) {
    for (const side of [-1, 1]) {
      B.seg(o.lapel, [side * 0.6, 6.55, 0.86], [side * 0.2, 4.15, 0.86], 0.4, 0.06);
      for (let i = 0; i < 4; i++) {
        const u = (i + 0.5) / 4;
        B.box('#f4f1ea', 0.14, 0.14, 0.06, side * (0.6 - 0.4 * u), 6.45 - 2.3 * u, 0.88);
      }
    }
  }
  if (o.shawl) {
    for (const side of [-1, 1]) {
      B.seg(o.shawl, [side * 0.75, 6.6, 0.87], [side * 0.05, 4.4, 0.87], 0.55, 0.06);
      B.seg(o.shawlEdge, [side * 1.0, 6.55, 0.88], [side * 0.3, 4.35, 0.88], 0.1, 0.06);
    }
    B.box(o.shawl, 0.55, 1.5, 0.06, 0.15, 3.1, 1.2);
    B.box(o.shawlEdge, 0.55, 0.12, 0.07, 0.15, 3.1, 1.2);
  }

  // Head: big, round and painted.
  B.cyl(o.face, 0.36, 0.42, 0.4, 8, 0, 6.6, 0);
  B.sphere(o.face, 0.95, 0, 7.85, 0, { detail: 1, sx: 0.95, sy: 1.1, sz: 0.9 });
  for (const side of [-1, 1]) {
    B.box('#ffffff', 0.32, 0.22, 0.16, side * 0.32, 7.9, 0.74);
    B.box('#1f1f1f', 0.13, 0.15, 0.16, side * 0.32, 7.93, 0.8);
    B.seg('#1f1f1f', [side * 0.15, 8.3, 0.72], [side * 0.52, 8.36, 0.66], 0.08, 0.14);
  }
  B.box(o.face, 0.2, 0.36, 0.22, 0, 7.45, 0.78);
  if (o.mustache) {
    for (const side of [-1, 1]) {
      B.seg(o.mustache, [0, 7.36, 0.84], [side * 0.42, 7.26, 0.74], 0.17, 0.14);
      B.seg(o.mustache, [side * 0.42, 7.26, 0.74], [side * 0.6, 7.52, 0.6], 0.11, 0.12);
    }
  }
  if (o.lips) B.box(o.lips, 0.34, 0.1, 0.14, 0, 7.18, 0.74);
  if (o.cheeks) for (const side of [-1, 1]) B.box(o.cheeks, 0.24, 0.12, 0.12, side * 0.5, 7.5, 0.66);

  // Crown and the "kembang kelapa" spray of coconut-flower spikes.
  B.cyl(o.crown, 0.98, 0.9, 0.5, 12, 0, 8.45, 0);
  B.cyl(o.crownBand, 1.0, 1.0, 0.14, 12, 0, 8.6, 0);
  const TIPS = ['#e0473c', '#3f9a5a', '#f2b632', '#3d6fc4'];
  const spikes = [
    [18, 0.42, 2.5],
    [11, 1.05, 2.1],
  ];
  let n = 0;
  for (const [count, rise, len] of spikes) {
    for (let i = 0; i < count; i++) {
      const a = ((i + (rise > 1 ? 0.5 : 0)) / count) * Math.PI * 2;
      const out = [Math.sin(a), Math.cos(a)];
      const from = [out[0] * 0.6, 8.95, out[1] * 0.6];
      const r = 0.6 + Math.cos(rise) * len;
      const to = [out[0] * r, 8.95 + Math.sin(rise) * len, out[1] * r];
      B.seg('#e3e6ea', from, to, 0.09);
      B.sphere(TIPS[n++ % TIPS.length], 0.17, ...to, { detail: 0 });
    }
  }
}

const MAN = {
  face: '#c8473b',
  top: '#d7804a',
  lapel: '#2b2b2b',
  belt: '#3e9a5a',
  buckle: GOLD,
  skirt: ['#c8483e', '#f1ece0', '#3e5f9e', '#f1ece0', '#c8483e', '#f1ece0', '#3e5f9e', '#f1ece0'],
  check: '#2f4a7e',
  mustache: '#1f1f1f',
  crown: '#3a3d48',
  crownBand: GOLD,
};

const WOMAN = {
  face: '#f4f1ec',
  top: '#3fa79a',
  shawl: '#f4f1ea',
  shawlEdge: '#3d6fc4',
  belt: '#f2b632',
  skirt: ['#f2b632', '#2f5fa8', '#e9eef5', '#2f5fa8', '#1f3f7a', '#2f5fa8', '#e9eef5', '#2f5fa8'],
  lips: '#d23a3a',
  cheeks: '#f0a3a0',
  crown: '#3a3d48',
  crownBand: GOLD,
};

// A busker's costume stands about 2.5 m tall: half as tall again as a person.
const COSTUME_SCALE = 0.39;

/** The helper, facing +z, in t-shirt and shorts, hands forward on the cart. */
function helper(B, shirt) {
  for (const side of [-1, 1]) {
    B.box(SKIN, 0.24, 0.62, 0.26, side * 0.16, 0.1, 0);
    B.box('#3a3f4a', 0.3, 0.4, 0.32, side * 0.16, 0.7, 0);
    B.box('#2a2a2a', 0.28, 0.1, 0.4, side * 0.16, 0, 0.05);
    B.seg(shirt, [side * 0.45, 1.75, 0], [side * 0.36, 1.25, 0.4], 0.18);
    B.seg(SKIN, [side * 0.36, 1.25, 0.4], [side * 0.3, 1.15, 0.75], 0.15);
  }
  B.box(shirt, 0.78, 0.95, 0.42, 0, 1.0, 0);
  B.sphere(SKIN, 0.3, 0, 2.25, 0, { detail: 1 });
  B.cyl('#2b2b2b', 0.31, 0.31, 0.12, 10, 0, 2.38, 0, { sz: 1.05 });
}

/** The cart, facing +z: a box on four wheels with a loudspeaker and the coin bucket. */
function cart(B) {
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) B.sphere('#2a2a2a', 0.16, sx * 0.44, 0.16, sz * 0.32, { detail: 1, sx: 0.35 });
  }
  B.box('#2f6fb3', 0.9, 0.45, 0.85, 0, 0.22, 0);
  B.box('#f2b632', 0.92, 0.08, 0.87, 0, 0.67, 0);
  B.seg('#9aa3ad', [-0.4, 0.7, -0.42], [-0.4, 1.15, -0.62], 0.05);
  B.seg('#9aa3ad', [0.4, 0.7, -0.42], [0.4, 1.15, -0.62], 0.05);
  B.seg('#9aa3ad', [-0.42, 1.15, -0.62], [0.42, 1.15, -0.62], 0.05);
  B.box('#24272d', 0.5, 0.62, 0.4, -0.12, 0.75, 0.1);
  B.sphere('#5b6270', 0.15, -0.12, 1.2, 0.3, { detail: 1, sz: 0.3 });
  B.sphere('#5b6270', 0.09, -0.12, 0.92, 0.3, { detail: 1, sz: 0.3 });
  B.cyl('#e0473c', 0.13, 0.16, 0.26, 10, 0.27, 0.75, 0.15);
}

// Where each troupe walks: round a block, along the middle of its pavement.
const TROUPES = [
  { block: BLOCKS.e1, look: MAN, shirt: '#e2574a', start: 0.15 },
  { block: BLOCKS.w2, look: WOMAN, shirt: '#3fa7c9', start: 0.6 },
];
const INSET = 1.25; // from the kerb to the middle of the pavement
const SPEED = 1.1; // units a second
const CART_BEHIND = 2.1; // how far the cart follows the puppet
const HELPER_BEHIND = 3.1; // and the helper
const STOP_EVERY = 26; // seconds between stops to dance
const STOP_FOR = 5; // and how long each dance lasts

/** A loop round the pavement of `b`; `at(s, out)` gives the point `s` units along it. */
function pavement(b) {
  const x0 = b.x0 + INSET;
  const x1 = b.x1 - INSET;
  const z0 = b.z0 + INSET;
  const z1 = b.z1 - INSET;
  const w = x1 - x0;
  const h = z1 - z0;
  const length = 2 * (w + h);
  return {
    length,
    at(s, out) {
      let d = ((s % length) + length) % length;
      if (d < w) return out.set(x0 + d, 0, z1);
      d -= w;
      if (d < h) return out.set(x1, 0, z1 - d);
      d -= h;
      if (d < w) return out.set(x1 - d, 0, z0);
      d -= w;
      return out.set(x0, 0, z0 + d);
    },
  };
}

export function buildPerformers() {
  const group = new THREE.Group();
  const material = matte({ vertexColors: true });

  const troupes = TROUPES.map((t, i) => {
    const P = new Batcher();
    ondel(P, t.look);
    const puppet = new THREE.Group();
    const body = P.build(material);
    body.scale.setScalar(COSTUME_SCALE);
    puppet.add(body);

    const H = new Batcher();
    helper(H, t.shirt);
    const person = H.build(material);

    const C = new Batcher();
    cart(C);
    const trolley = C.build(material);
    trolley.scale.setScalar(0.8);

    for (const o of [body, person, trolley]) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
    group.add(puppet, person, trolley);
    const path = pavement(t.block);
    return { puppet, body, person, trolley, path, s: t.start * path.length, clock: i * 11, heading: [0, 0, 0] };
  });

  const here = new THREE.Vector3();
  const ahead = new THREE.Vector3();

  /** Stand `object` at `s` along the path, turned smoothly to face the way it goes. */
  function stand(t, k, object, s) {
    t.path.at(s, here);
    t.path.at(s + 0.9, ahead);
    const goal = Math.atan2(ahead.x - here.x, ahead.z - here.z);
    const turn = Math.atan2(Math.sin(goal - t.heading[k]), Math.cos(goal - t.heading[k]));
    t.heading[k] += turn * 0.12;
    object.position.set(here.x, Y.walk, here.z);
    object.rotation.y = t.heading[k];
  }

  return {
    group,
    update(dt, time) {
      for (const t of troupes) {
        t.clock += dt;
        const dancing = t.clock % STOP_EVERY > STOP_EVERY - STOP_FOR;
        if (!dancing) t.s += SPEED * dt;
        stand(t, 0, t.puppet, t.s);
        stand(t, 1, t.trolley, t.s - CART_BEHIND);
        stand(t, 2, t.person, t.s - HELPER_BEHIND);

        // The puppet rocks from side to side with each heavy step, and twirls when it dances.
        const step = time * (dancing ? 5 : 3.4);
        t.body.rotation.z = Math.sin(step) * (dancing ? 0.09 : 0.05);
        t.body.rotation.y = dancing ? Math.sin(time * 1.6) * 1.1 : Math.sin(step * 0.5) * 0.12;
        t.body.position.y = Math.abs(Math.sin(step)) * 0.08;
        t.person.position.y += dancing ? 0 : Math.abs(Math.sin(time * 7)) * 0.06;
      }
    },
  };
}
