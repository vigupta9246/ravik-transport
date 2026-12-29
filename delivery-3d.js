import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

/* ============================================================
   RAVIK — Real-Time 3D End-to-End Delivery Film
   Render Format Pipeline:
     1. Detailed Geometry   (Articulated truck + 2 hubs + highway)
     2. PBR Textures        (Procedural canvas albedo/rough/bump/metal)
     3. Planar Reflections  (Real-time Reflector beneath wet asphalt)
     4. Emissive Bloom      (EffectComposer + UnrealBloomPass + OutputPass)
     5. Volumetric Fog      (FogExp2 + GLSL Fresnel light-shaft cones + mist)
   ============================================================ */

const FILM_DURATION = 32.0; // seconds

const CHAPTERS = [
  {
    start: 0.0, end: 5.5,
    kicker: '01 / PICKUP DOCK · GHITORNI, NEW DELHI',
    title: 'BAY SHUTTER<br/>OPENING.',
    desc: 'RAVIK closed-body container docked flush at Ghitorni warehouse hub. Rolling shutter lifts as twin rear steel doors swing open for weather-safe loading.',
    status: 'DOCKED',
    statusClass: 'is-live'
  },
  {
    start: 5.5, end: 11.5,
    kicker: '02 / LOAD &amp; WRAP · WOODENSTREET STANDARD',
    title: 'CARGO SECURED<br/>INSIDE BOX.',
    desc: 'Six wrapped wooden furniture crates roll across the steel dock leveler plate and lock neatly inside the 100% closed-body container.',
    status: 'LOADING',
    statusClass: 'is-live'
  },
  {
    start: 11.5, end: 15.0,
    kicker: '03 / DOOR SEAL &amp; CHECK · ZERO OPEN-BODY RISK',
    title: 'DOORS SEALED.<br/>READY TO ROLL.',
    desc: 'Ramp retracts, rear locking bars latch tight, hazard &amp; brake LEDs check out, amber roof beacon pulses, and LED headlamps light the mist.',
    status: 'SEALED ✓',
    statusClass: 'is-ok'
  },
  {
    start: 15.0, end: 22.5,
    kicker: '04 / NCR TRANSIT · MG ROAD &amp; NH-48 CORRIDOR',
    title: 'CRUISING<br/>DELHI NCR.',
    desc: 'Direct owner-monitored run from Ghitorni to Gurugram / IMT Manesar across rain-slicked NH-48 with volumetric highway illumination.',
    status: 'IN TRANSIT',
    statusClass: 'is-live'
  },
  {
    start: 22.5, end: 28.0,
    kicker: '05 / ARRIVAL &amp; UNLOAD · IMT MANESAR HUB',
    title: 'PRECISION<br/>UNLOADING.',
    desc: 'Container brakes beneath the illuminated Gurugram / Manesar receiving canopy. Rear doors open and all six crates transfer to bay staging.',
    status: 'UNLOADING',
    statusClass: 'is-live'
  },
  {
    start: 28.0, end: 32.0,
    kicker: '06 / POD CONFIRMED · END-TO-END COMPLETE',
    title: 'DELIVERED.<br/>ZERO DAMAGE.',
    desc: 'Proof of Delivery confirmed with bay status green. On-time closed-body dispatch backed directly by Vicky Kumar Sah.',
    status: 'DELIVERED ✓',
    statusClass: 'is-ok'
  }
];

/* ---------- Easing Helpers ---------- */
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const smooth = (t) => { const c = clamp01(t); return c * c * (3 - 2 * c); };
const smoother = (t) => { const c = clamp01(t); return c * c * c * (c * (c * 6 - 15) + 10); };
const lerp = (a, b, t) => a + (b - a) * t;
const rangeT = (t, a, b) => clamp01((t - a) / (b - a));

/* ---------- UI References ---------- */
const canvas = document.getElementById('scene-canvas');
const loaderEl = document.getElementById('loader');
const loaderBar = document.getElementById('loader-bar');
const fallbackErr = document.getElementById('fallback-error');
const storyCard = document.getElementById('story-card');
const storyKicker = document.getElementById('story-kicker');
const storyTitle = document.getElementById('story-title');
const storyDesc = document.getElementById('story-desc');
const telCargo = document.getElementById('tel-cargo');
const telSpeed = document.getElementById('tel-speed');
const telStatus = document.getElementById('tel-status');
const ctrlTime = document.getElementById('ctrl-time');
const ctrlHint = document.getElementById('ctrl-hint');
const btnPlay = document.getElementById('btn-play');
const btnReplay = document.getElementById('btn-replay');
const btnCamCinema = document.getElementById('btn-cam-cinema');
const btnCamOrbit = document.getElementById('btn-cam-orbit');
const btnFxToggle = document.getElementById('btn-fx-toggle');
const btnFxClose = document.getElementById('btn-fx-close');
const fxPanel = document.getElementById('fx-panel');
const btnRecord = document.getElementById('btn-record');
const toastEl = document.getElementById('toast');
const chapBtns = [...document.querySelectorAll('.chap-btn')];
const chapFills = chapBtns.map((b) => b.querySelector('.chap-fill'));
const fxButtons = [...document.querySelectorAll('.fx-item')];

function showToast(msg, ms = 3200) {
  toastEl.textContent = msg;
  toastEl.classList.add('is-show');
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => toastEl.classList.remove('is-show'), ms);
}

/* ---------- State ---------- */
const fxState = {
  geometry: true,
  pbr: true,
  reflections: true,
  bloom: true,
  fog: true
};

let playing = true;
let filmTime = 0;
let camMode = 'cinema'; // 'cinema' | 'orbit'
let activeChapterIdx = -1;
let recorder = null;
let recChunks = [];
let isRecording = false;
let recStopTimer = null;

/* ---------- Procedural PBR Texture Factories ---------- */
function seededRandom(seed) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function createAsphaltPBR() {
  const rand = seededRandom(4021);
  const size = 512;

  const colC = makeCanvas(size, size);
  const col = colC.getContext('2d');
  col.fillStyle = '#1c2028';
  col.fillRect(0, 0, size, size);

  const roughC = makeCanvas(size, size);
  const rough = roughC.getContext('2d');
  rough.fillStyle = '#b4b4b4';
  rough.fillRect(0, 0, size, size);

  const bumpC = makeCanvas(size, size);
  const bump = bumpC.getContext('2d');
  bump.fillStyle = '#808080';
  bump.fillRect(0, 0, size, size);

  // Alpha puddle map (low alpha = clear glossy reflection through asphalt overlay)
  const alphaC = makeCanvas(size, size);
  const alp = alphaC.getContext('2d');
  alp.fillStyle = '#e8e8e8';
  alp.fillRect(0, 0, size, size);

  // Aggregate speckles
  for (let i = 0; i < 16000; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const v = 22 + Math.floor(rand() * 34);
    col.fillStyle = `rgb(${v},${v + 2},${v + 6})`;
    col.fillRect(x, y, 2, 2);

    const b = 95 + Math.floor(rand() * 75);
    bump.fillStyle = `rgb(${b},${b},${b})`;
    bump.fillRect(x, y, 2, 2);
  }

  // Glossy rain puddles
  for (let i = 0; i < 18; i++) {
    const px = rand() * size;
    const py = rand() * size;
    const rx = 38 + rand() * 88;
    const ry = 22 + rand() * 54;

    const rg = rough.createRadialGradient(px, py, 6, px, py, rx);
    rg.addColorStop(0, '#101010');
    rg.addColorStop(0.6, '#2e2e2e');
    rg.addColorStop(1, 'rgba(180,180,180,0)');
    rough.save();
    rough.translate(px, py);
    rough.scale(1, ry / rx);
    rough.fillStyle = rg;
    rough.beginPath();
    rough.arc(0, 0, rx, 0, Math.PI * 2);
    rough.fill();
    rough.restore();

    const ag = alp.createRadialGradient(px, py, 4, px, py, rx);
    ag.addColorStop(0, '#444444');
    ag.addColorStop(0.65, '#8e8e8e');
    ag.addColorStop(1, 'rgba(232,232,232,0)');
    alp.save();
    alp.translate(px, py);
    alp.scale(1, ry / rx);
    alp.fillStyle = ag;
    alp.beginPath();
    alp.arc(0, 0, rx, 0, Math.PI * 2);
    alp.fill();
    alp.restore();
  }

  const wrap = (cv, repeatX, repeatY, isColor = false) => {
    const t = new THREE.CanvasTexture(cv);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repeatX, repeatY);
    if (isColor) t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  };

  return {
    map: wrap(colC, 12, 3, true),
    roughnessMap: wrap(roughC, 12, 3),
    bumpMap: wrap(bumpC, 12, 3),
    alphaMap: wrap(alphaC, 12, 3)
  };
}

function createCorrugatedPBR(baseHex, ribCount = 32, dark = false) {
  const w = 512, h = 512;
  const colC = makeCanvas(w, h);
  const col = colC.getContext('2d');
  col.fillStyle = baseHex;
  col.fillRect(0, 0, w, h);

  const bumpC = makeCanvas(w, h);
  const bump = bumpC.getContext('2d');

  const roughC = makeCanvas(w, h);
  const rough = roughC.getContext('2d');

  const step = w / ribCount;
  for (let i = 0; i < ribCount; i++) {
    const x = i * step;
    const g = bump.createLinearGradient(x, 0, x + step, 0);
    g.addColorStop(0, '#383838');
    g.addColorStop(0.28, '#e8e8e8');
    g.addColorStop(0.72, '#e8e8e8');
    g.addColorStop(1, '#383838');
    bump.fillStyle = g;
    bump.fillRect(x, 0, step, h);

    col.fillStyle = dark ? 'rgba(0,0,0,0.16)' : 'rgba(0,0,0,0.05)';
    col.fillRect(x, 0, step * 0.22, h);
    col.fillStyle = dark ? 'rgba(255,255,255,0.05)' : 'rgba(255,255,255,0.08)';
    col.fillRect(x + step * 0.26, 0, step * 0.16, h);

    rough.fillStyle = dark ? '#7e7e7e' : '#585858';
    rough.fillRect(x, 0, step, h);
    rough.fillStyle = dark ? '#9a9a9a' : '#747474';
    rough.fillRect(x, 0, step * 0.22, h);
  }

  const map = new THREE.CanvasTexture(colC);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = 8;

  const bumpMap = new THREE.CanvasTexture(bumpC);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  const roughnessMap = new THREE.CanvasTexture(roughC);
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;

  return { map, bumpMap, roughnessMap };
}

