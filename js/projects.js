import { arrive, leaveTo } from './wind.js';
import { startBackdrop } from './backdrop.js';

// Dirgantara backdrop and wind on leave. Project cards and `.project-also`
// point off-site with target="_blank"; leaveTo() would navigate this tab
// away and drop the new-tab behavior.
startBackdrop().then(arrive);

document.querySelectorAll('#back, [data-wind]').forEach((link) => {
  link.addEventListener('click', (event) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return;
    event.preventDefault();
    leaveTo(link.href);
  });
});