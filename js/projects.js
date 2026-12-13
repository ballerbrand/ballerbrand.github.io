import { arrive, leaveTo } from './wind.js';
import { startBackdrop } from './backdrop.js';

const SEC_LOGO = `<svg viewBox="0 0 64 64" aria-hidden="true">
  <rect x="10" y="6" width="32" height="42" rx="4" fill="#eef5fb" stroke="#26374a" stroke-width="3"/>
  <path d="M17 16h18M17 23h18M17 30h12" stroke="#2f9468" stroke-width="3" stroke-linecap="round"/>
  <path d="M30 36h22a4 4 0 0 1 4 4v10a4 4 0 0 1-4 4h-9l-7 6v-6h-6a4 4 0 0 1-4-4V40a4 4 0 0 1 4-4Z" fill="#76c26a" stroke="#26374a" stroke-width="3" stroke-linejoin="round"/>
  <circle cx="36" cy="45" r="2" fill="#26374a"/><circle cx="42" cy="45" r="2" fill="#26374a"/><circle cx="48" cy="45" r="2" fill="#26374a"/>
</svg>`;

const AREAS = {
  ml: 'Machine learning & AI',
  web: 'Web & apps',
  data: 'Data & analytics',
  fun: 'Games & fun',
};

// Each project shows one picture on its card: a `logo` file, an inline `svg`, or
// a `photo` with the CSS background size and position that crop it to the card.
// `lift` and `zoom` centre a logo that sits off-centre in its own file.
// `context` is where it was made, `blurb` what it is, and `stack` what it is built with.
const PROJECTS = [
  {
    cat: 'ml',
    title: 'Danger detection',
    full: 'Danger detection with YOLOv11',
    tone: '#5b4bb5',
    context: 'DATA 202 · Calvin University',
    blurb: 'A two-stage vision pipeline: one YOLOv11 model finds every person in a picture, a second checks each of them for weapons or danger.',
    stack: ['Python', 'YOLOv11', 'Computer vision'],
    photo: { src: 'assets/projects/danger-preds.jpg', size: 'auto 400%', at: '35.4% 33.3%' },
    links: [{ label: 'View code', href: 'https://github.com/ballerbrand/Danger-Detection-using-Machine-Learning' }],
  },
  {
    cat: 'ml',
    title: 'SEC 10-K chatbot',
    full: 'SEC 10-K scraper & chatbot',
    tone: '#2f9468',
    context: 'NLP experiment',
    blurb: 'Turns a company\'s 10-K annual report into something you can question: scraped, split into sections, summarised, and answered by a fine-tuned BERT.',
    stack: ['Python', 'BERT', 'Hugging Face'],
    svg: SEC_LOGO,
    links: [{ label: 'View code', href: 'https://github.com/ballerbrand/SEC-Fillings-10k-Scrapper-and-Chatbot' }],
  },
  {
    cat: 'web',
    title: 'Calvin Klean',
    full: 'Calvin Klean',
    tone: '#1b67b1',
    context: 'CS 262 · team of six',
    blurb: 'A mobile and web app that shows Calvin students which laundry machines are free right now, read by clip-on sensors, and pings them when one opens up.',
    stack: ['ESP32', 'PostgreSQL', 'Mobile & web'],
    logo: 'assets/projects/calvinklean-logo.png',
    lift: '-18%',
    zoom: 1.3,
    links: [{ label: 'View code', href: 'https://github.com/ballerbrand/Calvin-Klean' }],
  },
  {
    cat: 'data',
    title: 'Nursing VR study',
    full: 'Calvin Nursing VR study',
    tone: '#8a2a3b',
    context: 'STAT 245 · Calvin Nursing',
    blurb: 'Did VR simulations make nursing students more confident in health assessments? Pre- and post-surveys, modelled with linear regression.',
    stack: ['R', 'Regression', 'Survey data'],
    logo: 'assets/calvinnursing.jpeg',
    zoom: 1.12,
    links: [
      { label: 'View code', href: 'https://github.com/ballerbrand/Nursing-Student-Progress-Data-Validation' },
      { label: 'Presentation', href: 'https://r.cs.calvin.edu/s/b7a0589a0626f37fa8b43/file_show?path=%2Frprojects%2Fiw3%2FNewVRNursing%2Fdraft_presentation.html' },
    ],
  },
  {
    cat: 'fun',
    title: 'Escape Hope',
    full: 'Escape Hope',
    tone: '#c9364f',
    context: 'CS 108 · first project',
    blurb: 'A fast arcade game: get a Calvin Knight out of rival Hope College in 60 seconds, dodging stone temptations. Begun in Python, now on the web.',
    stack: ['JavaScript', 'HTML5 Canvas', 'Python'],
    logo: 'assets/projects/escapehope-knight.png',
    links: [
      { label: 'Play it live', href: 'https://escape-hope.netlify.app/' },
      { label: 'View code', href: 'https://github.com/ballerbrand/Escape-Hope-Game' },
    ],
  },
];

