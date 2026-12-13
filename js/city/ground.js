import * as THREE from './three.js';
import { HALF, RING, ROADS, BLOCKS, ROUNDABOUT, COLORS, Y } from './layout.js';

// ---------- flat shapes ----------

function cornerArc(prev, c, next, r, segments, out) {
  const d1 = Math.hypot(c[0] - prev[0], c[1] - prev[1]);
  const d2 = Math.hypot(next[0] - c[0], next[1] - c[1]);
  const din = [(c[0] - prev[0]) / d1, (c[1] - prev[1]) / d1];
  const dout = [(next[0] - c[0]) / d2, (next[1] - c[1]) / d2];
  const cx = c[0] - din[0] * r + dout[0] * r;
  const cz = c[1] - din[1] * r + dout[1] * r;
  for (let i = 0; i <= segments; i++) {
    const t = (i / segments) * (Math.PI / 2);
    out.push([
      cx - dout[0] * r * Math.cos(t) + din[0] * r * Math.sin(t),
      cz - dout[1] * r * Math.cos(t) + din[1] * r * Math.sin(t),
    ]);
  }
}

/** Where the segment a -> b crosses a circle of radius R around the origin. */
function circleHit(a, b, R) {
  const dx = b[0] - a[0];
  const dz = b[1] - a[1];
  const A = dx * dx + dz * dz;
  const Bq = 2 * (a[0] * dx + a[1] * dz);
  const C = a[0] * a[0] + a[1] * a[1] - R * R;
  const disc = Math.sqrt(Math.max(0, Bq * Bq - 4 * A * C));
  for (const t of [(-Bq - disc) / (2 * A), (-Bq + disc) / (2 * A)]) {
    if (t >= 0 && t <= 1) return [a[0] + dx * t, a[1] + dz * t];
  }
  return b;
}

/**
 * Outline of a rectangle with rounded corners, as [x, z] points.
 * If cutR is given, the corner nearest the origin is scooped out by a circle of that
 * radius, which is how the four central blocks make room for the roundabout.
 */
export function outline(x0, x1, z0, z1, r, cutR = 0) {
  const corners = [
    [x0, z0],
    [x1, z0],
    [x1, z1],
    [x0, z1],
  ];
  let nearest = -1;
  if (cutR) {
    let best = Infinity;
    corners.forEach((c, i) => {
      const d = Math.hypot(c[0], c[1]);
      if (d < best) {
        best = d;
        nearest = i;
      }
    });
  }
  const pts = [];
  for (let i = 0; i < 4; i++) {
    const prev = corners[(i + 3) % 4];
    const c = corners[i];
    const next = corners[(i + 1) % 4];
    if (i === nearest) {
      const a = circleHit(prev, c, cutR);
      const b = circleHit(next, c, cutR);
      let a0 = Math.atan2(a[1], a[0]);
      let a1 = Math.atan2(b[1], b[0]);
      if (a1 - a0 > Math.PI) a1 -= Math.PI * 2;
      if (a1 - a0 < -Math.PI) a1 += Math.PI * 2;
      for (let k = 0; k <= 12; k++) {
        const ang = a0 + ((a1 - a0) * k) / 12;
        pts.push([Math.cos(ang) * cutR, Math.sin(ang) * cutR]);
      }
    } else {
      cornerArc(prev, c, next, r, 5, pts);
    }
  }
  return pts;
}

function toPath(pts, Type) {
  const path = new Type();
  pts.forEach(([x, z], i) => (i ? path.lineTo(x, -z) : path.moveTo(x, -z)));
  path.closePath();
  return path;
}

/** A flat slab with the given [x, z] outline, from y = 0 up to y = height. */
export function flatGeo(pts, height, holes = []) {
  const shape = toPath(pts, THREE.Shape);
  for (const hole of holes) shape.holes.push(toPath(hole, THREE.Path));
  const g = new THREE.ExtrudeGeometry(shape, { depth: height, bevelEnabled: false });
  g.rotateX(-Math.PI / 2);
  return g;
}

const lift = (y) => new THREE.Matrix4().makeTranslation(0, y, 0);

// ---------- road network helpers ----------

