// The plan of the city. North is -z, east is +x, one unit is roughly a car width and a half.
//
//   z=-72 +----------+------------------------+----------+
//         |  nw      |        monas           |   ne     |
//   z=-32 +----------+-----------+------------+----------+   road
//         |  w1      |    c1     |     c2     |   e1     |
//   z=0   +----------+------- roundabout -----+----------+   road
//         |  w2      |    c3     |     c4     |   e2     |
//   z=32  +----------+-----------+------------+----------+   road
//         |        gbk           |       dirgantara      |
//   z=72  +----------------------+-----------------------+
//
// The real landmarks sit the same way round: Monas to the north, the Selamat Datang
// roundabout south of it on the main avenue, GBK to the south-west, Dirgantara to the south-east.
// Puri Indah sits west of Bundaran HI, in Jakarta Barat. The ne block has an Indomaret
// in front of its towers.

export const HALF = 84; // half the slab width
export const RING = 76; // centre line of the road that runs around the edge
export const ROAD = 8; // road width
export const LANE = 2; // lane centre, measured from the road centre line

export const Y = { road: 0, walk: 0.35, lawn: 0.5 };

export const ROUNDABOUT = { island: 8, outer: 17, innerLane: 10.6, outerLane: 14.5 };

export const COLORS = {
  asphalt: '#6c7079',
  earth: '#9a6b49',
  earthDark: '#7a5136',
  walk: '#dbd1bf',
  lawn: '#8fd15e',
  line: '#f4f2ea',
  stone: '#e6e0d3',
  stoneDark: '#cfc7b6',
};

// axis 'h' runs east-west at z = c, axis 'v' runs north-south at x = c; a..b is its extent.
export const ROADS = [
  { axis: 'h', c: -RING, a: -RING, b: RING },
  { axis: 'h', c: -32, a: -RING, b: RING },
  { axis: 'h', c: 0, a: -RING, b: RING },
  { axis: 'h', c: 32, a: -RING, b: RING },
  { axis: 'h', c: RING, a: -RING, b: RING },
  { axis: 'v', c: -RING, a: -RING, b: RING },
  { axis: 'v', c: -40, a: -RING, b: 32 },
  { axis: 'v', c: 0, a: -32, b: RING },
  { axis: 'v', c: 40, a: -RING, b: 32 },
  { axis: 'v', c: RING, a: -RING, b: RING },
];

// `cut` marks the four blocks whose corner is carved away by the roundabout.
export const BLOCKS = {
  nw: { x0: -72, x1: -44, z0: -72, z1: -36 },
  monas: { x0: -36, x1: 36, z0: -72, z1: -36 },
  ne: { x0: 44, x1: 72, z0: -72, z1: -36 },
  w1: { x0: -72, x1: -44, z0: -28, z1: -4 },
  c1: { x0: -36, x1: -4, z0: -28, z1: -4, cut: true },
  c2: { x0: 4, x1: 36, z0: -28, z1: -4, cut: true },
  e1: { x0: 44, x1: 72, z0: -28, z1: -4 },
  w2: { x0: -72, x1: -44, z0: 4, z1: 28 },
  c3: { x0: -36, x1: -4, z0: 4, z1: 28, cut: true },
  c4: { x0: 4, x1: 36, z0: 4, z1: 28, cut: true },
  e2: { x0: 44, x1: 72, z0: 4, z1: 28 },
  gbk: { x0: -72, x1: -4, z0: 36, z1: 72 },
  dirgantara: { x0: 4, x1: 72, z0: 36, z1: 72 },
};

export const PLACES = {
  monas: { x: 0, z: -54 },
  selamat: { x: 0, z: 0 },
  gbk: { x: -44, z: 54 },
  dirgantara: { x: 46, z: 54 },
  indomaret: { x: 58, z: -50 },
  // West of Bundaran HI, matching Puri Indah in Jakarta Barat.
  puri: { x: -60, z: -16 },
};

// The stadium is an oval: every radius is stretched by this much east-west.
export const GBK_STRETCH = 1.3;
