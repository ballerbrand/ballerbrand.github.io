import { pick, range } from './util.js';

// Every building is drawn around its own origin with its front door facing +z.
// The caller positions and turns it with Batcher.at().

const WALLS = ['#f6ecd9', '#f8f3e9', '#f3dfc6', '#eee7d8', '#f6e4cd', '#eaf0f2'];
const ROOFS = ['#d5573f', '#c94a3b', '#4f7fd1', '#7a64c8', '#3fa79b', '#e08b3d'];
const ACCENTS = ['#d5573f', '#3f7fd1', '#2fa36b', '#e39a2d', '#7a64c8', '#e2607f'];
const SHOP_WALLS = ['#f2e5d0', '#ead8c7', '#e1e9ef', '#f4eddb', '#e8decd', '#f1dbd4', '#dcebdf'];
const MID_WALLS = ['#f6f1e8', '#e8eef3', '#f8ecdb', '#dfe8f0', '#f4e8d8', '#ecf3ec'];
const TOWER_GLASS = ['#74a8dc', '#5f97cd', '#83b6e2', '#5489c2', '#8abde4', '#6b9fd2'];
const TOWER_FRAME = ['#eef2f5', '#dfe4e9', '#d3d9df', '#f3f0e8'];
const GLASS = '#4f7096';
const TRIM = '#dcd5c7';
const DOOR = '#8b5e3c';

export function house(B, w, d, rng) {
  const wall = pick(rng, WALLS);
  const h = range(rng, 3.1, 3.9);
  B.box(TRIM, w + 0.3, 0.25, d + 0.3);
  B.box(wall, w, h, d);
  B.pyramid(pick(rng, ROOFS), w + 1.1, range(rng, 1.9, 2.5), d + 1.1, 0, h, 0, 0.04);
  B.box(DOOR, 0.95, 1.8, 0.14, 0, 0.1, d / 2);
  for (const side of [-1, 1]) {
    B.box(GLASS, 1.1, 1.05, 0.14, side * w * 0.29, 1.35, d / 2);
    B.box(GLASS, 0.14, 1.05, 1.2, side * (w / 2), 1.35, 0);
  }
  B.box(GLASS, 1.4, 1.05, 0.14, 0, 1.35, -d / 2);
}

export function shop(B, w, d, rng) {
  const floors = rng() < 0.55 ? 2 : 3;
  const fh = 2.7;
  const h = floors * fh;
  const accent = pick(rng, ACCENTS);
  B.box(pick(rng, SHOP_WALLS), w, h, d);
  B.box(TRIM, w + 0.3, 0.4, d + 0.3, 0, h, 0);
  B.box(GLASS, w - 1.3, 1.9, 0.16, 0, 0.3, d / 2);
  B.box(accent, w - 0.4, 0.26, 1.3, 0, 2.42, d / 2 + 0.6);
  const n = Math.max(2, Math.round(w / 2.7));
  for (let f = 1; f < floors; f++) {
    for (let i = 0; i < n; i++) {
      const x = ((i + 0.5) / n) * w - w / 2;
      B.box(GLASS, 1.2, 1.3, 0.14, x, f * fh + 0.75, d / 2);
      B.box(GLASS, 1.2, 1.3, 0.14, x, f * fh + 0.75, -d / 2);
    }
    for (const side of [-1, 1]) B.box(GLASS, 0.14, 1.3, 1.5, side * (w / 2), f * fh + 0.75, 0);
  }
  B.box('#c9c4ba', 1.5, 0.8, 1.2, w * 0.2, h + 0.4, -d * 0.15);
}

export function midrise(B, w, d, rng, h) {
  const floors = Math.max(3, Math.floor(h / 2.5));
  const top = floors * 2.5 + 0.4;
  B.box(pick(rng, MID_WALLS), w, top, d);
  for (let f = 0; f < floors; f++) B.box(GLASS, w + 0.16, 1.15, d + 0.16, 0, f * 2.5 + 0.95, 0);
  // Solid corner piers so the glass reads as rows of windows.
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) B.box(TRIM, 0.7, top, 0.7, (sx * w) / 2, 0, (sz * d) / 2);
  }
  B.box(TRIM, w + 0.5, 0.45, d + 0.5, 0, top, 0);
  B.box('#c9c4ba', w * 0.3, 1, d * 0.3, -w * 0.15, top + 0.45, d * 0.1);
  B.box(DOOR, 1.6, 2, 0.2, 0, 0, d / 2 + 0.05);
}

export function tower(B, w, d, rng, h) {
  const glass = pick(rng, TOWER_GLASS);
  const frame = pick(rng, TOWER_FRAME);
  B.box(frame, w + 1.2, 2.6, d + 1.2);
  B.box(GLASS, w * 0.5, 1.9, 0.2, 0, 0.2, d / 2 + 0.6);
  B.box(glass, w, h, d);
  for (let y = 2.6; y < h; y += 2.4) B.box(frame, w + 0.18, 0.3, d + 0.18, 0, y, 0);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) B.box(frame, 0.6, h, 0.6, (sx * w) / 2, 0, (sz * d) / 2);
  }
  B.box(frame, w + 0.4, 0.6, d + 0.4, 0, h, 0);
  if (rng() < 0.5) {
    // A smaller glass crown on some towers.
    B.box(glass, w * 0.6, 3.2, d * 0.6, 0, h + 0.6, 0);
    B.box(frame, w * 0.6 + 0.3, 0.4, d * 0.6 + 0.3, 0, h + 3.8, 0);
  } else {
    B.box('#aab2ba', w * 0.35, 1.3, d * 0.35, w * 0.12, h + 0.6, -d * 0.1);
  }
}

export function tennisCourt(B) {
  const LINE = '#f7f5ee';
  B.box('#cc6c4e', 13.4, 0.1, 8.2);
  B.box('#4f9f68', 10.6, 0.14, 5);
  const y = 0.14;
  for (const z of [-2.44, 2.44, -1.83, 1.83]) B.box(LINE, 10.6, 0.03, 0.1, 0, y, z);
  for (const x of [-5.25, 5.25]) B.box(LINE, 0.1, 0.03, 4.98, x, y, 0);
  for (const x of [-2.85, 2.85]) B.box(LINE, 0.1, 0.03, 3.66, x, y, 0);
  B.box(LINE, 5.7, 0.03, 0.1, 0, y, 0);
  B.box('#eef0f0', 0.08, 0.5, 5.6, 0, y, 0);
  for (const z of [-2.8, 2.8]) B.box('#5c6670', 0.14, 0.7, 0.14, 0, y, z);
}

export function lamp(B) {
  // Arm reaches out along +x.
  B.box('#5c6670', 0.18, 4.8, 0.18);
  B.box('#5c6670', 1.5, 0.14, 0.14, 0.7, 4.7, 0);
  B.box('#fff3c4', 0.6, 0.14, 0.34, 1.3, 4.56, 0);
}
