// Breaks the page up into TV static to go back to the landing page. Press in the top left
// corner and drag: static spreads from the corner to the finger or mouse, and clears to
// the real landing page behind it. Works on any page that has a #ground.
(() => {

const HOME = '../landing_page/landing_page.html';
const STATIC = {
  distance: 0.25,        // how far to drag before the page goes, as a part of the window's shorter side
  flick: 0.4,            // or this speed, in pixels per millisecond
  go: 750,               // how long the static takes to cross the page, milliseconds
  back: 320,             // how long it takes to draw back
  hint: 30,              // how far it reaches under a mouse, pixels
  grain: 3,              // size of a speck, pixels
  band: 0.3,             // how wide the static gets, as a part of the window's diagonal
  flicker: 40,           // time between two pictures of static, milliseconds
};

const root = document.documentElement;
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const hovers = matchMedia('(hover: hover)');
const add = (tag, className) => {
  const element = document.createElement(tag);
  element.className = className;
  element.setAttribute('aria-hidden', 'true');
  document.body.append(element);
  return element;
};

// The landing page. It loads once this page is done, and then only draws while it is in
// sight, so it does not slow this page down.
let home = null;
function loadHome() {
  if (home) return;
  home = document.createElement('iframe');
  home.className = 'static-home';
  home.src = HOME;
  home.tabIndex = -1;
  home.inert = true;
  home.setAttribute('aria-hidden', 'true');
  // Draws unseen for a moment, so that the first drag does not stutter while it sets up
  home.classList.add('warming');
  home.addEventListener('load', () => setTimeout(() => home.classList.remove('warming'), 2500));
  noise.before(home);
}
const noise = add('canvas', 'static-noise');
const corner = add('div', 'static-corner');              // where the drag starts
const whenIdle = window.requestIdleCallback ?? ((run) => setTimeout(run, 300));
if (document.readyState === 'complete') whenIdle(loadHome);
else addEventListener('load', () => whenIdle(loadHome));

// --- Drawing ---

const pen = noise.getContext('2d');
let picture = null, specks = null, away = null, grain = STATIC.grain, diagonal = 0;
function measure() {
  const w = root.clientWidth, h = window.innerHeight;
  diagonal = Math.hypot(w, h);
  grain = Math.max(STATIC.grain, Math.sqrt((w * h) / 200000));       // bigger specks on huge screens, to stay quick
  const across = Math.ceil(w / grain), down = Math.ceil(h / grain);
  noise.width = across;
  noise.height = down;
  noise.style.width = `${across * grain}px`;
  noise.style.height = `${down * grain}px`;
  picture = pen.createImageData(across, down);
  specks = new Uint32Array(picture.data.buffer);
  away = new Float32Array(across * down);                            // how far each speck is from the corner
  for (let i = 0; i < away.length; i++) away[i] = Math.hypot(i % across, Math.floor(i / across)) * grain;
}

// Static is solid around `reach` and thins out to both sides. Inside it is the landing
// page, outside it is this page. The edge between the two hides under the solid part.
let reach = 0, drawn = 0;
const widest = () => diagonal * STATIC.band;
function draw(now, force) {
  const on = reach > 1;
  if (on && !root.classList.contains('going-home')) { measure(); force = true; }
  root.classList.toggle('going-home', on);
  if (!on) return;
  const band = Math.min(reach * 0.7, widest());
  if (home) home.style.clipPath = `circle(${reach.toFixed(1)}px at 0 0)`;
  if (!force && now - drawn < STATIC.flicker) return;
  drawn = now;
  for (let i = 0; i < specks.length; i++) {
    const off = Math.abs(away[i] - reach) / band;
    if (off > 1 || Math.random() < (off - 0.35) / 0.65) { specks[i] = 0; continue; }
    const grey = (Math.random() * 256) | 0;
    specks[i] = 0xff000000 | (grey << 16) | (grey << 8) | grey;
  }
  pen.putImageData(picture, 0, 0);
}

// One loop runs for as long as there is static on the page. `move` sets the reach.
let frame = 0, move = null;
function run(next) {
  move = next;
  if (!frame) frame = requestAnimationFrame(tick);
}
function tick(now) {
  frame = 0;
  const before = reach;
  move?.(now);
  // With reduced motion the static does not flicker, it only follows the drag
  if (!calm.matches || reach !== before) draw(now, calm.matches);
  if (reach > 1 || move) frame = requestAnimationFrame(tick);
}
function glide(to, time, ease, done) {
  const from = reach, start = performance.now();
  run((now) => {
    const t = calm.matches ? 1 : Math.min(Math.max(now - start, 0) / time, 1);
    reach = from + (to - from) * ease(t);
    if (t === 1) { move = null; done?.(); }
  });
}
const easeOut = (t) => 1 - (1 - t) ** 3;
const easeIn = (t) => t ** 1.5;
const drawBack = () => glide(0, STATIC.back, easeOut);

let leaving = false;
function goHome() {
  leaving = true;
  glide(diagonal + widest(), STATIC.go, easeIn, () => {
    try { sessionStorage.setItem('went-home', '1'); } catch { /* storage is off: the pages just swap */ }
    location.assign(HOME);
  });
}

// --- Dragging ---

let press = null;
corner.addEventListener('pointerdown', (e) => {
  if (leaving || press || !e.isPrimary || e.button !== 0) return;
  e.preventDefault();
  loadHome();
  corner.setPointerCapture(e.pointerId);
  press = { id: e.pointerId, startX: e.clientX, startY: e.clientY, x: e.clientX, y: e.clientY, time: e.timeStamp, speed: 0 };
  let last = performance.now();
  run((now) => {                                                     // the static keeps up with the finger
    const goal = Math.hypot(Math.max(press.x, 0), Math.max(press.y, 0));
    reach += (goal - reach) * (1 - Math.exp(-Math.max(now - last, 0) / 30));
    last = now;
  });
});
corner.addEventListener('pointermove', (e) => {
  if (e.pointerId !== press?.id) return;
  const out = (e.clientX - press.x + e.clientY - press.y) / Math.SQRT2;            // toward the bottom right
  const speed = out / Math.max(e.timeStamp - press.time, 1);
  Object.assign(press, { x: e.clientX, y: e.clientY, time: e.timeStamp, speed: press.speed ? press.speed * 0.5 + speed * 0.5 : speed });
});
function lift(e) {
  if (e.pointerId !== press?.id) return;
  const { startX, startY, x, y, time, speed } = press;
  press = null;
  const pulled = Math.hypot(Math.max(x - startX, 0), Math.max(y - startY, 0));
  const flicked = speed > STATIC.flick && pulled > 20 && e.timeStamp - time < 80;
  const far = pulled > Math.min(root.clientWidth, window.innerHeight) * STATIC.distance && speed > -STATIC.flick;
  if (e.type === 'pointerup' && (far || flicked)) goHome(); else drawBack();
}
corner.addEventListener('pointerup', lift);
corner.addEventListener('pointercancel', lift);
// Keeps the iPhone's own back swipe and text selection out of the way
corner.addEventListener('touchstart', (e) => { if (e.cancelable) e.preventDefault(); }, { passive: false });

// Under a mouse, the corner crackles a little
corner.addEventListener('pointerenter', (e) => {
  if (hovers.matches && e.pointerType === 'mouse' && !press && !leaving && !e.buttons) glide(STATIC.hint, STATIC.back, easeOut);
});
corner.addEventListener('pointerleave', () => { if (!press && !leaving) drawBack(); });

addEventListener('resize', () => { if (reach > 1) { measure(); draw(performance.now(), true); } });
// The browser's back button can bring this page back exactly as it was left
addEventListener('pageshow', (e) => {
  if (!e.persisted) return;
  press = move = null;
  leaving = false;
  reach = 0;
  draw(0);
});

})();
