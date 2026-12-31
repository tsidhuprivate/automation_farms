// Spinning low-poly bee logo. Draws into the element with id "bee-logo" and fills
// it, so set the size in CSS. Keep the element square. hivemind_ground.js borrows the
// model through beeReady.
const beeReady = import('https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js').then((THREE) => {

const LOGO = {
  sides: 8,              // facets around the body. 5 = very blocky, 14 = rounder
  rough: 0.04,           // how uneven the facets are, 0 = perfectly regular
  spinSpeed: 0.5,        // radians per second, negative = other way
  flapSpeed: 9,          // wing speed, 0 = still
  flapSize: 0.22,        // how far the wings swing, radians
  tilt: 0.16,            // nose up, radians
  gloss: 0.35,           // how strongly facets catch the light, 0 = matte
  yellow: { base: '#ffc21a', shade: '#cf7a05', light: '#ffe36b' },
  dark:   { base: '#3d2b2f', shade: '#1b1116', light: '#75575c' },
  wing:   { base: '#a3d4f5', shade: '#65a2d8', light: '#c9e9fc' },
  glint:  { base: '#ffffff', shade: '#dfe8f2', light: '#ffffff' },
};

const holder = document.getElementById('bee-logo');
const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
renderer.setClearColor(0x000000, 0);     // see-through background
renderer.domElement.style.cssText = 'display:block;width:100%;height:100%';
holder.append(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 20);
camera.position.set(0, 1.6, 8);
camera.lookAt(0, 0, 0);

// One flat colour per facet. The lights stay put, so facets flash as the bee turns.
const material = new THREE.ShaderMaterial({
  uniforms: { uGloss: { value: LOGO.gloss } },
  vertexShader: /* glsl */`
    attribute vec3 base, shade, light;
    varying vec3 vN, vBase, vShade, vLight;
    void main() {
      vN = normalMatrix * normal;
      vBase = base; vShade = shade; vLight = light;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }`,
  fragmentShader: /* glsl */`
    uniform float uGloss;
    varying vec3 vN, vBase, vShade, vLight;
    void main() {
      vec3 n = normalize(vN), v = vec3(0.0, 0.0, 1.0), l = normalize(vec3(-0.5, 0.65, 0.7));
      float d = dot(n, l) * 0.5 + 0.5;
      vec3 c = mix(vShade, vBase, smoothstep(0.15, 0.68, d));
      c = mix(c, vLight, smoothstep(0.68, 1.0, d) * 0.85);
      c += vLight * pow(1.0 - max(dot(n, v), 0.0), 3.0) * 0.2;
      c = mix(c, vec3(1.0), pow(max(dot(n, normalize(l + v)), 0.0), 24.0) * uGloss);
      gl_FragColor = vec4(c, 1.0);
      #include <colorspace_fragment>
    }`,
});

// Turns a list of triangles into a mesh. `paletteAt(i)` picks the colours for corner i.
function mesh(position, paletteAt) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.computeVertexNormals();
  for (const tone of ['base', 'shade', 'light']) {
    const values = [];
    for (let i = 0; i < position.length / 3; i++) values.push(...new THREE.Color(paletteAt(i)[tone]).toArray());
    geometry.setAttribute(tone, new THREE.Float32BufferAttribute(values, 3));
  }
  return new THREE.Mesh(geometry, material);
}

// Stacks rings of points and joins them with flat triangles, like a cut gem.
// Each ring is turned half a step from the last. ring.p colours the band that starts there.
let seed = 23;
const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
function gem(sides, rings, place) {
  const step = (Math.PI * 2) / sides, position = [], palettes = [];
  const points = rings.map((ring, i) => Array.from({ length: sides }, (_, j) =>
    place(ring, (j + (i % 2) / 2) * step, 1 + (random() - 0.5) * 2 * LOGO.rough)));
  for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < sides; j++) {
    const faces = i % 2 === 0
      ? [[i, j], [i, j + 1], [i + 1, j], [i, j + 1], [i + 1, j + 1], [i + 1, j]]
      : [[i, j], [i + 1, j + 1], [i + 1, j], [i, j], [i, j + 1], [i + 1, j + 1]];
    for (const [a, b] of faces) { position.push(...points[a][b % sides]); palettes.push(rings[i].p); }
  }
  return mesh(position, (i) => palettes[i]);
}
// A gem lying along the x axis, tail to nose
const lengthwise = ({ r, x }, a, lump) => [x, Math.cos(a) * r * lump, Math.sin(a) * r * lump];

