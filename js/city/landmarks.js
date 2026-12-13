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

/** `fountain: false` leaves the Selamat Datang pool still, for when it sits behind a page. */
export function buildLandmarks({ fountain = true } = {}) {
  const material = matte({ vertexColors: true });
  return [monas(material), selamatDatang(material, fountain), gbk(material), dirgantara(material)];
}