// The cards orbit the monument on a tilted ellipse, each project once. The card
// at the foot of the orbit is in front; those behind it shrink, fade and soften.
const SLOTS = PROJECTS.length;
const STEP = (Math.PI * 2) / SLOTS; // angle between neighbouring cards
const FRONT_BOOST = 0.14; // how much bigger than its place the card in front is drawn
const BACK_SCALE = 0.6; // the size of the card furthest back
const TURN_DEG = 24; // how far cards on the sides turn to follow the orbit
const CARD_H = 1.32; // card height as a share of its width
const CARD_MIN = 92; // px
const CARD_MAX = 178; // px
const TILT_DEG = 9; // how far the card in front leans towards the pointer
const WHEEL_RATE = 0.006; // cards turned per pixel of scrolling
const SETTLE_MS = 160; // how long scrolling must pause before the orbit clicks into place

const ring = document.getElementById('ring');
const now = document.getElementById('now');
const count = document.getElementById('count');
const dots = document.getElementById('dots');
const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

const pad = (n) => String(n).padStart(2, '0');
const mod = (n, m) => ((n % m) + m) % m;
/** The shortest way round the orbit from 0 to `d`, in cards: between -SLOTS/2 and SLOTS/2. */
const wrap = (d) => mod(d + SLOTS / 2, SLOTS) - SLOTS / 2;
const isLive = (link) => !link.href.includes('github.com');

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}

function art(p) {
  const box = el('span', 'tile-art');
  if (p.photo) {
    box.classList.add('is-photo');
    box.style.backgroundImage = `url(${p.photo.src})`;
    box.style.backgroundSize = p.photo.size;
    box.style.backgroundPosition = p.photo.at;
  } else if (p.svg) {
    box.innerHTML = p.svg;
  } else {
    const img = el('img');
    img.src = p.logo;
    img.alt = '';
    img.draggable = false;
    box.append(img);
  }
  if (p.lift) box.style.setProperty('--lift', p.lift);
  if (p.zoom) box.style.setProperty('--zoom', p.zoom);
  return box;
}

const orbit = el('span', 'orbit');
orbit.setAttribute('aria-hidden', 'true');
ring.append(orbit);

const tiles = PROJECTS.map((p, i) => {
  const tile = el('button', 'tile');
  tile.type = 'button';
  tile.style.setProperty('--tone', p.tone);
  const face = el('span', 'tile-face');
  const label = el('span', 'tile-label');
  label.append(el('span', 'tile-index', pad(i + 1)), el('span', 'tile-title', p.title));
  face.append(art(p), label);
  tile.append(face);
  tile.addEventListener('click', () => {
    if (i === front) window.open(p.links[0].href, '_blank', 'noopener');
    else turnTo(Math.round(goal) + wrap(i - Math.round(goal)));
  });
  ring.append(tile);
  return tile;
});

const dotButtons = PROJECTS.map((p, i) => {
  const dot = el('button', 'dot');
  dot.type = 'button';
  dot.style.setProperty('--tone', p.tone);
  dot.setAttribute('aria-label', `Show ${p.full}`);
  dot.addEventListener('click', () => turnTo(Math.round(goal) + wrap(i - Math.round(goal))));
  dots.append(dot);
  return dot;
});

// `turn` is how far the orbit has turned, in cards: card i stands at the foot of
// the orbit when turn is i. `goal` is where it is heading.
let turn = 0;
let goal = 0;
let front = -1; // index of the card in front
let rx = 0; // the orbit's half-width
let ry = 0; // and half-height
let cy = 0; // how far below the middle of the ring its centre sits
let frame = 0;
let last = 0;

