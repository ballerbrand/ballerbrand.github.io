import * as THREE from './three.js';
import { COLORS, Y } from './layout.js';
import { pick } from './util.js';

// Easter egg: a little street-food corner in the south-east block, east of the avenue.
// A small bakmie restaurant, a mie ayam warteg and a kopi warteg, with people eating.
// Everything faces south (+z), like the shop fronts on that street.

const BASE = Y.lawn + 0.1;
const AREA = { x0: 46.6, x1: 70, z0: 17, z1: 27.8 };
export const FOOD_FOOTPRINT = { x0: 46, x1: 70.6, z0: 16.5, z1: 28 };

const RESTAURANT = { x: 52.4, z: 20.5, w: 10, d: 6 };
const CARTS = [
  { x: 62.4, z: 20.8, text: 'MIE AYAM', body: '#4a7fd6', roof: '#3a68bd', board: '#27437f', ink: '#ffd36b', glow: '#ffb347' },
  { x: 66.7, z: 20.8, text: 'KOPI', body: '#3f9a6b', roof: '#2f7f55', board: '#4a2f1d', ink: '#ffe9c2', glow: '#ffdca0' },
];

const SKIN = ['#f1c9a0', '#e2b48a', '#c98f66', '#a97250', '#8d5a3b'];
const HAIR = ['#2a2220', '#3a2a22', '#1d1a1a', '#5a4030'];
const SHIRTS = ['#d5573f', '#3f7fd1', '#2fa36b', '#e39a2d', '#7a64c8', '#e2607f', '#f4efe3', '#3fa79b'];
const WOOD = '#b98a5b';
const STOOL = '#4a7fd6';
const STEEL = '#c9ced4';

function person(B, rng, { sitting = false, shirt, hat = false, apron } = {}) {
  const skin = pick(rng, SKIN);
  const top = sitting ? 0.55 : 0.9;
  if (sitting) {
    B.box('#3a4a66', 0.42, 0.16, 0.52, 0, top - 0.02, 0.12); // thighs
    B.box('#3a4a66', 0.4, 0.5, 0.16, 0, 0.06, 0.38); // shins
    B.box(skin, 0.38, 0.06, 0.2, 0, 0, 0.45); // feet, roughly
  } else {
    B.box('#3a4a66', 0.42, 0.9, 0.26, 0, 0, 0);
  }
  B.box(shirt ?? pick(rng, SHIRTS), 0.52, 0.62, 0.32, 0, top, 0);
  if (apron) B.box(apron, 0.46, 0.5, 0.06, 0, top, 0.18);
  for (const s of [-1, 1]) B.box(skin, 0.12, 0.12, sitting ? 0.5 : 0.34, s * 0.32, top + 0.32, sitting ? 0.2 : 0.1);
  B.sphere(skin, 0.23, 0, top + 0.86, 0, { detail: 1 });
  B.box(pick(rng, HAIR), 0.46, 0.14, 0.44, 0, top + 1.01, -0.03);
  if (hat) B.box('#fbf8ee', 0.5, 0.26, 0.5, 0, top + 1.1, -0.02);
}

function stool(B, x, z) {
  B.cyl(STOOL, 0.3, 0.3, 0.1, 8, x, 0.45, z);
  B.cyl('#3b69b8', 0.2, 0.26, 0.45, 8, x, 0, z);
}

function bowl(B, x, y, z, noodle = '#f2cc66') {
  B.cyl('#f7f5ee', 0.17, 0.1, 0.1, 10, x, y, z);
  B.cyl(noodle, 0.14, 0.14, 0.04, 10, x, y + 0.08, z);
}

