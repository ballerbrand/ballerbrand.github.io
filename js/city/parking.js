import * as THREE from './three.js';
import { Batcher } from './batcher.js';
import { matte } from './render.js';
import { Y } from './layout.js';
import { LOT, parkedBike } from './indomaret.js';

// Customers at the Indomaret. Now and then a car or motorbike on the lane past
// the shop pulls off into a free bay; the rider gets off and goes in, comes
// back out with the shopping, and gets ready to go. The tukang parkir, the
// parking attendant in the orange vest, walks over and is paid his coins, then
// steps out into the road, holds up the traffic with his arm and his whistle,
// and waves the customer back out into the lane before strolling back to his
// spot at the edge of the forecourt.
//
// The cars and bikes are the traffic's own: while one is in the car park it is
// marked `away` and the traffic leaves it alone, and when it leaves it is put
// back on the lane where it joins it.

const LANE_Z = -34; // the middle of the eastbound lane past the shop
const ROAD_EDGE = -36; // where the road meets the pavement
const MAX_CUSTOMERS = 3;
const ARRIVE_GAP = 11; // seconds at least between one customer turning in and the next
const TURN_IN_CHANCE = { car: 0.7, bike: 0.3 }; // chance that one passing a free bay turns in
const MAX_BIKES = 2; // so the car bay is not always the only thing left
const SHOPPING = [5, 10]; // seconds inside the shop
const WALK = 1.7; // walking speed, units a second
const ATTENDANT_WALK = 2.2;
const DRIVE_IN = 3.6; // speed in the car park
const PAID_S = 1.0; // how long paying takes
const HOLD_AFTER_S = 1.4; // how long the attendant keeps the traffic back once the customer is out
const GIVE_UP_S = 9; // if the lane will not clear, wave them out anyway

const SKIN = ['#f1c9a0', '#e2b48a', '#c98f66', '#a97250', '#8d5a3b'];
const SHOPPERS = [
  { shirt: '#3f7fd1', legs: '#2f3d5c', skin: SKIN[1], hair: '#2a2220', helmet: '#e2574a' },
  { shirt: '#f4efe3', legs: '#4a5562', skin: SKIN[3], hair: '#1d1a1a', helmet: '#3f8fd8' },
  { shirt: '#e2607f', legs: '#2f3d5c', skin: SKIN[0], hair: '#3a2a22', helmet: '#f6f3ec' },
  { shirt: '#2fa36b', legs: '#3a3f4a', skin: SKIN[2], hair: '#2a2220', helmet: '#f2b632' },
];

// ---------- people ----------

/** A shopper facing +z with feet at y = 0, about 2 tall. */
function shopper(B, look) {
  for (const side of [-1, 1]) {
    B.box(look.legs, 0.2, 0.85, 0.24, side * 0.12, 0, 0);
    B.box('#2a2a2a', 0.22, 0.1, 0.32, side * 0.12, 0, 0.04);
    B.box(look.shirt, 0.14, 0.55, 0.16, side * 0.33, 0.95, 0);
    B.box(look.skin, 0.12, 0.14, 0.14, side * 0.33, 0.82, 0);
  }
  B.box(look.shirt, 0.5, 0.65, 0.3, 0, 0.85, 0);
  B.sphere(look.skin, 0.22, 0, 1.72, 0, { detail: 1 });
  B.box(look.hair, 0.42, 0.13, 0.42, 0, 1.86, -0.03);
}

/** The parking attendant, facing +z: orange vest with reflective bands, a cap, a whistle. */
function attendant(B) {
  const VEST = '#ff7a1a';
  for (const side of [-1, 1]) {
    B.box('#3a3f4a', 0.22, 0.9, 0.26, side * 0.13, 0, 0);
    B.box('#2a2a2a', 0.24, 0.1, 0.34, side * 0.13, 0, 0.04);
  }
  B.box('#6a7a8c', 0.54, 0.7, 0.32, 0, 0.9, 0);
  B.box(VEST, 0.58, 0.58, 0.36, 0, 0.98, 0);
  for (const y of [1.12, 1.32]) B.box('#e8f4f4', 0.6, 0.06, 0.38, 0, y, 0);
  B.box('#c98f66', 0.13, 0.5, 0.15, -0.35, 1.05, 0);
  B.sphere('#c98f66', 0.23, 0, 1.82, 0, { detail: 1 });
  B.cyl('#1f3f7a', 0.24, 0.25, 0.12, 10, 0, 1.95, 0);
  B.box('#1f3f7a', 0.3, 0.04, 0.22, 0, 1.97, 0.24);
  B.box('#d9dde2', 0.06, 0.06, 0.12, 0.08, 1.7, 0.24);
}

