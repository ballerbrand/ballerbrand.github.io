import * as THREE from './three.js';
import { Batcher } from './batcher.js';
import { mulberry32 } from './util.js';
import { buildGround } from './ground.js';
import { buildCity } from './city.js';
import { buildLandmarks } from './landmarks.js';
import { buildTrees } from './trees.js';
import { buildTraffic } from './traffic.js';
import { buildPerformers } from './performers.js';
import { buildIndomaretSigns } from './indomaret.js';
import { createRenderer, keepSmooth, matte } from './render.js';

// Street-level views of the city, used as the backdrop of each landmark page.
// The chosen landmark keeps its colours; everything else turns to pale clay.
//
// Every view is a landscape: we stand somewhere in town, a block or two away,
// and the monument rises over the streets in the distance. `pos` is where we
// stand and `face` is the monument's spot on the map (x, z). The camera is
// held level, so towers stay upright wherever they fall in the picture, and
// the horizon is slid up or down the frame like a view camera's lens: `horizon`
// is its height as a share of the picture, measured from the bottom. The sun
// stands over our shoulder, so the sides of the town that face us are the lit
// ones; `sun` puts it somewhere else (the direction it shines from).

export const VIEWS = {
  monas: { pos: [78, 2.8, -34.5], face: [0, -54], fov: 54, horizon: 0.22 },
  'selamat-datang': { pos: [10, 2.6, 36], face: [0, 0], fov: 58, horizon: 0.24 },
  gbk: { pos: [18, 6, 32], face: [-44, 54], fov: 44, horizon: 0.84 },
  dirgantara: { pos: [40, 3.4, -12], face: [46, 54], fov: 50, horizon: 0.24 },
};

// How the town around the monument is toned down: `keep` is how much of each
// colour's strength survives, `pale` how far it is then lifted towards `paper`.
export const WASH = { keep: 0.75, pale: 0.42, paper: [1, 1, 1] };

const HAZE = new THREE.Color('#dcefff');
const SUN_ASIDE = THREE.MathUtils.degToRad(55); // how far round from straight behind us the sun stands
const SUN_HEIGHT = THREE.MathUtils.degToRad(46); // and how high in the sky
const SHADOW_HALF = 45; // half the width of the square of town that gets shadows
const SHADOW_AHEAD = 32; // how far ahead of us that square is centred
const GONE_WITHIN = 7; // traffic nearer than this is not drawn at all
const WHOLE_BEYOND = 13; // and from here on it is solid
const HORIZON_RISE = 0.08; // the share of the sky that the horizon climbs into as the page scrolls

/** The direction to a sun behind us and off to one side, as seen from the monument. */
function overShoulder(view) {
  const back = Math.atan2(view.pos[0] - view.face[0], view.pos[2] - view.face[1]) + SUN_ASIDE;
  const flat = Math.cos(SUN_HEIGHT);
  return new THREE.Vector3(Math.sin(back) * flat, Math.sin(SUN_HEIGHT), Math.cos(back) * flat);
}

/**
 * A copy of the material that draws its colours as pale pastels (see WASH).
 * With `passing`, whatever it is on also melts away as it comes right up to us,
 * so traffic going by never fills the picture.
 */
function clay(material, passing = false) {
  const m = material.clone();
  m.transparent = passing;
  m.onBeforeCompile = (shader) => {
    const num = (n) => n.toFixed(4);
    // 1 / gl_FragCoord.w is how far in front of us the surface is.
    const melt = passing
      ? `diffuseColor.a *= smoothstep(${num(GONE_WITHIN)}, ${num(WHOLE_BEYOND)}, 1.0 / gl_FragCoord.w);`
      : '';
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <color_fragment>',
      `#include <color_fragment>
      float clayL = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114));
      diffuseColor.rgb = mix(
        mix(vec3(clayL), diffuseColor.rgb, ${num(WASH.keep)}),
        vec3(${WASH.paper.map(num).join(', ')}),
        ${num(WASH.pale)}
      );
      ${melt}`
    );
  };
  m.customProgramCacheKey = () => (passing ? 'clay-passing' : 'clay');
  return m;
}

/** A copy of the material that the haze does not touch, however far away it is. */
function clear(material) {
  const m = material.clone();
  m.fog = false;
  return m;
}

function remake(object, make) {
  object.traverse((o) => {
    if (!o.isMesh && !o.isInstancedMesh) return;
    o.material = Array.isArray(o.material) ? o.material.map(make) : make(o.material);
  });
}

const clayAll = (object, passing = false) => remake(object, (m) => clay(m, passing));
const clearAll = (object) => remake(object, clear);

/**
 * Draws the street view of one landmark into `canvas`.
 * With `live`, traffic and trees keep moving; the loop pauses whenever the page
 * is hidden.
 *
 * `at` says where across the picture the monument should stand: 0 is the left
 * edge, 0.5 the middle, 1 the right edge. It may be a function of the canvas
 * size, asked again on every resize, so a page can keep the monument clear of
 * its content.
 */