/** A table with a stool each side; diners face each other along z. */
function tableSet(B, rng, x, z, { drinks = false } = {}) {
  B.box(WOOD, 1.4, 0.08, 1.0, x, 0.76, z);
  B.box('#8b6a46', 0.14, 0.76, 0.14, x, 0, z);
  B.box('#8b6a46', 0.9, 0.06, 0.1, x, 0.02, z);
  B.box('#d5573f', 0.1, 0.3, 0.1, x - 0.55, 0.84, z - 0.3); // sauce bottles
  B.box('#2fa36b', 0.1, 0.3, 0.1, x - 0.4, 0.84, z - 0.3);
  for (const side of [-1, 1]) {
    const sz = z + side * 1.25;
    stool(B, x, sz);
    if (rng() < 0.85) {
      B.at(x, 0.5, sz, side < 0 ? 0 : Math.PI, () => person(B, rng, { sitting: true }));
      if (drinks) {
        B.cyl('#f7f5ee', 0.1, 0.08, 0.2, 8, x + 0.3 * side, 0.84, z + side * 0.2);
      } else {
        bowl(B, x + 0.2 * side, 0.84, z + side * 0.25);
      }
    }
  }
}

function restaurant(B, rng) {
  const { x, z, w, d } = RESTAURANT;
  B.at(x, BASE, z, 0, () => {
    B.box('#e9dcc2', w + 0.6, 0.12, d + 0.6); // raised floor
    // Kitchen at the back: back wall, low side walls, counter and a cook.
    B.box('#f1dfbd', w, 3.4, 0.3, 0, 0.12, -d / 2 + 0.15);
    for (const s of [-1, 1]) B.box('#f1dfbd', 0.3, 1.3, d - 0.2, s * (w / 2 - 0.15), 0.12, -0.1);
    for (const s of [-1, 1]) B.box('#8b5e3c', 0.22, 3.2, 0.22, s * (w / 2 - 0.2), 0.12, 0);
    B.box('#c98a52', w - 1.4, 1.0, 0.7, 0, 0.12, -0.2); // counter
    B.box('#7d5330', w - 1.2, 0.08, 0.85, 0, 1.12, -0.2);
    for (const px of [-3, -1.6, 1.8]) B.cyl(STEEL, 0.38, 0.38, 0.5, 10, px, 1.2, -0.8); // pots
    bowl(B, 3.4, 1.2, -0.1);
    B.at(-0.2, 0.12, -1.5, 0, () => person(B, rng, { shirt: '#f4efe3', hat: true, apron: '#d5573f' }));
    // Roof, with a fascia carrying the sign.
    B.box('#b9442f', w + 0.8, 0.22, 3.7, 0, 3.3, -1.35);
    B.pyramid('#d5573f', w + 0.6, 1.0, 2.8, 0, 3.52, -2.0, 0.35);
    B.box('#8f2d24', w - 0.6, 0.8, 0.15, 0, 2.5, 0.0);
    B.box('#8f2d24', w - 0.6, 1.0, 0.15, 0, 3.52, 0.3); // standing name board on the roof edge
    // Red and white awning stripes over the counter.
    for (let i = 0; i < 8; i++) {
      B.box(i % 2 ? '#fbf8ee' : '#d5573f', (w - 1) / 8, 0.08, 0.9, -(w - 1) / 2 + ((i + 0.5) * (w - 1)) / 8, 2.38, 0.52);
    }
    // Warm lanterns.
    for (const lx of [-3.8, -1.3, 1.3, 3.8]) B.sphere('#ffbf5a', 0.2, lx, 2.05, 1.0, { detail: 1 });
    // Two people perched at the counter.
    for (const lx of [-2.4, 2.6]) {
      stool(B, lx, 0.95);
      B.at(lx, 0.62, 0.95, Math.PI, () => person(B, rng, { sitting: true }));
      bowl(B, lx, 1.2, 0.0);
    }
  });
}

