// Low-poly strip of dirt for the bottom of a page. Draws into the element with id
// "ground" and fills it, so set the size in CSS.
import('https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js').then((THREE) => {

const GROUND = {
  facet: 0.55,           // facet size. Bigger = chunkier
  bumps: 0.2,            // how lumpy the surface is, 0 = flat
  pebbles: 0.5,          // how many stones, 0 = none, 1 = lots
  gloss: 0.35,           // how strongly facets catch the light, 0 = matte
  seed: 4,               // change for a different patch of dirt
  top:    { base: '#a0673a', shade: '#5a331b', light: '#cf9660' },
  middle: { base: '#8a5430', shade: '#4a2915', light: '#b57a49' },
  deep:   { base: '#6c3f24', shade: '#371d10', light: '#935c37' },
  stone:  { base: '#b39a80', shade: '#685444', light: '#dccab4' },
};

const holder = document.getElementById('ground');
const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
renderer.setClearColor(0x000000, 0);     // see-through above the dirt
renderer.domElement.style.cssText = 'display:block;width:100%;height:100%';
holder.append(renderer.domElement);

const scene = new THREE.Scene();
const VIEW_TOP = 1.2, VIEW_BOTTOM = -1.75;
const camera = new THREE.OrthographicCamera(-1, 1, VIEW_TOP, VIEW_BOTTOM, 0.1, 40);
camera.position.set(0, 7.5, 18.5);       // looking slightly down on the surface
camera.lookAt(0, 0, 0);

// One flat colour per facet, lit the same way as the logos
const material = new THREE.ShaderMaterial({
  side: THREE.DoubleSide,
  uniforms: { uGloss: { value: GROUND.gloss } },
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
      if (n.z < 0.0) n = -n;
      float d = dot(n, l) * 0.5 + 0.5;
      vec3 c = mix(vShade, vBase, smoothstep(0.35, 0.85, d));
      c = mix(c, vLight, smoothstep(0.82, 1.0, d) * 0.85);
      c = mix(c, vLight * 1.25, pow(max(dot(n, normalize(l + v)), 0.0), 24.0) * uGloss);
      gl_FragColor = vec4(c, 1.0);
      #include <colorspace_fragment>
    }`,
});

// Random numbers tied to a position, so resizing the window never reshuffles the dirt
function random(i, j, k = 0) {
  let h = Math.imul(i + 1000, 374761393) ^ Math.imul(j + 77, 668265263) ^ Math.imul(k + GROUND.seed * 31 + 1, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1103515245);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
const spread = (i, j, k) => (random(i, j, k) - 0.5) * 2;

const colors = Object.fromEntries(['top', 'middle', 'deep', 'stone'].map((name) => [name,
  Object.fromEntries(['base', 'shade', 'light'].map((t) => [t, new THREE.Color(GROUND[name][t]).toArray()]))]));

// Rows from the far edge, over the surface, then down the cut front. [z, y, colour below this row]
const ROWS = [
  [-1.75, -0.5, 'top'], [-1.5, 0.12, 'top'], [-0.95, 0.06, 'top'], [-0.4, 0, 'top'], [0.15, 0, 'top'], [0.65, -0.03, 'top'],
  [0.95, -0.2, 'middle'], [1.08, -0.62, 'middle'], [1.0, -1.05, 'deep'], [1.1, -1.75, 'deep'], [1.0, -2.3, 'deep'], [1.0, -2.9, 'deep'],
];
function point(i, r) {
  const [z, y] = ROWS[r], x = (i + (r % 2) / 2) * GROUND.facet;
  const surface = r > 0 && r < 7;
  const roll = surface ? Math.sin(x * 0.55 + GROUND.seed) * 0.55 + Math.sin(x * 1.27 + z + GROUND.seed * 2) * 0.4 : 0;
  return [
    x + spread(i, r, 1) * GROUND.facet * 0.26,
    y + (roll * 0.75 + spread(i, r, 2) * (surface ? 0.7 : 0.5)) * GROUND.bumps,
    z + spread(i, r, 3) * (surface ? 0.14 : 0.13),
  ];
}

let ground = null, builtTo = 0;
function build(halfWidth) {
  const N = Math.ceil(halfWidth / GROUND.facet) + 2;
  const position = [], tones = { base: [], shade: [], light: [] };
  const triangle = (a, b, c, color) => {
    position.push(...a, ...b, ...c);
    for (const t in tones) for (let k = 0; k < 3; k++) tones[t].push(...colors[color][t]);
  };
  for (let r = 0; r < ROWS.length - 1; r++) for (let i = -N; i < N; i++) {
    const a = point(i, r), b = point(i + 1, r), c = point(i + 1, r + 1), d = point(i, r + 1);
    // Ragged borders between the soil layers
    const color = (k) => (r > 5 && r < 9 && random(i, r, k) < 0.3 ? ROWS[r + 1][2] : ROWS[r][2]);
    if (r % 2 === 0) { triangle(a, b, d, color(4)); triangle(b, c, d, color(5)); }
    else { triangle(a, c, d, color(4)); triangle(a, b, c, color(5)); }
  }
  // Pebbles, half buried on the surface and in the front
  const ball = new THREE.IcosahedronGeometry(1, 0).attributes.position;
  for (let i = -N; i < N; i++) for (const r of [2, 3, 4, 5, 7, 8, 9]) {
    if (random(i, r, 6) > GROUND.pebbles * 0.13) continue;
    const [x, y, z] = point(i, r), size = 0.07 + random(i, r, 7) ** 2 * 0.13, turn = random(i, r, 8) * 6;
    const corners = Array.from({ length: ball.count }, (_, k) => {
      const v = new THREE.Vector3().fromBufferAttribute(ball, k).applyEuler(new THREE.Euler(turn, turn * 2, 0));
      return [x + v.x * size * 1.3, y + v.y * size * 0.85, z + v.z * size];
    });
    for (let k = 0; k < corners.length; k += 3) triangle(corners[k], corners[k + 1], corners[k + 2], 'stone');
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  for (const t in tones) geometry.setAttribute(t, new THREE.Float32BufferAttribute(tones[t], 3));
  geometry.computeVertexNormals();
  if (ground) { scene.remove(ground); ground.geometry.dispose(); }
  ground = new THREE.Mesh(geometry, material);
  ground.frustumCulled = false;
  scene.add(ground);
  builtTo = halfWidth;
}

// Nothing moves, so it only redraws when the page changes size
new ResizeObserver(() => {
  const w = holder.clientWidth, h = holder.clientHeight;
  if (!w || !h) return;
  const halfW = ((VIEW_TOP - VIEW_BOTTOM) / 2) * (w / h);
  if (halfW > builtTo) build(halfW * 1.15);
  camera.left = -halfW; camera.right = halfW;
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setSize(w, h, false);
  renderer.render(scene, camera);
}).observe(holder);

});