/** Puts every card at its place on the orbit for the current turn. */
function place() {
  for (let i = 0; i < SLOTS; i++) {
    const away = wrap(i - turn); // cards from the foot of the orbit
    const angle = away * STEP;
    const depth = (Math.cos(angle) + 1) / 2; // 1 in front, 0 at the back
    const nearness = Math.max(0, 1 - Math.abs(away)); // 1 in front, 0 from the next card on
    const scale = BACK_SCALE + (1 - BACK_SCALE) * depth + FRONT_BOOST * nearness;
    const x = Math.sin(angle) * rx;
    const y = cy + Math.cos(angle) * ry;
    const t = tiles[i];
    t.style.transform =
      `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) ` +
      `rotateY(${(-Math.sin(angle) * TURN_DEG * (1 - nearness)).toFixed(2)}deg) scale(${scale.toFixed(3)})`;
    t.style.zIndex = String(Math.round(depth * 100));
    t.style.setProperty('--depth', depth.toFixed(3));
  }
  const next = mod(Math.round(turn), SLOTS);
  if (next !== front) {
    front = next;
    show();
  }
}

/** Spells out the project in front under the orbit, with its links. */
function show() {
  const p = PROJECTS[front];
  tiles.forEach((tile, i) => {
    const q = PROJECTS[i];
    tile.classList.toggle('is-front', i === front);
    tile.setAttribute('aria-label', i === front ? `${q.full}. Open ${q.links[0].label}` : `Show ${q.full}`);
    if (i !== front) untilt(tile);
  });
  dotButtons.forEach((dot, i) => {
    dot.classList.toggle('is-on', i === front);
    dot.setAttribute('aria-current', i === front ? 'true' : 'false');
  });

  const meta = el('p', 'now-meta');
  meta.append(el('span', 'now-area', AREAS[p.cat]), el('span', 'now-context', p.context));
  const stack = el('ul', 'now-stack');
  for (const tool of p.stack) stack.append(el('li', '', tool));
  const links = el('div', 'now-links');
  for (const link of p.links) {
    const a = el('a', `pill ${isLive(link) ? 'pill-live' : 'pill-dark'}`, link.label);
    a.href = link.href;
    a.target = '_blank';
    a.rel = 'noopener';
    links.append(a);
  }
  const body = el('div', 'now-body');
  body.append(meta, el('h3', '', p.full), el('p', 'now-blurb', p.blurb), stack, links);
  now.style.setProperty('--tone', p.tone);
  now.replaceChildren(body);
  count.replaceChildren(el('strong', '', pad(front + 1)), document.createTextNode(` / ${pad(SLOTS)}`));
}

// The card in front leans towards the pointer, catching the light as it does.
function untilt(tile) {
  const face = tile.firstChild;
  face.style.removeProperty('--tilt-x');
  face.style.removeProperty('--tilt-y');
  face.style.removeProperty('--shine');
}

if (finePointer && !calm) {
  for (const tile of tiles) {
    tile.addEventListener('pointermove', (event) => {
      if (!tile.classList.contains('is-front') || grip !== null) return;
      const box = tile.getBoundingClientRect();
      const u = (event.clientX - box.left) / box.width - 0.5;
      const v = (event.clientY - box.top) / box.height - 0.5;
      const face = tile.firstChild;
      face.style.setProperty('--tilt-x', `${(-v * TILT_DEG * 2).toFixed(2)}deg`);
      face.style.setProperty('--tilt-y', `${(u * TILT_DEG * 2).toFixed(2)}deg`);
      face.style.setProperty('--shine', `${((u + 0.5) * 100).toFixed(1)}% ${((v + 0.5) * 100).toFixed(1)}%`);
    });
    tile.addEventListener('pointerleave', () => untilt(tile));
  }
}

function step(time) {
  const dt = Math.min(0.05, (time - last) / 1000);
  last = time;
  turn += (goal - turn) * (1 - Math.exp(-dt * 9));
  if (Math.abs(goal - turn) < 0.002) turn = goal;
  place();
  frame = turn === goal ? 0 : requestAnimationFrame(step);
}

/** Heads for `to` (in tiles), easing there unless motion is to be kept down. */
function turnTo(to) {
  goal = to;
  if (calm) {
    turn = goal;
    place();
  } else if (!frame) {
    last = performance.now();
    frame = requestAnimationFrame(step);
  }
}

