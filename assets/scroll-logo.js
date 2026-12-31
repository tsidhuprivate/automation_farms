// Spinning low-poly scroll logo. Draws into the element with id "scroll-logo" and
// fills it, so set the size in CSS. Keep the element at a 3:4 aspect ratio.
import('https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js').then((THREE) => {

const LOGO = {
  rough: 0.05,           // how crinkled the parchment is, 0 = smooth
  ragged: 0.05,          // how torn the side edges are, 0 = straight
  spinSpeed: 0.5,        // radians per second, negative = other way
  tilt: 0.16,            // lean, radians
  gloss: 0.3,            // how strongly facets catch the light, 0 = matte
  paper: { base: '#f0d49a', shade: '#a8743a', light: '#fff0c8' },
  aged:  { base: '#d3a25c', shade: '#875325', light: '#efc988' },
  wood:  { base: '#8f5230', shade: '#48230f', light: '#c68a58' },
  gold:  { base: '#ffc21a', shade: '#cf7a05', light: '#ffe36b' },
};

const holder = document.getElementById('scroll-logo');
const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
renderer.setClearColor(0x000000, 0);     // see-through background
renderer.domElement.style.cssText = 'display:block;width:100%;height:100%';
holder.append(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 20);
camera.position.set(0, 1.6, 8);
camera.lookAt(0, 0, 0);

// One flat colour per facet. The lights stay put, so facets flash as the scroll turns.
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

// Rings around the x axis, joined with facets. Each entry: [radius, x, colour of the band after it]
function turned(profile, sides, bump = 0) {
  const rings = profile.map(([radius, x]) => {
    const ring = Array.from({ length: sides }, (_, i) => {
      const a = (i / sides) * Math.PI * 2, r = radius + jitter(bump);
      return [x, Math.cos(a) * r, Math.sin(a) * r];
    });
    return [...ring, ring[0]];
  });
  return group(...rings.slice(1).map((ring, i) => sheet([rings[i], ring], profile[i][2])));
}

const { paper, aged, wood, gold } = LOGO;
const W = 1.9, HALF = 1.2, ROLL = 0.3, THICK = 0.05;
const model = new THREE.Group();

// The open parchment: gently waved, crinkled, with darker ragged edges
const COLS = [-1, -0.86, -0.45, 0, 0.45, 0.86, 1], ROWS = 8;
const grid = Array.from({ length: ROWS + 1 }, (_, j) => {
  const t = j / ROWS, y = HALF - t * HALF * 2, end = j === 0 || j === ROWS;
  const tornLeft = end ? 0 : jitter(LOGO.ragged), tornRight = end ? 0 : jitter(LOGO.ragged);
  return COLS.map((c, i) => {
    const inner = i > 1 && i < COLS.length - 2;
    const torn = i < 2 ? tornLeft : i > COLS.length - 3 ? tornRight : 0;
    return [
      c * W / 2 + torn * (i === 0 || i === COLS.length - 1 ? 1.5 : 0.8) + (inner && !end ? jitter(0.08) : 0),
      y + (end ? 0 : jitter(0.05)),
      Math.sin(t * Math.PI * 2) * 0.09 + (end ? 0 : jitter(LOGO.rough)),
    ];
  });
});
const last = COLS.length - 1;
for (const depth of [THICK / 2, -THICK / 2]) {
  const side = grid.map((row) => row.map(([x, y, z]) => [x, y, z + depth]));
  model.add(sheet(side.map((row) => row.slice(1, last)), paper),
    sheet(side.map((row) => row.slice(0, 2)), aged), sheet(side.map((row) => row.slice(last - 1)), aged));
}
for (const i of [0, last])
  model.add(sheet([THICK / 2, -THICK / 2].map((d) => grid.map((row) => [row[i][0], row[i][1], row[i][2] + d])), aged));

// Rolled ends on wooden rods. The top curls backward and the bottom curls forward.
for (const end of [1, -1]) {
  const e = W / 2;
  const roll = turned([
    [0.1, -e - 0.0, aged], [0.17, -e - 0.05, paper], [0.23, -e, aged], [ROLL, -e - 0.03, aged],
    [ROLL, -e + 0.13, paper], [ROLL, -e * 0.4, paper], [ROLL, e * 0.35, paper], [ROLL, e - 0.13, aged],
    [ROLL, e + 0.03, aged], [0.23, e, paper], [0.17, e + 0.05, aged], [0.1, e, aged],
  ], 9, LOGO.rough * 0.25);
  const half = [[0.09, 0, wood], [0.09, e + 0.13, gold], [0.15, e + 0.15, gold], [0.15, e + 0.21, wood],
    [0.09, e + 0.23, wood], [0.18, e + 0.33, wood], [0.17, e + 0.44, wood], [0, e + 0.54, wood]];
  const right = turned(half, 7), left = turned(half.map(([r, x, p]) => [r, -x, p]), 7);
  const part = group(roll, right, left);
  part.position.set(0, end * (HALF + 0.02), -end * (ROLL - THICK / 2));
  part.rotation.x = 0.25 * end;
  model.add(part);
}

model.rotation.z = -LOGO.tilt;
const scroll = new THREE.Group();          // the turntable
scroll.add(model);
scroll.rotation.y = -0.45;                 // starts at a three-quarter view
scene.add(scroll);

function draw() { renderer.render(scene, camera); }

new ResizeObserver(() => {
  const w = holder.clientWidth, h = holder.clientHeight;
  if (!w || !h) return;
  const halfH = Math.max(2.2, 1.85 * h / w), halfW = halfH * w / h;   // always fits the box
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
    scroll.rotation.y += LOGO.spinSpeed * dt;
    draw();
  };
  new IntersectionObserver(([entry]) => renderer.setAnimationLoop(entry.isIntersecting ? tick : null)).observe(holder);
}

});
