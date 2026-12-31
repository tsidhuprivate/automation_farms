// Swipe or drag from left to right to go back to the landing page. Works with a finger,
// a mouse and a trackpad. The landing page is on the left, so its header slides in from
// there and pushes this page out to the right. Everything moves only sideways.
// Load this before carrot-logo.js, because it adds the element the carrot draws into.
(() => {

const HOME = '../landing_page/landing_page.html';
const SWIPE = {
  distance: 0.14,        // how much of the page width counts as a swipe
  flick: 0.3,            // or this speed, in pixels per millisecond
};

const root = document.documentElement;
const stage = document.querySelector('.stage');
const sheet = document.querySelector('.sheet');

// The landing page header, waiting to the left of this page
const home = document.createElement('div');
home.className = 'home';
home.inert = true;
home.setAttribute('aria-hidden', 'true');
home.innerHTML = `<header>
  <h1><span id="carrot-logo" class="logo"></span>automation farms</h1>
  <button class="account-button" type="button" tabindex="-1"></button>
</header>`;
stage.prepend(home);

let x = 0;               // how far the page has moved right, in pixels
let speed = 0;           // pixels per millisecond
let leaving = false;
let frame = 0;

function draw() {
  root.classList.toggle('swiping', x > 0);
  sheet.style.transform = x === 0 ? '' : `translateX(${x}px)`;
  home.style.transform = `translateX(${x - stage.clientWidth}px)`;
}

// Springs the page to where it should end up, keeping the speed of the swipe
function settle(go) {
  const target = go ? stage.clientWidth : 0;
  leaving = go;
  let last = performance.now();
  cancelAnimationFrame(frame);
  const step = (now) => {
    let dt = Math.min(now - last, 40);
    last = now;
    for (; dt > 0; dt -= 4) {
      const t = Math.min(dt, 4);
      speed += ((target - x) * 0.00016 - speed * 0.022) * t;
      x = Math.max(0, x + speed * t);
    }
    const done = go ? x >= target - 1 : x < 0.5 && Math.abs(speed) < 0.02;
    if (done) { x = target; speed = 0; }
    draw();
    if (!done) frame = requestAnimationFrame(step);
    else if (go) {
      try { sessionStorage.setItem('swiped-home', '1'); } catch { /* storage is off: no entrance */ }
      location.assign(HOME);
    }
  };
  frame = requestAnimationFrame(step);
}
const release = () => settle(x > stage.clientWidth * SWIPE.distance || (speed > SWIPE.flick && x > 12));

function moveTo(next, elapsed) {
  next = Math.min(Math.max(next, 0), stage.clientWidth);
  if (elapsed > 0) speed = speed * 0.6 + ((next - x) / elapsed) * 0.4;
  x = next;
  draw();
}

// Finger, pen and mouse
let press = null;
addEventListener('pointerdown', (e) => {
  if (leaving || press || !e.isPrimary || e.button !== 0) return;
  // Over text you can type in, a mouse drag selects text. A finger still swipes, unless
  // it is adjusting a selection.
  if (e.target.closest('[data-typing]') && (e.pointerType === 'mouse' || !getSelection().isCollapsed)) return;
  press = { id: e.pointerId, x: e.clientX, y: e.clientY, time: e.timeStamp, from: x, dragging: false };
});
addEventListener('pointermove', (e) => {
  if (!press || e.pointerId !== press.id) return;
  if (!press.dragging) {
    const dx = e.clientX - press.x, dy = e.clientY - press.y;
    if (Math.hypot(dx, dy) < 8) return;
    if (Math.abs(dy) > Math.abs(dx) || (dx < 0 && x === 0)) { press = null; return; }   // a scroll, or the wrong way
    cancelAnimationFrame(frame);
    speed = dx / Math.max(e.timeStamp - press.time, 8);   // so that a short flick counts at full speed
    Object.assign(press, { dragging: true, x: e.clientX, from: x, time: e.timeStamp });
    getSelection()?.removeAllRanges();
    root.setPointerCapture(e.pointerId);
  }
  moveTo(press.from + e.clientX - press.x, e.timeStamp - press.time);
  press.time = e.timeStamp;
});
function lift(e) {
  if (!press || e.pointerId !== press.id) return;
  const { dragging, time } = press;
  press = null;
  if (!dragging) return;
  if (e.timeStamp - time > 80) speed = 0;                // held still before letting go
  if (e.type === 'pointercancel') settle(false); else release();
  // The drag must not also press whatever is under it
  const block = (click) => { click.preventDefault(); click.stopPropagation(); };
  addEventListener('click', block, { capture: true, once: true });
  setTimeout(() => removeEventListener('click', block, true), 0);
}
addEventListener('pointerup', lift);
addEventListener('pointercancel', lift);
addEventListener('dragstart', (e) => e.preventDefault());

// Two fingers on a trackpad
let wheelEnd = 0, wheelTime = 0;
addEventListener('wheel', (e) => {
  if (e.ctrlKey || Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
  e.preventDefault();
  if (leaving || press) return;
  cancelAnimationFrame(frame);
  const elapsed = e.timeStamp - wheelTime;
  wheelTime = e.timeStamp;
  moveTo(x - e.deltaX, elapsed < 100 ? elapsed : 0);
  clearTimeout(wheelEnd);
  if (x > stage.clientWidth * SWIPE.distance) settle(true);
  else wheelEnd = setTimeout(() => { speed = 0; release(); }, 120);
}, { passive: false });

addEventListener('resize', () => { if (!leaving) draw(); });
// The browser's back button can bring this page back exactly as it was left
addEventListener('pageshow', (e) => {
  if (!e.persisted) return;
  cancelAnimationFrame(frame);
  press = null;
  leaving = false;
  x = speed = 0;
  draw();
});
draw();

})();
