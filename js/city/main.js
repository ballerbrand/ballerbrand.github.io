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
import { HALF } from './layout.js';
import { createRenderer, keepSmooth, matte } from './render.js';
import { leaveTo, arrive } from '../wind.js';

const canvas = document.getElementById('city');
const label = document.getElementById('label');
const labelName = label.querySelector('.label-name');
const labelArea = label.querySelector('.label-area');
const labelAction = label.querySelector('.label-action');
const labelSocials = document.getElementById('label-socials');
const motionButton = document.getElementById('motion');

const SOCIAL_ICONS = {
  github:
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#24292f" d="M12 2a10 10 0 0 0-3.16 19.49c.5.09.68-.22.68-.48v-1.7c-2.78.6-3.37-1.34-3.37-1.34-.46-1.16-1.11-1.47-1.11-1.47-.91-.62.07-.61.07-.61 1 .07 1.53 1.03 1.53 1.03.9 1.52 2.34 1.08 2.91.83.09-.65.35-1.08.63-1.33-2.22-.25-4.55-1.11-4.55-4.94 0-1.09.39-1.98 1.03-2.68-.1-.25-.45-1.27.1-2.65 0 0 .84-.27 2.75 1.02A9.56 9.56 0 0 1 12 6.8c.85 0 1.71.11 2.51.33 1.9-1.29 2.74-1.02 2.74-1.02.56 1.38.21 2.4.1 2.65.64.7 1.03 1.59 1.03 2.68 0 3.84-2.34 4.69-4.57 4.94.36.31.68.92.68 1.85v2.74c0 .27.18.58.69.48A10 10 0 0 0 12 2Z"/></svg>',
  linkedin:
    '<svg viewBox="0 0 24 24" aria-hidden="true"><rect width="24" height="24" rx="4" fill="#0a66c2"/><path fill="#fff" d="M7.1 9.4H4.87V19H7.1V9.4ZM6 4.3a1.3 1.3 0 1 0 0 2.6 1.3 1.3 0 0 0 0-2.6ZM19.13 19h-2.22v-4.7c0-1.12-.02-2.56-1.56-2.56-1.56 0-1.8 1.22-1.8 2.48V19h-2.22V9.4h2.13v1.31h.03c.3-.56 1.02-1.16 2.1-1.16 2.25 0 2.66 1.48 2.66 3.4V19Z"/></svg>',
  resume:
    '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="2.5" width="14" height="19" rx="2" fill="#2f74d6"/><path fill="#fff" d="M8 7h8v1.4H8V7Zm0 3h8v1.4H8V10Zm0 3h5.5V14.4H8V13Z"/></svg>',
  cover:
    '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2" fill="#e6ad45"/><path fill="#fff" d="M4.2 6.4 12 12.1l7.8-5.7v1.8L12 13.8 4.2 8.2V6.4Z"/></svg>',
};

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
  // A finger is less precise than a cursor, so the invisible targets grow on touch screens.
  const coarse = window.matchMedia('(pointer: coarse)').matches;
  if (coarse) {
    for (const hit of hits) {
      hit.scale.x = 1.9;
      hit.scale.z = 1.9;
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

  // Scale the island up until it fills the window, leaving room for the title above
  // and the hint below, and never so far that a corner or the Monas flame is cut off.
  function fitView() {
    camera.zoom = 1;
    camera.updateProjectionMatrix();
    const v = new THREE.Vector3();
    const points = [
      [-HALF, 1, -HALF], [HALF, 1, -HALF], [-HALF, 1, HALF], [HALF, 1, HALF],
      [0, 58, -54],
    ];
    let maxX = 0;
    let highest = 0;
    let lowest = 0;
    for (const [x, y, z] of points) {
      v.set(x, y, z).project(camera);
      maxX = Math.max(maxX, Math.abs(v.x));
      highest = Math.max(highest, v.y);
      lowest = Math.min(lowest, v.y);
    }
    const room = Math.min(
      0.92 / Math.max(maxX, 0.05),
      highest > 0.05 ? 0.8 / highest : 2.6,
      lowest < -0.05 ? 0.9 / -lowest : 2.6
    );
    camera.zoom = Math.min(Math.max(room, 0.85), 2.6);
    camera.updateProjectionMatrix();
  }

  function resize() {
    const box = canvas.getBoundingClientRect();
    const w = box.width || window.innerWidth;
    const h = box.height || window.innerHeight;
    const aspect = w / h;
    // Enough room for the whole island, whichever way the window is shaped.
    // A tall phone keeps the island filling the width instead of shrinking into a strip.
    const half = Math.max(85, 108 / aspect);
    camera.left = -half * aspect;
    camera.right = half * aspect;
    // Slightly off-centre, so the island sits a touch below the page title.
    camera.top = half * 1.05;
    camera.bottom = -half * 0.95;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
    // Refit when the window's shape changes, not when the browser bar shows or hides,
    // so a pinch-zoom survives that.
    if (Math.abs(aspect - fittedAspect) > 0.35) {
      fittedAspect = aspect;
      // A tall screen looks down more steeply, so the island fills it instead of
      // sitting in a thin band with sky above and below.
      const sph = new THREE.Spherical().setFromVector3(camera.position.clone().sub(controls.target));
      sph.phi = aspect < 0.85 ? 0.7 : 0.96;
      camera.position.copy(controls.target).add(new THREE.Vector3().setFromSpherical(sph));
      controls.update();
      fitView();
    }
  }
  let fittedAspect = 0;
  // Draw as sharply as this machine can keep smooth.
  const smooth = keepSmooth('map', (ratio) => {
    renderer.setPixelRatio(ratio);
    resize();
  });
  window.addEventListener('resize', resize);
  window.visualViewport?.addEventListener('resize', resize);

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
  let overLabel = false;

  function pick(evenWhileDragging = false) {
    if (leaving || !pointerInside || (dragging && !evenWhileDragging)) return null;
    raycaster.setFromCamera(pointer, camera);
    const found = raycaster.intersectObjects(hits, false)[0];
    return found ? found.object.userData.landmark : null;
  }

  function fillSocials(items) {
    labelSocials.replaceChildren();
    for (const item of items) {
      const a = document.createElement('a');
      a.className = 'label-social';
      a.href = item.href;
      if (item.download) {
        a.setAttribute('download', item.download);
      } else {
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
      }
      a.innerHTML = `${SOCIAL_ICONS[item.id] || ''}<span>${item.label}</span>`;
      labelSocials.append(a);
    }
  }

  function setHovered(lm) {
    if (lm === hovered) return;
    hovered = lm;
    canvas.style.cursor = lm ? 'pointer' : '';
    if (lm) {
      labelName.textContent = lm.name;
      labelArea.textContent = lm.area;
      labelAction.textContent = (lm.action || '').replace('Click', coarse ? 'Tap' : 'Click');
      if (lm.socials) {
        fillSocials(lm.socials);
        labelSocials.hidden = false;
        label.classList.add('has-socials');
      } else {
        labelSocials.hidden = true;
        label.classList.remove('has-socials');
      }
    } else {
      labelSocials.hidden = true;
      label.classList.remove('has-socials');
      overLabel = false;
    }
    label.classList.toggle('show', Boolean(lm));
  }

  const labelCard = label.querySelector('.label-card');
  labelCard.addEventListener('pointerenter', () => {
    overLabel = true;
  });
  labelCard.addEventListener('pointerleave', (event) => {
    overLabel = false;
    if (event.relatedTarget === canvas) {
      pointerInside = true;
      return;
    }
    pointerInside = false;
    setHovered(null);
  });

  function track(event) {
    const box = canvas.getBoundingClientRect();
    pointer.set(((event.clientX - box.left) / box.width) * 2 - 1, -((event.clientY - box.top) / box.height) * 2 + 1);
    pointerInside = true;
  }
  // A finger always starts a camera drag, so a tap used to be thrown away as "looking around"
  // and a monument could never be opened. A short, still press goes in; a real drag looks around.
  const TAP_MOUSE = 6;
  const TAP_TOUCH = 22;
  const fingers = new Set();
  let press = null;
  canvas.addEventListener('pointerdown', (event) => {
    if (event.button !== 0) return;
    track(event);
    fingers.add(event.pointerId);
    press = { x: event.clientX, y: event.clientY, time: performance.now(), id: event.pointerId, touch: event.pointerType !== 'mouse', moved: false };
    if (press.touch) setHovered(pick(true));
  });
  canvas.addEventListener('pointermove', (event) => {
    track(event);
    if (!press || event.pointerId !== press.id || press.moved) return;
    const limit = press.touch ? TAP_TOUCH : TAP_MOUSE;
    if (Math.hypot(event.clientX - press.x, event.clientY - press.y) >= limit) {
      press.moved = true;
      document.body.classList.add('explored');
      if (press.touch) setHovered(null);
    }
  });
  function release(event) {
    fingers.delete(event.pointerId);
    const p = press;
    if (!p || event.pointerId !== p.id) return;
    press = null;
    const moved = Math.hypot(event.clientX - p.x, event.clientY - p.y);
    const limit = p.touch ? TAP_TOUCH : TAP_MOUSE;
    // Another finger still down means a pinch, not a tap.
    if (p.moved || moved >= limit || performance.now() - p.time > 700 || fingers.size > 0) {
      if (p.touch) setHovered(null);
      return;
    }
    track(event);
    const lm = pick(true);
    if (lm?.href) enter(lm);
    else if (lm?.socials) setHovered(lm);
    else if (p.touch) setHovered(null);
  }
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', (event) => {
    fingers.delete(event.pointerId);
    if (press?.id === event.pointerId) press = null;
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
    if (event.pointerType !== 'mouse') return;
    if (event.relatedTarget && label.contains(event.relatedTarget)) {
      overLabel = true;
      return;
    }
    pointerInside = false;
  });
  controls.addEventListener('start', () => {
    dragging = true;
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
  if (coarse) document.querySelector('.hud-hint').textContent = 'Drag to look around · Pinch to zoom · Tap a monument';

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
    // A touch gesture sets dragging immediately, so that must not wipe the monument a finger is on.
    if (overLabel && hovered) {
      /* Keep the house card open while the pointer is on the socials. */
    } else if (dragging && !press?.touch) setHovered(null);
    else if (!dragging && pointerInside && canHover) setHovered(pick());

    for (const lm of landmarks) {
      const goal = lm === hovered ? 1 : 0;
      lm.lift += (goal - lm.lift) * Math.min(1, dt * 10);
      lm.group.position.y = lm.baseY + lm.lift * 1.1;
    }

    if (hovered) {
      anchor.copy(hovered.anchor).project(camera);
      const box = canvas.getBoundingClientRect();
      const card = label.querySelector('.label-card');
      const halfW = card.offsetWidth / 2;
      const cardH = card.offsetHeight;
      const edge = 10;
      const x = Math.min(box.width - edge - halfW, Math.max(edge + halfW, (anchor.x * 0.5 + 0.5) * box.width));
      const y = Math.min(box.height - edge, Math.max(cardH + 18, (-anchor.y * 0.5 + 0.5) * box.height));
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
