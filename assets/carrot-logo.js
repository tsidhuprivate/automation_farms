// Spinning low-poly carrot logo. Draws into the element with id "carrot-logo" and
// fills it, so set the size in CSS. Keep the element at a 3:4 aspect ratio.
import('https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js').then((THREE) => {

const LOGO = {
  sides: 8,              // facets around the carrot. 5 = very blocky, 14 = rounder
  rough: 0.05,           // how uneven the facets are, 0 = perfectly regular
  spinSpeed: 1.2,        // radians per second, negative = other way
  tilt: 0.3,             // lean, radians
  gloss: 0.35,           // how strongly facets catch the light, 0 = matte
  carrot: { base: '#ff7f11', shade: '#b93205', light: '#ffb04a', crease: '#a83203' },
  leaf:   { base: '#3fb62f', shade: '#0f6326', light: '#a2ec62', crease: '#0f6326' },
};

const holder = document.getElementById('carrot-logo');
const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
renderer.setClearColor(0x000000, 0);     // see-through background
renderer.domElement.style.cssText = 'display:block;width:100%;height:100%';
holder.append(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 20);
camera.position.set(0, 1.6, 8);
camera.lookAt(0, 0, 0);

// Crease marks: a few bold tapered strokes, white on black
function creaseTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 1024;
  const g = c.getContext('2d');
  g.fillRect(0, 0, 1024, 1024);
  g.fillStyle = '#fff';
  // [around, height, length], all 0 to 1
  const marks = [
    [0.05, 0.80, 0.15], [0.17, 0.60, 0.13], [0.02, 0.42, 0.15], [0.20, 0.27, 0.18],
    [0.38, 0.75, 0.14], [0.47, 0.50, 0.15], [0.40, 0.33, 0.14], [0.60, 0.66, 0.13],
    [0.72, 0.82, 0.14], [0.70, 0.42, 0.16], [0.85, 0.58, 0.13], [0.82, 0.29, 0.18],
  ];
  for (const [u, v, len] of marks) for (const wrap of [-1, 0, 1]) {
    g.beginPath();
    const x = (u + wrap) * 1024, y = (1 - v) * 1024, half = len * 400;
    g.moveTo(x - half, y);                 // angular slivers to match the facets
    g.lineTo(x - half * 0.2, y - 13);
    g.lineTo(x + half, y);
    g.lineTo(x + half * 0.1, y + 13);
    g.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

// One flat colour per facet. The lights stay put, so facets flash as the carrot turns.
function faceted(colors, mask = null) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uBase: { value: new THREE.Color(colors.base) }, uShade: { value: new THREE.Color(colors.shade) },
      uLight: { value: new THREE.Color(colors.light) }, uCrease: { value: new THREE.Color(colors.crease) },
      uMask: { value: mask }, uGloss: { value: LOGO.gloss },
    },
    defines: { MASK: mask ? 1 : 0 },
    vertexShader: /* glsl */`
      varying vec3 vN; varying vec2 vUv; varying vec3 vView;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vN = normalMatrix * normal; vUv = uv; vView = -mv.xyz;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 uBase, uShade, uLight, uCrease; uniform sampler2D uMask; uniform float uGloss;
      varying vec3 vN; varying vec2 vUv; varying vec3 vView;
      void main() {
        vec3 n = normalize(vN), v = normalize(vView), l = normalize(vec3(-0.5, 0.65, 0.7));
        float d = dot(n, l) * 0.5 + 0.5;
        #if !MASK
          d *= mix(0.45, 1.0, smoothstep(0.05, 0.6, vUv.y));   // leaves darken where they meet
        #endif
        vec3 c = mix(uShade, uBase, smoothstep(0.15, 0.68, d));
        c = mix(c, uLight, smoothstep(0.68, 1.0, d) * 0.85);
        #if MASK
          float groove = smoothstep(0.2, 0.8, texture2D(uMask, vUv).r);
          c = mix(c, uCrease, groove * 0.85);
        #endif
        c += uLight * pow(1.0 - max(dot(n, v), 0.0), 3.0) * 0.28;
        float s = max(dot(n, normalize(l + v)), 0.0);
        c = mix(c, vec3(1.0), pow(s, 24.0) * uGloss);
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }`,
  });
}

