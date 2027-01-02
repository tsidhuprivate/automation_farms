// Low-poly robot beekeeper with bees flying around him. Draws into the element with id
// "robot_beekeeper" and fills it, so set the size in CSS. Shows the whole robot, or with
// data-view="torso" on the element, only from the belt up and facing straight ahead.
import('https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js').then((THREE) => {

const LOGO = {
  rough: 0.03,           // how uneven the facets are, 0 = perfectly flat panels
  spinSpeed: 0,          // 0 = stands still, try 0.9 to turn, negative = other way
  gloss: 0.4,            // how strongly facets catch the light, 0 = matte
  veil: 0.2,             // how solid the net is, 0 = no veil
  bees: 5,               // how many bees fly around
  metal: { base: '#9a9fa5', shade: '#4b5057', light: '#e3e7ea' },   // the robot's grey body
  trim:  { base: '#747a81', shade: '#363a40', light: '#b4bac0' },
  dark:  { base: '#363a3f', shade: '#17191c', light: '#6b7178' },
  straw: { base: '#dfc68c', shade: '#8f7040', light: '#fbecc2' },   // hat
  glove: { base: '#c99a55', shade: '#79532a', light: '#edca8d' },   // gloves and belt
  honey: { base: '#f2a71b', shade: '#b5650a', light: '#ffd97a' },   // chest cells, buckle and bees
  white: { base: '#f4f5f6', shade: '#b9c0c6', light: '#ffffff' },   // eyes
  net:   { base: '#d9dde0', shade: '#a4abb1', light: '#ffffff' },   // veil and wings
};
// The robot is about 3.7 tall, from -1.85 to 1.8, and 2 wide
const VIEWS = {
  full: {
    facing: -0.3,        // which way he looks, radians, 0 = straight ahead
    tilt: 0.04,          // lean, radians
    cameraHeight: 1.7,   // how far down the camera looks, 0 = level with him
    bottom: -2.1,        // the part that always fits in the element
    top: 2.1,
    halfWidth: 2.1,
    beeHeights: [-0.9, 1.7],
  },
  torso: { facing: 0, tilt: 0, cameraHeight: 0.5, bottom: -0.5, top: 1.9, halfWidth: 1.06, beeHeights: [0, 2.1] },
};

const holder = document.getElementById('robot_beekeeper');
const VIEW = VIEWS[holder.dataset.view] ?? VIEWS.full;
const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
renderer.setClearColor(0x000000, 0);     // see-through background
renderer.domElement.style.cssText = 'display:block;width:100%;height:100%';
holder.append(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 20);
camera.position.set(0, VIEW.cameraHeight, 8);
camera.lookAt(0, 0, 0);

// One flat colour per facet. The lights stay put, so facets flash as the robot turns.
const makeMaterial = (alpha = 1) => new THREE.ShaderMaterial({
  side: THREE.DoubleSide,
  transparent: alpha < 1,
  depthWrite: alpha === 1,
  uniforms: { uGloss: { value: LOGO.gloss }, uAlpha: { value: alpha } },
  vertexShader: /* glsl */`
    attribute vec3 base, shade, light;
    varying vec3 vN, vBase, vShade, vLight;
    void main() {
      vec4 mv = modelViewMatrix * vec4(position, 1.0);
      vN = normalMatrix * normal;
      vBase = base; vShade = shade; vLight = light;
      gl_Position = projectionMatrix * mv;
    }`,
  fragmentShader: /* glsl */`
    uniform float uGloss, uAlpha;
    varying vec3 vN, vBase, vShade, vLight;
    void main() {
      vec3 n = normalize(vN), v = vec3(0.0, 0.0, 1.0), l = normalize(vec3(-0.5, 0.65, 0.7));
      if (dot(n, v) < 0.0) n = -n;
      float d = dot(n, l) * 0.5 + 0.5;
      vec3 c = mix(vShade, vBase, smoothstep(0.15, 0.68, d));
      c = mix(c, vLight, smoothstep(0.68, 1.0, d) * 0.85);
      c += vLight * pow(1.0 - max(dot(n, v), 0.0), 3.0) * 0.2;
      c = mix(c, vec3(1.0), pow(max(dot(n, normalize(l + v)), 0.0), 24.0) * uGloss);
      gl_FragColor = vec4(c, uAlpha);
      #include <colorspace_fragment>
    }`,
});
const material = makeMaterial();
const netMaterial = makeMaterial(LOGO.veil), wingMaterial = makeMaterial(0.7);

let seed = 5;
const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const jitter = (amount) => (random() - 0.5) * 2 * amount;

// Turns a flat list of triangle corners into a coloured mesh
function facets(position, palette, look = material) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.computeVertexNormals();
  for (const tone of ['base', 'shade', 'light']) {
    const rgb = new THREE.Color(palette[tone]).toArray();
    geometry.setAttribute(tone, new THREE.Float32BufferAttribute(position.map((_, i) => rgb[i % 3]), 3));
  }
  return new THREE.Mesh(geometry, look);
}
// Joins a grid of points (rows of [x, y, z]) with flat triangles
function sheet(rows, palette, look) {
  const position = [];
  for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < rows[i].length - 1; j++) {
    const a = rows[i][j], b = rows[i][j + 1], c = rows[i + 1][j + 1], d = rows[i + 1][j];
    position.push(...((i + j) % 2 ? [a, b, c, a, c, d] : [a, b, d, b, c, d]).flat());
  }
  return facets(position, palette, look);
}
const group = (...parts) => { const g = new THREE.Group(); g.add(...parts); return g; };
const place = (part, x, y, z) => { part.position.set(x, y, z); return part; };

