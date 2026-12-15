import * as THREE from './three.js';
import { Batcher } from './batcher.js';
import { matte } from './render.js';
import { PLACES, Y, GBK_STRETCH } from './layout.js';

const MARBLE = '#f6f3ec';
const MARBLE_SHADE = '#e4dfd3';
const GOLD = '#f2b632';
const STONE = '#e6e0d3';
const BRONZE = '#8a7350';
const DARK_BRONZE = '#54463a';

// ---------- small helpers ----------

/**
 * A standing figure facing +z with its feet at y = 0, about 4.3 * s tall.
 * Each arm is [elbow, hand], given as offsets from the shoulder.
 */
function figure(B, color, s, { left, right, skirt = false }) {
  const P = (x, y, z) => [x * s, y * s, z * s];
  if (skirt) {
    B.pyramid(color, 1.35 * s, 2.0 * s, 0.95 * s, 0, 0, 0, 0.62);
  } else {
    B.seg(color, P(-0.3, 0, 0), P(-0.24, 2.0, 0), 0.44 * s);
    B.seg(color, P(0.3, 0, 0), P(0.24, 2.0, 0), 0.44 * s);
  }
  B.box(color, 1.05 * s, 1.45 * s, 0.56 * s, 0, 1.9 * s, 0);
  B.box(color, 0.3 * s, 0.3 * s, 0.3 * s, 0, 3.35 * s, 0);
  B.sphere(color, 0.4 * s, 0, 3.92 * s, 0, { detail: 1 });
  for (const [side, arm] of [
    [-1, left],
    [1, right],
  ]) {
    const sh = [side * 0.62, 3.2, 0];
    const el = [sh[0] + arm[0][0], sh[1] + arm[0][1], sh[2] + arm[0][2]];
    const ha = [sh[0] + arm[1][0], sh[1] + arm[1][1], sh[2] + arm[1][2]];
    B.seg(color, P(...sh), P(...el), 0.32 * s);
    B.seg(color, P(...el), P(...ha), 0.28 * s);
  }
}

function hitBox(w, h, d, x, y, z) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d));
  mesh.position.set(x, y + h / 2, z);
  mesh.visible = false;
  return mesh;
}

// ---------- Monas ----------