function cart(B, rng, c) {
  const w = 3;
  const d = 1.8;
  B.at(c.x, BASE, c.z, 0, () => {
    B.box(c.body, w, 0.95, 0.9, 0, 0.3, d / 2 - 0.45); // front counter body
    B.box(c.body, w, 0.5, 0.9, 0, 0.3, -d / 2 + 0.45);
    for (const s of [-1, 1]) {
      B.box('#2f2f33', 0.12, 0.62, 0.62, s * (w / 2 + 0.05), 0, 0.2); // wheels
      B.box('#8b6a46', 0.1, 1.8, 0.1, s * (w / 2 - 0.05), 0.3, d / 2 - 0.1);
      B.box('#8b6a46', 0.1, 1.8, 0.1, s * (w / 2 - 0.05), 0.3, -d / 2 + 0.1);
    }
    B.box('#7d5330', w + 0.2, 0.07, 0.55, 0, 1.25, d / 2 + 0.2); // shelf
    for (let i = 0; i < 4; i++) {
      B.box(['#d5573f', '#e39a2d', '#2fa36b', '#7a64c8'][i], 0.12, 0.3, 0.12, -w / 2 + 0.4 + i * 0.35, 1.32, d / 2 + 0.2);
    }
    B.cyl(STEEL, 0.4, 0.4, 0.42, 10, 0.7, 1.25, 0.25);
    B.box(c.board, w, 0.55, 0.1, 0, 2.2, d / 2); // sign board
    B.pyramid(c.roof, w + 0.9, 0.75, d + 0.2, 0, 2.75, 0, 0.12);
    B.sphere(c.glow, 0.17, -0.9, 1.9, d / 2 + 0.2, { detail: 1 });
    B.sphere(c.glow, 0.17, 0.9, 1.9, d / 2 + 0.2, { detail: 1 });
    B.at(0, 0, -0.55, 0, () => person(B, rng, { shirt: c.text === 'KOPI' ? '#f4efe3' : '#d5573f', apron: c.roof }));
  });
}

export function buildFoodCourt(B, rng) {
  const w = AREA.x1 - AREA.x0;
  const d = AREA.z1 - AREA.z0;
  B.box(COLORS.walk, w, 0.1, d, AREA.x0 + w / 2, Y.lawn, AREA.z0 + d / 2);

  restaurant(B, rng);
  for (const c of CARTS) cart(B, rng, c);

  B.at(0, BASE, 0, 0, () => {
    for (const tx of [49.2, 52.4, 55.6]) tableSet(B, rng, tx, 25, {});
    tableSet(B, rng, CARTS[0].x, 24.4, {});
    tableSet(B, rng, CARTS[1].x, 24.4, { drinks: true });
  });
}

function signTexture(text, bg, ink, aspect, aniso) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = Math.round(512 / aspect);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.strokeStyle = ink;
  ctx.globalAlpha = 0.55;
  ctx.lineWidth = 6;
  ctx.strokeRect(10, 10, canvas.width - 20, canvas.height - 20);
  ctx.globalAlpha = 1;
  ctx.fillStyle = ink;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const size = Math.floor(canvas.height * 0.62);
  ctx.font = `800 ${size}px ui-rounded, "SF Pro Rounded", "Avenir Next", "Segoe UI", system-ui, sans-serif`;
  if ('letterSpacing' in ctx) ctx.letterSpacing = `${Math.round(size * 0.08)}px`;
  ctx.fillText(text, canvas.width / 2, canvas.height / 2 + size * 0.04);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = aniso;
  return map;
}

/** The painted name boards. They are textured planes, so they sit outside the merged mesh. */
export function buildFoodSigns(aniso = 4) {
  const group = new THREE.Group();
  const add = (text, bg, ink, w, h, x, y, z) => {
    const mat = new THREE.MeshBasicMaterial({ map: signTexture(text, bg, ink, w / h, aniso), toneMapped: false });
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    plane.position.set(x, y, z);
    group.add(plane);
  };
  const r = RESTAURANT;
  add('BAKMIE', '#8f2d24', '#ffd36b', r.w - 1.0, 0.8, r.x, BASE + 4.02, r.z + 0.39);
  for (const c of CARTS) add(c.text, c.board, c.ink, 2.7, 0.48, c.x, BASE + 2.48, c.z + 0.97);
  return group;
}