/** The arm the attendant waves with, hanging from its shoulder. */
function waveArm(B) {
  B.box('#6a7a8c', 0.15, 0.4, 0.16, 0, -0.4, 0);
  B.box('#c98f66', 0.13, 0.32, 0.14, 0, -0.72, 0);
}

// ---------- paths ----------

/** A cubic Bézier through four points [x, z]; `at(t)` gives its point and direction. */
function curve(p0, p1, p2, p3) {
  const len = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) + Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) + Math.hypot(p3[0] - p2[0], p3[1] - p2[1]);
  return {
    length: len * 0.85,
    at(t, out) {
      const u = 1 - t;
      const a = u * u * u;
      const b = 3 * u * u * t;
      const c = 3 * u * t * t;
      const d = t * t * t;
      out.x = a * p0[0] + b * p1[0] + c * p2[0] + d * p3[0];
      out.z = a * p0[1] + b * p1[1] + c * p2[1] + d * p3[1];
      out.dx = 3 * u * u * (p1[0] - p0[0]) + 6 * u * t * (p2[0] - p1[0]) + 3 * t * t * (p3[0] - p2[0]);
      out.dz = 3 * u * u * (p1[1] - p0[1]) + 6 * u * t * (p2[1] - p1[1]) + 3 * t * t * (p3[1] - p2[1]);
      return out;
    },
  };
}

/** Height of the ground at z between the road, the pavement and the forecourt. */
function groundAt(z) {
  if (z > ROAD_EDGE + 0.3) return 0;
  if (z > LOT.edge + 0.3) return Y.walk * Math.min(1, (ROAD_EDGE + 0.3 - z) / 0.6);
  return Y.walk + (LOT.y - Y.walk) * Math.min(1, (LOT.edge + 0.3 - z) / 0.6);
}

const smooth = (t) => t * t * (3 - 2 * t);

// ---------- the car park ----------