// Rectangular rings stacked front to back and joined with facets.
// Each entry: [width, height, z, y offset]. An entry of 0, 0 closes the shape.
function loft(rings, palette, { split = 3, bump = LOGO.rough } = {}) {
  const outline = [];
  const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  corners.forEach(([x, y], c) => {
    const [nx, ny] = corners[(c + 1) % 4];
    for (let i = 0; i < split; i++) outline.push([x + ((nx - x) * i) / split, y + ((ny - y) * i) / split, i > 0]);
  });
  return sheet(rings.map(([w, h, z, dy = 0]) => {
    const ring = outline.map(([x, y, between]) => {
      const b = between && w ? bump : 0;
      return [(x * w) / 2 + jitter(b), (y * h) / 2 + dy + jitter(b), z + jitter(b)];
    });
    return [...ring, ring[0]];
  }), palette);
}
// Round rings stacked bottom to top. Each entry: [radius, y]. A radius of 0 closes the shape.
function turn(rings, palette, { sides = 8, bump = 0, look } = {}) {
  return sheet(rings.map(([r, y]) => {
    const ring = Array.from({ length: sides }, (_, i) => {
      const a = ((i + 0.5) / sides) * Math.PI * 2, b = r ? bump : 0;
      return [Math.sin(a) * r + jitter(b), y + jitter(b), Math.cos(a) * r + jitter(b)];
    });
    return [...ring, ring[0]];
  }), palette, look);
}
// A small block with a bevelled front, facing z
function chip(w, h, d, palette, x, y, z, bevel = 0.03) {
  return place(loft([[0, 0, d], [w - bevel * 2, h - bevel * 2, d], [w, h, d - bevel], [w, h, 0]], palette, { split: 1, bump: 0 }), x, y, z);
}
// A stud facing z, six-sided unless told otherwise (more sides = rounder)
function hex(r, d, palette, x, y, z, sides = 6) {
  const part = turn([[r, 0], [r, d * 0.6], [r * 0.78, d], [0, d]], palette, { sides });
  part.rotation.x = Math.PI / 2;
  return place(part, x, y, z);
}
// A tube between two points, r0 thick at the start and r1 at the end
function limb(from, to, r0, r1, palette) {
  const a = new THREE.Vector3(...from), way = new THREE.Vector3(...to).sub(a), len = way.length();
  const part = turn([[0, 0], [r0 * 0.8, 0], [r0, len * 0.12], [(r0 + r1) / 2, len * 0.5], [r1, len * 0.88], [r1 * 0.8, len], [0, len]],
    palette, { sides: 7, bump: LOGO.rough * 0.3 });
  part.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), way.normalize());
  return place(part, ...from);
}
// A faceted ball
function ball(r, palette, x = 0, y = 0, z = 0, look) {
  return place(facets([...new THREE.IcosahedronGeometry(r, r > 0.14 ? 1 : 0).attributes.position.array], palette, look), x, y, z);
}

const { metal, trim, dark, straw, glove, honey, white, net } = LOGO;
const model = new THREE.Group();

// Legs and boots
for (const s of [-1, 1]) {
  const x = s * 0.28;
  const boot = loft([[0, 0, 0.36], [0.24, 0.1, 0.36, -0.03], [0.34, 0.2, 0.26], [0.36, 0.26, 0], [0.32, 0.24, -0.2], [0, 0, -0.2]],
    trim, { split: 2, bump: LOGO.rough * 0.4 });
  model.add(place(boot, x, -1.72, 0),
    turn([[0.14, -1.64], [0.2, -1.5], [0.19, -1.3], [0.13, -1.14], [0, -1.12]], metal, { bump: LOGO.rough * 0.4 }).translateX(x),
    ball(0.135, dark, x, -1.08, 0.01),
    hex(0.09, 0.06, trim, x, -1.08, 0.1),
    turn([[0, -1.02], [0.14, -1.0], [0.19, -0.8], [0.18, -0.56], [0, -0.5]], metal, { bump: LOGO.rough * 0.4 }).translateX(x));
}