const settle = () => turnTo(Math.round(goal));

// The orbit fills the room it is given. Cards are sized to the room, and the
// orbit is set so the big card in front and the small ones at the back both fit.
new ResizeObserver(() => {
  const w = ring.clientWidth;
  const h = ring.clientHeight;
  const card = Math.max(CARD_MIN, Math.min(CARD_MAX, w * 0.15, h * 0.34));
  ring.style.setProperty('--tile', `${card.toFixed(1)}px`);
  const tall = card * CARD_H;
  const frontH = tall * (1 + FRONT_BOOST);
  const backH = tall * BACK_SCALE;
  ry = Math.max(20, (h - (frontH + backH) / 2) / 2 - 6);
  cy = (backH - frontH) / 4;
  rx = Math.max(card, Math.min(w / 2 - card * 0.55 - 8, ry * 2.4));
  orbit.style.width = `${(rx * 2).toFixed(1)}px`;
  orbit.style.height = `${(ry * 2).toFixed(1)}px`;
  orbit.style.marginTop = `${cy.toFixed(1)}px`;
  place();
}).observe(ring);

// Scrolling turns the orbit. If the screen is too short to hold the page, scrolling
// away from the orbit still moves the page.
let settling = 0;
window.addEventListener(
  'wheel',
  (event) => {
    const scrolls = document.documentElement.scrollHeight > window.innerHeight + 1;
    if (scrolls && !ring.contains(event.target)) return;
    event.preventDefault();
    const delta = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY;
    turnTo(goal + delta * WHEEL_RATE * (event.deltaMode === 1 ? 16 : 1));
    clearTimeout(settling);
    settling = setTimeout(settle, SETTLE_MS);
  },
  { passive: false }
);

// Dragging takes hold of the orbit and turns it about its centre.
let grip = null; // the angle of the pointer when last seen, while a drag is under way
let dragged = false;
const angleOf = (event) => {
  const box = ring.getBoundingClientRect();
  return Math.atan2(event.clientX - (box.left + box.width / 2), event.clientY - (box.top + box.height / 2));
};
ring.addEventListener('pointerdown', (event) => {
  if (event.button !== 0) return;
  grip = angleOf(event);
  dragged = false;
});
ring.addEventListener('pointermove', (event) => {
  if (grip === null) return;
  const angle = angleOf(event);
  // The short way round, so crossing the top of the ring does not spin it back.
  const swept = Math.atan2(Math.sin(angle - grip), Math.cos(angle - grip));
  if (!dragged && Math.abs(swept) * rx < 6) return;
  if (!dragged) {
    dragged = true;
    ring.setPointerCapture(event.pointerId);
    ring.classList.add('is-turning');
  }
  grip = angle;
  goal = turn = goal - swept / STEP;
  place();
});
const release = () => {
  if (grip === null) return;
  grip = null;
  ring.classList.remove('is-turning');
  if (dragged) settle();
  // The click that ends a drag comes right after this; later ones are real.
  setTimeout(() => (dragged = false), 0);
};
ring.addEventListener('pointerup', release);
ring.addEventListener('pointercancel', release);
// A drag that ends on a card is not a click on it.
ring.addEventListener('click', (event) => dragged && event.stopPropagation(), true);

document.getElementById('prev').addEventListener('click', () => turnTo(Math.round(goal) - 1));
document.getElementById('next').addEventListener('click', () => turnTo(Math.round(goal) + 1));
document.addEventListener('keydown', (event) => {
  if (event.key === 'ArrowLeft') turnTo(Math.round(goal) - 1);
  if (event.key === 'ArrowRight') turnTo(Math.round(goal) + 1);
});

if (window.matchMedia('(pointer: coarse)').matches) {
  document.querySelector('.works-note').textContent = 'Drag to explore';
}

document.getElementById('back').addEventListener('click', (event) => {
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return;
  event.preventDefault();
  leaveTo(event.currentTarget.href);
});

const arriving = document.documentElement.classList.contains('arriving');
place();
// The clouds part once the monument is standing behind the page.
startBackdrop().then(() => {
  arrive();
  // The orbit opens out once the clouds have cleared.
  setTimeout(() => ring.classList.add('is-dealt'), arriving ? 900 : 250);
});
