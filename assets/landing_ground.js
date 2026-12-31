// The landing page's ground: a carrot grows in the dirt, then a rabbit hops in, pulls it
// out and eats it, over and over. ground.js draws the dirt, so load that first.
groundReady.then((strip) => {

const { THREE, holder, renderer, scene, spread, addColors, facetMesh, draw } = strip;

// Times are in seconds. Each pair is [shortest, longest], picked at random every round.
const STORY = {
  empty: [3, 14],        // bare ground between one carrot and the next
  grow: [3, 6],          // how long the carrot takes to grow
  wait: [4, 15],         // how long it stands before the rabbit turns up
  hop: 0.36,             // time per hop. Lower = faster rabbit
  size: 2,               // how big the rabbit and carrot are. After changing it, change --headroom in landing_page/style.css
  carrot: { base: '#ff7f11', shade: '#b93205', light: '#ffb04a' },
  flesh:  { base: '#ffa646', shade: '#d9661a', light: '#ffd08a' },
  leaf:   { base: '#3fb62f', shade: '#0f6326', light: '#a2ec62' },
  fur:    { base: '#eef0f3', shade: '#8f96a3', light: '#ffffff' },
  cream:  { base: '#fbfcfd', shade: '#a9b0bc', light: '#ffffff' },
  pink:   { base: '#f0a3a0', shade: '#a85a5c', light: '#ffc9c4' },
  dark:   { base: '#3a2c2c', shade: '#1a1213', light: '#75605f' },
};
addColors(STORY, ['carrot', 'flesh', 'leaf', 'fur', 'cream', 'pink', 'dark']);
strip.setTop(0.6 + STORY.size * 1.9);      // room for the rabbit above the dirt

// ---------- Building blocks for the carrot and rabbit ----------
const group = (...parts) => { const g = new THREE.Group(); if (parts.length) g.add(...parts); return g; };
const facets = (position, color) => facetMesh(position, () => color);
// Oval rings joined with facets: [x, y, z, radius a, radius b]. `along` is the axis they stack on.
let shapes = 0;
function tube(rings, color, { sides = 7, along = 'y', rough = 0.05 } = {}) {
  const id = ++shapes, position = [];
  const points = rings.map(([x, y, z, a, b], i) => Array.from({ length: sides }, (_, k) => {
    const t = ((k + (i % 2) / 2) / sides) * Math.PI * 2, lump = 1 + spread(k, i, id + 50) * rough;
    const u = Math.sin(t) * a * lump, v = Math.cos(t) * b * lump;
    return along === 'y' ? [x + u, y, z + v] : [x, y + v, z + u];
  }));
  for (let i = 0; i < rings.length - 1; i++) for (let k = 0; k < sides; k++) {
    const n = (k + 1) % sides, [lo, hi] = [points[i], points[i + 1]];
    position.push(...(i % 2 ? [lo[k], hi[n], hi[k], lo[k], lo[n], hi[n]] : [lo[k], lo[n], hi[k], lo[n], hi[n], hi[k]]).flat());
  }
  return facets(position, color);
}
function ball(radius, color, x, y, z, detail = 0) {
  const mesh = facets([...new THREE.IcosahedronGeometry(radius, detail).attributes.position.array], color);
  mesh.position.set(x, y, z);
  return mesh;
}

// ---------- Carrot: made of bite-sized chunks, tip first. y = 0 is the crown. ----------
const CARROT_LENGTH = 0.86;
const carrotRadius = (y) => {
  const shape = [[-0.86, 0.015], [-0.68, 0.075], [-0.5, 0.125], [-0.32, 0.17], [-0.14, 0.205], [0, 0.15]];
  const k = Math.max(1, shape.findIndex(([h]) => h >= y - 1e-6));
  const [y0, r0] = shape[k - 1], [y1, r1] = shape[k];
  return r0 + ((r1 - r0) * (y - y0)) / (y1 - y0);
};
const cuts = [-0.86, -0.68, -0.5, -0.32, -0.14, 0];
const chunks = cuts.slice(1).map((top, i) => {
  const low = cuts[i], a = carrotRadius(low), b = carrotRadius(top);
  return group(
    tube([[0, low, 0, a, a], [0, top, 0, b, b]], 'carrot', { sides: 8, rough: 0 }),
    tube([[0, low, 0, a * 0.98, a * 0.98], [0, low + 0.02, 0, 0, 0]], 'flesh', { sides: 8, rough: 0 }),
    tube([[0, top, 0, b, b], [0, top + (i === 4 ? 0.04 : 0), 0, 0, 0]], i === 4 ? 'carrot' : 'flesh', { sides: 8, rough: 0 }),
  );
});
const leaves = group();
for (let i = 0; i < 6; i++) {
  const inner = i === 5, h = inner ? 0.72 : 0.6, bend = inner ? 0.04 : 0.34;
  const leaf = tube([[0, 0], [0.3, 0.045], [0.6, 0.1], [0.84, 0.075], [1, 0]].map(([t, w]) =>
    [0, t * h - bend * t * t * 0.25, bend * t * t, w || (t ? 0 : 0.03), (w || (t ? 0 : 0.03)) * 0.7]), 'leaf', { sides: 5 });
  leaf.rotation.y = (i / 5) * Math.PI * 2 + 0.4;
  leaves.add(leaf);
}
const carrot = group(...chunks, leaves);
carrot.visible = false;
scene.add(carrot);

// A little heap of loose dirt where the carrot pushes through
const mound = group(tube([[0, -0.12, 0, 0.5, 0.42], [0, 0.03, 0, 0.36, 0.3], [0, 0.09, 0, 0.2, 0.17], [0, 0.03, 0, 0, 0]], 'middle', { sides: 9, rough: 0.16 }));
for (let i = 0; i < 6; i++) {
  const a = i * 1.05 + 0.3;
  mound.add(ball(0.05 + (i % 3) * 0.018, i % 2 ? 'top' : 'middle', Math.cos(a) * 0.4, 0.02, Math.sin(a) * 0.33));
}
mound.visible = false;
scene.add(mound);

// ---------- Rabbit: faces +x, stands on y = 0 ----------
const rabbit = group(), upper = group(), head = group(), ears = [], thighs = group(), arms = group();
upper.position.set(-0.28, 0.32, 0);        // hips: the body tips up from here
upper.add(tube([
  [-0.34, 0.1, 0, 0, 0], [-0.29, 0.11, 0, 0.19, 0.19], [-0.06, 0.14, 0, 0.29, 0.33], [0.24, 0.13, 0, 0.27, 0.3],
  [0.52, 0.18, 0, 0.21, 0.23], [0.7, 0.22, 0, 0.13, 0.15], [0.74, 0.22, 0, 0, 0],
], 'fur', { along: 'x', sides: 8 }));
upper.add(ball(0.15, 'cream', -0.36, 0.2, 0, 1));
arms.position.set(0.52, 0.08, 0);
for (const z of [-0.12, 0.12]) arms.add(
  tube([[0.02, 0.08, z, 0.09, 0.075], [0.02, -0.14, z, 0.065, 0.055], [0.03, -0.32, z, 0.05, 0.05], [0.05, -0.37, z, 0.075, 0.055], [0.05, -0.4, z, 0, 0]], 'fur', { sides: 6 }));
upper.add(arms);
head.position.set(0.72, 0.36, 0);
head.add(tube([
  [-0.24, 0.02, 0, 0, 0], [-0.2, 0.03, 0, 0.14, 0.16], [-0.02, 0.05, 0, 0.21, 0.23], [0.18, 0.01, 0, 0.165, 0.18],
  [0.31, -0.03, 0, 0.09, 0.1], [0.34, -0.03, 0, 0, 0],
], 'fur', { along: 'x', sides: 8 }));
for (const s of [-1, 1]) {
  head.add(ball(0.085, 'cream', 0.25, -0.07, s * 0.06, 1), ball(0.055, 'dark', 0.1, 0.09, s * 0.175, 1), ball(0.018, 'cream', 0.13, 0.12, s * 0.215));
  const ear = group(
    tube([[0, -0.03, 0, 0.055, 0.04], [0, 0.2, 0, 0.1, 0.04], [0, 0.42, 0, 0.09, 0.035], [0, 0.62, 0, 0, 0]], 'fur', { sides: 6 }),
    tube([[0, 0.05, s * 0.025, 0.02, 0.02], [0, 0.2, s * 0.025, 0.06, 0.03], [0, 0.4, s * 0.022, 0.052, 0.027], [0, 0.53, s * 0.01, 0, 0]], 'pink', { sides: 6 }));
  ear.position.set(-0.07, 0.22, s * 0.08);
  ear.rotation.x = s * 0.16;
  head.add(ear);
  ears.push(ear);
}
head.add(ball(0.04, 'pink', 0.345, 0, 0));
upper.add(head);
thighs.position.set(-0.26, 0.3, 0);
for (const z of [-0.2, 0.2]) {
  const thigh = ball(0.25, 'fur', 0, 0, z, 1);
  thigh.scale.set(1.05, 1, 0.55);
  thighs.add(thigh, tube([
    [-0.17, -0.23, z, 0, 0], [-0.15, -0.23, z, 0.06, 0.07], [0.05, -0.235, z, 0.07, 0.065], [0.27, -0.25, z, 0.07, 0.05], [0.33, -0.255, z, 0, 0],
  ], 'fur', { along: 'x', sides: 6 }));
}
rabbit.add(upper, thighs);
rabbit.visible = false;
rabbit.scale.setScalar(STORY.size);
scene.add(rabbit);

// Crumbs of dirt and carrot
const crumbs = Array.from({ length: 24 }, (_, i) => {
  const mesh = ball(0.05, ['middle', 'top', 'carrot', 'flesh'][i % 4], 0, 0, 0);
  mesh.visible = false;
  scene.add(mesh);
  return { mesh, food: i % 4 > 1, speed: new THREE.Vector3(), life: 0 };
});
function burst(at, food, count, power = 1) {
  for (const c of crumbs.filter((c) => c.food === food && c.life <= 0).slice(0, count)) {
    c.life = 0.9;
    c.mesh.visible = true;
    c.mesh.position.copy(at);
    c.speed.set((Math.random() - 0.5) * 2.6, 1.4 + Math.random() * 1.8, (Math.random() - 0.3) * 1.6).multiplyScalar(power * STORY.size);
  }
}

// ---------- The story ----------
const between = ([low, high]) => low + Math.random() * (high - low);
const ease = (t) => t * t * (3 - 2 * t);
const mix = THREE.MathUtils.lerp;
const ray = new THREE.Raycaster(), DOWN = new THREE.Vector3(0, -1, 0);
function heightAt(x, z) {
  if (Math.abs(x) > strip.builtTo) return 0;
  ray.set(new THREE.Vector3(x, 5, z), DOWN);
  return ray.intersectObject(strip.ground)[0]?.point.y ?? 0;
}
let clock = 0, sit = 0, stretch = 0, nibble = 0, look = 0, bow = 0;

// Runs `step` with 0 to 1 over a number of seconds
function* over(seconds, step = () => {}) {
  let t = 0;
  while (t < seconds) { t += yield; step(Math.min(t / seconds, 1)); }
}

const spot = new THREE.Vector3(), FORWARD = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
function plant() {
  const room = Math.max(0.3, strip.halfWidth - 1.7 * STORY.size), last = spot.x;
  for (let i = 0; i < 8; i++) {            // somewhere new each time
    spot.x = (Math.random() * 2 - 1) * room;
    if (Math.abs(spot.x - last) > room * 0.4) break;
  }
  spot.z = -0.35 + Math.random() * 0.6;
  spot.y = heightAt(spot.x, spot.z);
  chunks.forEach((c) => { c.visible = true; });
  leaves.visible = carrot.visible = mound.visible = true;
  mound.position.copy(spot);
  carrot.rotation.set(0, Math.random() * 6, (Math.random() - 0.5) * 0.24);
  growth(0);
}
function growth(t) {
  const leafy = ease(Math.min(t / 0.7, 1)), root = ease(Math.max(0, (t - 0.35) / 0.65));
  carrot.scale.setScalar(STORY.size * mix(0.5, 1, root));
  carrot.position.set(spot.x, spot.y + mix(-0.12, 0.21, root) * STORY.size, spot.z);
  leaves.scale.setScalar(Math.max(0.01, leafy));
  mound.scale.setScalar(STORY.size * Math.max(0.01, ease(Math.min(t / 0.5, 1))));
}

function* hopTo(x, z) {
  const x0 = rabbit.position.x, y0 = rabbit.position.y, z0 = rabbit.position.z, y1 = heightAt(x, z);
  const size = STORY.size, high = 0.2 * size + Math.abs(x - x0) * 0.17;
  yield* over(STORY.hop, (t) => {
    rabbit.position.set(mix(x0, x, t), mix(y0, y1, t) + high * 4 * t * (1 - t), mix(z0, z, t));
    rabbit.rotation.z = (0.5 - t) * 0.75 * Math.sin(Math.PI * Math.min(1, t * 1.02));
    stretch = Math.sin(Math.PI * t);
  });
  yield* over(STORY.hop * 0.45, (t) => {   // squash on landing
    const s = Math.sin(Math.PI * t) * 0.13;
    rabbit.scale.set(size * (1 + s * 0.6), size * (1 - s), size * (1 + s * 0.4));
  });
  rabbit.rotation.z = stretch = 0;
}
function* hopAlong(x, z) {
  const x0 = rabbit.position.x, z0 = rabbit.position.z;
  const hops = Math.max(1, Math.round(Math.abs(x - x0) / (1.35 * STORY.size)));
  for (let i = 1; i <= hops; i++) {
    yield* hopTo(mix(x0, x, i / hops), mix(z0, z, i / hops));
    if (i < hops && Math.random() < 0.12) yield* over(0.3 + Math.random() * 0.5);   // stops to listen
  }
}
function* turnTo(angle) {
  const from = rabbit.rotation.y, y = rabbit.position.y;
  yield* over(0.3, (t) => {
    rabbit.rotation.y = mix(from, angle, ease(t));
    rabbit.position.y = y + 0.5 * STORY.size * t * (1 - t);
  });
}

// Where the carrot sits when held: its bitten end at the rabbit's mouth, leaves pointing away
const heldAt = new THREE.Vector3(), heldTurn = new THREE.Quaternion();
function held(eaten) {
  rabbit.updateMatrixWorld(true);
  heldAt.set(0.36, -0.1, 0).applyMatrix4(head.matrixWorld);
  FORWARD.set(1, -0.12, 0).transformDirection(head.matrixWorld);
  heldTurn.setFromUnitVectors(UP, FORWARD);
  heldAt.addScaledVector(FORWARD, (CARROT_LENGTH - eaten) * STORY.size);
}

let settling = null;                       // the heap of dirt sinking back down
function* story() {
  for (;;) {
    yield* over(between(STORY.empty));
    plant();
    yield* over(between(STORY.grow), growth);
    yield* over(between(STORY.wait));

    // The rabbit arrives from a random side
    const way = Math.random() < 0.5 ? 1 : -1, facing = way > 0 ? 0 : Math.PI;
    rabbit.position.set(-way * (strip.halfWidth + 1.2 * STORY.size), 0, spot.z);
    rabbit.rotation.set(0, facing, 0);
    rabbit.visible = true;
    yield* hopAlong(spot.x - way * STORY.size, spot.z);

    // Sniffs, then tugs the carrot out of the ground
    yield* over(0.9, (t) => { bow = ease(Math.min(1, t * 2)); head.rotation.z = -0.35 * bow + Math.sin(t * 40) * 0.05; });
    const lean = carrot.rotation.z;
    yield* over(0.8, (t) => {
      const tug = Math.abs(Math.sin(t * Math.PI * 2));
      bow = 1 - tug * 0.45;
      head.rotation.z = -0.35 + tug * 0.12;
      carrot.rotation.z = lean + way * tug * 0.12;
      carrot.position.y = spot.y + (0.21 + tug * 0.07) * STORY.size;
    });
    burst(spot, false, 9);
    const from = carrot.position.clone(), fromTurn = carrot.quaternion.clone();
    look = head.rotation.z;
    const yaw = facing - way * 0.5;        // turns a little toward the viewer
    yield* over(0.55, (t) => {
      sit = ease(t);
      rabbit.rotation.y = mix(facing, yaw, sit);
      pose();
      held(0);
      carrot.position.lerpVectors(from, heldAt, sit);
      carrot.position.y += Math.sin(Math.PI * t) * 0.45 * STORY.size;
      carrot.quaternion.slerpQuaternions(fromTurn, heldTurn, sit);
    });

    // Eats it, chunk by chunk
    const hold = (eaten) => { pose(); held(eaten); carrot.position.copy(heldAt); carrot.quaternion.copy(heldTurn); };
    const mouth = new THREE.Vector3();
    for (let i = 0; i < chunks.length; i++) {
      yield* over(0.25, () => hold(cuts[i] + CARROT_LENGTH));
      chunks[i].visible = false;
      mouth.set(0.38, -0.08, 0).applyMatrix4(head.matrixWorld);
      burst(mouth, true, 3, 0.6);
      const next = (cuts[i + 1] ?? 0) + CARROT_LENGTH, now = cuts[i] + CARROT_LENGTH;
      yield* over(0.55 + Math.random() * 0.3, (t) => { nibble = 1 - t * t; hold(mix(now, next, ease(Math.min(1, t * 2)))); });
    }
    yield* over(0.8, (t) => {              // the leaves go last
      nibble = 1;
      leaves.scale.setScalar(Math.max(0.01, 1 - ease(t)));
      hold(CARROT_LENGTH);
    });
    nibble = 0;
    carrot.visible = false;
    yield* over(0.6 + Math.random() * 0.8);
    look = bow = 0;
    yield* over(0.35, (t) => { sit = 1 - ease(t); });
    head.rotation.z = 0;

    // Hops off, sometimes back the way it came
    const leave = Math.random() < 0.5 ? way : -way;
    yield* turnTo(leave > 0 ? 0 : Math.PI);
    settling = over(1.2, (t) => mound.scale.set(STORY.size, STORY.size * Math.max(0.01, 1 - ease(t)), STORY.size));
    settling.next();
    yield* hopAlong(leave * (strip.halfWidth + 1.4 * STORY.size), spot.z);
    rabbit.visible = false;
  }
}

// Everything about the rabbit's posture that isn't a hop
function pose() {
  upper.rotation.z = sit * 0.85 + stretch * 0.08 - bow * 0.3 * (1 - sit);
  if (sit > 0) head.rotation.z = look * (1 - sit) - sit * 0.62 + nibble * Math.sin(clock * 26) * 0.05;
  arms.rotation.z = bow * 0.3 * (1 - sit) + stretch * 0.9 + sit * 0.35 + nibble * Math.sin(clock * 26) * 0.06;
  thighs.rotation.z = -stretch * 0.75;
  const twitch = Math.max(0, Math.sin(clock * 1.7) - 0.9) * 10;
  ears.forEach((ear, i) => { ear.rotation.z = 0.22 + stretch * 0.6 + Math.sin(clock * 2 + i) * 0.03 + (i ? twitch * Math.sin(clock * 38) * 0.12 : 0); });
}

const play = story();
play.next();
function advance(dt) {
  clock += dt;
  play.next(dt);
  if (settling?.next(dt).done) { settling = null; mound.visible = false; }
  pose();
  leaves.rotation.z = Math.sin(clock * 1.6) * 0.05;
  leaves.rotation.x = Math.sin(clock * 1.1 + 1) * 0.05;
  for (const c of crumbs) if (c.life > 0) {
    c.life -= dt;
    c.speed.y -= 9 * STORY.size * dt;
    c.mesh.position.addScaledVector(c.speed, dt);
    c.mesh.rotation.x += dt * 9;
    c.mesh.scale.setScalar(STORY.size * Math.max(0.01, Math.min(1, c.life * 2.5)));
    if (c.life <= 0) c.mesh.visible = false;
  }
}

if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
  // A still picture for people who prefer less motion
  strip.onResize = () => { if (!carrot.visible) { plant(); growth(1); } };
} else {
  // Plays only while the ground is on screen
  let last = 0;
  const tick = (now) => {
    advance(Math.min((now - last) / 1000, 0.05));
    last = now;
    draw();
  };
  new IntersectionObserver(([entry]) => renderer.setAnimationLoop(entry.isIntersecting ? tick : null)).observe(holder);
}

});
