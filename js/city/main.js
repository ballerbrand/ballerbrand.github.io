import * as THREE from './three.js';
import { Batcher } from './batcher.js';
import { mulberry32 } from './util.js';
import { buildGround } from './ground.js';
import { buildCity } from './city.js';
import { buildLandmarks } from './landmarks.js';
import { buildTrees } from './trees.js';
import { buildTraffic } from './traffic.js';
import { buildPerformers } from './performers.js';
import { buildSky } from './sky.js';
import { buildSigns } from './signs.js';
import { buildFoodSigns } from './foodcourt.js';
import { buildIndomaretSigns } from './indomaret.js';
import { createRenderer, keepSmooth, matte } from './render.js';
import { leaveTo, arrive } from '../wind.js';

const canvas = document.getElementById('city');
const label = document.getElementById('label');
const labelName = label.querySelector('.label-name');
const labelArea = label.querySelector('.label-area');
const labelAction = label.querySelector('.label-action');
const motionButton = document.getElementById('motion');

function start() {
  const renderer = createRenderer(canvas);

  const scene = new THREE.Scene();

  // ----- light -----
  scene.add(new THREE.HemisphereLight('#ffffff', '#d9d2c0', 1.8));
  const sun = new THREE.DirectionalLight('#fff4e0', 2.7);
  sun.position.set(-110, 137, 96);
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(2048);
  Object.assign(sun.shadow.camera, { left: -130, right: 130, top: 130, bottom: -130, near: 20, far: 420 });
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.06;
  scene.add(sun);

  // ----- world -----
  const rng = mulberry32(20261206);
  const world = new Batcher();
  buildGround(world);
  const treeList = buildCity(world, rng);
  scene.add(world.build(matte({ vertexColors: true })));

  const landmarks = buildLandmarks();
  const hits = [];
  for (const lm of landmarks) {
    lm.group.traverse((o) => {
      if (o.isMesh) {
        o.castShadow = true;
        o.receiveShadow = true;
      }
    });
    lm.baseY = lm.group.position.y;
    lm.lift = 0;
    scene.add(lm.group);
    for (const hit of lm.hits) {
      hit.userData.landmark = lm;
      scene.add(hit);
      hits.push(hit);
    }
  }

  const trees = buildTrees(treeList);
  const traffic = buildTraffic(rng);
  const performers = buildPerformers();
  const sky = buildSky(rng);
  scene.add(trees.group, traffic.group, performers.group, sky.group, buildSigns(renderer.capabilities.getMaxAnisotropy()), buildFoodSigns(renderer.capabilities.getMaxAnisotropy()), buildIndomaretSigns(renderer.capabilities.getMaxAnisotropy()));

  // ----- camera -----
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 900);
  const target = new THREE.Vector3(0, 5, 0);
  camera.position.setFromSphericalCoords(380, 0.96, 0.32).add(target);

  const controls = new THREE.OrbitControls(camera, canvas);
  controls.target.copy(target);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.screenSpacePanning = false;
  controls.minPolarAngle = 0.55;
  controls.maxPolarAngle = 1.2;
  controls.minZoom = 0.75;
  controls.maxZoom = 5;
  controls.zoomToCursor = true;
  controls.rotateSpeed = 0.55;
  controls.update();

  function resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const aspect = w / h;
    // Enough room for the whole island, whichever way the window is shaped.
    const half = Math.max(85, 128 / aspect);
    camera.left = -half * aspect;
    camera.right = half * aspect;
    // Slightly off-centre, so the island sits a touch below the page title.
    camera.top = half * 1.05;
    camera.bottom = -half * 0.95;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
  }
  // Draw as sharply as this machine can keep smooth.
  const smooth = keepSmooth('map', (ratio) => {
    renderer.setPixelRatio(ratio);
    resize();
  });
  window.addEventListener('resize', resize);

  // Keep the island in view when panning.
  const LIMIT = 70;
  controls.addEventListener('change', () => {
    const t = controls.target;
    const cx = Math.max(-LIMIT, Math.min(LIMIT, t.x));
    const cz = Math.max(-LIMIT, Math.min(LIMIT, t.z));
    if (cx !== t.x || cz !== t.z) {
      camera.position.x += cx - t.x;
      camera.position.z += cz - t.z;
      t.x = cx;
      t.z = cz;
    }
  });

  // ----- hovering over landmarks -----
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  let pointerInside = false;
  let dragging = false;
  let hovered = null;

  let leaving = false;
  let flight = null;

  function pick(evenWhileDragging = false) {
    if (leaving || !pointerInside || (dragging && !evenWhileDragging)) return null;
    raycaster.setFromCamera(pointer, camera);
    const found = raycaster.intersectObjects(hits, false)[0];
    return found ? found.object.userData.landmark : null;
  }

  function setHovered(lm) {
    if (lm === hovered) return;
    hovered = lm;
    canvas.style.cursor = lm ? 'pointer' : '';
    if (lm) {
      labelName.textContent = lm.name;
      labelArea.textContent = lm.area;
      labelAction.textContent = lm.action || '';
    }
    label.classList.toggle('show', Boolean(lm));
  }

  function track(event) {
    pointer.set((event.clientX / window.innerWidth) * 2 - 1, -(event.clientY / window.innerHeight) * 2 + 1);
    pointerInside = true;
  }
  canvas.addEventListener('pointermove', track);
  let press = null;
  canvas.addEventListener('pointerdown', (event) => {
    track(event);
    press = { x: event.clientX, y: event.clientY, time: performance.now(), hoveredBefore: hovered, touch: event.pointerType !== 'mouse' };
    // On touch screens a tap is the only way to "hover".
    if (event.pointerType !== 'mouse') setHovered(pick());
  });
  canvas.addEventListener('click', (event) => {
    const p = press;
    press = null;
    if (p) {
      // A drag or a long hold is someone looking around, not a click.
      const moved = Math.hypot(event.clientX - p.x, event.clientY - p.y) >= 6;
      if (moved || performance.now() - p.time > 600) return;
    }
    track(event);
    const lm = pick(true);
    if (!lm || !lm.href) return;
    // With a finger, the first tap shows the label and the second one goes in.
    if (p && p.touch && p.hoveredBefore !== lm) return;
    enter(lm);
  });

  // Fly towards a landmark while the wind picks up, then open its page.
  const FLIGHT_MS = 1900;
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function enter(lm) {
    leaving = true;
    document.body.classList.add('leaving');
    controls.enabled = false;
    setHovered(null);
    const from = controls.target.clone();
    const to = new THREE.Vector3(lm.anchor.x, from.y, lm.anchor.z);
    const zoomFrom = camera.zoom;
    const zoomTo = Math.max(zoomFrom, 4.2);
    const began = performance.now();
    const step = new THREE.Vector3();
    flight = (now) => {
      const u = Math.min(1, (now - began) / FLIGHT_MS);
      const e = u * u * (3 - 2 * u);
      step.copy(from).lerp(to, e).sub(controls.target);
      controls.target.add(step);
      camera.position.add(step);
      camera.zoom = zoomFrom + (zoomTo - zoomFrom) * e;
      camera.updateProjectionMatrix();
    };
    // The clouds roll in once the stadium is already filling the view.
    setTimeout(() => leaveTo(lm.href), calm ? 0 : FLIGHT_MS - 950);
  }
  canvas.addEventListener('pointerleave', (event) => {
    if (event.pointerType === 'mouse') pointerInside = false;
  });
  controls.addEventListener('start', () => {
    dragging = true;
    document.body.classList.add('explored');
  });
  controls.addEventListener('end', () => {
    dragging = false;
  });

  // ----- motion on / off -----
  let moving = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function showMotionState() {
    motionButton.textContent = moving ? 'Pause motion' : 'Play motion';
    motionButton.setAttribute('aria-pressed', String(!moving));
  }
  motionButton.addEventListener('click', () => {
    moving = !moving;
    showMotionState();
  });
  showMotionState();

  // ----- frame loop -----
  const anchor = new THREE.Vector3();
  let last = performance.now();
  let time = 0;
  let frames = 0;
  const canHover = window.matchMedia('(hover: hover)').matches;

  function frame(now) {
    const raw = (now - last) / 1000;
    const dt = Math.min(0.05, raw);
    last = now;

    smooth.frame(raw);

    if (moving) {
      time += dt;
      traffic.update(dt);
      performers.update(dt, time);
      sky.update(time, dt);
      trees.update(time);
      for (const lm of landmarks) if (lm.update) lm.update(time);
    }

    if (flight) flight(now);
    controls.update();
    if (!dragging && pointerInside && canHover) setHovered(pick());
    else if (dragging) setHovered(null);

    for (const lm of landmarks) {
      const goal = lm === hovered ? 1 : 0;
      lm.lift += (goal - lm.lift) * Math.min(1, dt * 10);
      lm.group.position.y = lm.baseY + lm.lift * 1.1;
    }

    if (hovered) {
      anchor.copy(hovered.anchor).project(camera);
      const x = (anchor.x * 0.5 + 0.5) * window.innerWidth;
      const y = (-anchor.y * 0.5 + 0.5) * window.innerHeight;
      label.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
    }

    // Only clouds and swaying trees still cast moving shadows, and they move slowly.
    if (frames++ % 4 === 0) renderer.shadowMap.needsUpdate = true;
    renderer.render(scene, camera);
    requestAnimationFrame(frame);
  }

  requestAnimationFrame((now) => {
    last = now;
    frame(now);
    document.body.classList.add('ready');
    arrive();
  });
}

try {
  start();
} catch (error) {
  console.error(error);
  document.body.classList.add('failed');
}
