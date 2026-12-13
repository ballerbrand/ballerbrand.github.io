import { reframeBackdrop } from './backdrop.js';

// The career walking deck on the About me page: one slide at a time, picked
// from the outline, the buttons under the slide, or the arrow keys. The address
// keeps the open slide (about.html#skills) without adding to the history, so
// the Back button still leaves the page.

const slides = [...document.querySelectorAll('.slide')];
const outline = new Map([...document.querySelectorAll('.outline a')].map((a) => [a.hash.slice(1), a]));
const titles = slides.map((s) => outline.get(s.id).textContent.replace(/^\d+/, '').trim());

const rail = document.querySelector('.rail');
const stage = document.querySelector('.stage');
const prev = document.getElementById('prev');
const next = document.getElementById('next');
const count = document.getElementById('count');
const bar = document.getElementById('progress-bar');
const stacked = window.matchMedia('(max-width: 900px)');
const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const behavior = calm ? 'auto' : 'smooth';

let current = -1;

function indexOf(hash) {
  return slides.findIndex((s) => `#${s.id}` === hash);
}

function show(index, { focus = false } = {}) {
  index = Math.max(0, Math.min(slides.length - 1, index));
  if (index === current) return;
  const first = current === -1;
  current = index;
  const slide = slides[index];

  slides.forEach((s, i) => s.classList.toggle('is-active', i === index));
  for (const [id, link] of outline) {
    if (id === slide.id) link.setAttribute('aria-current', 'true');
    else link.removeAttribute('aria-current');
  }

  prev.disabled = index === 0;
  next.disabled = index === slides.length - 1;
  document.getElementById('prev-label').textContent = titles[index - 1] ?? 'Previous';
  document.getElementById('next-label').textContent = titles[index + 1] ?? 'Next';
  count.textContent = `${index + 1} / ${slides.length}`;
  bar.style.setProperty('--done', `${((index + 1) / slides.length) * 100}%`);
  slide.scrollTop = 0;

  // The monument should stand in the window of whichever slide has one.
  if (slide.querySelector('.city-window')) reframeBackdrop();

  if (stacked.matches) {
    // On narrow screens the outline is a strip that scrolls sideways; keep the open slide's tab in view.
    const link = outline.get(slide.id);
    rail.scrollTo({ left: link.offsetLeft - (rail.clientWidth - link.offsetWidth) / 2, behavior: first ? 'auto' : behavior });
    // And the page scrolls, so start the new slide from its top.
    if (!first && stage.getBoundingClientRect().top < 0) {
      window.scrollTo({ top: window.scrollY + stage.getBoundingClientRect().top - rail.offsetHeight - 16, behavior });
    }
  }

  if (!first) history.replaceState(null, '', `#${slide.id}`);
  if (focus) slide.focus({ preventScroll: true });
}

slides.forEach((s) => (s.tabIndex = -1));
prev.addEventListener('click', () => show(current - 1));
next.addEventListener('click', () => show(current + 1));

// Every link to a slide (the outline, "Start the walk") opens it in place.
document.addEventListener('click', (event) => {
  const link = event.target.closest('a[href^="#"]');
  if (!link) return;
  const index = indexOf(link.hash);
  if (index < 0) return;
  event.preventDefault();
  show(index, { focus: true });
});

document.addEventListener('keydown', (event) => {
  if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
  if (event.target.closest('input, textarea, select, [contenteditable]')) return;
  const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
  if (!step) return;
  event.preventDefault();
  show(current + step);
});

window.addEventListener('hashchange', () => {
  const index = indexOf(location.hash);
  if (index >= 0) show(index);
});

show(Math.max(0, indexOf(location.hash)));