function ball(radius, palette, detail = 1) {
  return mesh([...new THREE.IcosahedronGeometry(radius, detail).attributes.position.array], () => palette);
}
function rod(from, to, r0, r1, palette) {
  const a = new THREE.Vector3(...from), b = new THREE.Vector3(...to);
  const m = gem(5, [{ r: r0, t: 0, p: palette }, { r: r1, t: 1, p: palette }, { r: 0, t: 1, p: palette }],
    ({ r, t }, angle) => [Math.sin(angle) * r, t * a.distanceTo(b), Math.cos(angle) * r]);
  m.position.copy(a);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.sub(a).normalize());
  return m;
}

const { yellow, dark, wing, glint } = LOGO;
const model = new THREE.Group();

// Striped body
model.add(gem(LOGO.sides, [
  [0, -1.42, dark], [0.42, -1.2, yellow], [0.76, -0.84, dark], [0.96, -0.42, yellow],
  [0.99, 0.04, dark], [0.86, 0.44, yellow], [0.55, 0.78, yellow], [0, 0.9, yellow],
].map(([r, x, p]) => ({ r, x, p })), lengthwise));
model.add(rod([-1.3, 0, 0], [-1.78, 0, 0], 0.13, 0.005, dark));      // stinger

// Head
const head = new THREE.Group();
head.position.set(1.1, 0.12, 0);
head.add(gem(LOGO.sides, [[0, -0.6], [0.46, -0.46], [0.68, -0.05], [0.6, 0.32], [0.3, 0.56], [0, 0.6]]
  .map(([r, x]) => ({ r, x, p: yellow })), lengthwise));
for (const side of [-1, 1]) {
  const eye = ball(0.23, dark);
  eye.position.set(0.36, 0.1, side * 0.42);
  eye.scale.set(0.9, 1.25, 0.8);
  const sparkle = ball(0.07, glint, 0);
  sparkle.position.set(0.41, 0.21, side * 0.56);
  head.add(eye, sparkle);
  const elbow = [0.3, 0.86, side * 0.3], tip = [0.62, 1.02, side * 0.42];
  head.add(rod([0.14, 0.45, side * 0.2], elbow, 0.05, 0.045, dark), rod(elbow, tip, 0.045, 0.04, dark));
  const bobble = ball(0.115, dark, 0);
  bobble.position.set(...tip);
  const joint = ball(0.055, dark, 0);
  joint.position.set(...elbow);
  head.add(bobble, joint);
}
model.add(head);

// Wings: a big and a small one on each side
for (const side of [-1, 1]) for (const [length, width, x, back, spread] of [[1.55, 0.52, 0.2, 0.3, 0.62], [1.1, 0.4, -0.12, 0.8, 0.85]]) {
  const blade = gem(6, [[0.22, 0], [0.7, 0.3], [1, 0.62], [0.72, 0.9], [0, 1]].map(([r, t]) => ({ r, t, p: wing })),
    ({ r, t }, a, lump) => [Math.sin(a) * r * width * lump, t * length, Math.cos(a) * r * 0.1]);
  blade.rotation.z = back;                 // sweep toward the tail
  const hinge = new THREE.Group();
  hinge.position.set(x, 0.78, side * 0.18);
  hinge.add(blade);
  model.add(hinge);
  hinge.userData = { side, spread };
}
// Swings the wings of this model or a copy of it, by an angle in radians
function flap(bee, swing) {
  for (const { rotation, userData: { side, spread } } of bee.children) if (side) rotation.x = side * (spread + swing);
}
flap(model, 0);

model.rotation.z = LOGO.tilt;
model.position.set(0.02, -0.42, 0);
const bee = new THREE.Group();             // the turntable
bee.add(model);
bee.rotation.y = -0.55;                    // starts at a three-quarter view
scene.add(bee);

function draw() { renderer.render(scene, camera); }

new ResizeObserver(() => {
  const w = holder.clientWidth, h = holder.clientHeight;
  if (!w || !h) return;
  const halfH = 2.0 * Math.max(1, h / w), halfW = halfH * w / h;   // always fits the box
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
    bee.rotation.y += LOGO.spinSpeed * dt;
    flap(model, Math.sin(time * LOGO.flapSpeed) * LOGO.flapSize);
    draw();
  };
  new IntersectionObserver(([entry]) => renderer.setAnimationLoop(entry.isIntersecting ? tick : null)).observe(holder);
}

return { model, flap };
});