function createRavikBoxLivery(isRear = false) {
  const w = isRear ? 512 : 1024;
  const h = 512;
  const c = makeCanvas(w, h);
  const ctx = c.getContext('2d');

  // Clean pearl white industrial panel
  ctx.fillStyle = '#EAECEF';
  ctx.fillRect(0, 0, w, h);

  // Subtle vertical corrugated shading
  const ribs = isRear ? 18 : 34;
  const step = w / ribs;
  for (let i = 0; i < ribs; i++) {
    ctx.fillStyle = 'rgba(0,0,0,0.04)';
    ctx.fillRect(i * step, 0, step * 0.22, h);
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.fillRect(i * step + step * 0.22, 0, step * 0.16, h);
  }

  // Bottom vermilion & obsidian speed stripe
  ctx.fillStyle = '#FF4D15';
  ctx.fillRect(0, h - 82, w, 34);
  ctx.fillStyle = '#0D0F13';
  ctx.fillRect(0, h - 48, w, 18);

  if (!isRear) {
    // Double slash vermilion emblem
    ctx.fillStyle = '#FF4D15';
    ctx.beginPath();
    ctx.moveTo(118, 290); ctx.lineTo(156, 290); ctx.lineTo(202, 148); ctx.lineTo(164, 148);
    ctx.closePath(); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(176, 290); ctx.lineTo(214, 290); ctx.lineTo(260, 148); ctx.lineTo(222, 148);
    ctx.closePath(); ctx.fill();

    // Brand Wordmark
    ctx.fillStyle = '#0D0F13';
    ctx.font = '900 148px "Barlow Condensed", Impact, sans-serif';
    ctx.fillText('RAVIK', 284, 248);

    // Subtitle & phone
    ctx.fillStyle = '#1E232B';
    ctx.font = '700 32px "Space Mono", monospace';
    ctx.fillText('DELHI NCR LOGISTICS', 288, 296);

    ctx.fillStyle = '#FF4D15';
    ctx.font = '700 30px "Space Mono", monospace';
    ctx.fillText('+91 88826 58843', 288, 338);

    ctx.fillStyle = '#4B5563';
    ctx.font = '700 19px "Space Mono", monospace';
    ctx.fillText('100% CLOSED BODY · GHITORNI, NEW DELHI', 118, h - 98);
  } else {
    ctx.fillStyle = '#0D0F13';
    ctx.font = '900 84px "Barlow Condensed", Impact, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('RAVIK', w / 2, 195);
    ctx.fillStyle = '#FF4D15';
    ctx.font = '700 22px "Space Mono", monospace';
    ctx.fillText('100% CLOSED BODY', w / 2, 236);
    ctx.fillStyle = '#111827';
    ctx.font = '700 26px "Space Mono", monospace';
    ctx.fillText('+91 88826 58843', w / 2, 286);
    ctx.fillStyle = '#4B5563';
    ctx.font = '700 18px "Space Mono", monospace';
    ctx.fillText('DELHI · GURUGRAM · MANESAR', w / 2, 326);

    // Yellow/red chevron safety strip
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, h - 18, w, 18);
    ctx.clip();
    for (let x = -20; x < w + 40; x += 40) {
      ctx.fillStyle = '#F59E0B';
      ctx.fillRect(x, h - 18, 20, 18);
      ctx.fillStyle = '#B91C1C';
      ctx.fillRect(x + 20, h - 18, 20, 18);
    }
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function createWoodCratePBR() {
  const rand = seededRandom(8843);
  const w = 256, h = 256;
  const colC = makeCanvas(w, h);
  const col = colC.getContext('2d');
  col.fillStyle = '#b4834c';
  col.fillRect(0, 0, w, h);

  const bumpC = makeCanvas(w, h);
  const bump = bumpC.getContext('2d');
  bump.fillStyle = '#808080';
  bump.fillRect(0, 0, w, h);

  // Horizontal wood grain
  for (let i = 0; i < 160; i++) {
    const y = rand() * h;
    const tone = Math.floor(rand() * 28) - 14;
    col.fillStyle = `rgb(${176 + tone},${124 + tone},${70 + Math.floor(tone * 0.6)})`;
    col.fillRect(0, y, w, 1 + rand() * 3);
    const b = 110 + tone * 2;
    bump.fillStyle = `rgb(${b},${b},${b})`;
    bump.fillRect(0, y, w, 2);
  }

  // Plank seams & crate border
  col.strokeStyle = '#6f4a24';
  col.lineWidth = 4;
  for (let y = 64; y < h; y += 64) {
    col.beginPath(); col.moveTo(0, y); col.lineTo(w, y); col.stroke();
    bump.strokeStyle = '#202020'; bump.lineWidth = 4;
    bump.beginPath(); bump.moveTo(0, y); bump.lineTo(w, y); bump.stroke();
  }

  // Diagonal bracing & shipping tape label
  col.fillStyle = 'rgba(244, 242, 237, 0.24)'; // stretch wrap sheen band
  col.fillRect(0, 88, w, 78);
  col.fillStyle = '#F4F2ED';
  col.fillRect(16, 102, 106, 48);
  col.fillStyle = '#0D0F13';
  col.font = 'bold 13px "Space Mono", monospace';
  col.fillText('FRAGILE', 26, 122);
  col.fillStyle = '#FF4D15';
  col.font = 'bold 11px "Space Mono", monospace';
  col.fillText('RAVIK CARE', 26, 140);

  const map = new THREE.CanvasTexture(colC);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  const bumpMap = new THREE.CanvasTexture(bumpC);
  return { map, bumpMap };
}

function createSignTexture(title, subtitle, accent = '#FF4D15', w = 1024, h = 256) {
  const c = makeCanvas(w, h);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#0B0E14';
  ctx.fillRect(0, 0, w, h);

  ctx.fillStyle = accent;
  ctx.fillRect(0, 0, w, 14);
  ctx.fillRect(0, h - 10, w, 10);

  ctx.textAlign = 'center';
  const maxW = w - 96;

  // Auto-fit title font size
  let titleSize = Math.floor(h * 0.38);
  ctx.font = `900 ${titleSize}px "Barlow Condensed", Impact, sans-serif`;
  while (ctx.measureText(title).width > maxW && titleSize > 28) {
    titleSize -= 2;
    ctx.font = `900 ${titleSize}px "Barlow Condensed", Impact, sans-serif`;
  }
  ctx.fillStyle = '#F4F2ED';
  ctx.fillText(title, w / 2, h * 0.56);

  // Auto-fit subtitle font size
  let subSize = Math.floor(h * 0.13);
  ctx.font = `700 ${subSize}px "Space Mono", monospace`;
  while (ctx.measureText(subtitle).width > maxW && subSize > 14) {
    subSize -= 1;
    ctx.font = `700 ${subSize}px "Space Mono", monospace`;
  }
  ctx.fillStyle = accent;
  ctx.fillText(subtitle, w / 2, h * 0.80);

  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

function createTireTreadPBR() {
  const c = makeCanvas(256, 256);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#181a1f';
  ctx.fillRect(0, 0, 256, 256);
  ctx.fillStyle = '#2d3138';
  for (let y = 0; y < 256; y += 24) {
    ctx.fillRect(10, y, 68, 12);
    ctx.fillRect(92, y + 10, 72, 12);
    ctx.fillRect(178, y, 68, 12);
  }
  const bump = new THREE.CanvasTexture(c);
  bump.wrapS = bump.wrapT = THREE.RepeatWrapping;
  bump.repeat.set(3, 1);
  return bump;
}

/* ---------- Custom GLSL Volumetric Light Shaft Material ---------- */
function createVolumetricConeMaterial(colorHex, intensity = 0.24) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uColor: { value: new THREE.Color(colorHex) },
      uIntensity: { value: intensity },
      uTime: { value: 0 }
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewPos;
      void main() {
        vUv = uv;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vViewPos = -mvPos.xyz;
        vNormalView = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uIntensity;
      uniform float uTime;
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewPos;
      void main() {
        vec3 viewDir = normalize(vViewPos);
        // Soft Fresnel edge fade so cone never looks like a hard geometric shell
        float fresnel = pow(abs(dot(vNormalView, viewDir)), 1.65);
        // vUv.y = 1 near emitter apex, 0 near far spread end
        float axial = smoothstep(0.0, 0.72, vUv.y) * smoothstep(1.0, 0.86, vUv.y);
        float mist = 0.86 + 0.14 * sin(vUv.y * 18.0 - uTime * 2.1 + vUv.x * 6.283);
        float alpha = fresnel * axial * mist * uIntensity;
        gl_FragColor = vec4(uColor * alpha, alpha);
      }
    `
  });
}

/* ---------- Bootstrap WebGL Scene ---------- */
function initScene() {
  const width = window.innerWidth;
  const height = window.innerHeight;

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: true
    });
  } catch (err) {
    loaderBar.style.display = 'none';
    fallbackErr.classList.add('is-visible');
    console.error('WebGL init failed:', err);
    return;
  }

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(width, height);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#090E18');
  const fogExp = new THREE.FogExp2('#0B121F', 0.0155);
  scene.fog = fogExp;

  const camera = new THREE.PerspectiveCamera(42, width / height, 0.15, 220);
  camera.position.set(-22, 4.4, 12.5);

  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.dampingFactor = 0.06;
  controls.maxPolarAngle = Math.PI * 0.488;
  controls.minDistance = 4.5;
  controls.maxDistance = 68;
  controls.target.set(-30, 1.8, 0);
  controls.enabled = false;

  /* ---------- Post-Processing: EffectComposer + UnrealBloomPass ---------- */
  const composer = new EffectComposer(renderer);
  const renderPass = new RenderPass(scene, camera);
  composer.addPass(renderPass);

  const bloomPass = new UnrealBloomPass(
    new THREE.Vector2(width, height),
    0.34,  // crisp cinema bloom without washing out signage
    0.50,  // radius
    0.92   // threshold — only true emissives bloom
  );
  composer.addPass(bloomPass);

  const outputPass = new OutputPass();
  composer.addPass(outputPass);

  /* ---------- Textures & PBR Tracking ---------- */
  const asphaltPBR = createAsphaltPBR();
  const darkCladPBR = createCorrugatedPBR('#1b212b', 36, true);
  const boxSideTex = createRavikBoxLivery(false);
  const boxRearTex = createRavikBoxLivery(true);
  const cratePBR = createWoodCratePBR();
  const boxRibBump = createCorrugatedPBR('#EAECEF', 34, false).bumpMap;
  const tireBump = createTireTreadPBR();

  // Keep references to toggle PBR textures cleanly
  const pbrBindings = [];
  function trackPBR(mat, props) {
    pbrBindings.push({ mat, props });
  }

  // Track toggleable detailed geometry group items
  const detailItems = [];
  function trackDetail(obj) {
    detailItems.push(obj);
    return obj;
  }

  // Track volumetric light cone materials
  const volumetricObjects = [];
  const volumetricMats = [];
  function addVolumetricCone(parent, topR, botR, heightLen, colorHex, intensity, pos, rot) {
    const geo = new THREE.CylinderGeometry(topR, botR, heightLen, 28, 1, true);
    const mat = createVolumetricConeMaterial(colorHex, intensity);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.copy(pos);
    if (rot) mesh.rotation.set(rot.x, rot.y, rot.z);
    mesh.renderOrder = 10;
    parent.add(mesh);
    volumetricObjects.push(mesh);
    volumetricMats.push(mat);
    return mesh;
  }

  /* ---------- Lighting ---------- */
  const hemi = new THREE.HemisphereLight('#7AA2E8', '#1A1C22', 0.65);
  scene.add(hemi);

  const moon = new THREE.DirectionalLight('#93B4E8', 0.92);
  moon.position.set(16, 28, 22);
  moon.castShadow = true;
  moon.shadow.mapSize.set(2048, 2048);
  moon.shadow.camera.near = 2;
  moon.shadow.camera.far = 110;
  moon.shadow.camera.left = -52;
  moon.shadow.camera.right = 52;
  moon.shadow.camera.top = 24;
  moon.shadow.camera.bottom = -24;
  moon.shadow.bias = -0.0005;
  scene.add(moon);

  // Warm ambient bounce inside origin & destination bays
  const originBayLight = new THREE.PointLight('#FFB366', 42, 24, 1.5);
  originBayLight.position.set(-37.8, 3.6, 0);
  scene.add(originBayLight);

  const originApronLight = new THREE.PointLight('#FFAE5C', 28, 22, 1.5);
  originApronLight.position.set(-31.5, 4.8, 0.2);
  scene.add(originApronLight);

  const destBayLight = new THREE.PointLight('#FFBC70', 48, 28, 1.5);
  destBayLight.position.set(32.5, 5.4, -2.0);
  scene.add(destBayLight);

  const podPointLight = new THREE.PointLight('#22C55E', 0, 18, 1.4);
  podPointLight.position.set(28.5, 3.2, -3.5);
  scene.add(podPointLight);

  /* ---------- 3. Planar Reflections (Real-Time Wet Ground) ---------- */
  const reflGeo = new THREE.PlaneGeometry(140, 44);
  const reflector = new Reflector(reflGeo, {
    clipBias: 0.004,
    textureWidth: Math.min(768, Math.max(256, Math.floor(width * 0.5))),
    textureHeight: Math.min(384, Math.max(192, Math.floor(height * 0.5))),
    color: 0x627084
  });
  reflector.rotation.x = -Math.PI / 2;
  reflector.position.set(0, -0.01, 0);
  scene.add(reflector);

  // Fallback matte ground underneath when reflections toggled off
  const matteGround = new THREE.Mesh(
    new THREE.PlaneGeometry(140, 44),
    new THREE.MeshStandardMaterial({ color: '#141921', roughness: 0.9, metalness: 0.05 })
  );
  matteGround.rotation.x = -Math.PI / 2;
  matteGround.position.set(0, -0.02, 0);
  matteGround.receiveShadow = true;
  matteGround.visible = false;
  scene.add(matteGround);

  // Semi-transparent PBR rain-slicked asphalt overlay lets real Reflector puddles gleam through!
  const asphaltMat = new THREE.MeshStandardMaterial({
    color: '#222731',
    map: asphaltPBR.map,
    roughnessMap: asphaltPBR.roughnessMap,
    bumpMap: asphaltPBR.bumpMap,
    bumpScale: 0.035,
    alphaMap: asphaltPBR.alphaMap,
    transparent: true,
    opacity: 0.88,
    roughness: 0.56,
    metalness: 0.16,
    depthWrite: false
  });
  trackPBR(asphaltMat, {
    map: asphaltPBR.map,
    roughnessMap: asphaltPBR.roughnessMap,
    bumpMap: asphaltPBR.bumpMap,
    alphaMap: asphaltPBR.alphaMap,
    flatColor: '#1f252e'
  });

  const roadOverlay = new THREE.Mesh(new THREE.PlaneGeometry(140, 44), asphaltMat);
  roadOverlay.rotation.x = -Math.PI / 2;
  roadOverlay.position.set(0, 0.005, 0);
  roadOverlay.receiveShadow = true;
  scene.add(roadOverlay);

  // Crisp painted highway lane markings
  const lineMat = new THREE.MeshStandardMaterial({
    color: '#E5E7EB',
    roughness: 0.5,
    emissive: '#9CA3AF',
    emissiveIntensity: 0.08
  });
  const dashGeo = new THREE.PlaneGeometry(2.4, 0.15);
  for (let x = -30; x <= 26; x += 5.2) {
    const dash = new THREE.Mesh(dashGeo, lineMat);
    dash.rotation.x = -Math.PI / 2;
    dash.position.set(x, 0.015, 0);
    scene.add(dash);
  }
  const edgeGeo = new THREE.PlaneGeometry(106, 0.18);
  [-3.85, 3.85].forEach((zPos) => {
    const edge = new THREE.Mesh(edgeGeo, new THREE.MeshStandardMaterial({
      color: '#F59E0B', emissive: '#D97706', emissiveIntensity: 0.25, roughness: 0.5
    }));
    edge.rotation.x = -Math.PI / 2;
    edge.position.set(0, 0.015, zPos);
    scene.add(edge);
  });

  /* ---------- Highway Infrastructure (Barriers, Lamps, Gantry, Skyline) ---------- */
  const concreteMat = new THREE.MeshStandardMaterial({ color: '#333a45', roughness: 0.88, metalness: 0.05 });
  const darkSteelMat = new THREE.MeshStandardMaterial({ color: '#1b2029', roughness: 0.42, metalness: 0.78 });
  const barrierStudMat = new THREE.MeshStandardMaterial({
    color: '#F59E0B', emissive: '#FF9A1F', emissiveIntensity: 2.2, toneMapped: false
  });
  const lampBulbMat = new THREE.MeshStandardMaterial({
    color: '#FFE5B4', emissive: '#FFB057', emissiveIntensity: 2.8, toneMapped: false
  });

  // Raised concrete Jersey barriers along far side (-Z) and short apron edges
  for (let x = -28; x <= 22; x += 4.2) {
    const b = new THREE.Mesh(new RoundedBoxGeometry(3.85, 0.72, 0.48, 2, 0.06), concreteMat);
    b.position.set(x, 0.36, -5.2);
    b.castShadow = true;
    b.receiveShadow = true;
    scene.add(b);

    const stud = trackDetail(new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.09, 0.06), barrierStudMat));
    stud.position.set(x, 0.56, -4.93);
    scene.add(stud);
  }

  // Highway Streetlamps with volumetric sodium cones
  const lampPositions = [-22, -10, 2, 14, 24];
  lampPositions.forEach((lx) => {
    const poleGroup = new THREE.Group();
    poleGroup.position.set(lx, 0, -5.9);

    const base = trackDetail(new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 0.45, 10), concreteMat));
    base.position.y = 0.22;
    poleGroup.add(base);

    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.14, 7.6, 10), darkSteelMat);
    shaft.position.y = 3.9;
    poleGroup.add(shaft);

    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.12, 2.8), darkSteelMat);
    arm.position.set(0, 7.55, 1.35);
    poleGroup.add(arm);

    const hood = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.16, 0.92), darkSteelMat);
    hood.position.set(0, 7.5, 2.65);
    poleGroup.add(hood);

    const bulb = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.72), lampBulbMat);
    bulb.rotation.x = Math.PI / 2;
    bulb.position.set(0, 7.41, 2.65);
    poleGroup.add(bulb);

    // Subtle real point light for highway pool reflection
    const pl = new THREE.PointLight('#FFB057', 24, 19, 1.5);
    pl.position.set(0, 7.0, 2.65);
    poleGroup.add(pl);

    // Volumetric sodium light cone
    addVolumetricCone(poleGroup, 0.35, 3.8, 7.4, '#FFA84C', 0.14, new THREE.Vector3(0, 3.7, 2.65));

    scene.add(poleGroup);
  });

  // Overhead NH-48 / MG Road Gantry Sign at x = 6
  const gantry = new THREE.Group();
  gantry.position.set(6, 0, 0);
  [-6.1, 6.1].forEach((gz) => {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.45, 7.4, 0.45), darkSteelMat);
    leg.position.set(0, 3.7, gz);
    gantry.add(leg);
  });
  const beam = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.52, 12.6), darkSteelMat);
  beam.position.set(0, 7.2, 0);
  gantry.add(beam);
  const signTex = createSignTexture('NH-48 · MG ROAD CORRIDOR', 'GURUGRAM  ·  IMT MANESAR  ·  BHIWADI  ↗', '#FF4D15', 1024, 224);
  const signMat = new THREE.MeshStandardMaterial({
    map: signTex,
    emissive: '#ffffff',
    emissiveMap: signTex,
    emissiveIntensity: 0.65,
    roughness: 0.35
  });
  const signFront = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.55, 7.2), signMat);
  signFront.position.set(-0.22, 7.35, 0);
  gantry.add(signFront);
  scene.add(gantry);

  // Distant NCR skyline silhouette blocks (atmospheric depth in volumetric fog)
  const skyMat = new THREE.MeshStandardMaterial({ color: '#111622', roughness: 0.9 });
  const winGlowMat = new THREE.MeshBasicMaterial({ color: '#FFCB88' });
  const sRand = seededRandom(991);
  for (let i = 0; i < 24; i++) {
    const bw = 4 + sRand() * 6.5;
    const bh = 8 + sRand() * 20;
    const bx = -58 + i * 5.2 + (sRand() - 0.5) * 2.5;
    const bz = -20 - sRand() * 14;
    const bldg = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, 4.5), skyMat);
    bldg.position.set(bx, bh / 2 - 0.1, bz);
    scene.add(bldg);

    // Occasional distant warm office window strips
    if (sRand() > 0.35) {
      const strip = trackDetail(new THREE.Mesh(new THREE.PlaneGeometry(bw * 0.65, 0.25), winGlowMat));
      strip.position.set(bx, bh * (0.45 + sRand() * 0.35), bz + 2.28);
      scene.add(strip);
    }
  }

  /* ---------- Origin Warehouse Hub: Ghitorni, New Delhi ---------- */
  const cladMat = new THREE.MeshStandardMaterial({
    color: '#202631',
    map: darkCladPBR.map,
    bumpMap: darkCladPBR.bumpMap,
    bumpScale: 0.08,
    roughnessMap: darkCladPBR.roughnessMap,
    roughness: 0.55,
    metalness: 0.45
  });
  trackPBR(cladMat, {
    map: darkCladPBR.map,
    bumpMap: darkCladPBR.bumpMap,
    roughnessMap: darkCladPBR.roughnessMap,
    flatColor: '#202631'
  });

  const originHub = new THREE.Group();
  originHub.position.set(-43.2, 0, 0);

  // Main warehouse steel volume
  const origBody = new THREE.Mesh(new THREE.BoxGeometry(11.4, 8.8, 17.2), cladMat);
  origBody.position.set(0, 4.4, 0);
  origBody.castShadow = true;
  origBody.receiveShadow = true;
  originHub.add(origBody);

  // Warm backlit interior chamber behind rolling shutter door
  const origInterior = new THREE.Mesh(
    new THREE.BoxGeometry(5.2, 4.0, 4.2),
    new THREE.MeshStandardMaterial({
      color: '#3c2a1b',
      emissive: '#FF9B40',
      emissiveIntensity: 0.65,
      side: THREE.BackSide,
      roughness: 0.7
    })
  );
  origInterior.position.set(3.2, 2.95, 0);
  originHub.add(origInterior);

  // Dock platform deck at y = 1.05 (exact truck bed height!)
  const origPlatform = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.05, 5.8), concreteMat);
  origPlatform.position.set(6.2, 0.525, 0);
  origPlatform.receiveShadow = true;
  originHub.add(origPlatform);

  // Rubber dock bumpers
  [-1.55, 1.55].forEach((bz) => {
    const bump = trackDetail(new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 0.46, 0.24),
      new THREE.MeshStandardMaterial({ color: '#111317', roughness: 0.92 })
    ));
    bump.position.set(7.48, 0.88, bz);
    originHub.add(bump);
  });

  // Safety yellow bollards
  const bollardMat = new THREE.MeshStandardMaterial({ color: '#F59E0B', roughness: 0.45, metalness: 0.3 });
  [-2.5, 2.5].forEach((bz) => {
    const bol = trackDetail(new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, 1.05, 12), bollardMat));
    bol.position.set(7.75, 0.525, bz);
    originHub.add(bol);
  });

  // Canopy overhang + warm recessed LED strips
  const origCanopy = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.36, 12.2), darkSteelMat);
  origCanopy.position.set(7.2, 5.2, 0);
  originHub.add(origCanopy);

  const origLed = new THREE.Mesh(
    new THREE.BoxGeometry(0.24, 0.08, 6.2),
    new THREE.MeshStandardMaterial({ color: '#FFF0D6', emissive: '#FFA94D', emissiveIntensity: 2.2, toneMapped: false })
  );
  origLed.position.set(7.1, 4.99, 0);
  originHub.add(origLed);

  // Volumetric bay glow cone spilling over the loading dock
  addVolumetricCone(originHub, 1.2, 4.6, 5.1, '#FFAC54', 0.20, new THREE.Vector3(7.1, 2.52, 0));

  // Rolling steel shutter door anchored at top lintel (coils upward cleanly without clipping signboard!)
  const shutterMat = new THREE.MeshStandardMaterial({
    color: '#9ca3af',
    bumpMap: darkCladPBR.bumpMap,
    bumpScale: 0.06,
    roughness: 0.46,
    metalness: 0.65
  });
  const shutterPivot = new THREE.Group();
  shutterPivot.position.set(5.72, 4.65, 0);
  const origShutter = new THREE.Mesh(new THREE.BoxGeometry(0.16, 3.6, 3.4), shutterMat);
  origShutter.position.set(0, -1.8, 0);
  shutterPivot.add(origShutter);
  originHub.add(shutterPivot);

  // Illuminated dock fascia sign
  const origSignTex = createSignTexture('RAVIK · GHITORNI HUB', 'BAY 02  ·  ORIGIN  ·  NEW DELHI 110030', '#FF4D15', 1024, 240);
  const origSign = new THREE.Mesh(
    new THREE.PlaneGeometry(8.6, 2.02),
    new THREE.MeshStandardMaterial({
      map: origSignTex, emissive: '#ffffff', emissiveMap: origSignTex, emissiveIntensity: 0.72
    })
  );
  origSign.rotation.y = Math.PI / 2;
  origSign.position.set(5.76, 6.95, 0);
  originHub.add(origSign);

  // Decorative background warehouse bay glow (left & right closed doors)
  [-5.6, 5.6].forEach((bz) => {
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.2, 3.7, 3.5), darkSteelMat);
    frame.position.set(5.71, 2.9, bz);
    originHub.add(frame);
    const door = new THREE.Mesh(new THREE.BoxGeometry(0.12, 3.3, 3.1), new THREE.MeshStandardMaterial({
      color: '#4b311e', emissive: '#FF8A2B', emissiveIntensity: 0.25, roughness: 0.6
    }));
    door.position.set(5.74, 2.75, bz);
    originHub.add(door);
  });

  // Steel dock bridge ramp (spans widened 2.6m loading gap visibly in Ch 02!)
  const rampPivot = new THREE.Group();
  rampPivot.position.set(-36.4, 1.04, 0);
  const rampPlate = new THREE.Mesh(
    new THREE.BoxGeometry(2.05, 0.08, 2.05),
    new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.48, metalness: 0.78 })
  );
  rampPlate.position.set(1.02, 0, 0);
  rampPivot.add(rampPlate);
  scene.add(rampPivot);

  scene.add(originHub);

  /* ---------- Destination Hub: Gurugram / IMT Manesar Glass Receiving Bay ---------- */
  const destHub = new THREE.Group();
  destHub.position.set(31.5, 0, 0);

  // Glass-and-steel office wall positioned on the -Z side so drive-through bay is fully unobstructed!
  const glassMat = new THREE.MeshStandardMaterial({
    color: '#1b3148',
    emissive: '#3b82f6',
    emissiveIntensity: 0.16,
    roughness: 0.12,
    metalness: 0.85
  });
  const destOffice = new THREE.Mesh(new THREE.BoxGeometry(21.6, 7.6, 4.2), cladMat);
  destOffice.position.set(0.4, 3.8, -8.1);
  destOffice.castShadow = true;
  destHub.add(destOffice);

  const destGlass = new THREE.Mesh(new THREE.PlaneGeometry(19.6, 4.6), glassMat);
  destGlass.position.set(0.4, 3.5, -5.98);
  destHub.add(destGlass);

  // Vertical mullions on glass curtain wall
  for (let mx = -8.4; mx <= 9.2; mx += 2.2) {
    const mul = trackDetail(new THREE.Mesh(new THREE.BoxGeometry(0.14, 4.8, 0.18), darkSteelMat));
    mul.position.set(mx, 3.5, -5.92);
    destHub.add(mul);
  }

  // Sleek rear-cantilevered canopy roof (ZERO foreground pillars blocking camera or truck!)
  const destCanopy = new THREE.Mesh(new THREE.BoxGeometry(21.8, 0.48, 11.4), darkSteelMat);
  destCanopy.position.set(0.4, 6.2, -0.4);
  destCanopy.castShadow = true;
  destHub.add(destCanopy);

  // Heavy structural rear support columns anchored cleanly behind the drive-through lane
  [[-9.8, -5.4], [-3.2, -5.4], [3.6, -5.4], [10.4, -5.4]].forEach(([cx, cz]) => {
    const col = new THREE.Mesh(new THREE.BoxGeometry(0.52, 6.2, 0.52), darkSteelMat);
    col.position.set(cx, 3.1, cz);
    col.castShadow = true;
    destHub.add(col);
  });

  // Canopy recessed LED ceiling bars
  [-2.6, 2.2].forEach((lz) => {
    const led = new THREE.Mesh(
      new THREE.BoxGeometry(14.8, 0.08, 0.28),
      new THREE.MeshStandardMaterial({ color: '#FFF4DE', emissive: '#FFBD70', emissiveIntensity: 1.55, toneMapped: true })
    );
    led.position.set(0.4, 5.92, lz);
    destHub.add(led);
  });

  addVolumetricCone(destHub, 2.0, 5.8, 5.9, '#FFBC70', 0.14, new THREE.Vector3(0.2, 2.96, -0.5));

  // Receiving Bay Status LED Arch (shifts Amber -> Emerald Green on POD Confirmed!)
  const statusArchMat = new THREE.MeshStandardMaterial({
    color: '#FF9A1F',
    emissive: '#FF9A1F',
    emissiveIntensity: 2.2,
    toneMapped: false
  });
  const statusBarTop = new THREE.Mesh(new THREE.BoxGeometry(20.6, 0.2, 0.2), statusArchMat);
  statusBarTop.position.set(0.4, 6.46, 5.34);
  destHub.add(statusBarTop);

  // Destination Sign mounted prominently on the canopy front fascia (fully legible & unclipped!)
  const destSignTex = createSignTexture('IMT MANESAR · GURUGRAM HUB', 'BAY 04  ·  RECEIVING  ·  POD VERIFIED ZONE', '#22C55E', 1024, 224);
  const destSign = new THREE.Mesh(
    new THREE.PlaneGeometry(11.6, 2.54),
    new THREE.MeshStandardMaterial({
      map: destSignTex, emissive: '#ffffff', emissiveMap: destSignTex, emissiveIntensity: 0.72
    })
  );
  destSign.position.set(0.4, 7.82, 5.32);
  destHub.add(destSign);

  // Staging zone outline pad + emerald glowing POD ring (fades in Ch 06)
  const podPad = new THREE.Mesh(
    new THREE.RingGeometry(1.9, 2.18, 48),
    new THREE.MeshBasicMaterial({
      color: '#22C55E',
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide
    })
  );
  podPad.rotation.x = -Math.PI / 2;
  podPad.position.set(-7.6, 0.03, -2.8);
  destHub.add(podPad);

  // Yellow waiting pallet jack beside staging zone
  const jack = trackDetail(new THREE.Group());
  jack.position.set(-9.4, 0, -4.0);
  const jackBody = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.34, 0.45), bollardMat);
  jackBody.position.y = 0.24;
  jack.add(jackBody);
  const jackHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.05, 8), darkSteelMat);
  jackHandle.position.set(0, 0.72, 0);
  jackHandle.rotation.z = 0.28;
  jack.add(jackHandle);
  [-0.18, 0.18].forEach((fz) => {
    const fork = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.06, 0.12), bollardMat);
    fork.position.set(0.7, 0.08, fz);
    jack.add(fork);
  });
  destHub.add(jack);

  scene.add(destHub);

  /* ---------- 1. Detailed Geometry: Articulated RAVIK Closed-Body Truck ---------- */
  const truck = new THREE.Group();
  truck.position.set(-30.0, 0, 0); // Rear box face at x = -30.0 - 4.7 = -34.7 (flush at origin dock!)

  // Materials
  const whitePaintMat = new THREE.MeshStandardMaterial({
    color: '#EAECEF',
    roughness: 0.26,
    metalness: 0.18
  });
  const chassisMat = new THREE.MeshStandardMaterial({
    color: '#181c22',
    roughness: 0.56,
    metalness: 0.65
  });
  const chromeMat = new THREE.MeshStandardMaterial({
    color: '#d1d5db',
    roughness: 0.18,
    metalness: 0.94
  });
  const tireMat = new THREE.MeshStandardMaterial({
    color: '#15171b',
    bumpMap: tireBump,
    bumpScale: 0.04,
    roughness: 0.88,
    metalness: 0.05
  });
  trackPBR(tireMat, { bumpMap: tireBump, flatColor: '#1a1c22' });

  const cabGlassMat = new THREE.MeshStandardMaterial({
    color: '#0e1726',
    roughness: 0.08,
    metalness: 0.88
  });
  const headlightMat = new THREE.MeshStandardMaterial({
    color: '#FFFBEB',
    emissive: '#FFF1C2',
    emissiveIntensity: 3.4,
    toneMapped: false
  });
  const taillightMat = new THREE.MeshStandardMaterial({
    color: '#FF3B1F',
    emissive: '#FF2A0F',
    emissiveIntensity: 2.2,
    toneMapped: false
  });
  const beaconMat = new THREE.MeshStandardMaterial({
    color: '#FFA500',
    emissive: '#FF8C00',
    emissiveIntensity: 2.8,
    toneMapped: false
  });
  const markerAmberMat = new THREE.MeshStandardMaterial({
    color: '#FFA940',
    emissive: '#FF922B',
    emissiveIntensity: 2.2,
    toneMapped: false
  });

  // Chassis twin steel frame rails
  [-0.58, 0.58].forEach((rz) => {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(8.9, 0.24, 0.16), chassisMat);
    rail.position.set(-0.2, 0.82, rz);
    truck.add(rail);
  });

  // Underrun protection bars & fuel tank
  const fuelTank = trackDetail(new THREE.Mesh(new RoundedBoxGeometry(1.45, 0.58, 0.62, 2, 0.08), chromeMat));
  fuelTank.position.set(0.35, 0.62, 1.0);
  truck.add(fuelTank);

  const batteryBox = trackDetail(new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.52, 0.56), chassisMat));
  batteryBox.position.set(0.35, 0.64, -1.0);
  truck.add(batteryBox);

  [-1.24, 1.24].forEach((sz) => {
    const guard = trackDetail(new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.09, 0.06), chromeMat));
    guard.position.set(-0.8, 0.6, sz);
    truck.add(guard);
  });

  // Closed-Body Container Box (hollowed with open rear for genuine loading/unloading view!)
  const boxCenterX = -1.3;
  const boxLen = 6.75; // spans x = -4.675 to +2.075 in local truck coords
  const boxH = 2.68;   // floor y = 1.06, ceiling y = 3.74
  const boxW = 2.48;   // z = -1.24 to +1.24

  const boxFloor = new THREE.Mesh(
    new THREE.BoxGeometry(boxLen, 0.12, boxW),
    new THREE.MeshStandardMaterial({ color: '#42362a', roughness: 0.78 })
  );
  boxFloor.position.set(boxCenterX, 1.06, 0);
  boxFloor.receiveShadow = true;
  truck.add(boxFloor);

  const boxRoof = new THREE.Mesh(new THREE.BoxGeometry(boxLen, 0.10, boxW), whitePaintMat);
  boxRoof.position.set(boxCenterX, 1.06 + boxH, 0);
  boxRoof.castShadow = true;
  truck.add(boxRoof);

  // Warm interior dome LED strip inside closed box (highlights crates softly without bloom blowout)
  const interiorBoxLed = new THREE.Mesh(
    new THREE.BoxGeometry(boxLen - 0.6, 0.05, 0.22),
    new THREE.MeshStandardMaterial({ color: '#FFF5E1', emissive: '#FFCF88', emissiveIntensity: 0.92, toneMapped: true })
  );
  interiorBoxLed.position.set(boxCenterX, 1.06 + boxH - 0.07, 0);
  truck.add(interiorBoxLed);

  const boxLight = new THREE.PointLight('#FFCF88', 9, 7.5, 1.6);
  boxLight.position.set(boxCenterX - 1.2, 3.25, 0);
  truck.add(boxLight);

  const boxFrontWall = new THREE.Mesh(new THREE.BoxGeometry(0.10, boxH, boxW), whitePaintMat);
  boxFrontWall.position.set(boxCenterX + boxLen / 2 - 0.05, 1.06 + boxH / 2, 0);
  boxFrontWall.castShadow = true;
  truck.add(boxFrontWall);

  // Side walls with crisp RAVIK livery + PBR bump ribs (inner wall clean steel, outer wall livery)
  const innerSteelMat = new THREE.MeshStandardMaterial({
    color: '#8f98a6',
    roughness: 0.56,
    metalness: 0.52
  });
  const doorEdgeMat = new THREE.MeshStandardMaterial({
    color: '#2c323d',
    roughness: 0.5,
    metalness: 0.6
  });

  const sideMatL = new THREE.MeshStandardMaterial({
    map: boxSideTex,
    bumpMap: boxRibBump,
    bumpScale: 0.03,
    roughness: 0.34,
    metalness: 0.14
  });
  trackPBR(sideMatL, { map: boxSideTex, bumpMap: boxRibBump, flatColor: '#e5e7eb' });

  const sideMatR = sideMatL.clone();
  trackPBR(sideMatR, { map: boxSideTex, bumpMap: boxRibBump, flatColor: '#e5e7eb' });

  const wallThick = 0.08;
  // +Z side wall: face index 4 = +Z (outer), 5 = -Z (inner)
  const sideWallRight = new THREE.Mesh(
    new THREE.BoxGeometry(boxLen, boxH, wallThick),
    [doorEdgeMat, doorEdgeMat, doorEdgeMat, doorEdgeMat, sideMatL, innerSteelMat]
  );
  sideWallRight.position.set(boxCenterX, 1.06 + boxH / 2, boxW / 2 - wallThick / 2);
  sideWallRight.castShadow = true;
  sideWallRight.receiveShadow = true;
  truck.add(sideWallRight);

  // -Z side wall: face index 5 = -Z (outer), 4 = +Z (inner)
  const sideWallLeft = new THREE.Mesh(
    new THREE.BoxGeometry(boxLen, boxH, wallThick),
    [doorEdgeMat, doorEdgeMat, doorEdgeMat, doorEdgeMat, innerSteelMat, sideMatR]
  );
  sideWallLeft.position.set(boxCenterX, 1.06 + boxH / 2, -(boxW / 2 - wallThick / 2));
  sideWallLeft.castShadow = true;
  sideWallLeft.receiveShadow = true;
  truck.add(sideWallLeft);

  // Extruded aluminum corner trim rails
  [-boxW / 2, boxW / 2].forEach((cz) => {
    const topRail = trackDetail(new THREE.Mesh(new THREE.BoxGeometry(boxLen + 0.06, 0.1, 0.1), chromeMat));
    topRail.position.set(boxCenterX, 1.06 + boxH + 0.02, cz);
    truck.add(topRail);

    const botRail = trackDetail(new THREE.Mesh(new THREE.BoxGeometry(boxLen + 0.06, 0.1, 0.1), chromeMat));
    botRail.position.set(boxCenterX, 1.06, cz);
    truck.add(botRail);

    // Side amber marker LEDs
    [-3.8, -1.3, 1.2].forEach((mx) => {
      const m = trackDetail(new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.07, 0.04), markerAmberMat));
      m.position.set(mx, 1.08, cz + Math.sign(cz) * 0.06);
      truck.add(m);
    });
  });

  // Twin Hinged Rear Steel Doors (brushed galvanized steel inside, seamless split RAVIK livery outside!)
  // When facing the rear of the truck looking +X: +Z is viewer-LEFT (offset 0), -Z is viewer-RIGHT (offset 0.5)
  const rearTexLeftHalf = boxRearTex.clone();
  rearTexLeftHalf.needsUpdate = true;
  rearTexLeftHalf.repeat.set(0.5, 1);
  rearTexLeftHalf.offset.set(0, 0);

  const rearTexRightHalf = boxRearTex.clone();
  rearTexRightHalf.needsUpdate = true;
  rearTexRightHalf.repeat.set(0.5, 1);
  rearTexRightHalf.offset.set(0.5, 0);

  const rearDoorMatLeftHalf = new THREE.MeshStandardMaterial({
    map: rearTexLeftHalf,
    roughness: 0.34,
    metalness: 0.22
  });
  const rearDoorMatRightHalf = new THREE.MeshStandardMaterial({
    map: rearTexRightHalf,
    roughness: 0.34,
    metalness: 0.22
  });
  trackPBR(rearDoorMatLeftHalf, { map: rearTexLeftHalf, flatColor: '#e5e7eb' });
  trackPBR(rearDoorMatRightHalf, { map: rearTexRightHalf, flatColor: '#e5e7eb' });

  const rearX = boxCenterX - boxLen / 2;
  const doorW = (boxW - 0.10) / 2;

  // BoxGeometry faces: 0=+X (inside), 1=-X (outside), 2=+Y, 3=-Y, 4=+Z, 5=-Z
  const doorPivotR = new THREE.Group();
  doorPivotR.position.set(rearX, 1.06 + boxH / 2, boxW / 2 - 0.06);
  const doorMeshR = new THREE.Mesh(
    new THREE.BoxGeometry(0.08, boxH - 0.08, doorW),
    [innerSteelMat, rearDoorMatLeftHalf, doorEdgeMat, doorEdgeMat, doorEdgeMat, doorEdgeMat]
  );
  doorMeshR.position.set(0, 0, -doorW / 2);
  doorPivotR.add(doorMeshR);
  const lockBarR = trackDetail(new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, boxH - 0.22, 8), chromeMat));
  lockBarR.position.set(-0.06, 0, -doorW + 0.2);
  doorPivotR.add(lockBarR);
  truck.add(doorPivotR);

  const doorPivotL = new THREE.Group();
  doorPivotL.position.set(rearX, 1.06 + boxH / 2, -(boxW / 2 - 0.06));
  const doorMeshL = new THREE.Mesh(
    new THREE.BoxGeometry(0.08, boxH - 0.08, doorW),
    [innerSteelMat, rearDoorMatRightHalf, doorEdgeMat, doorEdgeMat, doorEdgeMat, doorEdgeMat]
  );
  doorMeshL.position.set(0, 0, doorW / 2);
  doorPivotL.add(doorMeshL);
  const lockBarL = trackDetail(new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, boxH - 0.22, 8), chromeMat));
  lockBarL.position.set(-0.06, 0, doorW - 0.2);
  doorPivotL.add(lockBarL);
  truck.add(doorPivotL);

  // Rear bumper + twin vermilion tail/brake light bars
  const rearBumper = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.26, 2.38), chassisMat);
  rearBumper.position.set(rearX + 0.08, 0.72, 0);
  truck.add(rearBumper);

  const tailLights = [];
  [-0.86, 0.86].forEach((tz) => {
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.16, 0.56), taillightMat.clone());
    tl.position.set(rearX - 0.04, 0.72, tz);
    truck.add(tl);
    tailLights.push(tl);
  });
  const brakeLight = new THREE.PointLight('#FF3B1F', 8, 9, 1.6);
  brakeLight.position.set(rearX - 0.65, 0.9, 0);
  truck.add(brakeLight);

  // Articulated Cab (Front facing +X)
  const cab = new THREE.Group();
  cab.position.set(3.25, 0.96, 0);

  const cabShell = new THREE.Mesh(new RoundedBoxGeometry(2.15, 2.08, 2.36, 4, 0.14), whitePaintMat);
  cabShell.position.set(0, 1.04, 0);
  cabShell.castShadow = true;
  cabShell.receiveShadow = true;
  cab.add(cabShell);

  // Aerodynamic roof wind deflector
  const deflector = new THREE.Mesh(new RoundedBoxGeometry(1.55, 0.62, 2.18, 3, 0.14), whitePaintMat);
  deflector.position.set(-0.22, 2.28, 0);
  deflector.rotation.z = -0.18;
  deflector.castShadow = true;
  cab.add(deflector);

  // Rotating amber roof safety beacon
  const beaconBase = trackDetail(new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.08, 12), chassisMat));
  beaconBase.position.set(0.32, 2.13, 0);
  cab.add(beaconBase);
  const beaconDome = trackDetail(new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.095, 0.16, 12), beaconMat));
  beaconDome.position.set(0.32, 2.23, 0);
  cab.add(beaconDome);
  const beaconLight = new THREE.PointLight('#FF9D00', 8, 10, 1.6);
  beaconLight.position.set(0.32, 2.45, 0);
  cab.add(beaconLight);

  // Vermilion accent stripe across cab doors
  [-1.19, 1.19].forEach((cz) => {
    const stripe = new THREE.Mesh(
      new THREE.BoxGeometry(1.9, 0.14, 0.03),
      new THREE.MeshStandardMaterial({ color: '#FF4D15', roughness: 0.28 })
    );
    stripe.position.set(0.02, 0.72, cz);
    cab.add(stripe);

    // Side cab window
    const sw = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.68, 0.04), cabGlassMat);
    sw.position.set(0.26, 1.44, cz);
    cab.add(sw);

    // Side mirrors on dual arms
    const mArm = trackDetail(new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.05, 0.34), chassisMat));
    mArm.position.set(0.84, 1.56, cz + Math.sign(cz) * 0.15);
    cab.add(mArm);
    const mirror = trackDetail(new THREE.Mesh(new RoundedBoxGeometry(0.11, 0.48, 0.22, 2, 0.03), chassisMat));
    mirror.position.set(0.84, 1.40, cz + Math.sign(cz) * 0.32);
    cab.add(mirror);
  });

  // Front windshield + wipers
  const windshield = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.78, 2.08), cabGlassMat);
  windshield.position.set(1.06, 1.46, 0);
  windshield.rotation.z = 0.08;
  cab.add(windshield);

  [-0.45, 0.45].forEach((wz) => {
    const wiper = trackDetail(new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.04, 0.62), chassisMat));
    wiper.position.set(1.12, 1.13, wz);
    wiper.rotation.y = 0.08;
    wiper.rotation.x = 0.18;
    cab.add(wiper);
  });

  // Slatted front grille + bumper + number plate
  const grilleBack = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.64, 1.48), chassisMat);
  grilleBack.position.set(1.07, 0.66, 0);
  cab.add(grilleBack);
  for (let gy = 0.44; gy <= 0.88; gy += 0.14) {
    const slat = trackDetail(new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.045, 1.38), chromeMat));
    slat.position.set(1.08, gy, 0);
    cab.add(slat);
  }
  const bumper = new THREE.Mesh(new RoundedBoxGeometry(0.32, 0.42, 2.40, 2, 0.06), chassisMat);
  bumper.position.set(1.02, 0.12, 0);
  cab.add(bumper);

  // Dual Emissive Headlights + real SpotLights + Volumetric Fog Cones!
  const headBeamCones = [];
  const headSpotLights = [];
  [-0.84, 0.84].forEach((hz) => {
    const hl = new THREE.Mesh(new RoundedBoxGeometry(0.08, 0.22, 0.38, 2, 0.03), headlightMat);
    hl.position.set(1.16, 0.22, hz);
    cab.add(hl);

    const spot = new THREE.SpotLight('#FFF2CC', 55, 34, Math.PI / 6.5, 0.58, 1.3);
    spot.position.set(1.25, 0.22, hz);
    spot.target.position.set(14.0, -0.5, hz);
    cab.add(spot);
    cab.add(spot.target);
    headSpotLights.push(spot);

    const cone = addVolumetricCone(
      cab,
      0.16, 2.25, 14.5,
      '#FFEFCC', 0.28,
      new THREE.Vector3(8.35, -0.18, hz),
      { x: 0, y: 0, z: Math.PI / 2 - 0.04 }
    );
    headBeamCones.push(cone);
  });

  truck.add(cab);

  // 6 Detailed Spinning Wheels (matte rubber sidewalls, NO bumpMap on cylinder caps!)
  const tireSideMat = new THREE.MeshStandardMaterial({
    color: '#0e1014',
    roughness: 0.96,
    metalness: 0.0
  });
  const alloyMat = new THREE.MeshStandardMaterial({
    color: '#9ca3af',
    roughness: 0.30,
    metalness: 0.82
  });
  const wheels = [];
  const wheelCoords = [
    [3.15, 1.24], [3.15, -1.24],
    [-2.55, 1.22], [-2.55, -1.22],
    [-3.70, 1.22], [-3.70, -1.22]
  ];
  wheelCoords.forEach(([wx, wz]) => {
    const wg = new THREE.Group();
    wg.position.set(wx, 0.52, wz);

    // CylinderGeometry materials: [tread side, top cap, bottom cap]
    const tire = new THREE.Mesh(
      new THREE.CylinderGeometry(0.52, 0.52, 0.34, 28),
      [tireMat, tireSideMat, tireSideMat]
    );
    tire.rotation.x = Math.PI / 2;
    tire.castShadow = true;
    wg.add(tire);

    const rim = trackDetail(new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.36, 18), alloyMat));
    rim.rotation.x = Math.PI / 2;
    wg.add(rim);

    const hub = trackDetail(new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.39, 10), chassisMat));
    hub.rotation.x = Math.PI / 2;
    wg.add(hub);

    // Subtle bolts to make wheel rotation visibly crisp
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const lug = trackDetail(new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.38, 6), chassisMat));
      lug.rotation.x = Math.PI / 2;
      lug.position.set(Math.cos(a) * 0.20, Math.sin(a) * 0.20, 0);
      wg.add(lug);
    }

    truck.add(wg);
    wheels.push(wg);
  });

  scene.add(truck);

  /* ---------- 6 Detailed Wrapped Wooden Furniture Crates (Cargo Transfer) ---------- */
  const crateMat = new THREE.MeshStandardMaterial({
    map: cratePBR.map,
    bumpMap: cratePBR.bumpMap,
    bumpScale: 0.04,
    roughness: 0.62,
    metalness: 0.04
  });
  trackPBR(crateMat, { map: cratePBR.map, bumpMap: cratePBR.bumpMap, flatColor: '#a67c52' });

  const crates = [];
  // 2 rows x 3 columns neatly inside container bay (and staged identically at origin/destination!)
  const slotOffsets = [
    [-0.25, -0.56], [-0.25, 0.56],
    [-1.45, -0.56], [-1.45, 0.56],
    [-2.65, -0.56], [-2.65, 0.56]
  ];
  slotOffsets.forEach(([sx, sz], idx) => {
    const cg = new THREE.Group();
    const h = idx % 2 === 0 ? 0.92 : 0.84;
    const mesh = new THREE.Mesh(new RoundedBoxGeometry(0.96, h, 0.86, 2, 0.04), crateMat);
    mesh.position.y = h / 2;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    cg.add(mesh);

    // Subtle vermilion strapping tape band
    const strap = trackDetail(new THREE.Mesh(
      new THREE.BoxGeometry(0.98, 0.05, 0.88),
      new THREE.MeshStandardMaterial({ color: '#FF4D15', roughness: 0.4 })
    ));
    strap.position.y = h * 0.65;
    cg.add(strap);

    // Start deep inside Origin Warehouse bay
    cg.position.set(-39.0 - Math.floor(idx / 2) * 1.15, 1.12, sz);
    cg.userData = {
      slotX: sx,
      slotZ: sz,
      origX: -39.2 - Math.floor(idx / 2) * 1.1,
      origZ: sz,
      destX: 22.8 + Math.floor(idx / 2) * 1.08,
      destZ: -3.2 + (idx % 2 === 0 ? 0.55 : -0.55),
      idx
    };
    scene.add(cg);
    crates.push(cg);
  });

  // Compact unloading ramp for Destination Hub (appears when rear doors open at x ≈ 25.3!)
  const destRamp = new THREE.Mesh(
    new THREE.BoxGeometry(2.3, 0.08, 2.0),
    new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.45, metalness: 0.78 })
  );
  destRamp.position.set(24.3, 0.54, 0);
  destRamp.rotation.z = 0.46;
  destRamp.visible = false;
  scene.add(destRamp);

  /* ---------- Drifting Rain / Mist Atmospheric Particles ---------- */
  const pCount = 720;
  const pPos = new Float32Array(pCount * 3);
  const pRand = seededRandom(1337);
  for (let i = 0; i < pCount; i++) {
    pPos[i * 3 + 0] = -48 + pRand() * 98;
    pPos[i * 3 + 1] = 0.2 + pRand() * 11.5;
    pPos[i * 3 + 2] = -14 + pRand() * 28;
  }
  const pGeo = new THREE.BufferGeometry();
  pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
  const pMat = new THREE.PointsMaterial({
    color: '#A5C4EE',
    size: 0.09,
    transparent: true,
    opacity: 0.42,
    depthWrite: false
  });
  const mistParticles = new THREE.Points(pGeo, pMat);
  scene.add(mistParticles);

  /* ---------- Animation Evaluation by Film Time (0..32s) ---------- */
  let lastTruckX = -30.0;
  let wheelAngle = 0;
  let podRingOpacity = 0;

  function updateFilmState(t, dt) {
    // 1. Truck position along highway
    let truckX = -30.0; // rear box face at -34.675 (Origin Ghitorni dock)
    let speedKmh = 0;

    if (t >= 15.0 && t < 22.8) {
      const p = smoother((t - 15.0) / 7.8);
      truckX = lerp(-30.0, 30.0, p);
      // Approximate velocity derivative for telemetry display
      const vel = Math.sin(clamp01((t - 15.0) / 7.8) * Math.PI);
      speedKmh = Math.round(vel * 68);
    } else if (t >= 22.8) {
      truckX = 30.0; // Parked under Gurugram / IMT Manesar canopy
    }
    const dx = truckX - lastTruckX;
    lastTruckX = truckX;
    truck.position.x = truckX;

    // Spin wheels proportionally to linear travel
    wheelAngle -= dx / 0.52;
    wheels.forEach((w) => { w.rotation.z = wheelAngle; });

    // Subtle chassis road suspension bounce during transit
    const bounce = speedKmh > 2 ? Math.sin(t * 22) * 0.018 : 0;
    truck.position.y = bounce;

    // 2. Origin Shutter Coil (Ch 01: 0.5..3.0s — rolls cleanly into header drum without overlapping signboard!)
    const shutterLift = smooth(rangeT(t, 0.5, 3.0));
    shutterPivot.scale.y = lerp(1.0, 0.04, shutterLift);

    // 3. Truck Rear Doors (open Ch 01, shut Ch 03, open Ch 05)
    let doorOpen = 0;
    if (t < 11.5) doorOpen = smooth(rangeT(t, 1.4, 3.4));
    else if (t < 15.0) doorOpen = 1 - smooth(rangeT(t, 11.8, 13.4));
    else if (t < 22.8) doorOpen = 0;
    else doorOpen = smooth(rangeT(t, 23.0, 24.4));

    doorPivotR.rotation.y = doorOpen * (Math.PI * 0.64);
    doorPivotL.rotation.y = -doorOpen * (Math.PI * 0.64);

    // 4. Origin Dock Ramp Plate (drops Ch 01, retracts Ch 03)
    const origRampDown = t < 11.5
      ? smooth(rangeT(t, 2.2, 3.6))
      : 1 - smooth(rangeT(t, 11.5, 12.6));
    rampPivot.rotation.z = lerp(1.38, 0.02, origRampDown);
    rampPivot.visible = t < 14.5;

    // 5. Destination unloading ramp (appears Ch 05+)
    destRamp.visible = t >= 23.4;

    // 6. Cargo Crates end-to-end journey
    let loadedCount = 0;
    crates.forEach((cg, idx) => {
      const { slotX, slotZ, origX, origZ, destX, destZ } = cg.userData;
      const loadStart = 5.4 + idx * 0.72;
      const loadEnd = loadStart + 1.55;
      const unloadStart = 24.0 + idx * 0.55;
      const unloadEnd = unloadStart + 1.4;

      if (t < loadStart) {
        cg.position.set(origX, 1.12, origZ);
        cg.rotation.y = 0;
      } else if (t < loadEnd) {
        const p = smoother(rangeT(t, loadStart, loadEnd));
        cg.position.set(lerp(origX, truckX + slotX, p), 1.12, lerp(origZ, slotZ, p));
        cg.rotation.y = 0;
        loadedCount++;
      } else if (t < unloadStart) {
        // Locked smoothly inside the moving RAVIK closed box!
        cg.position.set(truckX + slotX, 1.12 + bounce, slotZ);
        cg.rotation.y = 0;
        loadedCount++;
      } else if (t < unloadEnd) {
        const p = smoother(rangeT(t, unloadStart, unloadEnd));
        const curX = lerp(truckX + slotX, destX, p);
        const curY = p < 0.45 ? 1.12 : lerp(1.12, 0.02, smooth((p - 0.45) / 0.55));
        const curZ = lerp(slotZ, destZ, smooth(p));
        cg.position.set(curX, curY, curZ);
        cg.rotation.y = lerp(0, (idx % 2 === 0 ? 0.08 : -0.06), p);
      } else {
        cg.position.set(destX, 0.02, destZ);
        cg.rotation.y = idx % 2 === 0 ? 0.08 : -0.06;
      }
    });

    // 7. Lights, Braking Bloom, Beacon Pulse & POD Emerald Switch
    const isBraking = (t >= 21.8 && t <= 23.6) || (t >= 12.6 && t <= 14.2);
    tailLights.forEach((tl) => {
      tl.material.emissiveIntensity = isBraking ? 4.4 : 2.0;
    });
    brakeLight.intensity = isBraking ? 22 : 7;

    const beaconPulse = 0.65 + 0.35 * Math.sin(t * 9.5);
    beaconMat.emissiveIntensity = 1.6 + beaconPulse * 2.0;
    beaconLight.intensity = 5 + beaconPulse * 10;

    const headlightsOn = t >= 12.4 ? 1.0 : lerp(0.35, 1.0, smooth(rangeT(t, 11.2, 12.4)));
    headSpotLights.forEach((s) => { s.intensity = 58 * headlightsOn; });
    headBeamCones.forEach((c) => {
      c.material.uniforms.uIntensity.value = 0.30 * headlightsOn;
    });

    // POD Emerald arch & glowing ring in Chapter 06 (t >= 28.0)
    const podProgress = smooth(rangeT(t, 27.6, 29.2));
    const archCol = new THREE.Color('#FF9A1F').lerp(new THREE.Color('#22C55E'), podProgress);
    statusArchMat.color.copy(archCol);
    statusArchMat.emissive.copy(archCol);
    podPointLight.intensity = podProgress * 30;
    podRingOpacity = podProgress * (0.72 + 0.22 * Math.sin(t * 5));
    podPad.material.opacity = podRingOpacity;

    // 8. Animate volumetric shaders & drifting mist
    volumetricMats.forEach((m) => { m.uniforms.uTime.value = t; });
    const posArr = pGeo.attributes.position.array;
    for (let i = 0; i < pCount; i++) {
      posArr[i * 3 + 1] -= dt * 3.8;
      posArr[i * 3 + 0] -= dt * 0.45;
      if (posArr[i * 3 + 1] < 0.1) {
        posArr[i * 3 + 1] = 11.5;
        posArr[i * 3 + 0] = -46 + ((i * 19.3) % 94);
      }
    }
    pGeo.attributes.position.needsUpdate = true;

    // 9. Update Cinema Camera Keyframes (smooth director cuts)
    if (camMode === 'cinema') {
      const targetPos = new THREE.Vector3();
      const targetLook = new THREE.Vector3();

      if (t < 5.5) {
        // Ch 01: Dramatic 3/4 establishing push into Ghitorni dock & RAVIK livery
        const p = smooth(t / 5.5);
        targetPos.set(lerp(-18.2, -23.0, p), lerp(4.4, 3.1, p), lerp(12.6, 9.6, p));
        targetLook.set(lerp(-33.8, -34.2, p), lerp(2.5, 2.3, p), 0);
      } else if (t < 11.5) {
        // Ch 02: Clear side-angle view right across the illuminated ramp as crates roll from hub into box!
        const p = smooth((t - 5.5) / 6.0);
        targetPos.set(lerp(-35.8, -34.8, p), lerp(2.75, 2.45, p), lerp(7.4, 6.2, p));
        targetLook.set(lerp(-36.1, -35.1, p), 1.9, 0);
      } else if (t < 15.0) {
        // Ch 03: Hero whip from closed rear doors to front cab & bright headlamps
        const p = smooth((t - 11.5) / 3.5);
        targetPos.set(lerp(-37.8, -19.2, p), lerp(2.6, 2.7, p), lerp(7.2, 9.2, p));
        targetLook.set(lerp(-32.8, -28.0, p), 2.1, 0);
      } else if (t < 22.5) {
        // Ch 04: Hero front-3/4 tracking shot framing full RAVIK box + cab + sweeping headlight cones!
        const p = rangeT(t, 15.0, 22.5);
        const sideZ = lerp(10.8, 9.6, Math.sin(p * Math.PI));
        const leadX = lerp(12.2, 11.0, p);
        targetPos.set(truckX + leadX, lerp(2.65, 3.1, p), sideZ);
        targetLook.set(truckX + 2.4, 1.9, 0);
      } else if (t < 28.0) {
        // Ch 05: Gurugram / Manesar unloading bay framing glass hub + ramp + crates
        const p = smooth((t - 22.5) / 5.5);
        targetPos.set(lerp(18.0, 19.6, p), lerp(3.4, 3.1, p), lerp(11.6, 12.2, p));
        targetLook.set(lerp(28.0, 26.8, p), 2.1, -1.0);
      } else {
        // Ch 06: Majestic unobstructed view of full cantilevered Manesar Hub fascia sign + emerald POD + truck
        const p = smooth((t - 28.0) / 4.0);
        targetPos.set(lerp(19.6, 22.4, p), lerp(3.1, 4.6, p), lerp(12.2, 18.6, p));
        targetLook.set(29.2, 3.2, -0.4);
      }

      if (window.__ravikSnapCam) {
        camera.position.copy(targetPos);
        controls.target.copy(targetLook);
        camera.lookAt(controls.target);
        window.__ravikSnapCam = false;
      } else {
        const blend = 1 - Math.exp(-dt * 5.0);
        camera.position.lerp(targetPos, blend);
        controls.target.lerp(targetLook, blend);
        camera.lookAt(controls.target);
      }
    } else {
      controls.update();
    }

    // 10. Update HUD UI & chapter progress bars
    const safeT = Math.max(0, Math.min(FILM_DURATION, t));
    const chIdx = CHAPTERS.findIndex((c) => safeT >= c.start && safeT < c.end);
    const activeIdx = chIdx === -1 ? CHAPTERS.length - 1 : chIdx;
    if (activeIdx !== activeChapterIdx) {
      activeChapterIdx = activeIdx;
      const ch = CHAPTERS[activeIdx];
      storyKicker.innerHTML = ch.kicker;
      storyTitle.innerHTML = ch.title;
      storyDesc.innerHTML = ch.desc;
      storyCard.classList.toggle('is-delivered', activeIdx === 5);
      telStatus.textContent = ch.status;
      telStatus.className = ch.statusClass;
      chapBtns.forEach((b, i) => b.classList.toggle('is-active', i === activeIdx));
    }

    CHAPTERS.forEach((c, i) => {
      const pct = clamp01((safeT - c.start) / (c.end - c.start)) * 100;
      chapFills[i].style.width = `${pct.toFixed(1)}%`;
    });

    const deliveredCount = safeT >= 24.0
      ? Math.min(6, crates.filter((c) => safeT >= 24.0 + c.userData.idx * 0.55 + 1.2).length)
      : loadedCount;
    telCargo.textContent = safeT >= 24.0 ? `${deliveredCount} / 6 DELIVERED` : `${loadedCount} / 6 CRATES`;
    telSpeed.textContent = `${speedKmh} KM/H`;

    const fmt = (s) => `00:${String(Math.max(0, Math.floor(s))).padStart(2, '0')}`;
    ctrlTime.textContent = `${fmt(safeT)} / 00:32`;
  }

  let needsRender = true;

  /* ---------- Toggle FX Layers Live ---------- */
  function applyFXState() {
    // 1. Detailed Geometry
    detailItems.forEach((o) => { o.visible = fxState.geometry; });

    // 2. PBR Textures
    pbrBindings.forEach(({ mat, props }) => {
      if (fxState.pbr) {
        if ('map' in props) mat.map = props.map;
        if ('roughnessMap' in props) mat.roughnessMap = props.roughnessMap;
        if ('bumpMap' in props) mat.bumpMap = props.bumpMap;
        if ('alphaMap' in props) mat.alphaMap = props.alphaMap;
        if (props.flatColor) mat.color.set('#ffffff');
        if (mat === asphaltMat) mat.color.set('#222731');
      } else {
        if ('map' in props) mat.map = null;
        if ('roughnessMap' in props) mat.roughnessMap = null;
        if ('bumpMap' in props) mat.bumpMap = null;
        if ('alphaMap' in props) mat.alphaMap = null;
        if (props.flatColor) mat.color.set(props.flatColor);
      }
      mat.needsUpdate = true;
    });

    // 3. Planar Reflections
    reflector.visible = fxState.reflections;
    matteGround.visible = !fxState.reflections;
    asphaltMat.transparent = fxState.reflections;
    asphaltMat.opacity = fxState.reflections ? 0.88 : 1.0;

    // 4. Emissive Bloom
    bloomPass.enabled = fxState.bloom;

    // 5. Volumetric Fog
    scene.fog = fxState.fog ? fogExp : null;
    volumetricObjects.forEach((o) => { o.visible = fxState.fog; });
    mistParticles.visible = fxState.fog;
    needsRender = true;
  }

  fxButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const key = btn.dataset.fx;
      fxState[key] = !fxState[key];
      btn.setAttribute('aria-pressed', String(fxState[key]));
      applyFXState();
      showToast(`${key.toUpperCase()}: ${fxState[key] ? 'ON' : 'OFF'}`);
    });
  });

  btnFxToggle.addEventListener('click', () => {
    const open = fxPanel.classList.toggle('is-open');
    btnFxToggle.setAttribute('aria-expanded', String(open));
  });
  btnFxClose.addEventListener('click', () => {
    fxPanel.classList.remove('is-open');
    btnFxToggle.setAttribute('aria-expanded', 'false');
  });

  /* ---------- Playback, Chapters & Camera Controls ---------- */
  function setPlaying(val) {
    playing = val;
    btnPlay.innerHTML = val ? '&#10074;&#10074; Pause' : '&#9654; Play';
    btnPlay.classList.toggle('is-active', val);
    needsRender = true;
  }

  btnPlay.addEventListener('click', () => setPlaying(!playing));
  btnReplay.addEventListener('click', () => {
    filmTime = 0;
    lastTruckX = -30.0;
    window.__ravikSnapCam = true;
    setPlaying(true);
  });

  chapBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const idx = Number(btn.dataset.chapter);
      filmTime = CHAPTERS[idx].start + 0.05;
      lastTruckX = filmTime >= 22.8 ? 30.0 : -30.0;
      activeChapterIdx = -1;
      window.__ravikSnapCam = true;
      setPlaying(true);
    });
  });

  function setCamMode(mode) {
    camMode = mode;
    const isOrbit = mode === 'orbit';
    controls.enabled = isOrbit;
    btnCamCinema.classList.toggle('is-active', !isOrbit);
    btnCamCinema.setAttribute('aria-pressed', String(!isOrbit));
    btnCamOrbit.classList.toggle('is-active', isOrbit);
    btnCamOrbit.setAttribute('aria-pressed', String(isOrbit));
    ctrlHint.textContent = isOrbit
      ? 'Drag to orbit · Scroll to zoom · Space: Play/Pause'
      : 'Space: Play/Pause · Switch to Free Orbit to inspect';
    needsRender = true;
  }

  controls.addEventListener('change', () => { needsRender = true; });

  btnCamCinema.addEventListener('click', () => setCamMode('cinema'));
  btnCamOrbit.addEventListener('click', () => setCamMode('orbit'));

  window.addEventListener('keydown', (e) => {
    if (e.code === 'Space' && !e.target.closest('button, a, input')) {
      e.preventDefault();
      setPlaying(!playing);
    }
  });

  /* ---------- Native WebM Video Recorder (Export Full 32s Film!) ---------- */
  function stopRecording() {
    if (!recorder || !isRecording) return;
    clearTimeout(recStopTimer);
    recorder.stop();
    isRecording = false;
    btnRecord.classList.remove('is-recording');
    btnRecord.querySelector('.rec-text').textContent = 'Export WebM';
  }

  btnRecord.addEventListener('click', () => {
    if (isRecording) {
      stopRecording();
      return;
    }
    if (typeof canvas.captureStream !== 'function' || typeof MediaRecorder === 'undefined') {
      showToast('WebM export requires Chrome / Edge / Firefox desktop.');
      return;
    }
    const stream = canvas.captureStream(30);
    const mime = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
      ? 'video/webm;codecs=vp9'
      : 'video/webm';
    try {
      recorder = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 5_000_000 });
    } catch {
      recorder = new MediaRecorder(stream);
    }
    recChunks = [];
    recorder.ondataavailable = (ev) => {
      if (ev.data && ev.data.size > 0) recChunks.push(ev.data);
    };
    recorder.onstop = () => {
      const blob = new Blob(recChunks, { type: 'video/webm' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'ravik-3d-delivery-film.webm';
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      showToast('Saved ravik-3d-delivery-film.webm!', 4000);
    };

    // Start fresh from 00:00 in Cinema mode for a clean end-to-end film capture
    setCamMode('cinema');
    filmTime = 0;
    lastTruckX = -30.0;
    activeChapterIdx = -1;
    window.__ravikSnapCam = true;
    setPlaying(true);

    recorder.start(250);
    isRecording = true;
    btnRecord.classList.add('is-recording');
    btnRecord.querySelector('.rec-text').textContent = 'Stop & Save';
    showToast('Recording 32s 3D film... auto-saves when done.', 4200);
    recStopTimer = setTimeout(stopRecording, (FILM_DURATION + 0.4) * 1000);
  });

  /* ---------- Resize ---------- */
  window.addEventListener('resize', () => {
    const w = window.innerWidth;
    const h = window.innerHeight;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
    composer.setSize(w, h);
    bloomPass.resolution.set(w, h);
    needsRender = true;
  });

  /* ---------- Initial Setup & Loop ---------- */
  const params = new URLSearchParams(window.location.search);
  const startT = parseFloat(params.get('t'));
  if (!Number.isNaN(startT) && startT >= 0 && startT < FILM_DURATION) {
    filmTime = startT;
    lastTruckX = filmTime >= 22.8 ? 30.0 : -30.0;
  }

  window.__ravikSnapCam = true;
  updateFilmState(filmTime, 0.016);
  composer.render();
  requestAnimationFrame(() => loaderEl.classList.add('is-hidden'));

  // Expose light inspection handle for QA / debugging
  window.__ravik3D = {
    seek(sec) {
      filmTime = Math.max(0, Math.min(FILM_DURATION - 0.05, Number(sec) || 0));
      lastTruckX = filmTime >= 22.8 ? 30.0 : (filmTime < 15.0 ? -30.0 : lerp(-30, 30, smoother((filmTime - 15.0) / 7.8)));
      activeChapterIdx = -1;
      window.__ravikSnapCam = true;
      updateFilmState(filmTime, 0.05);
      composer.render();
      needsRender = false;
    },
    setCamMode,
    setPlaying,
    fxState,
    get time() { return filmTime; }
  };

  let prev = null;
  function animate(now) {
    requestAnimationFrame(animate);
    if (prev === null) prev = now;
    const dt = Math.max(0, Math.min((now - prev) / 1000, 0.05));
    prev = now;

    if (playing) {
      filmTime += dt;
      if (filmTime >= FILM_DURATION) {
        filmTime = 0;
        lastTruckX = -30.0;
        window.__ravikSnapCam = true;
      }
      updateFilmState(filmTime, dt);
      composer.render();
      needsRender = false;
    } else if (needsRender) {
      if (camMode === 'orbit') controls.update();
      composer.render();
      needsRender = false;
    }
  }
  requestAnimationFrame(animate);
}

initScene();
