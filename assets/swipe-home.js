// Goes back to the landing page with a drag from the top left corner. There is no
// animation: as soon as the drag is long enough, the landing page opens.
(() => {

const HOME = '../landing_page/landing_page.html';
const DISTANCE = 60;       // how far to drag, right and down together, in pixels

const corner = document.createElement('div');            // where the drag starts
corner.className = 'home-corner';
corner.setAttribute('aria-hidden', 'true');
document.body.append(corner);

let press = null;
let leaving = false;
corner.addEventListener('pointerdown', (e) => {
  if (leaving || press || !e.isPrimary || e.button !== 0) return;
  e.preventDefault();
  corner.setPointerCapture(e.pointerId);
  press = { id: e.pointerId, x: e.clientX, y: e.clientY };
});
corner.addEventListener('pointermove', (e) => {
  if (leaving || e.pointerId !== press?.id) return;
  if (Math.hypot(Math.max(e.clientX - press.x, 0), Math.max(e.clientY - press.y, 0)) < DISTANCE) return;
  leaving = true;
  location.assign(HOME);
});
const release = (e) => { if (e.pointerId === press?.id) press = null; };
corner.addEventListener('pointerup', release);
corner.addEventListener('pointercancel', release);
// Keeps the iPhone's own back swipe and text selection out of the way
corner.addEventListener('touchstart', (e) => { if (e.cancelable) e.preventDefault(); }, { passive: false });

// Opening a page slides it in, but going home this way does not
addEventListener('pageswap', (e) => { if (leaving) e.viewTransition?.skipTransition(); });
// The browser's back button can bring this page back exactly as it was left
addEventListener('pageshow', (e) => { if (e.persisted) { press = null; leaving = false; } });

})();