export function buildParking({ route, lanes, lanePose, show, colorOf, distanceAt }) {
  const group = new THREE.Group();
  const material = matte({ vertexColors: true });
  if (!route) return { group, update() {} };

  // Every vehicle of this route on the lane, for watching who passes and whether the lane is clear.
  const all = lanes.flat();
  const bays = [
    ...LOT.carBays.map((b) => ({ ...b, kind: 'car', taken: null })),
    ...LOT.bikeBays.map((b) => ({ ...b, kind: 'bike', taken: null })),
  ];

  // People: one per customer at most, each with a helmet that only riders wear.
  const people = SHOPPERS.map((look) => {
    const B = new Batcher();
    shopper(B, look);
    const body = new THREE.Group();
    const mesh = B.build(material);
    const H = new Batcher();
    H.sphere(look.helmet, 0.27, 0, 1.76, 0, { detail: 1, sy: 0.92 });
    H.box('#2b2f36', 0.34, 0.12, 0.06, 0, 1.68, 0.24);
    const helmet = H.build(material);
    body.add(mesh, helmet);
    body.visible = false;
    group.add(body);
    return { body, helmet, free: true };
  });

  // A riderless bike for each customer, stood in the bay while its rider shops.
  const stands = Array.from({ length: MAX_CUSTOMERS }, () => {
    const B = new Batcher();
    parkedBike(B, '#ffffff');
    const mesh = B.build(matte({ vertexColors: true }));
    mesh.visible = false;
    group.add(mesh);
    return { mesh, free: true };
  });

  // The attendant, with an arm that waves and a note for the fee.
  const A = new Batcher();
  attendant(A);
  const man = new THREE.Group();
  const arm = new THREE.Group();
  arm.position.set(0.36, 1.48, 0);
  const W = new Batcher();
  waveArm(W);
  arm.add(W.build(material));
  man.add(A.build(material), arm);
  group.add(man);
  const note = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.04, 0.16), matte({ color: '#7fc8a0' }));
  note.visible = false;
  group.add(note);
  for (const o of [man, note, ...people.map((p) => p.body), ...stands.map((s) => s.mesh)]) {
    o.traverse((m) => {
      if (m.isMesh) m.castShadow = true;
    });
  }

  // Holding back the lane: the traffic stops short of `d` while `cop.active`.
  const hold = { d: 0, cop: { active: false } };
  (route.blockers ||= []).push(hold);

  const staff = { x: LOT.post.x, z: LOT.post.z, heading: Math.PI, task: 'post', for: null, timer: 0, target: null };
  const customers = [];
  let sinceArrival = ARRIVE_GAP;
  const point = { x: 0, z: 0, dx: 0, dz: 0 };
  const tint = new THREE.Color();
  const seen = new Set(); // vehicles that have already passed up a chance to turn in, this time past

  // ----- helpers -----

  /** Moves `who` (anything with x, z, heading) towards (x, z); true once there. */
  function walkTo(who, x, z, speed, dt) {
    const dx = x - who.x;
    const dz = z - who.z;
    const dist = Math.hypot(dx, dz);
    const stepLen = speed * dt;
    if (dist <= stepLen) {
      who.x = x;
      who.z = z;
      return true;
    }
    who.x += (dx / dist) * stepLen;
    who.z += (dz / dist) * stepLen;
    who.heading = Math.atan2(dx, dz);
    return false;
  }

  function drawPerson(p, who, time, walking) {
    p.body.position.set(who.x, groundAt(who.z) + (walking ? Math.abs(Math.sin(time * 9)) * 0.06 : 0), who.z);
    p.body.rotation.y = who.heading;
  }

  /** Drives customer `c` along its current curve; true when it reaches the end. */
  function drive(c, dt) {
    c.t = Math.min(1, c.t + (DRIVE_IN * dt) / c.path.length);
    const e = c.ease(c.t);
    c.path.at(e, point);
    const face = c.reverse ? -1 : 1;
    c.pose.x = point.x;
    c.pose.z = point.z;
    c.pose.y = groundAt(point.z);
    c.pose.ry = Math.atan2(-point.dz * face, point.dx * face);
    c.pose.scale = 1;
    show(c.v, c.pose);
    return c.t >= 1;
  }

  function startCurve(c, path, ease, reverse = false) {
    c.path = path;
    c.ease = ease;
    c.reverse = reverse;
    c.t = 0;
  }

  /** True when nothing on the lane is between the held-back traffic and where the customer joins. */
  function laneClear(from, to) {
    return !all.some((v) => !v.away && v.d + v.len / 2 > from && v.d - v.len / 2 < to);
  }

  // ----- turning in -----

  function maybeTurnIn() {
    if (customers.length >= MAX_CUSTOMERS || sinceArrival < ARRIVE_GAP) return;
    for (const v of all) {
      if (v.away || (v.kind !== 'car' && v.kind !== 'bike')) continue;
      const p = lanePose(v);
      if (Math.abs(p.z - (LANE_Z + v.off)) > 0.6 || Math.abs(p.ry) > 0.05) {
        seen.delete(v);
        continue;
      }
      const lead = v.kind === 'car' ? 6.5 : 6;
      const bay = bays.find((b) => !b.taken && b.kind === v.kind && p.x > b.x - lead - 0.8 && p.x < b.x - lead);
      if (!bay) continue;
      if (seen.has(v)) continue;
      seen.add(v);
      if (v.kind === 'bike' && customers.filter((c) => c.v.kind === 'bike').length >= MAX_BIKES) continue;
      if (Math.random() > TURN_IN_CHANCE[v.kind]) continue;
      const person = people.find((q) => q.free);
      const stand = v.kind === 'bike' ? stands.find((s) => s.free) : null;
      if (!person || (v.kind === 'bike' && !stand)) return;

      person.free = false;
      if (stand) stand.free = false;
      bay.taken = v;
      v.away = true;
      sinceArrival = 0;
      const c = { v, bay, person, stand, phase: 'in', pose: { x: p.x, y: 0, z: p.z, ry: p.ry, scale: 1 }, walker: { x: 0, z: 0, heading: 0 } };
      startCurve(
        c,
        curve([p.x, p.z], [p.x + lead * 0.55, p.z], [bay.x, bay.z + (v.kind === 'car' ? 3.4 : 2.4)], [bay.x, bay.z]),
        (t) => 1 - (1 - t) * (1 - t)
      );
      customers.push(c);
      return;
    }
  }

  // ----- one customer's visit -----

  function visit(c, dt, time) {
    const w = c.walker;
    const car = c.v.kind === 'car';
    switch (c.phase) {
      case 'in':
        if (!drive(c, dt)) return;
        // Off the bike or out of the car, and towards the door.
        if (!car) {
          show(c.v, { ...c.pose, scale: 0 });
          colorOf(c.v, tint);
          c.stand.mesh.material.color.copy(tint);
          c.stand.mesh.position.set(c.bay.x, LOT.y, c.bay.z);
          c.stand.mesh.rotation.y = Math.PI;
          c.stand.mesh.visible = true;
        }
        Object.assign(w, car ? { x: c.bay.x + 1.25, z: c.bay.z } : { x: c.bay.x + 0.45, z: c.bay.z + 0.2 });
        // Up to the walkway in front of the shop, along it, and in at the door.
        c.route = [
          [w.x, LOT.door.z + 2.4],
          [LOT.door.x, LOT.door.z + 2.4],
          [LOT.door.x, LOT.door.z],
        ];
        c.person.helmet.visible = !car;
        c.person.body.visible = true;
        c.phase = 'walk-in';
        return;
      case 'walk-in':
        if (walkTo(w, ...c.route[0], WALK, dt)) c.route.shift();
        drawPerson(c.person, w, time, true);
        if (!c.route.length) {
          c.person.body.visible = false;
          c.timer = SHOPPING[0] + Math.random() * (SHOPPING[1] - SHOPPING[0]);
          c.phase = 'shopping';
        }
        return;
      case 'shopping':
        if ((c.timer -= dt) > 0) return;
        c.route = [
          [LOT.door.x, LOT.door.z + 2.4],
          [car ? c.bay.x + 1.25 : c.bay.x + 0.45, LOT.door.z + 2.4],
          car ? [c.bay.x + 1.25, c.bay.z] : [c.bay.x + 0.45, c.bay.z + 0.2],
        ];
        c.person.body.visible = true;
        c.phase = 'walk-out';
        return;
      case 'walk-out':
        if (walkTo(w, ...c.route[0], WALK, dt)) c.route.shift();
        drawPerson(c.person, w, time, true);
        if (c.route.length) return;
        // Back on the bike, or in the car: ready to go once the attendant has been paid.
        c.person.body.visible = false;
        if (!car) {
          c.stand.mesh.visible = false;
          show(c.v, c.pose);
        }
        c.phase = 'ready';
        return;
      case 'ready':
      case 'paying':
        return;
      case 'reverse':
        if (!drive(c, dt)) return;
        startCurve(
          c,
          curve([c.pose.x, c.pose.z], [c.pose.x + 2.4, c.pose.z], [c.exitX - 2.4, LANE_Z + c.v.off], [c.exitX, LANE_Z + c.v.off]),
          (t) => t * t * 0.5 + t * 0.5
        );
        c.phase = 'out';
        return;
      case 'out':
        if (!drive(c, dt)) return;
        // Back into the traffic, where it joins the lane.
        c.v.d = distanceAt(c.exitX, LANE_Z);
        c.v.speed = DRIVE_IN;
        c.v.away = false;
        c.v.lane.sort((a, b) => a.d - b.d);
        c.bay.taken = null;
        c.person.free = true;
        if (c.stand) c.stand.free = true;
        seen.add(c.v);
        c.phase = 'gone';
        return;
    }
  }

  /** Starts `c` backing out of its bay, turning so it faces down the lane. */
  function backOut(c) {
    const car = c.v.kind === 'car';
    const end = [c.bay.x - (car ? 2.3 : 1.6), LOT.edge - (car ? 0.9 : 0.75)];
    startCurve(c, curve([c.bay.x, c.bay.z], [c.bay.x, c.bay.z + 1.4], [end[0] + 1.0, end[1]], end), smooth, true);
    c.exitX = end[0] + 7;
    c.phase = 'reverse';
  }

  // ----- the attendant -----

  function work(dt, time) {
    const s = staff;
    let walking = false;
    let armZ = 0.12; // arm hanging at his side
    let armX = 0;
    switch (s.task) {
      case 'post': {
        s.heading -= Math.atan2(Math.sin(s.heading), Math.cos(s.heading)) * Math.min(1, dt * 3); // facing the street
        // Waves in anyone turning into the car park.
        if (customers.some((c) => c.phase === 'in')) armZ = 2.3 + Math.sin(time * 7) * 0.5;
        const next = customers.find((c) => c.phase === 'ready');
        if (next) {
          next.phase = 'paying';
          s.for = next;
          const car = next.v.kind === 'car';
          s.target = car ? [next.bay.x + 1.35, next.bay.z + 2.1] : [next.bay.x + 0.3, next.bay.z + 1.7];
          s.task = 'to-customer';
        }
        break;
      }
      case 'to-customer':
        walking = true;
        if (walkTo(s, ...s.target, ATTENDANT_WALK, dt)) {
          s.task = 'paid';
          s.timer = PAID_S;
        }
        break;
      case 'paid': {
        // The coins pass from the customer's hand to his.
        const c = s.for;
        s.heading = Math.atan2(c.pose.x - s.x, c.pose.z - s.z);
        const u = 1 - s.timer / PAID_S;
        note.visible = u < 0.95;
        note.position.set(c.pose.x + (s.x - c.pose.x) * u, LOT.y + 1.2 + Math.sin(u * Math.PI) * 0.3, c.pose.z + (s.z - c.pose.z) * u);
        armZ = 0.12 + Math.sin(u * Math.PI) * 0.9;
        armX = -Math.sin(u * Math.PI) * 0.8;
        if ((s.timer -= dt) <= 0) {
          note.visible = false;
          backOut(c);
          c.phase = 'waiting';
          // Out into the road, a little upstream of where the customer will join it.
          const stop = c.bay.x - (c.v.kind === 'car' ? 2.3 : 1.6) + 2;
          hold.d = distanceAt(stop - 0.6, LANE_Z);
          c.joinD = distanceAt(c.exitX, LANE_Z);
          s.target = [stop, LANE_Z + 1.2];
          s.task = 'to-road';
        }
        break;
      }
      case 'to-road':
        walking = true;
        if (walkTo(s, ...s.target, ATTENDANT_WALK, dt)) {
          s.task = 'holding';
          s.timer = 0;
        }
        hold.cop.active = s.z > ROAD_EDGE - 1;
        break;
      case 'holding': {
        // Facing the oncoming traffic, arm up: stop. Then the customer comes out.
        s.heading = -Math.PI / 2;
        armZ = 0.2;
        armX = -1.55 + Math.sin(time * 5) * 0.12;
        s.timer += dt;
        const c = s.for;
        if (c.phase === 'waiting' && (laneClear(hold.d - 0.5, c.joinD + 4) || s.timer > GIVE_UP_S)) c.phase = 'reverse';
        if (c.phase === 'gone') {
          s.task = 'letting-go';
          s.timer = HOLD_AFTER_S;
          hold.cop.active = false;
        }
        break;
      }
      case 'letting-go':
        s.heading = -Math.PI / 2;
        armZ = 2.0 + Math.sin(time * 6) * 0.6; // waving the traffic on again
        if ((s.timer -= dt) <= 0) {
          s.for = null;
          s.target = [LOT.post.x, LOT.post.z];
          s.task = 'to-post';
        }
        break;
      case 'to-post':
        walking = true;
        if (walkTo(s, ...s.target, ATTENDANT_WALK, dt)) s.task = 'post';
        break;
    }
    man.position.set(s.x, groundAt(s.z) + (walking ? Math.abs(Math.sin(time * 9)) * 0.06 : 0), s.z);
    man.rotation.y = s.heading;
    arm.rotation.set(armX, 0, walking ? 0.12 + Math.sin(time * 9) * 0.25 : armZ);
  }

  return {
    group,
    update(dt, time) {
      sinceArrival += dt;
      maybeTurnIn();
      for (const c of customers) visit(c, dt, time);
      for (let i = customers.length - 1; i >= 0; i--) if (customers[i].phase === 'gone') customers.splice(i, 1);
      work(dt, time);
    },
  };
}
