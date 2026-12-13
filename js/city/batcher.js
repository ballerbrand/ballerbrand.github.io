import * as THREE from './three.js';

const UP = new THREE.Vector3(0, 1, 0);
const ONE = new THREE.Vector3(1, 1, 1);

function compose(x, y, z, ry = 0, sx = 1, sy = 1, sz = 1) {
  return new THREE.Matrix4().compose(
    new THREE.Vector3(x, y, z),
    new THREE.Quaternion().setFromAxisAngle(UP, ry),
    new THREE.Vector3(sx, sy, sz)
  );
}

/**
 * Collects many small coloured shapes and merges them into one mesh with
 * vertex colours, so a whole city block costs a single draw call.
 * All "y" arguments are the bottom of the shape, not its centre.
 */
export class Batcher {
  constructor() {
    this.parts = [];
    this.base = new THREE.Matrix4();
  }

  /** Run fn with every shape placed relative to (x, y, z) and rotated by ry. */
  at(x, y, z, ry, fn) {
    const saved = this.base.clone();
    this.base.multiply(compose(x, y, z, ry));
    fn();
    this.base.copy(saved);
  }

  geo(color, geometry, matrix) {
    const g = geometry.index ? geometry.toNonIndexed() : geometry;
    if (matrix) g.applyMatrix4(matrix);
    g.applyMatrix4(this.base);
    for (const name of Object.keys(g.attributes)) {
      if (name !== 'position' && name !== 'normal') g.deleteAttribute(name);
    }
    const count = g.attributes.position.count;
    const c = new THREE.Color(color);
    const colors = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      colors[i * 3] = c.r;
      colors[i * 3 + 1] = c.g;
      colors[i * 3 + 2] = c.b;
    }
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    this.parts.push(g);
  }

  box(color, w, h, d, x = 0, y = 0, z = 0, ry = 0) {
    this.geo(color, new THREE.BoxGeometry(w, h, d), compose(x, y + h / 2, z, ry));
  }

  cyl(color, rTop, rBottom, h, segments, x = 0, y = 0, z = 0, { sx = 1, sz = 1, ry = 0 } = {}) {
    const g = new THREE.CylinderGeometry(rTop, rBottom, h, segments);
    this.geo(color, g, compose(x, y + h / 2, z, ry, sx, 1, sz));
  }

  /** Four-sided block with a w x d base; the top is the base scaled by `top`. */
  pyramid(color, w, h, d, x = 0, y = 0, z = 0, top = 0) {
    const g = new THREE.CylinderGeometry(top, 1, h, 4, 1);
    g.rotateY(Math.PI / 4);
    g.scale(w / Math.SQRT2, 1, d / Math.SQRT2);
    this.geo(color, g, compose(x, y + h / 2, z));
  }

  sphere(color, r, x = 0, y = 0, z = 0, { detail = 0, sx = 1, sy = 1, sz = 1 } = {}) {
    const g = new THREE.IcosahedronGeometry(r, detail);
    this.geo(color, g, compose(x, y, z, 0, sx, sy, sz));
  }

  /** A bar of thickness w x d running from point a to point b. */
  seg(color, a, b, w, d = w) {
    const p0 = new THREE.Vector3(a[0], a[1], a[2]);
    const p1 = new THREE.Vector3(b[0], b[1], b[2]);
    const length = p0.distanceTo(p1);
    const q = new THREE.Quaternion().setFromUnitVectors(UP, p1.clone().sub(p0).normalize());
    const m = new THREE.Matrix4().compose(p0.add(p1).multiplyScalar(0.5), q, ONE);
    this.geo(color, new THREE.BoxGeometry(w, length, d), m);
  }

  /** Solid of revolution from [radius, y] profile points. */
  lathe(color, profile, segments, x = 0, y = 0, z = 0, { sx = 1, sz = 1 } = {}) {
    const pts = profile.map(([r, py]) => new THREE.Vector2(r, py));
    this.geo(color, new THREE.LatheGeometry(pts, segments), compose(x, y, z, 0, sx, 1, sz));
  }

  build(material, { cast = true, receive = true } = {}) {
    const geometry = THREE.mergeGeometries(this.parts, false);
    for (const part of this.parts) part.dispose();
    this.parts = [];
    const mesh = new THREE.Mesh(geometry, material);
    mesh.castShadow = cast;
    mesh.receiveShadow = receive;
    return mesh;
  }
}
