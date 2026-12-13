import { arrive, leaveTo } from './wind.js';
import { startBackdrop } from './backdrop.js';

// The clouds part once the monument is standing behind the page.
startBackdrop().then(arrive);

// Links back to the city, or on to another landmark, go by a gust of wind.
document.querySelectorAll('#back, [data-wind]').forEach((link) => {
  link.addEventListener('click', (event) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return;
    event.preventDefault();
    leaveTo(link.href);
  });
});
