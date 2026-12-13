import * as THREE from './three.js';
import { PLACES, Y } from './layout.js';

// An Indomaret on the corner of the ne block, in front of the towers: the
// minimarket found on every other Jakarta street. White box, glass front, the
// red, blue and yellow fascia, motorbikes parked out front and a pole sign by the road.
// Drawn facing south (+z), towards the street, around its own origin.

const BLUE = '#006ab4';
const RED = '#d61c24';
const YELLOW = '#ffcf21';
const WALL = '#f5f5f2';
const GLASS = '#4f7096';
const FRAME = '#c9ced4';
const W = 15; // shop width
const D = 9; // and depth
const H = 4.4; // wall height
const FRONT = D / 2;
const COURT = 7.3; // depth of the forecourt, out to the pavement
const POLE = { x: -10.5, z: 11 }; // the pole sign, by the road at the west end
const POLE_TOP = 6.6;
const FASCIA_Y = 3.2; // the fascia runs from here up to the top of the wall
const FASCIA_H = H + 0.2 - FASCIA_Y;
const LOGO = new URL('../../assets/indomaret-logo.png', import.meta.url).href;
const LOGO_ASPECT = 1024 / 358;
const POLE_SIGN = { w: 3.3, h: 3.3 / LOGO_ASPECT }; // the pole sign's box, shaped like the logo

const { x: OX, z: OZ } = PLACES.indomaret;
export const INDOMARET_FOOTPRINT = { x0: OX + POLE.x - 1, x1: OX + W / 2 + 1.5, z0: OZ - D / 2 - 0.5, z1: OZ + FRONT + COURT };

/** A motorbike on its stand, lengthways along z, nose to +z. */
export function parkedBike(B, color) {
  for (const z of [-0.6, 0.6]) {
    B.sphere('#2a2a2a', 0.3, 0, 0.3, z, { detail: 1, sx: 0.4 });
  }
  B.box(color, 0.34, 0.42, 1.1, 0, 0.32, -0.05);
  B.box(color, 0.34, 0.5, 0.3, 0, 0.42, 0.5);
  B.box('#2b2f36', 0.32, 0.14, 0.7, 0, 0.74, -0.25);
  B.seg('#333a44', [0, 0.3, 0.62], [0, 1.0, 0.55], 0.08);
  B.box('#333a44', 0.7, 0.08, 0.08, 0, 1.0, 0.55);
  B.box('#fff4c2', 0.2, 0.14, 0.06, 0, 0.7, 0.66);
}

/** A small hatchback, lengthways along z, nose to +z. */
function parkedCar(B, color) {
  for (const x of [-0.78, 0.78]) for (const z of [-1.1, 1.1]) B.sphere('#2b2f36', 0.36, x, 0.36, z, { detail: 1, sx: 0.4 });
  B.box(color, 1.7, 0.72, 3.5, 0, 0.3, 0);
  B.box('#34495e', 1.5, 0.56, 1.95, 0, 1.02, -0.2);
  B.box(color, 1.42, 0.1, 1.85, 0, 1.58, -0.2);
  for (const side of [-1, 1]) B.box('#fff4c2', 0.34, 0.2, 0.08, side * 0.55, 0.62, 1.75);
}

// The parking bays, in shop coordinates. The bays nobody is parked in are left
// for customers coming and going (js/city/parking.js), with the parking
// attendant standing at the edge of the forecourt.
const CAR_BAY_X = [-6.2, -3.8];
const CAR_BAY_Z = FRONT + 3.2;
const BIKE_BAY_X = Array.from({ length: 9 }, (_, i) => -1.6 + i * 1.1);
const BIKE_BAY_Z = FRONT + 4.6;
const PARKED_CARS = [0];
const PARKED_BIKES = [0, 2, 3, 6];
const DOOR_X = 5.2;

const world = (x, z) => ({ x: OX + x, z: OZ + z });
export const LOT = {
  y: Y.lawn + 0.1, // the height of the forecourt
  edge: OZ + FRONT + COURT, // where the forecourt meets the pavement
  carBays: CAR_BAY_X.filter((_, i) => !PARKED_CARS.includes(i)).map((x) => world(x, CAR_BAY_Z)),
  bikeBays: BIKE_BAY_X.filter((_, i) => !PARKED_BIKES.includes(i)).map((x) => world(x, BIKE_BAY_Z)),
  door: world(DOOR_X, FRONT + 0.3),
  post: world(-2.4, FRONT + 6.6), // where the parking attendant waits
};

/** The red, blue and yellow bands that run round the top of the shop, as on the logo. */
function fascia(B, len, x, z, ry) {
  const band = FASCIA_H / 3;
  B.at(x, 0, z, ry, () => {
    B.box(YELLOW, len, band, 0.3, 0, FASCIA_Y, 0);
    B.box(BLUE, len, band, 0.3, 0, FASCIA_Y + band, 0);
    B.box(RED, len, band, 0.3, 0, FASCIA_Y + band * 2, 0);
  });
}

