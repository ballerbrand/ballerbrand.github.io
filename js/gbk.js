import { arrive, leaveTo } from './wind.js';
import { startBackdrop } from './backdrop.js';

// The clouds part once the stadium is standing behind the page.
startBackdrop().then(arrive);
document.body.classList.add('ready');

// "Back to city" rides the wind back.
document.getElementById('back').addEventListener('click', (event) => {
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return;
  event.preventDefault();
  leaveTo(event.currentTarget.href);
});