function monas(material) {
  const B = new Batcher();
  // Stepped base and the hall under the bowl.
  B.box(MARBLE_SHADE, 21, 0.55, 21, 0, 0, 0);
  B.box(MARBLE, 18, 0.55, 18, 0, 0.55, 0);
  B.box(MARBLE_SHADE, 6.6, 2.3, 6.6, 0, 1.1, 0);
  for (const side of [-1, 1]) {
    B.box('#b9b2a4', 2.2, 1.5, 0.2, 0, 1.1, side * 3.3);
    B.box('#b9b2a4', 0.2, 1.5, 2.2, side * 3.3, 1.1, 0);
  }
  // The bowl ("cawan") and its viewing deck.
  B.pyramid(MARBLE, 7.2, 2.5, 7.2, 0, 3.4, 0, 1.92);
  B.box(MARBLE, 14.3, 0.45, 14.3, 0, 5.9, 0);
  for (const side of [-1, 1]) {
    B.box(MARBLE_SHADE, 14.3, 0.5, 0.3, 0, 6.35, side * 7);
    B.box(MARBLE_SHADE, 0.3, 0.5, 14.3, side * 7, 6.35, 0);
  }
  // The obelisk, its upper platform and the gilded flame.
  B.pyramid(MARBLE, 3.3, 27.5, 3.3, 0, 6.35, 0, 0.44);
  B.box(MARBLE_SHADE, 2.5, 0.45, 2.5, 0, 33.85, 0);
  B.box(MARBLE, 1.5, 0.7, 1.5, 0, 34.3, 0);
  B.lathe(
    GOLD,
    [
      [0.01, 0],
      [0.95, 0.35],
      [1.2, 1.3],
      [0.95, 2.4],
      [0.5, 3.4],
      [0.01, 4.4],
    ],
    8,
    0,
    35,
    0
  );
  // Flagpole on the plaza.
  B.box('#c9ccd0', 0.22, 9, 0.22, 10, 0, 10);
  B.sphere(GOLD, 0.26, 10, 9.1, 10, { detail: 1 });

  const group = new THREE.Group();
  group.add(B.build(material));

  // Red and white flag, animated in update().
  const top = new THREE.PlaneGeometry(3.3, 1.05, 10, 1).translate(1.65, 0.525, 0);
  const bottom = new THREE.PlaneGeometry(3.3, 1.05, 10, 1).translate(1.65, -0.525, 0);
  const paint = (g, hex) => {
    const c = new THREE.Color(hex);
    const arr = new Float32Array(g.attributes.position.count * 3);
    for (let i = 0; i < arr.length; i += 3) arr.set([c.r, c.g, c.b], i);
    g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  };
  paint(top, '#e23b3b');
  paint(bottom, '#ffffff');
  const flagGeo = THREE.mergeGeometries([top, bottom], false);
  const flag = new THREE.Mesh(
    flagGeo,
    new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })
  );
  flag.position.set(10.12, 7.7, 10);
  flag.castShadow = true;
  group.add(flag);
  const rest = flagGeo.attributes.position.array.slice();

  const { x, z } = PLACES.monas;
  group.position.set(x, Y.lawn + 0.1, z);

  return {
    id: 'monas',
    name: 'Monas',
    area: 'National Monument · Merdeka Square',
    href: 'experience.html',
    action: 'Experience & Skills · Click to enter',
    group,
    hits: [hitBox(15, 8, 15, x, 0, z), hitBox(5, 41, 5, x, 0, z)],
    anchor: new THREE.Vector3(x, 43, z),
    update(t) {
      const pos = flagGeo.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const px = rest[i * 3];
        const k = px / 3.3;
        pos.setZ(i, Math.sin(px * 1.9 - t * 5.2) * 0.34 * k);
        pos.setY(i, rest[i * 3 + 1] + Math.sin(px * 1.3 - t * 3.7) * 0.07 * k);
      }
      pos.needsUpdate = true;
    },
  };
}

// ---------- Selamat Datang ----------

/** Adds the fountain's droplets to `group` and returns the function that moves them. */
function addFountain(group) {
  const JETS = 14;
  const PER_JET = 7;
  const drops = new THREE.InstancedMesh(
    new THREE.IcosahedronGeometry(0.17, 0),
    matte({ color: '#e9f8ff' }),
    JETS * PER_JET
  );
  drops.frustumCulled = false;
  group.add(drops);
  const m = new THREE.Matrix4();

  function setDrops(t) {
    let n = 0;
    for (let j = 0; j < JETS; j++) {
      const a = (j / JETS) * Math.PI * 2;
      for (let k = 0; k < PER_JET; k++) {
        const u = (t * 0.55 + k / PER_JET + j * 0.37) % 1;
        const r = 4.5 - u * 1.5;
        const y = 0.75 + 4 * 2.5 * u * (1 - u);
        const s = 0.7 + 0.6 * (1 - u);
        m.makeScale(s, s, s);
        m.setPosition(Math.cos(a) * r, y, Math.sin(a) * r);
        drops.setMatrixAt(n++, m);
      }
    }
    drops.instanceMatrix.needsUpdate = true;
  }
  setDrops(0);
  return setDrops;
}

