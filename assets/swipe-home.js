// Swipe or drag from left to right to go back to the landing page. Works with a finger, a mouse and
// a trackpad. The landing page is on the left, so this page tips away to the
// right with the drag, while the carrot leaps out of the ground on the left and lands
// beside the name.
// Load this before carrot-logo.js, because it adds the element the carrot draws into.
(() => {

const HOME = '../landing_page/landing_page.html';
const SWIPE = {
  distance: 0.14,        // how much of the page width counts as a swipe
  steepness: 2,          // how diagonal a swipe can be: 2 = up to twice as far up or down as across
  flick: 0.3,            // or this speed, in pixels per millisecond
  lean: 7,               // how far the page tips over, degrees
  turn: 28,              // how far the page turns away, degrees
  carrotSize: 3.2,       // carrot size as it leaves the ground, 1 = its size in the header
  carrotSpin: 400,       // how far the carrot tumbles, degrees
};

const root = document.documentElement;
const stage = document.querySelector('.stage');
const sheet = document.querySelector('.sheet');
const calm = matchMedia('(prefers-reduced-motion: reduce)');

// The landing page header, underneath this page
const beneath = document.createElement('div');
beneath.className = 'beneath';
beneath.inert = true;
beneath.setAttribute('aria-hidden', 'true');
beneath.innerHTML = `<header>
  <h1><span class="logo carrot-slot"><span id="carrot-logo"></span></span>automation farms</h1>
  <button class="account-button" type="button" tabindex="-1"></button>
</header>`;
stage.prepend(beneath);
const slot = beneath.querySelector('.carrot-slot');
const carrot = document.getElementById('carrot-logo');
// Drawn at its largest size and scaled down, so it stays sharp all the way
carrot.style.width = `${SWIPE.carrotSize * 100}%`;

let x = 0;               // how far the page has moved right, in pixels
let speed = 0;           // pixels per millisecond
let leaving = false;
let frame = 0;

function draw() {
  const width = stage.clientWidth, p = Math.min(x / width, 1), still = calm.matches;
  root.style.setProperty('--swipe', p.toFixed(4));     // each page's style.css moves its logo with this
  root.classList.toggle('swiping', x > 0);

  sheet.style.transform = x === 0 ? '' : still ? `translateX(${x}px)`
    : `translateX(${x * 1.15}px) rotateY(${SWIPE.turn * p}deg) rotate(${SWIPE.lean * p}deg) scale(${1 - 0.12 * p})`;
  sheet.style.borderRadius = `${Math.min(p * 8, 1) * 28}px`;
  sheet.style.boxShadow = x === 0 ? '' : `0 12px 48px rgb(0 0 0 / ${Math.min(p * 4, 1) * 0.25})`;

  // The carrot's path: from the ground at the left edge, up in an arc, to the header
  const left = 1 - p, big = still ? 1 : 1 + (SWIPE.carrotSize - 1) * left;
  const fromX = -slot.offsetLeft - slot.offsetWidth * 2;
  const fromY = still ? 0 : stage.clientHeight - slot.offsetTop - slot.offsetHeight;
  const arc = still ? 0 : Math.sin(Math.PI * p) * stage.clientHeight * 0.12;
  carrot.style.transform = `translate(${fromX * left ** 2}px, ${fromY * left ** 1.6 - arc * left}px)
    rotate(${still ? 0 : -SWIPE.carrotSpin * left}deg) scale(${big / SWIPE.carrotSize})`;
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
  press = { id: e.pointerId, x: e.clientX, y: e.clientY, time: e.timeStamp, from: x, dragging: false };
});
addEventListener('pointermove', (e) => {
  if (!press || e.pointerId !== press.id) return;
  if (!press.dragging) {
    const dx = e.clientX - press.x, dy = e.clientY - press.y;
    if (Math.hypot(dx, dy) < 8) return;
    if (Math.abs(dy) > Math.abs(dx) * SWIPE.steepness || (dx < 0 && x === 0)) { press = null; return; }   // a scroll, or the wrong way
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
// Stops the browser from taking over a diagonal swipe to scroll the page
addEventListener('touchmove', (e) => { if (press?.dragging && e.cancelable) e.preventDefault(); }, { passive: false });
addEventListener('pointerup', lift);
addEventListener('pointercancel', lift);
addEventListener('dragstart', (e) => e.preventDefault());

// Two fingers on a trackpad
let wheelEnd = 0, wheelTime = 0;
addEventListener('wheel', (e) => {
  if (e.ctrlKey || Math.abs(e.deltaY) > Math.abs(e.deltaX) * SWIPE.steepness) return;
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