export function startStreet(canvas, id, { live = true, at = 0.5 } = {}) {
  const view = VIEWS[id];
  const renderer = createRenderer(canvas, { keepPicture: !live });

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(HAZE, 40, 135);

  scene.add(new THREE.HemisphereLight('#ffffff', '#dfe6ee', 2.1));
  const sun = new THREE.DirectionalLight('#fff6e8', 2.4);
  const sunward = view.sun ? new THREE.Vector3(...view.sun).normalize() : overShoulder(view);
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(2048);
  // The shadow map only covers the part of town in view (see shade), so its
  // texels are small enough for shadows to stay crisp this close to the ground.
  Object.assign(sun.shadow.camera, { left: -SHADOW_HALF, right: SHADOW_HALF, top: SHADOW_HALF, bottom: -SHADOW_HALF, near: 20, far: 420 });
  sun.shadow.bias = -0.0003;
  // Enough to lose the slivers of shadow under window ledges, which are thinner
  // than the shadow map can draw and come out as a row of teeth.
  sun.shadow.normalBias = 0.1;
  sun.shadow.radius = 2;
  scene.add(sun, sun.target);

  const rng = mulberry32(20261206);
  const world = new Batcher();
  buildGround(world);
  const treeList = buildCity(world, rng);
  const ground = world.build(matte({ vertexColors: true }));
  clayAll(ground);
  // A still picture is drawn once, so it is drawn again when the logo arrives.
  const shopSigns = buildIndomaretSigns(renderer.capabilities.getMaxAnisotropy(), () => {
    if (!live) renderer.render(scene, camera);
  });
  clayAll(shopSigns);
  scene.add(ground, shopSigns);

  // The fountain is left off here: behind a page of text its spray is a distraction.
  const landmarks = buildLandmarks({ fountain: false });
  for (const lm of landmarks) {
    lm.group.traverse((o) => {
      if (o.isMesh) {
        o.castShadow = true;
        o.receiveShadow = true;
      }
    });
    if (lm.id !== id) clayAll(lm.group);
    else clearAll(lm.group);
    scene.add(lm.group);
  }

  const trees = buildTrees(treeList);
  const traffic = buildTraffic(rng);
  clayAll(trees.group);
  const performers = buildPerformers();
  clayAll(traffic.group, true);
  clayAll(performers.group, true);
  scene.add(trees.group, traffic.group, performers.group);

  const camera = new THREE.PerspectiveCamera(view.fov, 1, 0.5, 400);
  camera.position.set(...view.pos);
  const UP = new THREE.Vector3(0, 1, 0);
  const ahead = new THREE.Vector3();
  const gaze = new THREE.Vector3();
  let turn = 0;
  // How far the horizon has climbed from its resting height (0) as the page scrolls (1).
  let raised = 0;
  let raisedGoal = 0;

  /** Face the monument on the level, then turn aside so it stands where `at` asks. */
  function aim() {
    camera.lookAt(ahead.set(view.face[0], camera.position.y, view.face[1]));
    camera.rotateOnWorldAxis(UP, turn);
  }

  /** Slide the picture along the frame until the horizon sits at its height. */
  function frame() {
    camera.updateProjectionMatrix();
    const horizon = view.horizon + (1 - view.horizon) * HORIZON_RISE * raised;
    camera.projectionMatrix.elements[9] = 1 - 2 * horizon;
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
  }

  /** Lay the shadow map over the stretch of town ahead of where we look. */
  function shade() {
    camera.getWorldDirection(gaze).setY(0).normalize();
    sun.target.position.set(view.pos[0], 0, view.pos[2]).addScaledVector(gaze, SHADOW_AHEAD);
    sun.position.copy(sun.target.position).addScaledVector(sunward, 200);
    sun.target.updateMatrixWorld();
    renderer.shadowMap.needsUpdate = true;
  }

  function resize() {
    const w = canvas.clientWidth || window.innerWidth;
    const h = canvas.clientHeight || window.innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    frame();
    const where = typeof at === 'function' ? at(w, h) : at;
    const halfWidth = Math.tan(THREE.MathUtils.degToRad(view.fov / 2)) * camera.aspect;
    turn = Math.atan((2 * where - 1) * halfWidth);
    aim();
    shade();
  }
  // Draw as sharply as this machine can keep smooth.
  const smooth = keepSmooth('street', (ratio) => {
    renderer.setPixelRatio(ratio);
    resize();
  });

  // A gentle drift so the view feels like standing there, not a photo.
  const base = new THREE.Vector3(...view.pos);
  let time = 0;
  let last = performance.now();
  let frames = 0;
  function draw(now) {
    const raw = (now - last) / 1000;
    const dt = Math.min(0.05, raw);
    last = now;
    smooth.frame(raw);
    time += dt;
    traffic.update(dt);
    performers.update(dt, time);
    trees.update(time);
    for (const lm of landmarks) if (lm.update) lm.update(time);
    if (Math.abs(raisedGoal - raised) > 0.001) {
      raised += (raisedGoal - raised) * Math.min(1, dt * 5);
      frame();
    }
    camera.position.set(base.x + Math.sin(time * 0.18) * 0.3, base.y + Math.sin(time * 0.11) * 0.06, base.z);
    aim();
    if (frames++ % 6 === 0) renderer.shadowMap.needsUpdate = true;
    renderer.render(scene, camera);
  }

  // Let traffic spread out before the first picture.
  for (let i = 0; i < 200; i++) traffic.update(0.05);
  renderer.shadowMap.needsUpdate = true;
  draw(performance.now());
  function reframe() {
    resize();
    // Resizing wipes the canvas; a still picture has no next frame to refill it.
    if (!live) renderer.render(scene, camera);
  }
  window.addEventListener('resize', reframe);
  if (!live) return { renderer, reframe, lookDown() {} };

  function loop(now) {
    requestAnimationFrame(loop);
    if (!document.hidden) draw(now);
  }
  requestAnimationFrame(loop);
  return {
    renderer,
    /** Aim again, for when the spot the monument should stand in has moved. */
    reframe,
    /** Lower the gaze a little, so more ground shows: 0 is the resting view, 1 as far as it goes. */
    lookDown(amount) {
      raisedGoal = Math.max(0, Math.min(1, amount));
    },
  };
}
