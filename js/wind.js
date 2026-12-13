// The "gust of wind" between the city and a landmark page.
// Clouds blow in from the left until they fill the screen, the next page loads
// behind them, and then they blow away to the right.

const COVER_MS = 1000;
const REVEAL_MS = 1100;
const quick = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function overlay() {
  const wind = document.getElementById('wind');
  if (!wind.dataset.built) {
    wind.dataset.built = '1';
    // Rows of clouds that together blanket the screen.
    const rows = 6;
    for (let i = 0; i < rows; i++) {
      const cloud = document.createElement('div');
      cloud.className = 'wind-cloud';
      cloud.style.setProperty('--top', `${(i / rows) * 100 - 6}%`);
      cloud.style.setProperty('--left', `${-18 + ((i * 37) % 30)}vw`);
      cloud.style.setProperty('--delay', `${((i * 3) % rows) * 55}ms`);
      wind.append(cloud);
    }
    // Streaks of wind racing across.
    for (let i = 0; i < 12; i++) {
      const line = document.createElement('div');
      line.className = 'wind-line';
      line.style.setProperty('--top', `${6 + ((i * 53) % 88)}%`);
      line.style.setProperty('--width', `${14 + ((i * 7) % 22)}vw`);
      line.style.setProperty('--delay', `${(i * 90) % 620}ms`);
      line.style.setProperty('--speed', `${520 + ((i * 67) % 380)}ms`);
      wind.append(line);
    }
  }
  return wind;
}

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, quick ? Math.min(ms, 250) : ms));

export async function cover() {
  const wind = overlay();
  wind.className = 'wind is-covering';
  await wait(COVER_MS);
  wind.className = 'wind is-covered';
}

export async function reveal() {
  const wind = overlay();
  wind.className = 'wind is-covered';
  document.documentElement.classList.remove('arriving');
  // Let the covered state paint once so the clouds start from the middle.
  await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  wind.className = 'wind is-revealing';
  await wait(REVEAL_MS);
  wind.className = 'wind';
}

/** Blow the clouds in, then go to another page, which blows them away again. */
export async function leaveTo(url) {
  sessionStorage.setItem('wind', '1');
  await cover();
  window.location.href = url;
}

/** Call once the page is ready to be seen. */
export function arrive() {
  if (document.documentElement.classList.contains('arriving')) reveal();
}

// Coming back with the browser's Back button restores the page as it was left,
// still hidden behind the clouds, so clear them.
window.addEventListener('pageshow', (event) => {
  if (event.persisted) {
    sessionStorage.removeItem('wind');
    reveal();
  }
});
