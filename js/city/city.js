import { BLOCKS, PLACES, COLORS, Y, GBK_STRETCH } from './layout.js';
import { house, shop, midrise, tower, tennisCourt, lamp } from './buildings.js';
import { range } from './util.js';
import { buildFoodCourt, FOOD_FOOTPRINT } from './foodcourt.js';
import { buildIndomaret, INDOMARET_FOOTPRINT } from './indomaret.js';

const FACE = { s: 0, e: Math.PI / 2, n: Math.PI, w: -Math.PI / 2 };

/**
 * Fills the blocks with buildings, paving and street furniture.
 * Returns the list of tree positions so trees can be drawn as animated instances.
 */
export function buildCity(B, rng) {
  const occupied = []; // footprints, used to keep trees off buildings
  const trees = [];

  function place(make, x, z, w, d, face, height) {
    B.at(x, Y.lawn, z, FACE[face], () => make(B, w, d, rng, height));
    const sideways = face === 'e' || face === 'w';
    const hw = (sideways ? d : w) / 2;
    const hd = (sideways ? w : d) / 2;
    occupied.push({ x0: x - hw, x1: x + hw, z0: z - hd, z1: z + hd });
  }

  /** Lay buildings side by side along x at a fixed z. */
  function row({ from, to, z, face, depth = 7.4, minW = 6.4, maxW = 8.6, gap = 1.2, make }) {
    const widths = [];
    let used = 0;
    for (;;) {
      const w = range(rng, minW, maxW);
      const extra = w + (widths.length ? gap : 0);
      if (used + extra > to - from) break;
      widths.push(w);
      used += extra;
    }
    let p = from + (to - from - used) / 2;
    for (const w of widths) {
      const x = p + w / 2;
      p += w + gap;
      // Leave the corners next to the roundabout open.
      if (Math.hypot(Math.max(Math.abs(x) - w / 2, 0), Math.max(Math.abs(z) - depth / 2, 0)) < 20.5) continue;
      make(x, z, w, depth, face);
    }
  }

  function fillBlock(b, north, south) {
    const from = b.x0 + 2.8;
    const to = b.x1 - 2.8;
    row({ from, to, z: b.z0 + 2.4 + north.depth / 2, face: 'n', ...north });
    row({ from, to, z: b.z1 - 2.4 - south.depth / 2, face: 's', ...south });
  }

  const shops = { depth: 7.2, make: (x, z, w, d, f) => place(shop, x, z, w, d, f) };
  const houses = { depth: 6.6, minW: 6, maxW: 7.6, make: (x, z, w, d, f) => place(house, x, z, w, d, f) };
  const mixed = {
    depth: 7,
    make: (x, z, w, d, f) => place(rng() < 0.5 ? shop : house, x, z, w, d, f),
  };
  const mids = (lo, hi) => ({
    depth: 8,
    minW: 7.4,
    maxW: 9.6,
    make: (x, z, w, d, f) => place(midrise, x, z, w, d, f, range(rng, lo, hi)),
  });

  // ----- ordinary blocks -----
  // Leave the west of w1 for the Puri Indah house.
  const w1Mids = mids(9, 14);
  row({ from: -48, to: BLOCKS.w1.x1 - 2.8, z: BLOCKS.w1.z0 + 2.4 + w1Mids.depth / 2, face: 'n', ...w1Mids });
  row({ from: -48, to: BLOCKS.w1.x1 - 2.8, z: BLOCKS.w1.z1 - 2.4 - shops.depth / 2, face: 's', ...shops });
  fillBlock(BLOCKS.e1, mids(9, 14), shops);
  fillBlock(BLOCKS.c1, mids(12, 18), shops);
  fillBlock(BLOCKS.c2, mids(12, 18), shops);
  fillBlock(BLOCKS.w2, shops, houses);
  // e2 keeps its shops on the north side; the south side makes way for the street-food corner.
  row({ from: BLOCKS.e2.x0 + 2.8, to: BLOCKS.e2.x1 - 2.8, z: BLOCKS.e2.z0 + 2.4 + shops.depth / 2, face: 'n', ...shops });
  buildFoodCourt(B, rng);
  occupied.push(FOOD_FOOTPRINT);
  fillBlock(BLOCKS.c3, shops, houses);
  fillBlock(BLOCKS.c4, shops, houses);

  // ----- office towers in the two northern corners; in ne they stand behind an Indomaret -----
  for (const b of [BLOCKS.nw, BLOCKS.ne]) {
    const xs = [b.x0 + 8, b.x1 - 8];
    const zs = b === BLOCKS.ne ? [b.z0 + 8.5] : [b.z0 + 8.5, b.z0 + 21.5];
    for (const z of zs) {
      for (const x of xs) place(tower, x, z, range(rng, 8.6, 10.4), range(rng, 8.6, 10.4), 's', range(rng, 15, 30));
    }
  }

  // ----- Monas park: a stone plaza with paths running out to the streets -----
  const monas = PLACES.monas;
  B.box(COLORS.walk, 29, 0.1, 29, monas.x, Y.lawn, monas.z);
  B.box(COLORS.stone, 25.5, 0.14, 25.5, monas.x, Y.lawn, monas.z);
  const paths = [
    [-34.5, monas.z, -14, monas.z],
    [14, monas.z, 34.5, monas.z],
    [0, -70.5, 0, -68],
    [0, -40, 0, -37.5],
    [-14, -42, -33.5, -38.6],
    [14, -42, 33.5, -38.6],
    [-14, -66, -33.5, -69.4],
    [14, -66, 33.5, -69.4],
  ];
  for (const [x0, z0, x1, z1] of paths) {
    const len = Math.hypot(x1 - x0, z1 - z0);
    B.box(COLORS.walk, len, 0.06, 2.8, (x0 + x1) / 2, Y.lawn, (z0 + z1) / 2, Math.atan2(-(z1 - z0), x1 - x0));
  }

  // ----- GBK: an oval forecourt and two tennis courts -----
  const gbk = PLACES.gbk;
  B.cyl(COLORS.walk, 16.4, 16.4, 0.12, 40, gbk.x, Y.lawn, gbk.z, { sx: GBK_STRETCH });
  const courts = [
    [-13, 46],
    [-13, 62],
  ];
  for (const [x, z] of courts) {
    B.at(x, Y.lawn, z, 0, () => tennisCourt(B));
    occupied.push({ x0: x - 6.7, x1: x + 6.7, z0: z - 4.1, z1: z + 4.1 });
  }

  // ----- Puri Indah: a lawn plot for the house, west of Bundaran HI -----
  const puri = PLACES.puri;
  B.box(COLORS.lawn, 22, 0.08, 20, puri.x, Y.lawn, puri.z);
  occupied.push({ x0: puri.x - 11.2, x1: puri.x + 11.2, z0: puri.z - 10.2, z1: puri.z + 10.2 });

  // ----- Dirgantara: a round forecourt, with a few homes on the avenue side -----
  const dg = PLACES.dirgantara;
  B.cyl(COLORS.walk, 9.5, 9.5, 0.12, 32, dg.x, Y.lawn, dg.z);
  row({ from: 7, to: 30, z: 42.3, face: 'n', ...houses });
  row({ from: 7, to: 30, z: 65.7, face: 's', ...houses });

  // ----- the ne corner: an Indomaret in front of the towers -----
  buildIndomaret(B);
  occupied.push(INDOMARET_FOOTPRINT);

  // ----- street lamps along the main avenue and the cross street -----
  for (let z = -26; z <= 70; z += 8) {
    if (Math.abs(z) < 22 || Math.abs(z - 32) < 7) continue;
    B.at(-4.9, Y.walk, z, 0, () => lamp(B));
    B.at(4.9, Y.walk, z + 4, Math.PI, () => lamp(B));
  }
  for (let x = -66; x <= 66; x += 8) {
    if (Math.abs(x) < 22 || Math.abs(Math.abs(x) - 40) < 7) continue;
    B.at(x, Y.walk, -4.9, -Math.PI / 2, () => lamp(B));
    B.at(x + 4, Y.walk, 4.9, Math.PI / 2, () => lamp(B));
  }

  // ----- trees -----
  const distToSeg = (px, pz, [x0, z0, x1, z1]) => {
    const dx = x1 - x0;
    const dz = z1 - z0;
    const t = Math.max(0, Math.min(1, ((px - x0) * dx + (pz - z0) * dz) / (dx * dx + dz * dz)));
    return Math.hypot(px - (x0 + dx * t), pz - (z0 + dz * t));
  };

  const blocked = {
    monas: (x, z) =>
      (Math.abs(x - monas.x) < 16.2 && Math.abs(z - monas.z) < 16.2) || paths.some((p) => distToSeg(x, z, p) < 2.9),
    gbk: (x, z) => ((x - gbk.x) / (17.8 * GBK_STRETCH)) ** 2 + ((z - gbk.z) / 17.8) ** 2 < 1,
    dirgantara: (x, z) => Math.hypot(x - dg.x, z - dg.z) < 11.2,
    w1: (x, z) => Math.abs(x - puri.x) < 11.4 && Math.abs(z - puri.z) < 10.4,
  };
  const density = { monas: 0.42, gbk: 0.6, dirgantara: 0.5, nw: 0.7, ne: 0.7 };

  for (const [name, b] of Object.entries(BLOCKS)) {
    const p = density[name] ?? 0.62;
    for (let x = b.x0 + 3.3; x <= b.x1 - 3.3; x += 3.7) {
      for (let z = b.z0 + 3.3; z <= b.z1 - 3.3; z += 3.7) {
        if (rng() > p) continue;
        const tx = x + range(rng, -0.9, 0.9);
        const tz = z + range(rng, -0.9, 0.9);
        if (b.cut && Math.hypot(tx, tz) < 21) continue;
        if (blocked[name] && blocked[name](tx, tz)) continue;
        if (occupied.some((o) => tx > o.x0 - 1.7 && tx < o.x1 + 1.7 && tz > o.z0 - 1.7 && tz < o.z1 + 1.7)) continue;
        trees.push({ x: tx, y: Y.lawn, z: tz, s: range(rng, 0.85, 1.35), tone: Math.floor(rng() * 4) });
      }
    }
  }

  // A row of trees on the grass strip around the outside edge.
  for (let t = -72; t <= 72; t += 6) {
    for (const side of [-1, 1]) {
      trees.push({ x: t + range(rng, -0.6, 0.6), y: Y.lawn, z: side * 82.2, s: range(rng, 0.8, 1.1), tone: Math.floor(rng() * 4) });
      trees.push({ x: side * 82.2, y: Y.lawn, z: t + range(rng, -0.6, 0.6), s: range(rng, 0.8, 1.1), tone: Math.floor(rng() * 4) });
    }
  }

  // A ring of small trees on the roundabout island, outside the fountain.
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.39;
    trees.push({ x: Math.cos(a) * 6.5, y: Y.lawn, z: Math.sin(a) * 6.5, s: 0.62, tone: i % 4 });
  }

  return trees;
}
