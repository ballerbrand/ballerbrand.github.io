// The backdrop of a landmark page: the city in 3D, seen from a street a block or
// two away, with the page's monument standing over the town. The page marks the
// spot with
//   <canvas class="street" id="street" data-landmark="monas" data-beside=".timeline">
// where data-beside (optional) names the block of content the monument should
// stand next to, so it rises in the open strip beside the cards, not behind them.
// data-within (optional) instead names a see-through window in the page that
// the monument should stand in the middle of; the first one on screen wins.
// Without either the monument stands in the middle.

const NARROWEST_STRIP = 130; // px; any less and the monument goes back to the middle

/** Where across the screen the monument stands: 0 is the left edge, 1 the right. */
function placing({ beside, within }) {
  if (within) {
    return (width) => {
      const box = [...document.querySelectorAll(within)]
        .map((el) => el.getBoundingClientRect())
        .find((r) => r.width > 0);
      if (!box) return 0.5;
      return Math.min(0.95, Math.max(0.05, (box.left + box.width / 2) / width));
    };
  }
  const content = beside && document.querySelector(beside);
  if (!content) return 0.5;
  return (width) => {
    const right = content.getBoundingClientRect().right;
    if (width - right < NARROWEST_STRIP) return 0.5;
    return Math.min(0.95, (right + width) / 2 / width);
  };
}

const PATIENCE_MS = 2500;

let street = null;

/**
 * Builds the backdrop and fades it in. Resolves once it is on screen, so a page
 * arriving behind the clouds can wait for it before they part. It never rejects
 * and never keeps the page waiting long: the page works without it.
 */
export function startBackdrop() {
  return Promise.race([build(), new Promise((resolve) => setTimeout(resolve, PATIENCE_MS))]);
}

/** Aim at the monument again, for when the content it stands beside has moved. */
export function reframeBackdrop() {
  street?.reframe();
}

async function build() {
  const canvas = document.getElementById('street');
  if (!canvas) return;
  try {
    const { startStreet } = await import('./city/street.js');
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    street = startStreet(canvas, canvas.dataset.landmark, {
      live: !calm,
      at: placing(canvas.dataset),
    });
    canvas.classList.add('ready');

    // Scrolling down the page lowers the gaze a little, towards the street.
    const follow = () => {
      const room = document.documentElement.scrollHeight - window.innerHeight;
      street.lookDown(room > 0 ? window.scrollY / room : 0);
    };
    window.addEventListener('scroll', follow, { passive: true });
    follow();
  } catch (error) {
    console.error(error);
  }
}
