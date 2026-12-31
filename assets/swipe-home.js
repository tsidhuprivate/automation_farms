// Peels the page away to go back to the landing page. Press in the top left corner and
// drag: the corner of the page follows the finger or mouse like a sheet of paper, with the
// real landing page underneath. Works on any page that has a .stage and a #ground.
(() => {

const HOME = '../landing_page/landing_page.html';
const PEEL = {
  distance: 0.25,        // how far to drag before the page comes off, as a part of the window's shorter side
  flick: 0.4,            // or this speed, in pixels per millisecond
  off: 600,              // how long the page takes to come off, milliseconds
  back: 320,             // how long it takes to fall back
  hint: 26,              // how far the corner lifts under a mouse, pixels
};

const root = document.documentElement;
const layers = [document.querySelector('.stage'), document.getElementById('ground')];
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const hovers = matchMedia('(hover: hover)');
const add = (className, parent = document.body, tag = 'div') => {
  const element = document.createElement(tag);
  element.className = className;
  element.setAttribute('aria-hidden', 'true');
  parent.append(element);
  return element;
};
const crease = add('peel-crease');                       // shadow on the landing page along the fold
const flap = add('peel-flap');                           // the back of the page
const paper = add('peel-paper', add('peel-shape', flap));
const corner = add('peel-corner');                       // where the drag starts

// The landing page underneath. It loads once this page is done, and then only draws while
// it is in sight, so it does not slow this page down.
let home = null;
function loadHome() {
  if (home) return;
  home = document.createElement('iframe');
  home.className = 'peel-home';
  home.src = HOME;
  home.tabIndex = -1;
  home.inert = true;
  home.setAttribute('aria-hidden', 'true');
  // Draws unseen for a moment, so that the first peel does not stutter while it sets up
  home.classList.add('warming');
  home.addEventListener('load', () => setTimeout(() => home.classList.remove('warming'), 2500));
  document.body.prepend(home);
}
const whenIdle = window.requestIdleCallback ?? ((run) => setTimeout(run, 300));
if (document.readyState === 'complete') whenIdle(loadHome);
else addEventListener('load', () => whenIdle(loadHome));

// --- Drawing ---

let tip = [0, 0];        // where the page's top left corner is now
let frame = 0;
let leaving = false;

// The part of a shape on one side of the line where x * nx + y * ny = d
function cut(points, [nx, ny], d, side) {
  const result = [], depth = ([x, y]) => (x * nx + y * ny - d) * side;
  points.forEach((a, i) => {
    const b = points[(i + 1) % points.length], p = depth(a), q = depth(b);
    if (p >= 0) result.push(a);
    if (p * q < 0) result.push([a[0] + ((b[0] - a[0]) * p) / (p - q), a[1] + ((b[1] - a[1]) * p) / (p - q)]);
  });
  return result;
}
const shape = (points, left = 0, top = 0) => (points.length < 3 ? 'polygon(0 0, 0 0, 0 0)'
  : `polygon(${points.map(([x, y]) => `${(x - left).toFixed(1)}px ${(y - top).toFixed(1)}px`).join(', ')})`);

function draw() {
  const length = Math.hypot(...tip), peeling = length > 1;
  root.classList.toggle('peeling', peeling);
  if (!peeling) { for (const layer of layers) layer.style.clipPath = ''; return; }

  // Folding the corner over to `tip` puts the fold halfway, at a right angle to the drag
  const n = [tip[0] / length, tip[1] / length], d = length / 2;
  const w = root.clientWidth, h = window.innerHeight, page = [[0, 0], [w, 0], [w, h], [0, h]];
  const rest = cut(page, n, d, 1);
  for (const layer of layers) {
    const box = layer.getBoundingClientRect();
    layer.style.clipPath = shape(rest, box.left, box.top);
  }
  // The folded part is the mirror image of the part that came off
  flap.firstChild.style.clipPath = shape(cut(page, n, d, -1).map(([x, y]) => {
    const over = 2 * (d - x * n[0] - y * n[1]);
    return [x + over * n[0], y + over * n[1]];
  }));
  const along = `translate(${n[0] * d}px, ${n[1] * d}px) rotate(${Math.atan2(n[1], n[0])}rad)`;
  paper.style.transform = `${along} scaleX(${d})`;
  crease.style.transform = `${along} scaleX(${-Math.min(d, 40)})`;
}

// Moves the corner to a point, then calls `done`
function glide([x, y], time, ease, done) {
  cancelAnimationFrame(frame);
  const from = tip, start = performance.now();
  const step = (now) => {
    const t = calm.matches ? 1 : Math.min(Math.max(now - start, 0) / time, 1), e = ease(t);
    tip = [from[0] + (x - from[0]) * e, from[1] + (y - from[1]) * e];
    draw();
    if (t < 1) frame = requestAnimationFrame(step);
    else done?.();
  };
  frame = requestAnimationFrame(step);
}
const easeOut = (t) => 1 - (1 - t) ** 3;
const easeInOut = (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2);
const fallBack = () => glide([0, 0], PEEL.back, easeOut);

function comeOff() {
  leaving = true;
  const length = Math.hypot(...tip) || 1, n = [tip[0] / length, tip[1] / length];
  const far = 2 * (root.clientWidth * n[0] + window.innerHeight * n[1]) + 80;      // the fold has passed the far corner
  glide([n[0] * far, n[1] * far], PEEL.off, easeInOut, () => {
    try { sessionStorage.setItem('peeled-home', '1'); } catch { /* storage is off: the pages just swap */ }
    location.assign(HOME);
  });
}

// --- Dragging ---

let press = null;
// The corner sticks to the finger. The fold is never quite level or upright.
function follow() {
  cancelAnimationFrame(frame);
  let last = performance.now();
  const step = (now) => {
    if (!press) return;
    const x = Math.max(press.x, 0), y = Math.max(press.y, 0), goal = [Math.max(x, y / 4), Math.max(y, x / 4)];
    const e = 1 - Math.exp(-Math.max(now - last, 0) / 30);
    last = now;
    tip = [tip[0] + (goal[0] - tip[0]) * e, tip[1] + (goal[1] - tip[1]) * e];
    draw();
    frame = requestAnimationFrame(step);
  };
  frame = requestAnimationFrame(step);
}
corner.addEventListener('pointerdown', (e) => {
  if (leaving || press || !e.isPrimary || e.button !== 0) return;
  e.preventDefault();
  loadHome();
  corner.setPointerCapture(e.pointerId);
  press = { id: e.pointerId, startX: e.clientX, startY: e.clientY, x: e.clientX, y: e.clientY, time: e.timeStamp, speed: 0 };
  follow();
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
  const flicked = speed > PEEL.flick && pulled > 20 && e.timeStamp - time < 80;
  const far = pulled > Math.min(root.clientWidth, window.innerHeight) * PEEL.distance && speed > -PEEL.flick;
  if (e.type === 'pointerup' && (far || flicked)) comeOff(); else fallBack();
}
corner.addEventListener('pointerup', lift);
corner.addEventListener('pointercancel', lift);
// Keeps the iPhone's own back swipe and text selection out of the way
corner.addEventListener('touchstart', (e) => { if (e.cancelable) e.preventDefault(); }, { passive: false });

// Under a mouse, the corner lifts a little
corner.addEventListener('pointerenter', (e) => {
  if (hovers.matches && e.pointerType === 'mouse' && !press && !leaving && !e.buttons) glide([PEEL.hint, PEEL.hint], PEEL.back, easeOut);
});
corner.addEventListener('pointerleave', () => { if (!press && !leaving) fallBack(); });

addEventListener('resize', () => { if (!leaving) draw(); });
// The browser's back button can bring this page back exactly as it was left
addEventListener('pageshow', (e) => {
  if (!e.persisted) return;
  cancelAnimationFrame(frame);
  press = null;
  leaving = false;
  tip = [0, 0];
  draw();
});

})();
