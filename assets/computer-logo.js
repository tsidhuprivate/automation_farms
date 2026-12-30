// Spinning low-poly computer logo. Draws into the element with id "computer-logo"
// and fills it, so set the size in CSS. Keep the element square.
import('https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js').then((THREE) => {

const LOGO = {
  rough: 0.03,           // how uneven the facets are, 0 = perfectly flat panels
  spinSpeed: 0.25,       // radians per second, negative = other way
  tilt: 0.07,            // lean, radians
  gloss: 0.3,            // how strongly facets catch the light, 0 = matte
  keyboard: true,        // show the keyboard
  plastic: { base: '#e2d2ad', shade: '#94794e', light: '#fbf2d8' },   // case, monitor frame and keyboard
  trim:    { base: '#bfa87c', shade: '#75593a', light: '#dfcda6' },
  screen:  { base: '#2b3b42', shade: '#10181d', light: '#5b7680' },
  dark:    { base: '#40372f', shade: '#1c1613', light: '#75685c' },
};

const holder = document.getElementById('computer-logo');
const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
renderer.setClearColor(0x000000, 0);     // see-through background
renderer.domElement.style.cssText = 'display:block;width:100%;height:100%';
holder.append(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 20);
camera.position.set(0, 2.5, 8);
camera.lookAt(0, 0, 0);

// One flat colour per facet. The lights stay put, so facets flash as the computer turns.
const material = new THREE.ShaderMaterial({
  side: THREE.DoubleSide,
  uniforms: { uGloss: { value: LOGO.gloss } },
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
    uniform float uGloss;
    varying vec3 vN, vBase, vShade, vLight;
    void main() {
      vec3 n = normalize(vN), v = vec3(0.0, 0.0, 1.0), l = normalize(vec3(-0.5, 0.65, 0.7));
      if (dot(n, v) < 0.0) n = -n;
      float d = dot(n, l) * 0.5 + 0.5;
      vec3 c = mix(vShade, vBase, smoothstep(0.15, 0.68, d));
      c = mix(c, vLight, smoothstep(0.68, 1.0, d) * 0.85);
      c += vLight * pow(1.0 - max(dot(n, v), 0.0), 3.0) * 0.2;
      c = mix(c, vec3(1.0), pow(max(dot(n, normalize(l + v)), 0.0), 24.0) * uGloss);
      gl_FragColor = vec4(c, 1.0);
      #include <colorspace_fragment>
    }`,
});

let seed = 5;
const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const jitter = (amount) => (random() - 0.5) * 2 * amount;

// Joins a grid of points (rows of [x, y, z]) with flat triangles
function sheet(rows, palette) {
  const position = [];
  for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < rows[i].length - 1; j++) {
    const a = rows[i][j], b = rows[i][j + 1], c = rows[i + 1][j + 1], d = rows[i + 1][j];
    position.push(...((i + j) % 2 ? [a, b, c, a, c, d] : [a, b, d, b, c, d]).flat());
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.computeVertexNormals();
  for (const tone of ['base', 'shade', 'light']) {
    const rgb = new THREE.Color(palette[tone]).toArray();
    geometry.setAttribute(tone, new THREE.Float32BufferAttribute(position.map((_, i) => rgb[i % 3]), 3));
  }
  return new THREE.Mesh(geometry, material);
}
const group = (...parts) => { const g = new THREE.Group(); g.add(...parts); return g; };

// Rectangular rings stacked front to back and joined with facets.
// Each entry: [width, height, z, y offset]. A last entry of 0, 0 closes the shape.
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
// A small block with a bevelled front, facing z
function chip(w, h, d, palette, x, y, z, bevel = 0.03) {
  const part = loft([[0, 0, d], [w - bevel * 2, h - bevel * 2, d], [w, h, d - bevel], [w, h, 0]], palette, { split: 1, bump: 0 });
  part.position.set(x, y, z);
  return part;
}

const { plastic, trim, screen, dark } = LOGO;
const model = new THREE.Group();

// Monitor: a deep frame around the glass, tapering toward the back
const monitor = group(
  loft([[1.56, 1.16, 0.6, 0.1], [1.7, 1.3, 0.82, 0.1]], trim, { bump: 0 }),
  loft([[1.7, 1.3, 0.82, 0.1], [2.14, 1.78, 0.82], [2.26, 1.9, 0.72], [2.26, 1.9, 0.3], [2.22, 1.86, -0.1],
    [1.74, 1.42, -0.66], [1.6, 1.26, -0.98], [1.48, 1.14, -1.04], [0.8, 0.6, -1.04], [0, 0, -1.04]], plastic, { bump: LOGO.rough * 0.8 }),
);
// Switched-off glass, bulging like an old picture tube
const glass = Array.from({ length: 6 }, (_, j) => Array.from({ length: 7 }, (_, i) => {
  const u = i / 3 - 1, v = 1 - j / 2.5, edge = Math.abs(u) > 0.99 || Math.abs(v) > 0.99;
  return [u * 0.79 + (edge ? 0 : jitter(0.05)), v * 0.59 + 0.1 + (edge ? 0 : jitter(0.05)),
    0.6 + 0.2 * (1 - u * u) * (1 - v * v) + (edge ? 0 : jitter(LOGO.rough * 0.5))];
}));
monitor.add(sheet(glass, screen));
monitor.add(chip(0.15, 0.1, 0.06, dark, 0.86, -0.75, 0.8), chip(0.3, 0.07, 0.05, trim, -0.78, -0.75, 0.8));
for (let i = 0; i < 4; i++) {              // vents on the back
  const vent = chip(0.9, 0.08, 0.05, dark, 0, 0.3 - i * 0.19, 0, 0.02);
  vent.position.z = -1.03;
  vent.rotation.y = Math.PI;
  monitor.add(vent);
}
monitor.position.y = 0.62;
model.add(monitor);

// Stand between monitor and case
const stand = loft([[0, 0, 0.16], [1.3, 1.0, 0.16], [1.5, 1.2, 0]], trim, { split: 2, bump: 0 });
stand.rotation.x = -Math.PI / 2;
stand.position.set(0, -0.46, -0.05);
model.add(stand);

// Case with two floppy drives
const box = loft([[0, 0, 0.92], [1.4, 0.3, 0.92], [2.6, 0.54, 0.92], [2.7, 0.64, 0.84], [2.7, 0.64, 0.3], [2.7, 0.64, -0.35],
  [2.7, 0.64, -0.94], [2.6, 0.54, -1.0], [1.4, 0.3, -1.0], [0, 0, -1.0]], plastic, { split: 4, bump: LOGO.rough * 0.55 });
box.position.y = -0.77;
model.add(box);
for (const x of [0.12, 0.86]) model.add(
  chip(0.68, 0.42, 0.06, trim, x, -0.77, 0.91),
  chip(0.56, 0.07, 0.03, dark, x, -0.72, 0.965, 0.01),
  chip(0.12, 0.17, 0.09, dark, x, -0.74, 0.965, 0.02));
for (let i = 0; i < 4; i++) model.add(chip(0.05, 0.34, 0.03, dark, -0.78 + i * 0.12, -0.77, 0.92, 0.01));
for (const [x, w] of [[-0.7, 0.5], [0.1, 0.5], [0.8, 0.3]]) {   // sockets on the back
  const socket = chip(w, 0.2, 0.05, dark, x, -0.77, -1.0);
  socket.rotation.y = Math.PI;
  model.add(socket);
}

// Keyboard
if (LOGO.keyboard) {
  const board = group(loft([[0, 0, 0.16], [1.2, 0.4, 0.16], [2.36, 0.8, 0.16], [2.44, 0.88, 0.1], [2.44, 0.88, -0.04], [0, 0, -0.04]],
    plastic, { split: 3, bump: LOGO.rough * 0.4 }));
  const rows = [
    [1, 1, 1, 1, 1, 1, 1, 1, 1, 1.6], [1.5, 1, 1, 1, 1, 1, 1, 1, 1, 1.1], [1.8, 1, 1, 1, 1, 1, 1, 1, 1.8], [1.4, 1.2, 5.4, 1.2, 1.4],
  ];
  rows.forEach((row, j) => {
    const unit = 2.2 / row.reduce((a, b) => a + b);
    let x = -1.1;
    row.forEach((span) => {
      const w = span * unit;
      board.add(chip(w - 0.035, 0.15, 0.12, plastic, x + w / 2, 0.28 - j * 0.187, 0.14, 0.025));
      x += w;
    });
  });
  board.rotation.x = -Math.PI / 2 + 0.16;  // lies flat, back edge raised
  board.position.set(0, -0.98, 1.52);
  const cable = chip(0.07, 0.07, 0.4, dark, 0.7, -0.99, 0.85, 0.01);
  model.add(board, cable);
}

model.rotation.z = -LOGO.tilt;
model.position.set(0, -0.12, LOGO.keyboard ? -0.4 : 0);
const computer = new THREE.Group();        // the turntable
computer.add(model);
computer.rotation.y = -0.5;                // starts at a three-quarter view
scene.add(computer);

function draw() { renderer.render(scene, camera); }

new ResizeObserver(() => {
  const w = holder.clientWidth, h = holder.clientHeight;
  if (!w || !h) return;
  const halfH = 2.1 * Math.max(1, h / w), halfW = halfH * w / h;   // always fits the box
  Object.assign(camera, { left: -halfW, right: halfW, top: halfH, bottom: -halfH });
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(Math.min(devicePixelRatio, 3));
  renderer.setSize(w, h, false);
  draw();
}).observe(holder);

// Moves only while on screen, and stays still for people who prefer less motion
if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
  let last = 0;
  const tick = (now) => {
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    computer.rotation.y += LOGO.spinSpeed * dt;
    draw();
  };
  new IntersectionObserver(([entry]) => renderer.setAnimationLoop(entry.isIntersecting ? tick : null)).observe(holder);
}

});