// Hips, belt and a bendy waist
model.add(
  loft([[0, 0, 0.27], [0.62, 0.22, 0.27], [0.8, 0.3, 0.18], [0.8, 0.3, -0.18], [0.62, 0.22, -0.27], [0, 0, -0.27]], metal, { bump: LOGO.rough * 0.4 }).translateY(-0.46),
  turn([[0.4, -0.35], [0.43, -0.33], [0.43, -0.23], [0.4, -0.21], [0, -0.21]], glove, { sides: 10 }),
  hex(0.1, 0.06, honey, 0, -0.28, 0.4),
  turn([[0.27, -0.22], [0.31, -0.17], [0.26, -0.12], [0.31, -0.07], [0.26, -0.02], [0.3, 0.04]], dark, { sides: 10 }),
);

// Chest, with a comb of lit cells on the front and an air tank on the back
const chest = loft([[0, 0, 0.36], [0.62, 0.44, 0.36], [0.94, 0.68, 0.27], [1.04, 0.76, 0.08], [1.04, 0.76, -0.12], [0.9, 0.64, -0.3], [0, 0, -0.32]],
  metal, { bump: LOGO.rough * 0.8 });
model.add(place(chest, 0, 0.36, 0), chip(0.56, 0.5, 0.05, trim, 0, 0.36, 0.34));
model.add(hex(0.075, 0.05, honey, 0, 0.36, 0.38));
for (let i = 0; i < 6; i++) {
  const a = (i * Math.PI) / 3 + Math.PI / 6;
  model.add(hex(0.075, 0.04, i % 3 ? honey : dark, Math.sin(a + Math.PI / 6) * 0.15, 0.36 + Math.cos(a + Math.PI / 6) * 0.15, 0.38));
}
for (const s of [-1, 1]) model.add(
  turn([[0, -0.28], [0.12, -0.24], [0.15, -0.16], [0.15, 0.16], [0.12, 0.24], [0, 0.28]], trim, { sides: 7 }).translateX(s * 0.17).translateY(0.36).translateZ(-0.4));

// Neck and boxy head: round eyes, a pointed nose and a level mouth
model.add(turn([[0.2, 0.7], [0.15, 0.76], [0.19, 0.81], [0.15, 0.86]], dark));
const head = loft([[0, 0, 0.32], [0.42, 0.34, 0.32], [0.6, 0.5, 0.25], [0.66, 0.56, 0.05], [0.64, 0.54, -0.2], [0.44, 0.36, -0.31], [0, 0, -0.32]],
  metal, { bump: LOGO.rough * 0.5 });
model.add(place(head, 0, 1.12, 0),
  chip(0.56, 0.23, 0.07, dark, 0, 1.16, 0.29));
for (const s of [-1, 1]) model.add(
  hex(0.095, 0.05, white, s * 0.138, 1.16, 0.35, 20),     // eyes
  hex(0.045, 0.025, dark, s * 0.135, 1.16, 0.395, 16));   // pupils
const bridge = [0, 1.15, 0.35], tip = [0, 1.035, 0.56], left = [-0.05, 1.015, 0.31], right = [0.05, 1.015, 0.31];
model.add(facets([bridge, left, tip, bridge, tip, right, left, right, tip].flat(), metal));   // pointed nose
model.add(chip(0.22, 0.034, 0.035, dark, 0, 0.945, 0.305, 0.008));                            // straight mouth

// Beekeeper's hat with a net hanging to the shoulders
const hat = group(
  turn([[0, 0.02], [0.4, 0.02], [0.86, -0.06], [0.88, -0.03], [0.42, 0.08]], straw, { sides: 14, bump: LOGO.rough * 0.4 }),
  turn([[0.42, 0.06], [0.43, 0.15]], dark, { sides: 10 }),
  turn([[0.42, 0.15], [0.39, 0.3], [0.27, 0.39], [0, 0.41]], straw, { sides: 10, bump: LOGO.rough * 0.5 }),
);
model.add(place(hat, 0, 1.4, 0));
if (LOGO.veil) {
  const veil = turn([[0.8, 1.35], [0.78, 1.18], [0.74, 1.0], [0.66, 0.84], [0.56, 0.76]], net, { sides: 14, look: netMaterial });
  const threads = new THREE.LineSegments(new THREE.WireframeGeometry(veil.geometry),
    new THREE.LineBasicMaterial({ color: net.shade, transparent: true, opacity: 0.4, depthWrite: false }));
  model.add(veil, threads, turn([[0.55, 0.78], [0.59, 0.76], [0.55, 0.73], [0.5, 0.75]], straw, { sides: 14 }));
}

