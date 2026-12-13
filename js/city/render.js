import * as THREE from './three.js';

// How the city is drawn, shared by the map (main.js) and the page backdrops
// (street.js): one way of making the renderer, and one way of keeping the
// picture both sharp and smooth on whatever machine it lands on.

const MAX_RATIO = 2; // never draw more than 2 x 2 pixels per CSS pixel
const DENSE = 1.75; // screens at least this dense get every pixel drawn instead of multisampling
const STEP = 0.25; // how much the pixel ratio changes at a time
const SLOW_FPS = 50; // below this the picture is lagging
const WINDOW_S = 1; // how long each measurement of the frame rate lasts
const SETTLE_S = 1.5; // time left alone after a start or a change, while shaders compile
const GOOD_WINDOWS = 8; // smooth measurements in a row before trying a sharper picture
const MAX_PROBES = 2; // failed tries at a sharper picture before giving up on it
const GAIN = 1.08; // a step down should make frames come at least this much faster
const WASTED_STEPS = 2; // steps down that changed nothing before concluding the slowness is not ours
const MEMORY = 'city-pixel-ratio:'; // start of the sessionStorage key for what this machine settled on

/**
 * A renderer set up for this city.
 *
 * On a dense screen (a laptop "retina" display, a phone) every screen pixel is
 * drawn and multisampling is left off: at that density edges are already
 * clean, and multisampling four times as many pixels is what made the city
 * lag. On an ordinary screen there are few pixels, so multisampling is cheap
 * and does the smoothing.
 */
export function createRenderer(canvas, { keepPicture = false } = {}) {
  const dense = (window.devicePixelRatio || 1) >= DENSE;
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: !dense,
    alpha: true,
    preserveDrawingBuffer: keepPicture,
  });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  // Shadows are redrawn every few frames by the frame loops, not on every frame.
  renderer.shadowMap.autoUpdate = false;
  return renderer;
}

// Storage can be switched off in the browser; the city must still draw.
function recall(key) {
  try {
    return sessionStorage.getItem(key);
  } catch {
    return null;
  }
}

function remember(key, value) {
  try {
    sessionStorage.setItem(key, value);
  } catch {
    // Nothing to do: the next page will simply measure again.
  }
}

/** The matte, flat-shaded material the whole city is made of. */
export function matte(options = {}) {
  return new THREE.MeshLambertMaterial({ flatShading: true, ...options });
}

/**
 * Keeps the pixel ratio as high as the machine can draw smoothly.
 *
 * Starts at the screen's own density (or at what this machine settled on
 * earlier in the visit), drops a step whenever a second goes by at under
 * SLOW_FPS, and after a good while of smooth frames tries a step back up, in
 * case the slowness was only passing. If drawing fewer pixels does not make
 * the frames come any faster, the browser itself is holding the frame rate
 * down (a phone saving power, say), so the full picture is put back and left
 * alone. Call `frame(seconds)` once per drawn frame with the time since the
 * previous one; `apply(ratio)` is called whenever the ratio changes, and once
 * at the start. `name` says which picture this is ('map', 'street'): each
 * costs a different amount to draw, so each remembers its own answer.
 */
export function keepSmooth(name, apply) {
  const device = window.devicePixelRatio || 1;
  const max = Math.min(device, MAX_RATIO);
  const min = Math.min(device, 1);
  const remembered = Number(recall(MEMORY + name));
  let ratio = remembered >= min && remembered <= max ? remembered : max;

  let rest = SETTLE_S; // seconds still to sit out before measuring
  let time = 0;
  let frames = 0;
  let good = 0;
  let probing = false; // just stepped up, and watching whether it holds
  let probes = 0;
  let slowFps = 0; // the frame rate that caused the step down just made, if one was
  let unhelped = 0; // steps down in a row that did not speed anything up
  let settled = false; // nothing more to adjust

  function set(next) {
    ratio = next;
    remember(MEMORY + name, String(ratio));
    rest = SETTLE_S;
    time = frames = good = 0;
    apply(ratio);
  }

  apply(ratio);
  return {
    get ratio() {
      return ratio;
    },
    frame(seconds) {
      if (settled) return;
      // A long gap is the tab coming back from the background, not a slow frame.
      if (seconds > 0.25) {
        time = frames = 0;
        return;
      }
      if (rest > 0) {
        rest -= seconds;
        return;
      }
      time += seconds;
      frames++;
      if (time < WINDOW_S) return;
      const fps = frames / time;
      time = frames = 0;

      if (fps < SLOW_FPS) {
        if (probing) probes++;
        probing = false;
        if (slowFps) unhelped = fps < slowFps * GAIN ? unhelped + 1 : 0;
        slowFps = 0;
        if (unhelped >= WASTED_STEPS) {
          settled = true;
          set(Math.min(max, ratio + WASTED_STEPS * STEP));
        } else if (ratio > min) {
          slowFps = fps;
          set(Math.max(min, ratio - STEP));
        }
        return;
      }
      probing = false;
      slowFps = unhelped = 0;
      if (ratio < max && probes < MAX_PROBES && ++good >= GOOD_WINDOWS) {
        set(Math.min(max, ratio + STEP));
        probing = true;
      }
    },
  };
}