// Stacks rings of points and joins them with flat triangles, like a cut gem.
// Each ring is turned half a step from the one below.
let seed = 11;
const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
function gem(sides, rings, place) {
  const step = (Math.PI * 2) / sides;
  const points = rings.map((ring, i) => Array.from({ length: sides }, (_, j) => {
    const lump = 1 + (random() - 0.5) * 2 * LOGO.rough;
    return place(ring, (j + (i % 2) / 2) * step, lump);
  }));
  const position = [], uv = [];
  const corner = (i, j) => {
    position.push(...points[i][j % sides]);
    uv.push((j + (i % 2) / 2) / sides, rings[i].v);
  };
  for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < sides; j++) {
    const faces = i % 2 === 0
      ? [[i, j], [i, j + 1], [i + 1, j], [i, j + 1], [i + 1, j + 1], [i + 1, j]]
      : [[i, j], [i + 1, j + 1], [i + 1, j], [i, j], [i, j + 1], [i + 1, j + 1]];
    faces.forEach(([a, b]) => corner(a, b));
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.computeVertexNormals();
  return geometry;
}

function bodyGeometry() {
  // [radius, height] from tip to crown
  const rings = [
    [0, -1.78], [0.24, -1.5], [0.44, -0.9], [0.66, -0.25], [0.84, 0.4], [0.88, 0.85], [0.6, 1.22], [0, 1.16],
  ].map(([r, y]) => ({ r, y, v: (y + 1.75) / 3.02 }));
  return gem(LOGO.sides, rings, ({ r, y }, a, lump) => [Math.sin(a) * r * lump, y, Math.cos(a) * r * lump]);
}

// A chunky pointed leaf, leaning outward by `bend`
function leafGeometry(length, width, bend) {
  const rings = [[0.3, 0], [0.62, 0.28], [1, 0.58], [0.72, 0.82], [0, 1]].map(([r, t]) => ({ r, t, v: t }));
  const geometry = gem(5, rings, ({ r, t }, a, lump) => [
    Math.sin(a) * r * width * lump,
    t * length - bend * t * t * 0.3 + Math.cos(a) * r * width * 0.25 * -bend,
    Math.cos(a) * r * width * 0.7 * lump + bend * t * t,
  ]);
  const uv = geometry.attributes.uv;       // one brightness per facet
  for (let i = 0; i < uv.count; i += 3) {
    const v = (uv.getY(i) + uv.getY(i + 1) + uv.getY(i + 2)) / 3;
    for (let k = 0; k < 3; k++) uv.setY(i + k, v);
  }
  return geometry;
}

const model = new THREE.Group();
model.add(new THREE.Mesh(bodyGeometry(), faceted(LOGO.carrot, creaseTexture())));
const leafMaterial = faceted(LOGO.leaf);
const middle = new THREE.Mesh(leafGeometry(1.6, 0.38, 0), leafMaterial);
middle.position.y = 1.12;
model.add(middle);
for (let i = 0; i < 5; i++) {
  const leaf = new THREE.Mesh(leafGeometry(1.4, 0.38, 0.95), leafMaterial);
  leaf.position.y = 1.1;
  leaf.rotation.y = (i / 5) * Math.PI * 2 + 0.3;
  model.add(leaf);
}
model.rotation.z = -LOGO.tilt;
model.position.set(-0.1, -0.42, 0);
const carrot = new THREE.Group();   // the turntable
carrot.add(model);
scene.add(carrot);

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

// Spins only while on screen, and stays still for people who prefer less motion
if (LOGO.spinSpeed && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
  let last = 0;
  const tick = (now) => {
    carrot.rotation.y += LOGO.spinSpeed * Math.min((now - last) / 1000, 0.05);
    last = now;
    draw();
  };
  new IntersectionObserver(([entry]) => renderer.setAnimationLoop(entry.isIntersecting ? tick : null)).observe(holder);
}

});