function selamatDatang(material, fountain) {
  const B = new Batcher();
  // Fountain pool.
  B.lathe(
    STONE,
    [
      [5.7, 0],
      [5.7, 1.0],
      [5.0, 1.0],
      [5.0, 0],
    ],
    28
  );
  B.cyl('#69c8ea', 5.0, 5.0, 0.72, 28);
  B.cyl(STONE, 2.5, 2.9, 1.25, 12);
  // The pedestal: two tall slabs tied together under a platform.
  for (const side of [-1, 1]) B.box('#efe5d2', 0.95, 9.6, 2.1, side * 1.05, 1.25, 0);
  for (const y of [3.6, 6.2, 8.8]) B.box('#dccfb8', 1.3, 0.4, 1.5, 0, y, 0);
  B.box('#efe5d2', 4.3, 0.5, 2.9, 0, 10.85, 0);
  // The welcoming couple, facing north up Jalan Thamrin.
  B.at(0, 11.35, 0, Math.PI, () => {
    B.at(-0.85, 0, 0, 0, () =>
      figure(B, BRONZE, 0.98, {
        left: [
          [-0.25, -0.75, 0.05],
          [-0.3, -1.5, 0.15],
        ],
        right: [
          [0.5, 0.75, 0.1],
          [0.62, 1.75, 0.2],
        ],
      })
    );
    B.at(0.85, 0, 0, 0, () =>
      figure(B, BRONZE, 0.92, {
        skirt: true,
        left: [
          [-0.25, 0.75, 0.15],
          [-0.2, 1.7, 0.25],
        ],
        right: [
          [0.5, 0.7, 0.1],
          [0.66, 1.65, 0.2],
        ],
      })
    );
    // Her bouquet.
    B.sphere('#d8a03c', 0.34, 0.85 + (-0.62 - 0.2) * 0.92, (3.2 + 1.95) * 0.92, 0.25, { detail: 0 });
  });

  const group = new THREE.Group();
  group.add(B.build(material));
  group.position.set(0, Y.lawn, 0);

  // Droplets leap from the rim of the pool towards the pedestal, unless it is to stay still.
  const update = fountain ? addFountain(group) : undefined;

  return {
    id: 'selamat-datang',
    name: 'Selamat Datang Monument',
    area: 'Bundaran HI',
    href: 'about.html',
    action: 'About me · Click to enter',
    group,
    hits: [hitBox(11.5, 3, 11.5, 0, 0, 0), hitBox(5.5, 17, 4.5, 0, 0, 0)],
    anchor: new THREE.Vector3(0, 19.5, 0),
    update,
  };
}

// ---------- Gelora Bung Karno ----------

function gbk(material) {
  const B = new Batcher();
  const WALL = 12.6;
  B.cyl(STONE, 14.2, 14.2, 0.45, 48);
  // Drum with two bands of glazing.
  B.lathe(
    '#ece6da',
    [
      [WALL, 0.45],
      [WALL, 6.3],
    ],
    48
  );
  for (const y of [1.6, 3.7]) {
    B.lathe(
      '#5f7f9f',
      [
        [WALL + 0.06, y],
        [WALL + 0.06, y + 1.1],
      ],
      48
    );
  }
  // Ring of columns carrying the roof.
  for (let i = 0; i < 36; i++) {
    const a = (i / 36) * Math.PI * 2;
    B.box('#ffffff', 0.7, 6.6, 0.5, Math.cos(a) * (WALL + 0.55), 0.45, Math.sin(a) * (WALL + 0.55), -a);
  }
  // The continuous ring roof.
  B.lathe(
    '#ffffff',
    [
      [14.8, 6.7],
      [14.8, 7.25],
      [9.3, 8.7],
      [9.3, 8.3],
      [14.8, 6.7],
    ],
    48
  );
  // Seating bowl, running track and pitch.
  B.lathe(
    '#d2493f',
    [
      [WALL, 6.3],
      [10.8, 4.6],
    ],
    48
  );
  B.lathe(
    '#e2574a',
    [
      [10.8, 4.6],
      [7.3, 1.0],
    ],
    48
  );
  B.cyl('#c8694d', 7.3, 7.3, 1.0, 40);
  B.cyl('#5fb85a', 5.6, 5.6, 1.06, 40, 0, 0, 0, { sz: 0.82 });
  B.box('#6cc866', 6.4, 1.1, 5.2, 0, 0, 0);
  for (const x of [-3.2, 0, 3.2]) B.box('#f4f2ea', 0.1, 1.13, 5.2, x, 0, 0);
  for (const z of [-2.6, 2.6]) B.box('#f4f2ea', 6.5, 1.13, 0.1, 0, 0, z);

  const mesh = B.build(material);
  mesh.scale.x = GBK_STRETCH;
  const group = new THREE.Group();
  group.add(mesh);
  const { x, z } = PLACES.gbk;
  group.position.set(x, Y.lawn + 0.1, z);

  return {
    id: 'gbk',
    name: 'Gelora Bung Karno Stadium',
    area: 'Senayan',
    href: 'gbk.html',
    action: 'Hobbies & Sports · Click to enter',
    group,
    hits: [hitBox(29.6 * GBK_STRETCH * 0.9, 9, 26, x, 0, z)],
    anchor: new THREE.Vector3(x, 14, z),
  };
}

