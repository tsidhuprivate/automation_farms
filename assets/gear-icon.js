// Still low-poly gear icon. Draws into the element with id "gear-icon"
// and fills it, so set the size in CSS. Keep the element square.
import('https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js').then((THREE) => {

const LOGO = {
  teeth: 8,
  rough: 0.03,           // how uneven the facets are, 0 = perfectly flat
  turn: -0.5,            // angle to the side, radians. 0 = facing straight on
  tip: 0.28,             // angle downward, radians
  gloss: 0.3,            // how strongly facets catch the light, 0 = matte
  metal: { base: '#7d899a', shade: '#2c323e', light: '#dbe3ec' },
};

const holder = document.getElementById('gear-icon');
const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
renderer.setClearColor(0x000000, 0);     // see-through background
renderer.domElement.style.cssText = 'display:block;width:100%;height:100%';
holder.append(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 20);
camera.position.set(0, 0, 8);
camera.lookAt(0, 0, 0);

// One flat colour per facet. Lit the same way as the logos.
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

// Outline of the teeth: four points each (root, tip, tip, root)
const TEETH = LOGO.teeth, STEP = (Math.PI * 2) / TEETH;
const ROOT = 1.17, TIP = 1.6;
const outline = (shrink) => Array.from({ length: TEETH * 4 }, (_, i) => {
  const tooth = Math.floor(i / 4), part = i % 4, high = part === 1 || part === 2;
  const a = (tooth + [-0.29, -0.17, 0.17, 0.29][part]) * STEP;
  return [a, (high ? TIP : ROOT) - shrink];
});
// Plain rings inside use half as many points, for bigger facets
const circle = (radius) => Array.from({ length: TEETH * 4 }, (_, i) =>
  [(Math.floor(i / 4) + (i % 4 < 2 ? -0.25 : 0.25)) * STEP, radius]);

// From the hole, over the front, around the teeth and across the back. [ring, z, unevenness]
const half = [
  [circle(0.4), 0.3, 0], [circle(0.47), 0.38, 0.4], [circle(0.66), 0.38, 0.7], [circle(0.76), 0.2, 0.7],
  [circle(0.96), 0.2, 0.7], [circle(1.04), 0.31, 0.7], [outline(0.08), 0.31, 0.7], [outline(0), 0.22, 0],
];
const profile = [...half, ...half.map(([ring, z, bump]) => [ring, -z, bump]).reverse(), half[0]];
let rings = profile.map(([ring, z, bump]) => {
  let offset = 0;
  const inner = ring[0][0] === ring[1][0];
  const points = ring.map(([a, radius], i) => {
    if (!inner || i % 2 === 0) offset = jitter(LOGO.rough * bump);   // paired points must stay together
    return [Math.sin(a) * radius, Math.cos(a) * radius, z + offset];
  });
  return [...points, points[0]];
});
rings[rings.length - 1] = rings[0];        // close the inside of the hole
const gear = sheet(rings, LOGO.metal);
gear.rotation.set(LOGO.tip, LOGO.turn, 0);
scene.add(gear);

function draw() { renderer.render(scene, camera); }

new ResizeObserver(() => {
  const w = holder.clientWidth, h = holder.clientHeight;
  if (!w || !h) return;
  const halfH = 1.75 * Math.max(1, h / w), halfW = halfH * w / h;   // always fits the box
  Object.assign(camera, { left: -halfW, right: halfW, top: halfH, bottom: -halfH });
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(Math.min(devicePixelRatio, 3));
  renderer.setSize(w, h, false);
  draw();
}).observe(holder);

});