export function crossings() {
  const list = [];
  for (const h of ROADS) {
    if (h.axis !== 'h') continue;
    for (const v of ROADS) {
      if (v.axis !== 'v') continue;
      if (v.c < h.a || v.c > h.b || h.c < v.a || h.c > v.b) continue;
      list.push({
        x: v.c,
        z: h.c,
        round: v.c === 0 && h.c === 0,
        arms: {
          w: h.a < v.c - 6,
          e: h.b > v.c + 6,
          n: v.a < h.c - 6,
          s: v.b > h.c + 6,
        },
      });
    }
  }
  return list;
}

function zebra(B, x, z, alongX) {
  // Stripes run along the direction of travel and are laid side by side across the road.
  for (const off of [-3.1, -1.86, -0.62, 0.62, 1.86, 3.1]) {
    if (alongX) B.box(COLORS.line, 2.4, 0.05, 0.72, x, Y.road, z + off);
    else B.box(COLORS.line, 0.72, 0.05, 2.4, x + off, Y.road, z);
  }
}

// ---------- the ground itself ----------

export function buildGround(B) {
  // The floating slab: two bands of earth with the road surface on top.
  const slab = outline(-HALF, HALF, -HALF, HALF, 10);
  B.geo(COLORS.earthDark, flatGeo(slab, 4), lift(-7.5));
  B.geo(COLORS.earth, flatGeo(slab, 3), lift(-3.5));
  B.geo(COLORS.asphalt, flatGeo(slab, 0.5), lift(-0.5));

  // Pavement and a strip of grass around the outside edge.
  B.geo(COLORS.walk, flatGeo(slab, Y.walk, [outline(-80, 80, -80, 80, 7)]));
  B.geo(
    COLORS.lawn,
    flatGeo(outline(-83.2, 83.2, -83.2, 83.2, 9.2), Y.lawn, [outline(-81.1, 81.1, -81.1, 81.1, 7.6)])
  );

  // City blocks: a pavement with a lawn set into it.
  for (const b of Object.values(BLOCKS)) {
    const cut = b.cut ? ROUNDABOUT.outer : 0;
    B.geo(COLORS.walk, flatGeo(outline(b.x0, b.x1, b.z0, b.z1, 2.2, cut), Y.walk));
    B.geo(
      COLORS.lawn,
      flatGeo(outline(b.x0 + 1.5, b.x1 - 1.5, b.z0 + 1.5, b.z1 - 1.5, 1.4, cut ? cut + 1.5 : 0), Y.lawn)
    );
  }

  // Roundabout island.
  B.cyl(COLORS.walk, ROUNDABOUT.island, ROUNDABOUT.island, Y.walk, 32);
  B.cyl(COLORS.lawn, ROUNDABOUT.island - 0.8, ROUNDABOUT.island - 0.8, Y.lawn, 32);

  const xs = crossings();

  // Dashed centre lines, left out where roads cross.
  for (const road of ROADS) {
    for (let t = road.a + 2.2; t <= road.b - 2.2; t += 4.4) {
      const near = xs.some((c) => {
        const along = road.axis === 'h' ? c.x : c.z;
        const across = road.axis === 'h' ? c.z : c.x;
        return across === road.c && Math.abs(t - along) < (c.round ? 22.5 : 9.5);
      });
      if (near) continue;
      if (road.axis === 'h') B.box(COLORS.line, 2.2, 0.05, 0.22, t, Y.road, road.c);
      else B.box(COLORS.line, 0.22, 0.05, 2.2, road.c, Y.road, t);
    }
  }

  // Zebra crossings on every arm of every junction (plain corners get none).
  for (const c of xs) {
    const arms = Object.values(c.arms).filter(Boolean).length;
    if (arms < 3) continue;
    const d = c.round ? 20.6 : 6.2;
    if (c.arms.w) zebra(B, c.x - d, c.z, true);
    if (c.arms.e) zebra(B, c.x + d, c.z, true);
    if (c.arms.n) zebra(B, c.x, c.z - d, false);
    if (c.arms.s) zebra(B, c.x, c.z + d, false);
  }

  // Dashed ring between the two roundabout lanes.
  const ringR = (ROUNDABOUT.innerLane + ROUNDABOUT.outerLane) / 2;
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * Math.PI * 2;
    B.box(
      COLORS.line,
      1.9,
      0.05,
      0.22,
      Math.cos(a) * ringR,
      Y.road,
      Math.sin(a) * ringR,
      Math.atan2(-Math.cos(a), -Math.sin(a))
    );
  }
}

export { RING };