// ---------- Dirgantara ----------

function dirgantara(material) {
  const B = new Batcher();
  B.cyl(STONE, 6.4, 6.8, 0.5, 24);
  B.cyl('#d6cfbf', 4.6, 4.9, 0.5, 24, 0, 0.5, 0);

  // The swept concrete pedestal, drawn as a side profile and given thickness.
  const profile = new THREE.Shape();
  profile.moveTo(-3.6, 0);
  profile.quadraticCurveTo(-2.7, 14.5, 2.2, 21.6);
  profile.lineTo(4.4, 21.6);
  profile.quadraticCurveTo(0.3, 14.5, -0.5, 0);
  profile.closePath();
  const arch = new THREE.ExtrudeGeometry(profile, { depth: 2.2, bevelEnabled: false, curveSegments: 10 });
  arch.translate(0, 1, -1.1);
  B.geo('#ded8cb', arch);
  B.box('#cfc8b9', 3.0, 0.4, 2.6, 3.2, 22.6, 0);

  // The figure, lunging forward with one arm thrown ahead.
  B.at(3.0, 23, 0, 0, () => {
    const s = 1.15;
    const P = (x, y, z) => [x * s, y * s, z * s];
    const c = DARK_BRONZE;
    B.seg(c, P(0, 2.3, 0.28), P(-1.5, 0, 0.3), 0.5 * s);
    B.seg(c, P(0, 2.3, -0.28), P(1.0, 1.3, -0.3), 0.5 * s);
    B.seg(c, P(1.0, 1.3, -0.3), P(0.95, 0, -0.3), 0.45 * s);
    B.seg(c, P(-0.05, 2.2, 0), P(0.9, 4.0, 0), 0.62 * s, 1.1 * s);
    B.sphere(c, 0.42 * s, 1.3 * s, 4.6 * s, 0, { detail: 1 });
    B.seg(c, P(0.9, 3.85, -0.6), P(2.0, 4.7, -0.62), 0.34 * s);
    B.seg(c, P(2.0, 4.7, -0.62), P(3.0, 5.3, -0.62), 0.3 * s);
    B.seg(c, P(0.8, 3.85, 0.6), P(-0.5, 3.3, 0.8), 0.34 * s);
    B.seg(c, P(0.4, 3.7, 0), P(-1.9, 3.0, 0), 0.22 * s, 1.0 * s);
    B.seg(c, P(-1.9, 3.0, 0), P(-3.1, 3.5, 0), 0.2 * s, 0.8 * s);
  });

  const group = new THREE.Group();
  group.add(B.build(material));
  const { x, z } = PLACES.dirgantara;
  group.position.set(x, Y.lawn + 0.1, z);
  // Point the figure west-north-west, towards the middle of the city.
  group.rotation.y = Math.PI * 0.88;

  return {
    id: 'dirgantara',
    name: 'Dirgantara Monument',
    area: 'Pancoran',
    href: 'projects.html',
    action: 'Projects · Click to enter',
    group,
    hits: [hitBox(13, 2.5, 13, x, 0, z), hitBox(10, 30, 6, x, 0, z)],
    anchor: new THREE.Vector3(x, 32.5, z),
  };
}

