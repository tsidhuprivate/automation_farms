// Spinning low-poly book logo. Draws into the element with id "book-logo" and fills
// it, so set the size in CSS. Keep the element at a 3:4 aspect ratio.
import('https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js').then((THREE) => {

const LOGO = {
  rough: 0.05,           // how bumpy the facets are, 0 = flat covers
  spinSpeed: 1.2,        // radians per second, negative = other way
  swaySize: 0.09,        // how far the bookmark swings, 0 = still
  tilt: 0.2,             // lean, radians
  gloss: 0.35,           // how strongly facets catch the light, 0 = matte
  emblem: true,          // gold gem on the front cover
  cover:    { base: '#3f74e6', shade: '#1c3590', light: '#8db8ff' },
  pages:    { base: '#fbeecb', shade: '#c9a86c', light: '#fffaea' },
  bookmark: { base: '#f0443a', shade: '#9c1420', light: '#ff8f7a' },
  gold:     { base: '#ffc21a', shade: '#cf7a05', light: '#ffe36b' },
};

const holder = document.getElementById('book-logo');
const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
renderer.setClearColor(0x000000, 0);     // see-through background
renderer.domElement.style.cssText = 'display:block;width:100%;height:100%';
holder.append(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 20);
camera.position.set(0, 1.6, 8);
camera.lookAt(0, 0, 0);

// One flat colour per facet. The lights stay put, so facets flash as the book turns.
const material = new THREE.ShaderMaterial({
  side: THREE.DoubleSide,
  uniforms: { uGloss: { value: LOGO.gloss } },
  vertexShader: /* glsl */`
    attribute vec3 base, shade, light;
    varying vec3 vN, vView, vBase, vShade, vLight;
    void main() {
      vec4 mv = modelViewMatrix * vec4(position, 1.0);
      vN = normalMatrix * normal; vView = -mv.xyz;
      vBase = base; vShade = shade; vLight = light;
      gl_Position = projectionMatrix * mv;
    }`,
  fragmentShader: /* glsl */`
    uniform float uGloss;
    varying vec3 vN, vView, vBase, vShade, vLight;
    void main() {
      vec3 n = normalize(vN), v = normalize(vView), l = normalize(vec3(-0.5, 0.65, 0.7));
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

// A block with a bevelled, bumpy front face
function slab(w, h, t, nx, ny, bevel, puff, palette) {
  const stops = (size, n) => [-size / 2, ...Array.from({ length: n + 1 }, (_, i) =>
    -size / 2 + bevel + ((size - 2 * bevel) * i) / n), size / 2];
  const xs = stops(w, nx), ys = stops(h, ny), X = xs.length - 1, Y = ys.length - 1;
  const front = ys.map((y, j) => xs.map((x, i) => {
    if (!i || !j || i === X || j === Y) return [x, y, t / 2];
    const inner = i > 1 && j > 1 && i < X - 1 && j < Y - 1;
    return [x + (inner ? jitter(0.09) : 0), y + (inner ? jitter(0.09) : 0), t / 2 + puff + jitter(LOGO.rough * puff * 28)];
  }));
  const rim = [...front[0], ...front.slice(1).map((row) => row[X]),
    ...front[Y].slice(0, -1).reverse(), ...front.slice(0, -1).reverse().map((row) => row[0])];
  const back = ([x, y]) => [x, y, -t / 2];
  return group(sheet(front, palette), sheet([rim, rim.map(back)], palette),
    sheet([[front[0][0], front[0][X]].map(back), [front[Y][0], front[Y][X]].map(back)], palette));
}

const { cover, pages, bookmark, gold } = LOGO;
const W = 2.1, H = 2.9, PAGES = 0.62, BOARD = 0.1;
const model = new THREE.Group();

// Covers
const front = slab(W, H, BOARD, 3, 4, 0.1, 0.07, cover);
front.position.z = (PAGES + BOARD) / 2;
const back = slab(W, H, BOARD, 3, 4, 0.1, 0.07, cover);
back.position.z = -(PAGES + BOARD) / 2;
back.rotation.y = Math.PI;
model.add(front, back);

// Rounded spine with two gold bands
const arc = (y, grow = 0, bump = 0) => Array.from({ length: 6 }, (_, i) => {
  const a = -Math.PI / 2 + (Math.PI * i) / 5, edge = i === 0 || i === 5;
  return [-W / 2 - Math.cos(a) * (0.3 + grow) + (edge ? 0 : jitter(bump)), y, Math.sin(a) * (PAGES / 2 + BOARD + grow)];
});
const spineRows = [-0.5, -0.27, 0, 0.27, 0.5].map((t, i) => arc(t * H, 0, i % 4 ? LOGO.rough * 0.8 : 0));
model.add(sheet(spineRows, cover));
for (const row of [spineRows[0], spineRows[4]]) model.add(sheet([row, row.map(() => [-W / 2, row[0][1], 0])], cover));
for (const y of [-0.92, 0.92])
  model.add(sheet([arc(y - 0.12), arc(y - 0.07, 0.06), arc(y + 0.07, 0.06), arc(y + 0.12)], gold));

// Pages, in uneven layers so the edges look like paper
const LAYERS = 5;
for (let i = 0; i < LAYERS; i++) {
  const inset = i % 2 ? 0.05 : 0;
  const layer = slab(W - 0.12 - inset, H - 0.22 - inset * 2, PAGES / LAYERS, 1, 3, 0.02, 0, pages);
  layer.position.set(-0.06 - inset / 2, 0, (i - (LAYERS - 1) / 2) * (PAGES / LAYERS));
  model.add(layer);
}

// Ribbon bookmark: across the top of the pages, then out of the bottom with a notched end
const RIBBON = 0.4, RX = 0.42;
const top = slab(W / 2 + RX, RIBBON * 0.6, 0.05, 3, 1, 0.02, 0.02, bookmark);
top.rotation.x = -Math.PI / 2;
top.position.set((RX - W / 2) / 2, H / 2 - 0.085, 0);
model.add(top);
const folds = [[0.25, 0], [-0.12, 0.02], [-0.34, 0.13], [-0.58, -0.03], [-0.8, 0.09]];
const strip = (depth) => folds.map(([y, z], i) => {
  const end = i === folds.length - 1;
  return [-1, 0, 1].map((side) => [side * RIBBON / 2, y - (end && side ? 0.2 : 0), z + depth + (side ? 0 : 0.035)]);
});
const face = strip(0.03), rear = strip(-0.03);
const edge = (rows) => [...rows.map((row) => row[0]), rows.at(-1)[1], ...rows.map((row) => row[2]).reverse()];
const ribbon = group(sheet(face, bookmark), sheet(rear, bookmark), sheet([edge(face), edge(rear)], bookmark));
ribbon.position.set(RX, -H / 2 + 0.1, 0);
model.add(ribbon);

// Gold gem on the front cover
if (LOGO.emblem) {
  const ring = (w, h, z) => [0, 1, 2, 3, 4, 5, 6].map((i) => {
    const a = (i / 6) * Math.PI * 2;
    return [Math.sin(a) * w, Math.cos(a) * h, z];
  });
  const gem = sheet([ring(0.44, 0.5, 0), ring(0.4, 0.46, 0.1), ring(0.2, 0.23, 0.2), ring(0, 0, 0.21)], gold);
  gem.position.set(0, 0.15, PAGES / 2 + BOARD + 0.05);
  model.add(gem);
}

function sway(time) {
  ribbon.rotation.z = Math.sin(time * 2.4) * LOGO.swaySize;
  ribbon.rotation.x = Math.sin(time * 1.7 + 1) * LOGO.swaySize;
}
sway(0);

model.rotation.z = -LOGO.tilt;
model.position.set(0.04, 0.3, 0);
const book = new THREE.Group();            // the turntable
book.add(model);
book.rotation.y = 0.5;                     // starts with the front cover and spine showing
scene.add(book);

function draw() { renderer.render(scene, camera); }

new ResizeObserver(() => {
  const w = holder.clientWidth, h = holder.clientHeight;
  if (!w || !h) return;
  const halfH = Math.max(2.4, 1.8 * h / w), halfW = halfH * w / h;   // always fits the box
  Object.assign(camera, { left: -halfW, right: halfW, top: halfH, bottom: -halfH });
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(Math.min(devicePixelRatio, 3));
  renderer.setSize(w, h, false);
  draw();
}).observe(holder);

// Moves only while on screen, and stays still for people who prefer less motion
if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
  let last = 0, time = 0;
  const tick = (now) => {
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    time += dt;
    book.rotation.y += LOGO.spinSpeed * dt;
    sway(time);
    draw();
  };
  new IntersectionObserver(([entry]) => renderer.setAnimationLoop(entry.isIntersecting ? tick : null)).observe(holder);
}

});