/** The shop and its forecourt, added to the city's merged mesh. */
export function buildIndomaret(B) {
  B.at(OX, Y.lawn, OZ, 0, () => {
    // Forecourt, painted bays, and the cars and bikes parked there for the day.
    B.box('#d4d6d8', W + 1.6, 0.1, COURT, 0, 0, FRONT + COURT / 2);
    for (let i = 0; i <= CAR_BAY_X.length; i++) B.box('#f4f2ea', 0.08, 0.02, 4.2, -7.4 + i * 2.4, 0.1, CAR_BAY_Z);
    for (let i = 0; i <= BIKE_BAY_X.length; i++) B.box('#f4f2ea', 0.08, 0.02, 2.2, BIKE_BAY_X[0] - 0.55 + i * 1.1, 0.1, BIKE_BAY_Z);
    B.box('#f4f2ea', BIKE_BAY_X.length * 1.1, 0.02, 0.08, BIKE_BAY_X[0] - 0.55 + (BIKE_BAY_X.length * 1.1) / 2, 0.1, BIKE_BAY_Z - 1.1);
    for (const i of PARKED_CARS) B.at(CAR_BAY_X[i], 0.1, CAR_BAY_Z, Math.PI, () => parkedCar(B, '#f6f3ec'));
    const bikes = ['#2fb457', '#e2574a', '#2b2f36', '#3f8fd8'];
    PARKED_BIKES.forEach((slot, i) => B.at(BIKE_BAY_X[slot], 0.1, BIKE_BAY_Z, Math.PI, () => parkedBike(B, bikes[i])));

    // The shop: plinth, walls, and a glass front with the door at the east end.
    B.box('#e4e0d6', W + 0.4, 0.2, D + 0.4, 0, 0, 0);
    B.box(WALL, W, H, D, 0, 0.2, 0);
    B.box(GLASS, 10.6, 2.55, 0.12, -1.6, 0.35, FRONT + 0.02);
    for (let i = 0; i <= 6; i++) B.box(FRAME, 0.12, 2.55, 0.16, -6.9 + i * (10.6 / 6), 0.35, FRONT + 0.03);
    B.box('#3d5a7a', 2.0, 2.45, 0.12, 5.2, 0.2, FRONT + 0.02);
    B.box(FRAME, 0.1, 2.45, 0.16, 5.2, 0.2, FRONT + 0.03);
    B.box(FRAME, 2.2, 0.14, 0.16, 5.2, 2.65, FRONT + 0.03);
    // Posters of the week's promotions in the windows.
    for (const [x, c] of [
      [-5.2, YELLOW],
      [-3.4, RED],
      [1.8, YELLOW],
    ]) {
      B.box(c, 1.1, 0.8, 0.04, x, 1.25, FRONT + 0.1);
    }

    // A shallow canopy over the terrace, and the fascia above it, wrapping both sides.
    B.box(WALL, W + 0.6, 0.22, 2.0, 0, 2.95, FRONT + 1.0);
    B.box(BLUE, W + 0.6, 0.06, 2.0, 0, 2.9, FRONT + 1.0);
    fascia(B, W + 0.3, 0, FRONT + 0.15, 0);
    for (const side of [-1, 1]) fascia(B, D + 0.3, side * (W / 2 + 0.15), 0, Math.PI / 2);

    // On the terrace: a table with two chairs, and the ATM beside the door.
    B.box('#f4f1ea', 0.8, 0.06, 0.8, 2.6, 0.72, FRONT + 1.0);
    B.cyl('#9aa3ad', 0.06, 0.06, 0.72, 6, 2.6, 0, FRONT + 1.0);
    for (const side of [-1, 1]) {
      B.box(RED, 0.5, 0.06, 0.5, 2.6 + side * 0.75, 0.42, FRONT + 1.0);
      B.box(RED, 0.06, 0.5, 0.5, 2.6 + side * 0.98, 0.42, FRONT + 1.0);
      for (const dz of [-0.2, 0.2]) B.box(RED, 0.05, 0.42, 0.05, 2.6 + side * 0.75, 0, FRONT + 1.0 + dz);
    }
    B.box(WALL, 1.0, 2.2, 0.8, W / 2 + 0.6, 0.1, FRONT - 0.5);
    B.box(BLUE, 1.02, 0.4, 0.82, W / 2 + 0.6, 2.3, FRONT - 0.5);
    B.box('#2b2f36', 0.6, 0.45, 0.04, W / 2 + 0.6, 1.25, FRONT - 0.08);

    // On the roof: air-conditioning units and a water tank.
    for (const x of [-4.5, -2.5, 3]) B.box('#d7dbe0', 1.4, 0.8, 1.0, x, H + 0.2, -2.6);
    B.cyl('#3f8fd8', 0.75, 0.75, 1.5, 12, 5.5, H + 0.2, -2.2);

    // The pole sign by the road.
    B.box('#c9ced4', 0.9, 0.3, 0.9, POLE.x, 0, POLE.z);
    B.box('#9aa3ad', 0.32, POLE_TOP - 1.6, 0.32, POLE.x, 0.3, POLE.z);
    B.box('#f4f4f2', POLE_SIGN.w, POLE_SIGN.h, 0.4, POLE.x, POLE_TOP - POLE_SIGN.h, POLE.z);
  });
}

/**
 * The logo boards: on the middle of the fascia and on both faces of the pole sign.
 * `onLoad` is called once the logo picture has arrived, for a scene that is not
 * redrawn by itself.
 */
export function buildIndomaretSigns(aniso = 4, onLoad) {
  const group = new THREE.Group();
  const map = new THREE.TextureLoader().load(LOGO, onLoad);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = aniso;
  const material = new THREE.MeshBasicMaterial({ map, transparent: true, alphaTest: 0.5, toneMapped: false });
  const add = (w, h, x, y, z, ry) => {
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(w, h), material);
    plane.position.set(OX + x, Y.lawn + y, OZ + z);
    plane.rotation.y = ry;
    group.add(plane);
  };
  // A little taller than the fascia, so the logo's own stripes line up with it.
  const logoH = FASCIA_H * 1.12;
  add(logoH * LOGO_ASPECT, logoH, 0, FASCIA_Y + FASCIA_H / 2, FRONT + 0.31, 0);
  for (const side of [-1, 1]) {
    add(POLE_SIGN.w, POLE_SIGN.h, POLE.x, POLE_TOP - POLE_SIGN.h / 2, POLE.z + side * 0.21, side > 0 ? 0 : Math.PI);
  }
  return group;
}