// ---------- Puri Indah house ----------
// Front view of the real house: asymmetric wing roof, white upper box, dark balcony,
// slotted black gate, vine wall, royal palm, and the hip-roof neighbour on the right.

const SOCIALS = [
  { id: 'github', label: 'GitHub', href: 'https://github.com/ballerbrand?tab=repositories' },
  { id: 'linkedin', label: 'LinkedIn', href: 'https://www.linkedin.com/in/ivan-widjanarko/' },
  { id: 'resume', label: 'Resume', href: 'assets/docs/Ivan-Widjanarko-Resume.docx', download: 'Ivan-Widjanarko-Resume.docx' },
  { id: 'cover', label: 'Cover letter', href: 'assets/docs/Ivan-Widjanarko-Cover-Letter.docx', download: 'Ivan-Widjanarko-Cover-Letter.docx' },
];

function puriHouse(material) {
  const B = new Batcher();
  const S = 0.66;
  const WOOD = '#b07a4e';
  const WHITE = '#f6f5f1';
  const CONC = '#a9a79f';
  const GLASS = '#9fc4d8';
  const METAL = '#4d535c';
  const GREENS = ['#3f8f3a', '#4fa647', '#2f7a34', '#62b858'];
  let seed = 7;
  const R = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  const green = () => GREENS[Math.floor(R() * 4)];
  const bb = (x0, x1, y0, y1, z0, z1, c) => {
    B.box(c, (x1 - x0) * S, (y1 - y0) * S, (z1 - z0) * S, ((x0 + x1) / 2) * S, y0 * S, ((z0 + z1) / 2) * S);
  };
  const roofY = (x) => (x < -1.5 ? 10.3 + (x + 5.3) * 0.342 : 11.6 - (x + 1.5) * 0.34);
  const prism = (pts, z0, z1, c) => {
    const shape = new THREE.Shape();
    pts.forEach(([px, py], i) => {
      const x = px * S;
      const y = py * S;
      if (i) shape.lineTo(x, y);
      else shape.moveTo(x, y);
    });
    shape.closePath();
    const g = new THREE.ExtrudeGeometry(shape, { depth: (z1 - z0) * S, bevelEnabled: false, curveSegments: 1 });
    B.geo(c, g, new THREE.Matrix4().makeTranslation(0, 0, z0 * S));
  };
  const blob = (x, y, z, r, c) => {
    const g = new THREE.IcosahedronGeometry(r * S, 0);
    B.geo(
      c,
      g,
      new THREE.Matrix4().compose(
        new THREE.Vector3(x * S, y * S, z * S),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(R() * 3, R() * 3, R() * 3)),
        new THREE.Vector3(1, 0.75, 1)
      )
    );
  };

  bb(-5.8, 6.4, 0, 0.05, -10, 6.5, '#8e9096');
  bb(-5.4, 2.8, 0, 0.1, 6.9, 8.7, '#7e8088');
  bb(-10.4, 9.2, 0, 0.06, 8.9, 10.6, '#4b4f5a');
  bb(-10.4, 9.2, 0, 0.16, 8.7, 8.9, '#c9c6bd');
  for (let i = -9.6; i < 8.4; i += 2.4) bb(i, i + 1.2, 0.06, 0.08, 9.9, 10.02, '#e9e9e4');
  bb(-10.4, -5.4, 0, 0.09, 6.9, 8.7, '#b9b6ad');

  // Left neighbour peek, as in the front view.
  bb(-11.4, -7.1, 0, 6, -5.5, 3.0, '#eeece6');
  bb(-11.5, -7.0, 6, 6.22, -5.6, 3.15, '#dcdad2');
  for (let i = 0; i < 7; i++) bb(-11.1 + i * 0.55, -10.92 + i * 0.55, 1.2, 5.2, 3.0, 3.2, '#ffffff');
  bb(-11.2, -7.3, 1.3, 5.1, 2.92, 3.0, GLASS);
  for (let i = 0; i < 5; i++) blob(-10.6 + i * 0.85, 0.5, 5.4, 0.48, green());

  prism(
    [
      [-4.8, 0],
      [3.4, 0],
      [3.4, roofY(3.4) - 0.4],
      [-1.5, roofY(-1.5) - 0.4],
      [-4.8, roofY(-4.8) - 0.4],
    ],
    -7,
    2.5,
    '#6b6660'
  );
  bb(-3.2, 3.4, 2.6, 5, 2.4, 2.7, WHITE);
  bb(-2.8, 1, 2.85, 4.75, 2.6, 2.78, GLASS);
  for (let i = 0; i < 7; i++) bb(-2.8, 1, 3 + i * 0.26, 3.04 + i * 0.26, 2.78, 2.8, '#e8eef2');
  for (let i = 1; i < 4; i++) bb(-2.8 + i * 0.95, -2.76 + i * 0.95, 2.85, 4.75, 2.78, 2.82, '#dfe3e6');
  bb(-4.3, -3.3, 2.6, 5, 2.3, 2.56, '#2b2523');
  bb(-4.8, -4.2, 5.4, 9.6, 2.3, 2.58, GLASS);
  bb(-4.8, 3.4, 0, 2.6, 2.5, 2.56, '#57524d');
  bb(-4.82, -4.78, 3, 8.6, -5, 0, GLASS);

  bb(-4.2, 2.2, 5.5, 9.25, -1, 3.05, WHITE);

  const ridge = [
    [-5.3, roofY(-5.3)],
    [-1.5, roofY(-1.5)],
    [6.6, roofY(6.6)],
  ];
  const slab = (dy, t) =>
    ridge
      .concat(
        ridge
          .slice()
          .reverse()
          .map(([px, py]) => [px, py - t])
      )
      .map(([px, py]) => [px, py - dy]);
  prism(slab(0, 0.3), -7.4, 3.7, '#35302d');
  prism(
    slab(0.3, 0.1).map(([px, py]) => [px * 0.985, py]),
    -7.25,
    3.55,
    WOOD
  );
  bb(-5.3, -4.8, 0, roofY(-5.3) - 0.1, -7.2, 3.3, '#3d3632');
  bb(-4.82, -4.78, 5.4, roofY(-4.8) - 0.4, 2.6, 3.3, WOOD);

  bb(-0.4, 3.4, 4.6, 6.4, 2.5, 3.6, METAL);
  for (let i = 0; i < 10; i++) {
    const bx = -0.4 + i * 0.38;
    bb(bx + 0.02, bx + 0.34, 4.7 + (i % 3) * 0.12, 6.3 - (i % 2) * 0.18, 3.6, 3.66 + (i % 2) * 0.05, i % 2 ? '#5b626c' : '#3f454d');
  }
  bb(-0.4, 3.4, 4.5, 4.6, 2.5, 3.7, '#2e3238');

  bb(3.4, 5.3, 0, 6.4, -7, 2, CONC);
  bb(3.4, 5.3, 6.4, 6.9, -7, 2, '#99978f');
  bb(3.5, 5.2, 6.9, 7, -6.8, 1.8, '#7fbf5a');
  for (const [px, pz] of [
    [2.3, 2.2],
    [4.7, 2.2],
    [2.3, 3.5],
    [4.7, 3.5],
  ]) {
    bb(px - 0.07, px + 0.07, 6.4, 7.9, pz - 0.07, pz + 0.07, '#2e3238');
  }
  for (let i = 0; i < 7; i++) bb(2.2 + i * 0.42, 2.28 + i * 0.42, 7.9, 8, 2.1, 3.6, '#2e3238');
  bb(2.2, 4.8, 7.86, 7.92, 2.1, 2.2, '#2e3238');
  bb(2.2, 4.8, 7.86, 7.92, 3.5, 3.6, '#2e3238');
  bb(4.25, 4.4, 7, 8.3, 0.6, 0.75, '#8a6b4f');
  for (const [px, py, pz, r] of [
    [4.3, 8.5, 0.7, 0.6],
    [3.9, 8.3, 0.3, 0.45],
    [4.7, 8.4, 1, 0.45],
    [4.5, 8.8, 0.4, 0.4],
  ]) {
    blob(px, py, pz, r, green());
  }
  for (let i = 0; i < 8; i++) blob(3.6 + R() * 1.6, 7.15, -6 + R() * 6, 0.3 + R() * 0.2, green());
  for (let i = 0; i < 16; i++) {
    const vx = 3.5 + R() * 1.7;
    const len = 0.9 + R() * 2.6;
    bb(vx, vx + 0.09, 6.4 - len, 6.5, 1.95 + R() * 0.12, 2.08, green());
  }
  for (let i = 0; i < 9; i++) blob(3.5 + i * 0.21, 6.45, 2.05, 0.2, green());

  bb(-8.6, -5.2, 0, 2.4, 6.5, 6.9, CONC);
  bb(2.6, 6.6, 0, 2.4, 6.5, 6.9, CONC);
  bb(6.6, 10.2, 0, 2.4, 6.5, 6.9, '#3a3a3d');
  bb(-6.4, -6.1, 0, 2.2, -7, 6.5, CONC);
  bb(6.6, 6.9, 0, 2.2, -7, 6.5, CONC);
  bb(-6.4, 6.9, 0, 2.2, -7.2, -6.9, CONC);
  bb(3, 6.4, 0, 0.7, 6.9, 7.6, '#9b998f');
  bb(3.1, 6.3, 0.7, 0.78, 7, 7.5, '#7fbf5a');
  bb(-6.05, -5.55, 1.7, 1.92, 6.9, 6.94, '#2a2a2a');
  for (let i = 0; i < 68; i++) blob(-9.2 + R() * 16.4, 2.25 + R() * 0.45, 6.5 + R() * 0.6, 0.28 + R() * 0.25, green());
  for (let i = 0; i < 26; i++) {
    const vx = -8.5 + R() * 13.5;
    const len = 0.3 + R() * 1.1;
    bb(vx, vx + 0.08, 2.3 - len, 2.4, 6.9, 6.96, green());
  }
  for (let i = 0; i < 10; i++) blob(-8 + R() * 13, 2.5 + R() * 0.3, 6.95 + R() * 0.2, 0.08, '#ffffff');

  for (let i = 0; i < 9; i++) {
    const gx = -5.2 + i * 0.867;
    const h = i % 3 === 1 ? 1.05 : 2.3;
    bb(gx + 0.03, gx + 0.84, 0.05, h, 6.6, 6.72, '#1d1f26');
    if (h < 2) bb(gx + 0.03, gx + 0.84, h + 0.75, 2.3, 6.6, 6.72, '#1d1f26');
    if (i % 3 === 1) {
      bb(gx + 0.03, gx + 0.3, h, h + 0.75, 6.6, 6.72, '#1d1f26');
      bb(gx + 0.55, gx + 0.84, h, h + 0.75, 6.6, 6.72, '#1d1f26');
    }
  }
  bb(-5.2, 2.6, 2.3, 2.42, 6.58, 6.74, '#15161b');

  B.cyl('#9a9588', 0.26 * S, 0.42 * S, 10.5 * S, 8, 5.2 * S, 0, 7.9 * S);
  B.cyl('#6fae54', 0.2 * S, 0.3 * S, 1.6 * S, 8, 5.2 * S, 10.5 * S, 7.9 * S);
  const palm = new THREE.Vector3(5.2 * S, 11.9 * S, 7.9 * S);
  for (let i = 0; i < 11; i++) {
    const yaw = (i / 11) * Math.PI * 2 + 0.2;
    const tilt = 0.35 - (i % 3) * 0.25;
    const q1 = new THREE.Quaternion()
      .setFromEuler(new THREE.Euler(0, yaw, 0))
      .multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, tilt)));
    const p1 = new THREE.Vector3(1.1 * S, 0, 0).applyQuaternion(q1).add(palm);
    B.geo(GREENS[i % 4], new THREE.BoxGeometry(2.2 * S, 0.07 * S, 0.55 * S), new THREE.Matrix4().compose(p1, q1, new THREE.Vector3(1, 1, 1)));
    const q2 = q1.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, -0.75)));
    const hinge = new THREE.Vector3(2.2 * S, 0, 0).applyQuaternion(q1).add(palm);
    const p2 = new THREE.Vector3(1 * S, 0, 0).applyQuaternion(q2).add(hinge);
    B.geo(GREENS[(i + 1) % 4], new THREE.BoxGeometry(2 * S, 0.06 * S, 0.42 * S), new THREE.Matrix4().compose(p2, q2, new THREE.Vector3(1, 1, 1)));
  }
  bb(3, 6.5, 0.1, 0.14, 7.6, 8.7, '#8cc763');
  B.sphere('#18181b', 0.38 * S, 5.95 * S, 0.42 * S, 8.25 * S, { sy: 1.2 });

  B.cyl('#55504a', 0.11 * S, 0.14 * S, 8.2 * S, 6, 8.6 * S, 0, 8.2 * S);
  bb(8.0, 9.2, 7.3, 7.42, 8.14, 8.26, '#55504a');
  for (const [hy, hz] of [
    [7.4, 8.05],
    [7.4, 8.35],
    [6.6, 8.2],
    [5.9, 8.2],
  ]) {
    B.seg('#22242a', [-10.2 * S, hy * S, hz * S], [8.6 * S, hy * S, hz * S], 0.035 * S);
  }

  bb(7.6, 11.4, 0, 3.3, -5.2, 2.4, '#8b5e45');
  const hip = new THREE.ConeGeometry(4.2 * S, 2.4 * S, 4);
  hip.rotateY(Math.PI / 4);
  B.geo(
    '#5d6068',
    hip,
    new THREE.Matrix4().compose(
      new THREE.Vector3(9.5 * S, 4.5 * S, -1.4 * S),
      new THREE.Quaternion(),
      new THREE.Vector3(0.92, 1, 1.45)
    )
  );
  B.cyl('#7b5b43', 0.2 * S, 0.28 * S, 3.2 * S, 6, 9.8 * S, 0, 4.4 * S);
  blob(9.8, 4.0, 4.4, 1.35, green());
  blob(9.1, 3.5, 4.7, 0.95, green());
  blob(10.5, 3.7, 4.1, 1.05, green());

  const group = new THREE.Group();
  group.add(B.build(material));
  const { x, z } = PLACES.puri;
  group.position.set(x, Y.lawn + 0.12, z);
  // Turn the front-left three-quarter (gable, gate, palm) toward the default city camera.
  group.rotation.y = 0.82;

  return {
    id: 'puri',
    name: 'Home',
    area: 'Puri Indah · Jakarta Barat',
    socials: SOCIALS,
    group,
    hits: [hitBox(20, 12, 20, x, 0, z)],
    anchor: new THREE.Vector3(x, 9.4, z),
  };
}

/** `fountain: false` leaves the Selamat Datang pool still, for when it sits behind a page. */
export function buildLandmarks({ fountain = true } = {}) {
  const material = matte({ vertexColors: true });
  return [monas(material), selamatDatang(material, fountain), gbk(material), dirgantara(material), puriHouse(material)];
}