// Arms, relaxed at the sides, in leather gauntlets
for (const s of [-1, 1]) {
  const shoulder = [s * 0.64, 0.52, 0], elbow = [s * 0.84, 0.04, -0.03], hand = [s * 0.87, -0.4, 0.12];
  const wrist = elbow.map((e, i) => e + (hand[i] - e) * 0.42);
  model.add(ball(0.2, trim, ...shoulder), limb(shoulder, elbow, 0.12, 0.11, metal), ball(0.135, dark, ...elbow),
    limb(elbow, hand, 0.11, 0.1, metal), limb(wrist, hand, 0.165, 0.11, glove),
    limb([s * 0.87, -0.36, 0.11], [s * 0.85, -0.62, 0.18], 0.12, 0.085, glove),            // mitten
    limb([s * 0.84, -0.42, 0.16], [s * 0.77, -0.52, 0.27], 0.055, 0.045, glove));          // thumb
}

// Bees
const [lowest, highest] = VIEW.beeHeights;
const bees = Array.from({ length: LOGO.bees }, (_, i) => {
  const stripes = [[[0, -0.13], [0.045, -0.09]], [[0.045, -0.09], [0.075, -0.04]], [[0.075, -0.04], [0.08, 0.01]], [[0.08, 0.01], [0.065, 0.06]]];
  const body = group(...stripes.map((s, k) => turn(s, k % 2 ? honey : dark, { sides: 6 })), ball(0.06, dark, 0, 0.09, 0));
  body.rotation.x = Math.PI / 2;           // nose points along z
  const wings = [-1, 1].map((s) => {
    const wing = facets([0, 0, 0.02, s * 0.16, 0.02, 0.03, s * 0.13, 0.02, -0.08, 0, 0, 0.02, s * 0.13, 0.02, -0.08, s * 0.04, 0, -0.07], net, wingMaterial);
    wing.position.y = 0.06;
    return wing;
  });
  const bee = group(body, ...wings);
  bee.userData = { wings, phase: (i / LOGO.bees) * Math.PI * 2, speed: 0.55 + random() * 0.35,
    radius: 1.3 + random() * 0.35, height: lowest + ((i * 2) % LOGO.bees) / LOGO.bees * (highest - lowest) };
  scene.add(bee);
  return bee;
});

// Everything that moves apart from the turning itself
function pose(t) {
  for (const bee of bees) {
    const { wings, phase, speed, radius, height } = bee.userData, a = phase - t * speed;
    bee.position.set(Math.sin(a) * radius, height + Math.sin(t * 2.1 + phase * 3) * 0.12, Math.cos(a) * radius);
    bee.rotation.set(0, a - Math.PI / 2, Math.sin(t * 3 + phase) * 0.2);
    wings.forEach((wing, k) => { wing.rotation.z = (k ? 1 : -1) * (0.35 + Math.sin(t * 45 + phase) * 0.5); });
  }
}

model.rotation.z = -VIEW.tilt;
const robot = new THREE.Group();           // the turntable
robot.add(model);
robot.rotation.y = VIEW.facing;
scene.add(robot);

function draw() { renderer.render(scene, camera); }
pose(0.6);

new ResizeObserver(() => {
  const w = holder.clientWidth, h = holder.clientHeight;
  if (!w || !h) return;
  const { bottom, top, halfWidth } = VIEW;
  const halfH = Math.max((top - bottom) / 2, (halfWidth * h) / w), halfW = (halfH * w) / h;   // always fits the box
  const middle = (top + bottom) / 2;
  // Seen from the torso up, he rises from the bottom edge, so spare height goes above him
  const low = VIEW === VIEWS.torso ? bottom : middle - halfH;
  Object.assign(camera, { left: -halfW, right: halfW, top: low + halfH * 2, bottom: low });
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(Math.min(devicePixelRatio, 3));
  renderer.setSize(w, h, false);
  draw();
}).observe(holder);

// Moves only while on screen, and stays still for people who prefer less motion
if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
  let last = 0, time = 0.6;
  const tick = (now) => {
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    time += dt;
    robot.rotation.y += LOGO.spinSpeed * dt;
    pose(time);
    draw();
  };
  // Just touching the edge of the screen does not count as on screen
  new IntersectionObserver(([entry]) => renderer.setAnimationLoop(entry.intersectionRatio > 0 ? tick : null),
    { threshold: [0, 0.01] }).observe(holder);
}

});
