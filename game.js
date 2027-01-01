/* =====================================================================
   سفر بی‌پایان — Peugeot 206  (Three.js, offline)
   ===================================================================== */
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { buildCar, WHEEL_DIAMETER } from './car.js';
import { buildRoad, roadFrame, makeCoin } from './road-art.js?v=mobile-1';
import { buildTrafficCar } from './traffic-cars.js';

/* ---------------- helpers ---------------- */
const $ = (id) => document.getElementById(id);
const FA = '۰۱۲۳۴۵۶۷۸۹';
const faNum = (v) => String(v).replace(/\d/g, (d) => FA[+d]).replace('.', '٫');
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const rand = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[(Math.random() * arr.length) | 0];

/* ---------------- renderer ---------------- */
const canvas = $('scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
const graphicsKey = 'p206_graphics_mode';
const graphicsControls = document.querySelectorAll('[data-graphics-mode]');
const graphicsStatus = document.querySelectorAll('[data-graphics-status]');
const graphicsLabels = ['روان', 'متعادل', 'کیفیت بالا'];
let graphicsMode = 'auto';
try {
  const saved = localStorage.getItem(graphicsKey);
  if (saved === 'high' || saved === 'low') graphicsMode = saved;
} catch {}
const initialTier = ((navigator.deviceMemory || Infinity) <= 2 ||
  (navigator.hardwareConcurrency || Infinity) <= 2) ? 0 : 1;
let autoTier = initialTier;
let sampleMs = 0, sampleFrames = 0, fastWindows = 0, slowWindows = 0;
let nextUpgrade = 0;
function resetGraphicsSample() {
  sampleMs = sampleFrames = fastWindows = slowWindows = 0;
}
function resizeRenderer() {
  const w = Math.max(1, window.innerWidth), h = Math.max(1, window.innerHeight);
  const nativeRatio = window.devicePixelRatio || 1;
  const tier = graphicsMode === 'auto' ? autoTier : graphicsMode === 'high' ? 2 : 0;
  const ratios = [Math.min(nativeRatio, 1), Math.min(nativeRatio, 1.5), Math.min(Math.max(nativeRatio, 1.35), 2.5)];
  const pixelBudgets = [1280 * 720, 1920 * 1080, 2560 * 1440];
  renderer.shadowMap.enabled = tier === 2;
  renderer.setDrawingBufferSize(w, h, Math.min(ratios[tier], Math.sqrt(pixelBudgets[tier] / (w * h))));
  for (const status of graphicsStatus) status.textContent = graphicsMode === 'auto' ? `کیفیت فعلی: ${graphicsLabels[tier]}` : '';
}
function sampleGraphics(frameMs, playing, now) {
  if (graphicsMode !== 'auto' || !playing || document.hidden || frameMs > 500) {
    resetGraphicsSample();
    return;
  }
  sampleMs += frameMs;
  sampleFrames++;
  if (sampleMs < 2000) return;
  const fps = 1000 * sampleFrames / sampleMs;
  sampleMs = sampleFrames = 0;
  slowWindows = fps < 45 ? slowWindows + 1 : 0;
  fastWindows = fps >= 55 && now >= nextUpgrade ? fastWindows + 1 : 0;
  if (slowWindows >= 2 && autoTier > 0) {
    autoTier--;
    nextUpgrade = now + 30000;
  } else if (fastWindows >= 3 && autoTier < 2) {
    autoTier++;
  } else return;
  resetGraphicsSample();
  resizeRenderer();
}
for (const control of graphicsControls) {
  control.value = graphicsMode;
  control.addEventListener('change', () => {
    graphicsMode = control.value;
    for (const other of graphicsControls) other.value = graphicsMode;
    try { localStorage.setItem(graphicsKey, graphicsMode); } catch {}
    resetGraphicsSample();
    resizeRenderer();
  });
}
resizeRenderer();
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.02;

const pmrem = new THREE.PMREMGenerator(renderer);
const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
pmrem.dispose();

/* ---------------- canvas textures ---------------- */
function makeTexture(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d');
  draw(ctx, w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function roadTexture() {
  const t = makeTexture(512, 1024, (ctx, w, h) => {
    ctx.fillStyle = '#474541'; ctx.fillRect(0, 0, w, h);
    for (const center of [.22,.50,.78]) for (const side of [-1,1]) {
      const x=(center+side*.064)*w, g=ctx.createLinearGradient(x-23,0,x+23,0);
      g.addColorStop(0,'#25232800');g.addColorStop(.5,'#25232862');g.addColorStop(1,'#25232800');
      ctx.fillStyle=g;ctx.fillRect(x-23,0,46,h);
    }
    // worn wheel tracks + darker tar repairs
    for (let i = 0; i < 34; i++) {
      const g = 24 + Math.random() * 20;
      ctx.fillStyle = `rgba(${g},${g + 1},${g + 5},${0.14 + Math.random() * 0.22})`;
      ctx.beginPath();
      ctx.ellipse(Math.random() * w, Math.random() * h, 40 + Math.random() * 120, 28 + Math.random() * 90, Math.random() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }
    // fine aggregate speckle (breaks the flat colour)
    for (let i = 0; i < 26000; i++) {
      const g = 28 + Math.random() * 64;
      ctx.fillStyle = `rgba(${g},${g + 1},${g + 4},${0.16 + Math.random() * 0.4})`;
      const s = Math.random() < 0.86 ? 1 + Math.random() * 1.6 : 2 + Math.random() * 2.4;
      ctx.fillRect(Math.random() * w, Math.random() * h, s, s);
    }
    // hairline cracks
    ctx.lineCap = 'round';
    for (let i = 0; i < 3; i++) {
      let x = Math.random() * w, y = Math.random() * h, a = Math.random() * Math.PI * 2;
      ctx.strokeStyle = `rgba(0,0,0,${0.4 + Math.random() * 0.3})`;
      ctx.lineWidth = 1 + Math.random() * 1.6;
      ctx.beginPath(); ctx.moveTo(x, y);
      const n = 12 + ((Math.random() * 16) | 0);
      for (let k = 0; k < n; k++) {
        a += (Math.random() - 0.5) * 1.05;
        x += Math.cos(a) * (6 + Math.random() * 14);
        y += Math.sin(a) * (6 + Math.random() * 14);
        ctx.lineTo(x, y);
        if (Math.random() < 0.16) {
          const ba = a + (Math.random() - 0.5) * 2.0;
          ctx.lineTo(x + Math.cos(ba) * 18, y + Math.sin(ba) * 18);
          ctx.moveTo(x, y);
        }
      }
      ctx.stroke();
    }
    // shoulders
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.fillRect(0, 0, w * 0.083, h);
    ctx.fillRect(w * 0.917, 0, w * 0.083, h);
    const stripe=(x,y,h0)=>{
      ctx.fillStyle='#c4beac';ctx.fillRect(x-3,y,6,h0);
      for(let i=0;i<170;i++) {
        ctx.fillStyle=i%2?'#38353765':'#64605c50';
        ctx.fillRect(x-3+Math.random()*5,y+Math.random()*h0,1+Math.random()*1.5,1+Math.random()*5);
      }
    };
    stripe(w*.083,0,h);stripe(w*.917,0,h);
    const dash=(h/4)*.34;
    for (const x of [w*.361,w*.639]) for(let k=0;k<4;k++)stripe(x,k*h/4,dash);
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

/* normal map for the asphalt: grain + cracked recesses computed from a height field */
function roadNormalTexture() {
  const w = 512, h = 1024;
  const hc = document.createElement('canvas'); hc.width = w; hc.height = h;
  const hx = hc.getContext('2d');
  if (!hx) return null;
  const img = hx.createImageData(w, h);
  for (let i = 0; i < w * h; i++) {
    const v = 128 + (Math.random() - 0.5) * 64;
    img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = v;
    img.data[i * 4 + 3] = 255;
  }
  hx.putImageData(img, 0, 0);
  hx.lineCap = 'round';
  for (let i = 0; i < 10; i++) {
    let x = Math.random() * w, y = Math.random() * h, a = Math.random() * Math.PI * 2;
    hx.strokeStyle = 'rgba(0,0,0,0.85)';
    hx.lineWidth = 1.5 + Math.random() * 2;
    hx.beginPath(); hx.moveTo(x, y);
    const n = 12 + ((Math.random() * 16) | 0);
    for (let k = 0; k < n; k++) {
      a += (Math.random() - 0.5) * 1.05;
      x += Math.cos(a) * (6 + Math.random() * 14);
      y += Math.sin(a) * (6 + Math.random() * 14);
      hx.lineTo(x, y);
    }
    hx.stroke();
  }
  const src = hx.getImageData(0, 0, w, h).data;
  const nc = document.createElement('canvas'); nc.width = w; nc.height = h;
  const nx = nc.getContext('2d');
  const out = nx.createImageData(w, h);
  const H = (xx, yy) => src[((((yy + h) % h) * w) + ((xx + w) % w)) * 4] / 255;
  const strength = 3.2;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const dx = (H(x + 1, y) - H(x - 1, y)) * strength;
      const dy = (H(x, y + 1) - H(x, y - 1)) * strength;
      const len = Math.hypot(dx, dy, 1);
      const o = (y * w + x) * 4;
      out.data[o] = (-dx / len * 0.5 + 0.5) * 255;
      out.data[o + 1] = (dy / len * 0.5 + 0.5) * 255;
      out.data[o + 2] = (1 / len * 0.5 + 0.5) * 255;
      out.data[o + 3] = 255;
    }
  }
  nx.putImageData(out, 0, 0);
  const t = new THREE.CanvasTexture(nc);
  t.colorSpace = THREE.NoColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

function groundTexture() {
  const t = makeTexture(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#a0a0a0'; ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 5000; i++) {
      const g = 125 + Math.random() * 95;
      ctx.fillStyle = `rgba(${g},${g},${g},0.45)`;
      const s = 1 + Math.random() * 3;
      ctx.fillRect(Math.random() * w, Math.random() * h, s, s);
    }
    for (let i = 0; i < 70; i++) {
      const g = 120 + Math.random() * 50;
      ctx.fillStyle = `rgba(${g},${g},${g},0.22)`;
      ctx.beginPath();
      ctx.ellipse(Math.random() * w, Math.random() * h, 8 + Math.random() * 26, 5 + Math.random() * 14, Math.random() * 3, 0, Math.PI * 2);
      ctx.fill();
    }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  return t;
}

function plateTexture() {
  return makeTexture(256, 64, (ctx, w, h) => {
    ctx.fillStyle = '#f3f3ee'; ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#222'; ctx.lineWidth = 4; ctx.strokeRect(3, 3, w - 6, h - 6);
    ctx.fillStyle = '#1b4fa8'; ctx.fillRect(0, 0, 26, h);
    ctx.fillStyle = '#111'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = 'bold 34px Tahoma, sans-serif';
    ctx.fillText('۱۲ ایران ۲۰۶', w / 2 + 12, h / 2 + 2);
  });
}

/* ---------------- shared materials ---------------- */
const MAT = {
  paint: new THREE.MeshPhysicalMaterial({ color: 0xd0121f, metalness: 0.55, roughness: 0.28, clearcoat: 1, clearcoatRoughness: 0.06, envMapIntensity: 1.3 }),
  glass: new THREE.MeshPhysicalMaterial({ color: 0x0a0f16, metalness: 0.4, roughness: 0.05, transparent: true, opacity: 0.78, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 1.8 }),
  black: new THREE.MeshStandardMaterial({ color: 0x0b0c0f, roughness: 0.75, metalness: 0.15 }),
  trim: new THREE.MeshStandardMaterial({ color: 0x17191d, roughness: 0.55, metalness: 0.35 }),
  rubber: new THREE.MeshStandardMaterial({ color: 0x0f1013, roughness: 0.94 }),
  rim: new THREE.MeshStandardMaterial({ color: 0xc9ced7, roughness: 0.26, metalness: 0.95, envMapIntensity: 1.2 }),
  chrome: new THREE.MeshStandardMaterial({ color: 0xe4e8ef, roughness: 0.14, metalness: 1 }),
  headlight: new THREE.MeshPhysicalMaterial({ color: 0xf5f7ff, emissive: 0xfff0c8, emissiveIntensity: 1.1, roughness: 0.12, metalness: 0.1, clearcoat: 1 }),
  taillight: new THREE.MeshPhysicalMaterial({ color: 0xa8000c, emissive: 0xff1828, emissiveIntensity: 1.0, roughness: 0.2, clearcoat: 1 }),
  amber: new THREE.MeshStandardMaterial({ color: 0xff9a1f, emissive: 0xff7b00, emissiveIntensity: 0.5, roughness: 0.3 }),
  plate: new THREE.MeshStandardMaterial({ map: plateTexture(), roughness: 0.5, metalness: 0.1 }),
};


/* =====================================================================
   GARAGE SCENE
   ===================================================================== */
const garageScene = new THREE.Scene();
garageScene.background = new THREE.Color(0x06080c);
garageScene.environment = envTex;
garageScene.environmentIntensity = 0.85;

const garageCam = new THREE.PerspectiveCamera(36, window.innerWidth / window.innerHeight, 0.1, 200);
garageCam.position.set(4.8, 2.35, 5.2);

const garageControls = new OrbitControls(garageCam, canvas);
garageControls.target.set(0, 0.72, 0);
garageControls.enableDamping = true;
garageControls.dampingFactor = 0.07;
garageControls.enablePan = false;
garageControls.minDistance = 2.7;
garageControls.maxDistance = 22;

function frameGarageCar() {
  const distanceScale = Math.max(1, Math.min(2.25, 0.95 / garageCam.aspect));
  garageControls.target.set(0, .72, 0);
  garageCam.position.set(6.3 * distanceScale, .72 + 2.05 * distanceScale, (garageSelection ? -6.8 : 6.8) * distanceScale);
}
garageControls.minPolarAngle = 0.35;
garageControls.maxPolarAngle = 1.53;
garageControls.autoRotate = true;
garageControls.autoRotateSpeed = 0.9;
garageControls.enabled = true;

let lastOrbitInteract = 0;
garageControls.addEventListener('start', () => { lastOrbitInteract = performance.now(); garageControls.autoRotate = false; });
garageControls.addEventListener('end', () => { lastOrbitInteract = performance.now(); });

const garageBays = [new THREE.Group(), new THREE.Group()];
garageScene.add(...garageBays);
(function buildGarage() {
  // floor
  const floor = new THREE.Mesh(new THREE.CircleGeometry(16, 64), new THREE.MeshStandardMaterial({ color: 0x14171d, roughness: 0.32, metalness: 0.75 }));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  garageScene.add(floor);

  // turntable
  for (const [i, bay] of garageBays.entries()) {
    const tt = new THREE.Mesh(new THREE.CylinderGeometry(2.75, 2.85, .06, 72), new THREE.MeshStandardMaterial({ color: i ? 0x293746 : 0x1d2129, roughness: .3, metalness: .75 }));
    tt.position.y = .03; tt.receiveShadow = true;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(2.8, .025, 8, 90), new THREE.MeshBasicMaterial({ color: i ? 0x65dbff : 0xff2b3d }));
    ring.rotation.x = -Math.PI / 2; ring.position.y = .07;
    bay.add(tt, ring);
  }
  const ring2 = new THREE.Mesh(new THREE.TorusGeometry(3.3, 0.012, 8, 90), new THREE.MeshBasicMaterial({ color: 0x9fb4d6 }));
  ring2.rotation.x = -Math.PI / 2; ring2.position.y = 0.02; garageScene.add(ring2);

  // wall cylinder
  const wall = new THREE.Mesh(new THREE.CylinderGeometry(15, 15, 14, 48, 1, true), new THREE.MeshStandardMaterial({ color: 0x0a0c11, roughness: 0.9, metalness: 0.2, side: THREE.BackSide }));
  wall.position.y = 6; garageScene.add(wall);

  // vertical light strips around the wall
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.09, 7, 0.09), new THREE.MeshBasicMaterial({ color: i % 3 === 0 ? 0xff2b3d : 0xdfe8f6 }));
    strip.position.set(Math.cos(a) * 12.5, 3.6, Math.sin(a) * 12.5);
    garageScene.add(strip);
  }

  // ceiling ring light
  const lightRing = new THREE.Mesh(new THREE.TorusGeometry(3.4, 0.05, 8, 96), new THREE.MeshBasicMaterial({ color: 0xffffff }));
  lightRing.rotation.x = Math.PI / 2; lightRing.position.y = 4.6; garageScene.add(lightRing);

  // lights
  garageScene.add(new THREE.HemisphereLight(0xdfe8ff, 0x1a1c22, 0.35));

  const key = new THREE.DirectionalLight(0xfff3e4, 2.3);
  key.position.set(4.5, 7.5, 5.5);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.camera.left = -5; key.shadow.camera.right = 5; key.shadow.camera.top = 5; key.shadow.camera.bottom = -5;
  key.shadow.camera.near = 1; key.shadow.camera.far = 30;
  key.shadow.bias = -0.0004;
  garageScene.add(key);

  const fill = new THREE.DirectionalLight(0xbcd3ff, 0.9);
  fill.position.set(-6, 3.5, -4.5); garageScene.add(fill);

  const rim = new THREE.PointLight(0xff2436, 55, 20, 2);
  rim.position.set(-3, 1.4, -3.6); garageScene.add(rim);
  const rim2 = new THREE.PointLight(0x4d8dff, 30, 20, 2);
  rim2.position.set(3.4, 1.0, -3.2); garageScene.add(rim2);
})();

const garageCar = buildCar();
garageCar.position.y = 0.015;
garageBays[0].add(garageCar);
let garageSelection = 0;
let shahinRoad;
let bayTransition = false;

function showGarageSelection() {
  const selected = G.state === 'garage' && garageSelection === 1;
  garageBays[0].visible = !selected;
  garageBays[1].visible = selected;
  garageScene.background.setHex(selected ? 0x132436 : 0x06080c);
  const title = selected ? 'ماشین حاج قاسم' : 'پژو ۲۰۶';
  $('garageCarName').textContent = title;
  $('garageSpecName').textContent = title;
  $('garageQuote').hidden = !selected;
  $('garageSpecEn').textContent = selected ? 'SAIPA SHAHIN' : 'PEUGEOT 206 · 3 DOOR';
  document.querySelectorAll('[data-peugeot-spec]').forEach(row => { row.hidden = selected; });
}

async function switchGarageCar() {
  if (G.state !== 'garage' || bayTransition) return;
  bayTransition = true;
  const veil = $('garageVeil');
  veil.classList.add('active');
  await new Promise(resolve => setTimeout(resolve, 180));
  if (G.state === 'garage') {
    garageSelection = 1 - garageSelection;
    frameGarageCar();
    showGarageSelection();
  }
  veil.classList.remove('active');
  await new Promise(resolve => setTimeout(resolve, 180));
  bayTransition = false;
}

for (const id of ['garagePrev', 'garageNext']) $(id).addEventListener('click', switchGarageCar);
window.addEventListener('keydown', e => {
  if (G.state !== 'garage' || e.repeat || !['ArrowLeft', 'ArrowRight'].includes(e.key)) return;
  e.preventDefault();
  switchGarageCar();
});

/* =====================================================================
   ROAD SCENE
   ===================================================================== */
const roadScene = new THREE.Scene();
const roadCam = new THREE.PerspectiveCamera(56, window.innerWidth / window.innerHeight, 0.1, 3000);
roadCam.position.set(0, 2.55, 6.6);
roadCam.lookAt(0, 1, -10);
roadScene.environment = envTex;
roadScene.environmentIntensity = 0.35;

const BIOMES = [
  { key: 'plain', name: 'دشت‌های سرسبز', ground: new THREE.Color(0x6e8d49), fog: new THREE.Color(0xc7d8e8), horizon: new THREE.Color(0xdde9f4), top: new THREE.Color(0x3d7bd4) },
  { key: 'desert', name: 'کویر', ground: new THREE.Color(0xc79c62), fog: new THREE.Color(0xe7cda2), horizon: new THREE.Color(0xf4d8a6), top: new THREE.Color(0x4b84cc) },
  { key: 'mountain', name: 'کوهستان', ground: new THREE.Color(0x85847a), fog: new THREE.Color(0xbfcad7), horizon: new THREE.Color(0xd4dde8), top: new THREE.Color(0x3a6fb9) },
];

const skyMat = new THREE.ShaderMaterial({
  uniforms: {
    top: { value: BIOMES[0].top.clone() },
    horizon: { value: BIOMES[0].horizon.clone() },
    bottom: { value: new THREE.Color(0x8b8f7c) },
  },
  vertexShader: `varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: `
    uniform vec3 top; uniform vec3 horizon; uniform vec3 bottom; varying vec3 vP;
    void main(){
      float h = normalize(vP).y;
      vec3 c = mix(horizon, top, smoothstep(0.0, 0.5, h));
      c = mix(c, bottom, smoothstep(0.02, -0.12, h));
      gl_FragColor = vec4(c, 1.0);
    }`,
  side: THREE.BackSide, depthWrite: false, fog: false,
});
const sky = new THREE.Mesh(new THREE.SphereGeometry(1500, 32, 16), skyMat);
roadScene.add(sky);

roadScene.fog = new THREE.Fog(BIOMES[0].fog.getHex(), 90, 520);

const hemi = new THREE.HemisphereLight(0xcfe2ff, 0x7a6a4e, 0.9);
roadScene.add(hemi);

const sun = new THREE.DirectionalLight(0xfff0d8, 2.6);
sun.position.set(45, 85, 35);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -45; sun.shadow.camera.right = 45;
sun.shadow.camera.top = 45; sun.shadow.camera.bottom = -45;
sun.shadow.camera.near = 10; sun.shadow.camera.far = 260;
sun.shadow.bias = -0.0006;
sun.shadow.normalBias = 0.02;
sun.target.position.set(0, 0, -12);
roadScene.add(sun); roadScene.add(sun.target);

// visible sun disc
const sunDisc = new THREE.Mesh(new THREE.CircleGeometry(38, 32), new THREE.MeshBasicMaterial({ color: 0xfff6dc, fog: false, depthWrite: false }));
sunDisc.position.set(380, 520, -900);
sunDisc.lookAt(0, 0, 0);
roadScene.add(sunDisc);

// ---- road ----
const ROAD_W = 11.5, ROAD_LEN = 700, ROAD_TILE = 36;
const roadTex = roadTexture();
roadTex.repeat.set(1, ROAD_LEN / ROAD_TILE);
const roadNormal = roadNormalTexture();
if (roadNormal) roadNormal.repeat.copy(roadTex.repeat);
const roadMat = new THREE.MeshStandardMaterial({
  map: roadTex, normalMap: roadNormal || null, normalScale: new THREE.Vector2(0.36, 0.36),
  roughness: 0.86, metalness: 0.05, color: 0xffffff,
});
let roadMaps = [roadTex, roadNormal].filter(Boolean);
// Keep the procedural road until all three PBR maps are available.
(async function loadRoadSurface() {
  const loader = new THREE.TextureLoader().setPath('./textures/');
  const results = await Promise.allSettled(['Color', 'NormalGL', 'Roughness'].map(
    name => loader.loadAsync(`Road009C_1K-JPG_${name}.jpg`)
  ));
  if (results.some(result => result.status !== 'fulfilled')) {
    for (const result of results) if (result.status === 'fulfilled') result.value.dispose();
    console.warn('Road009C unavailable; keeping the procedural road.');
    return;
  }
  const [map, normalMap, roughnessMap] = results.map(result => result.value);
  map.colorSpace = THREE.SRGBColorSpace;
  const offsetY = roadMaps[0].offset.y;
  for (const texture of [map, normalMap, roughnessMap]) {
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(1, ROAD_LEN / ROAD_TILE);
    texture.offset.y = offsetY;
    texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  }
  roadMat.setValues({ map, normalMap, roughnessMap, roughness: 1, metalness: 0 });
  roadMat.normalScale.set(0.8, 0.8);
  roadMat.needsUpdate = true;
  roadMaps.forEach(texture => texture.dispose());
  roadMaps = [map, normalMap, roughnessMap];
})();
const gravelTex=groundTexture();gravelTex.repeat.set(2,115);
const gravelMat=new THREE.MeshStandardMaterial({map:gravelTex,color:0x88765d,roughness:1});
const bendRoad = buildRoad(roadScene,ROAD_W,ROAD_LEN,roadMat,gravelMat);
let bend = roadFrame(0);

// ---- ground ----
const GROUND_SIZE = 1400, GROUND_REPEAT = 120;
const groundTex = groundTexture();
groundTex.repeat.set(GROUND_REPEAT, GROUND_REPEAT);
const groundMat = new THREE.MeshStandardMaterial({ map: groundTex, color: BIOMES[0].ground.clone(), roughness: 1, metalness: 0 });
const ground = new THREE.Mesh(new THREE.PlaneGeometry(GROUND_SIZE, GROUND_SIZE), groundMat);
ground.rotation.x = -Math.PI / 2;
ground.position.set(0, -0.08, -300);
ground.receiveShadow = true;
roadScene.add(ground);

// ---- mountains ----
(function buildMountains() {
  const cols = [0x63706b,0x756f64,0x626a70,0x7b776c];
  for(const side of [-1,1]) for(let layer=0;layer<3;layer++) {
    const geo=new THREE.PlaneGeometry(410,245,38,24);
    const p=geo.attributes.position;
    const cx=side*(239+layer*52),cz=-205-layer*109;
    for(let k=0;k<p.count;k++) {
      const x=p.getX(k)/205,z=p.getY(k)/122.5;
      const edge=Math.max(0,1-x*x)*Math.max(0,1-z*z);
      const ridge=.61+.23*Math.sin(x*8+layer)+.13*Math.cos(z*13-x*3)+.08*Math.sin(x*22+z*14);
      p.setXYZ(k,cx+x*205,-.2+edge**1.2*ridge*(50+layer*22),cz-z*122.5);
    }
    geo.computeVertexNormals();
    const m=new THREE.Mesh(geo,new THREE.MeshStandardMaterial({color:cols[(layer+(side===1?1:0))%cols.length],roughness:1}));
    roadScene.add(m);
  }
})();

// ---- scenery slots (trees, cacti, rocks) ----
const sceneryMat = {
  trunk: new THREE.MeshStandardMaterial({ color: 0x5a4028, roughness: 1 }),
  leaf1: new THREE.MeshStandardMaterial({ color: 0x2f6b2c, roughness: 0.95 }),
  leaf2: new THREE.MeshStandardMaterial({ color: 0x3f7f34, roughness: 0.95 }),
  pine: new THREE.MeshStandardMaterial({ color: 0x24502e, roughness: 0.95 }),
  cactus: new THREE.MeshStandardMaterial({ color: 0x4c7a3f, roughness: 0.9 }),
  rock: new THREE.MeshStandardMaterial({ color: 0x8a8578, roughness: 1, flatShading: true }),
  bush: new THREE.MeshStandardMaterial({ color: 0x557a36, roughness: 1 }),
};

function makeTree() {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.24, 1.8, 7), sceneryMat.trunk); trunk.position.y = 0.9;
  const c1 = new THREE.Mesh(new THREE.ConeGeometry(1.55, 2.5, 9), sceneryMat.leaf1); c1.position.y = 2.4;
  const c2 = new THREE.Mesh(new THREE.ConeGeometry(1.15, 2.1, 9), sceneryMat.leaf2); c2.position.y = 3.6;
  g.add(trunk, c1, c2);
  return g;
}
function makePine() {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.2, 1.4, 6), sceneryMat.trunk); trunk.position.y = 0.7;
  const c1 = new THREE.Mesh(new THREE.ConeGeometry(1.2, 2.6, 8), sceneryMat.pine); c1.position.y = 2.2;
  const c2 = new THREE.Mesh(new THREE.ConeGeometry(0.85, 2.2, 8), sceneryMat.pine); c2.position.y = 3.5;
  g.add(trunk, c1, c2);
  return g;
}
function makeCactus() {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.34, 2.6, 4, 10), sceneryMat.cactus); body.position.y = 1.6;
  const a1 = new THREE.Mesh(new THREE.CapsuleGeometry(0.18, 1.0, 4, 8), sceneryMat.cactus); a1.position.set(0.55, 1.7, 0);
  const a1b = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.55, 4, 8), sceneryMat.cactus); a1b.rotation.z = Math.PI / 2; a1b.position.set(0.38, 1.35, 0);
  const a2 = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.8, 4, 8), sceneryMat.cactus); a2.position.set(-0.48, 1.35, 0);
  const a2b = new THREE.Mesh(new THREE.CapsuleGeometry(0.14, 0.45, 4, 8), sceneryMat.cactus); a2b.rotation.z = Math.PI / 2; a2b.position.set(-0.32, 1.1, 0);
  g.add(body, a1, a1b, a2, a2b);
  return g;
}
function makeRock() {
  const g = new THREE.Group();
  const r1 = new THREE.Mesh(new THREE.DodecahedronGeometry(1.1, 0), sceneryMat.rock); r1.position.y = 0.55; r1.scale.set(1.3, 0.8, 1.1);
  const r2 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.55, 0), sceneryMat.rock); r2.position.set(1.2, 0.25, 0.4);
  g.add(r1, r2);
  return g;
}
function makeBush() {
  const g = new THREE.Group();
  const b1 = new THREE.Mesh(new THREE.IcosahedronGeometry(0.75, 1), sceneryMat.bush); b1.position.y = 0.5; b1.scale.set(1.2, 0.75, 1);
  const b2 = new THREE.Mesh(new THREE.IcosahedronGeometry(0.5, 1), sceneryMat.bush); b2.position.set(0.8, 0.35, 0.2);
  g.add(b1, b2);
  return g;
}

const scenery = [];
for (let i = 0; i < 38; i++) {
  const slot = new THREE.Group();
  slot.add(makeTree(), makePine(), makeCactus(), makeRock(), makeBush());
  slot.children.forEach((c, idx) => { c.visible = false; c.userData.kind = ['tree', 'pine', 'cactus', 'rock', 'bush'][idx]; });
  const side = i % 2 ? 1 : -1;
  slot.position.set(side * rand(10, 52), 0, 36 - i * 10);
  slot.rotation.y = rand(0, Math.PI * 2);
  const s = rand(0.8, 1.35);
  slot.scale.setScalar(s);
  slot.userData.side = side;
  roadScene.add(slot);
  scenery.push(slot);
}

function dressScenery(slot, biomeKey) {
  const kinds = biomeKey === 'plain' ? ['tree', 'tree', 'bush', 'tree', 'bush']
    : biomeKey === 'desert' ? ['cactus', 'cactus', 'rock', 'cactus', 'rock']
      : ['pine', 'rock', 'pine', 'rock', 'bush'];
  const want = pick(kinds);
  slot.children.forEach((c) => { c.visible = c.userData.kind === want; });
  slot.rotation.y = rand(0, Math.PI * 2);
  slot.scale.setScalar(rand(0.8, 1.4));
}
scenery.forEach((s) => dressScenery(s, 'plain'));

// ---- reflector posts ----
const posts = [];
const postMat = new THREE.MeshStandardMaterial({ color: 0xf0f0ea, roughness: 0.6 });
const postTip = new THREE.MeshStandardMaterial({ color: 0xff7a1a, emissive: 0xff6a00, emissiveIntensity: 0.6 });
for (let i = 0; i < 18; i++) {
  const g = new THREE.Group();
  const b = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.85, 0.12), postMat); b.position.y = 0.42;
  const t = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.16, 0.15), postTip); t.position.y = 0.78;
  g.add(b, t);
  g.position.set((i % 2 ? 1 : -1) * 6.05, 0, 36 - Math.floor(i / 2) * 24);
  roadScene.add(g); posts.push(g);
}

/* ---------------- player car in road scene ---------------- */
const playerCar = buildCar();
playerCar.rotation.y = Math.PI; // front faces -z (driving direction)
roadScene.add(playerCar);

// Load once and give each scene its own instance of the same visual model.
const cacheSetup = (async () => {
  const sw = navigator.serviceWorker;
  if (!sw) return;
  await sw.register('./garage-cache.js');
  if (sw.controller) return;
  await new Promise(resolve => {
    const done = () => {
      clearTimeout(timer);
      sw.removeEventListener('controllerchange', done);
      resolve();
    };
    const timer = setTimeout(done, 1500);
    sw.addEventListener('controllerchange', done);
    if (sw.controller) done();
  });
})().catch(() => {});

const playerModelReadyPromise = cacheSetup.then(() => import('./car-model.js?v=6'))
  .then(({ loadPlayerModel }) => loadPlayerModel())
  .then((model) => {
    const garageModel = model.clone(true);
    playerCar.clear();
    playerCar.userData.wheels = []; // GLB wheels remain static in this version.
    playerCar.add(model);
    garageCar.clear();
    garageCar.add(garageModel);
  }).catch((error) => {
    console.warn('Peugeot GLB unavailable; using the original car.', error);
  });

let garageReady = false;
let garageLoading = false;
let garageAssets;
let nitroFlame;
function garageProgress(value) {
  const meter = $('garageProgress');
  meter.value = Math.max(meter.value, Math.floor(value));
  $('garagePercent').textContent = `${faNum(meter.value)}٪`;
}
function loadGarageAssets() {
  if (garageAssets) return garageAssets;
  garageAssets = (async () => {
    await cacheSetup;
    const progress = playerModelReadyPromise.then(() => garageProgress(20));
    const { loadShahin } = await import('./shahin-model.js?v=polished-1');
    const [model] = await Promise.all([loadShahin(event => {
      if (event.total > 0) garageProgress(Math.min(94, 20 + 74 * event.loaded / event.total));
    }), progress]);
    shahinRoad = model.clone(true);
    shahinRoad.visible = false;
    nitroFlame = makeNitroFlame();
    shahinRoad.add(nitroFlame);
    playerCar.add(shahinRoad);
    model.position.y = .015;
    garageBays[1].add(model);
    garageReady = true;
    garageProgress(100);
    try { localStorage.setItem('khaneqeshlaq-garage-prewarm', '1'); } catch { /* optional */ }
  })().catch(error => { garageAssets = null; throw error; });
  return garageAssets;
}
async function prepareGarage() {
  if (garageLoading) return;
  garageLoading = true;
  hideModals();
  setState('loading');
  $('carLoading').classList.remove('hidden');
  $('loadingRetry').hidden = true;
  $('loadingLabel').textContent = 'در حال آماده‌سازی گاراژ…';
  if (!garageAssets) { $('garageProgress').value = 0; garageProgress(0); }
  try {
    await loadGarageAssets();
    await new Promise(resolve => setTimeout(resolve, 150));
    $('carLoading').classList.add('hidden');
    goGarage();
  } catch (error) {
    console.warn('Garage unavailable.', error);
    $('loadingLabel').textContent = 'گاراژ آماده نشد. اتصال اینترنت رو بررسی کن.';
    $('loadingRetry').hidden = false;
  } finally {
    garageLoading = false;
  }
}
$('loadingRetry').addEventListener('click', prepareGarage);
try {
  if (localStorage.getItem('khaneqeshlaq-garage-prewarm')) loadGarageAssets().catch(() => {});
} catch { /* storage unavailable */ }

/* ---------------- traffic ---------------- */
const LANES = [-3.15, 0, 3.15];
const TRAFFIC_COLORS = [0x2f6cdf, 0xf0f0f0, 0x1c1e22, 0xd9d3c4, 0x2a9d6f, 0xe6b13c, 0x9aa1ad, 0x7a2f8f];

const traffic = [];
for (let i = 0; i < 9; i++) {
  const mesh = buildTrafficCar(i % 2 ? 'pride' : 'samand', pick(TRAFFIC_COLORS));
  mesh.rotation.y = Math.PI;
  mesh.visible = false;
  roadScene.add(mesh);
  traffic.push({ mesh, active: false, lane: 0, x: 0, z: 0, speed: 0 });
}

/* ---------------- obstacles ---------------- */
function buildObstacle(kind) {
  const g = new THREE.Group();
  if (kind === 'barrel') {
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.95, 16), new THREE.MeshStandardMaterial({ color: 0xff6a1a, roughness: 0.6 }));
    b.position.y = 0.48;
    const s1 = new THREE.Mesh(new THREE.CylinderGeometry(0.365, 0.365, 0.16, 16), new THREE.MeshStandardMaterial({ color: 0xf4f4f4, roughness: 0.6 })); s1.position.y = 0.66;
    const s2 = s1.clone(); s2.position.y = 0.3;
    g.add(b, s1, s2);
  } else if (kind === 'cone') {
    const c = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.85, 14), new THREE.MeshStandardMaterial({ color: 0xff5a10, roughness: 0.65 }));
    c.position.y = 0.43;
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.07, 0.62), new THREE.MeshStandardMaterial({ color: 0x222222, roughness: 0.8 })); base.position.y = 0.035;
    g.add(c, base);
  } else if (kind === 'barrier') {
    const dark = new THREE.MeshStandardMaterial({color:0x242426,roughness:.68});
    const amber = new THREE.MeshStandardMaterial({color:0xffb729,emissive:0xff9000,emissiveIntensity:.27,roughness:.32});
    const stripes = makeTexture(512, 96, (ctx,w,h) => {
      ctx.fillStyle='#252527';ctx.fillRect(0,0,w,h);ctx.fillStyle='#ffbd38';
      for(let x=60;x<w-35;x+=139){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x+72,0);ctx.lineTo(x+104,h);ctx.lineTo(x+32,h);ctx.fill();}
    });
    const panel = new THREE.MeshStandardMaterial({map:stripes,roughness:.58});
    const box=(w,h,d,x,y,z,r=.035)=>{const m=new THREE.Mesh(new RoundedBoxGeometry(w,h,d,2,r),dark);m.position.set(x,y,z);g.add(m);return m;};
    for(const x of [-.65,.65]) {
      for(const side of [-1,1]) box(.17,1.13,.16,x,.55,side*.17).rotation.x=side*.24;
      box(.24,.09,.24,x,1.115,0).material=amber;
      const lamp=new THREE.Mesh(new THREE.CylinderGeometry(.116,.116,.095,20),[dark,amber,amber]);
      lamp.rotation.x=Math.PI/2;lamp.position.set(x,1.26,0);g.add(lamp);
    }
    box(1.45,.085,.14,0,.20,0);
    for(const y of [.42,.87]) {
      box(1.87,.31,.14,0,y,0,.045);
      for(const side of [-1,1]) {
        const f=new THREE.Mesh(new THREE.PlaneGeometry(1.78,.26),panel);
        f.position.set(0,y,side*.071);if(side<0)f.rotation.y=Math.PI;g.add(f);
      }
    }
  } else {
    const r = new THREE.Mesh(new THREE.DodecahedronGeometry(0.72, 0), new THREE.MeshStandardMaterial({ color: 0x7c776c, roughness: 1, flatShading: true }));
    r.position.y = 0.55; r.scale.set(1.25, 0.95, 1.1);
    g.add(r);
  }
  g.traverse((o) => { if (o.isMesh) { o.castShadow = true; } });
  return g;
}

const obstacles = [];
for (let i = 0; i < 6; i++) {
  const holder = new THREE.Group();
  const kinds = ['barrel', 'cone', 'barrier', 'rock'];
  holder.add(...kinds.map((k) => buildObstacle(k)));
  holder.children.forEach((c, idx) => { c.userData.kind = kinds[idx]; c.visible = false; });
  holder.visible = false;
  roadScene.add(holder);
  obstacles.push({ mesh: holder, active: false, lane: 0, x: 0, z: 0 });
}
function setObstacleKind(o, kind) {
  o.mesh.children.forEach((c) => { c.visible = c.userData.kind === kind; });
}

/* ---------------- coins ---------------- */
const coins = [];
for (let i = 0; i < 90; i++) {
  const mesh = makeCoin();
  mesh.visible = false;
  mesh.castShadow = true;
  roadScene.add(mesh);
  coins.push({ mesh, active: false, x: 0, z: 0 });
}

/* =====================================================================
   GAME STATE
   ===================================================================== */
const G = {
  state: 'loading',
  name: 'راننده',
  coins: 0, level: 1, lives: 3,
  dist: 0,            // km
  speed: 0,           // m/s
  maxKmh: 140,
  x: 0, targetX: 0, yaw: 0,
  nextSpeedKm: 0,
  invuln: 0, time: 0,
  camMode: 0,
  biome: 0,
  best: 0,
};

let coinSpawnZ = -60;
let lastHud = 0;
const keys = { left: false, right: false, gas: false, brake: false };
const touch = { left: false, right: false, gas: false, brake: false, down: false, hold: 0 };
const tmpColor = new THREE.Color();
const camPos = new THREE.Vector3(0, 4.15, 10.6);
const camLook = new THREE.Vector3(0, 0.35, -13);
const tmpV = new THREE.Vector3();

/* ---------------- world helpers ---------------- */
function resetWorld() {
  traffic.forEach((c) => { c.active = false; c.mesh.visible = false; });
  obstacles.forEach((o) => { o.active = false; o.mesh.visible = false; });
  coins.forEach((c) => { c.active = false; c.mesh.visible = false; });
  coinSpawnZ = -55;
  while (coinSpawnZ > -320) spawnCoinBatch();
  // initial traffic ahead
  for (let i = 0; i < 3; i++) spawnTrafficCar(-140 - i * 85);
  spawnObstacle(-200, 'barrier');
}

function spawnTrafficCar(z = -310 - rand(0, 55)) {
  const c = traffic.find((t) => !t.active);
  if (!c) return;
  const lanes = LANES.map((_, i) => i).filter(i => !traffic.some(t => t.active && t.lane === i && Math.abs(t.z-z)<64) && !obstacles.some(o => o.active && o.lane === i && Math.abs(o.z-z)<35));
  if (!lanes.length) return;
  const lane = pick(lanes);
  c.active = true; c.lane = lane; c.x = LANES[lane];
  c.z = z;
  c.speed = rand(21, 32);
  c.mesh.position.set(c.x, 0, c.z);
  c.mesh.visible = true;
}

function spawnObstacle(z, kind = pick(['barrier', 'cone', 'barrier', 'barrel'])) {
  const o = obstacles.find((t) => !t.active);
  if (!o) return;
  const lane = (Math.random() * 3) | 0;
  o.active = true; o.lane = lane; o.x = LANES[lane] + rand(-0.35, 0.35);
  o.z = z !== undefined ? z : -320 - rand(0, 90);
  setObstacleKind(o, kind);
  o.mesh.position.set(o.x, 0, o.z);
  o.mesh.visible = true;
}

function spawnCoinBatch() {
  const lane = (Math.random() * 3) | 0;
  const n = 6, spacing = 3.4;
  for (let i = 0; i < n; i++) {
    const c = coins.find((k) => !k.active);
    if (!c) break;
    c.active = true;
    c.x = LANES[lane];
    c.z = coinSpawnZ - i * spacing;
    c.rowIndex = i;
    c.mesh.position.set(c.x, .86, c.z);
    c.mesh.visible = true;
  }
  coinSpawnZ -= n * spacing + rand(24, 49);
}

/* ---------------- input ---------------- */
function setKey(e, down) {
  const tgt = e.target;
  if (tgt && (['INPUT', 'TEXTAREA', 'SELECT'].includes(tgt.tagName) || tgt.isContentEditable)) return;
  const k = e.key.toLowerCase();
  let used = true;
  if (k === 'a' || k === 'arrowleft') keys.left = down;
  else if (k === 'd' || k === 'arrowright') keys.right = down;
  else if (k === 'w' || k === 'arrowup') keys.gas = down;
  else if (k === 's' || k === 'arrowdown') keys.brake = down;
  else used = false;
  if (used) e.preventDefault();
  if (!down) return;
  if (k === 'c') { if (G.state === 'playing') { G.camMode = (G.camMode + 1) % 3; toast(['دوربین: تعقیب', 'دوربین: کاپوت', 'دوربین: نمای دور'][G.camMode]); } }
  if (k === 'm') toggleMute();
  if (k === 'escape' || k === 'p') { if (G.state === 'playing') pauseGame(); else if (G.state === 'paused') resumeGame(); }
}
window.addEventListener('keydown', (e) => setKey(e, true));
window.addEventListener('keyup', (e) => setKey(e, false));

/* ---------------- touch: tap screen halves ---------------- */
const coarse = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
const canvasEl = renderer.domElement;
canvasEl.style.touchAction = 'none';
const touchSide = (e) => (e.clientX / window.innerWidth < 0.5 ? 'left' : 'right');
const applyTouchSide = (side) => { touch.left = side === 'left'; touch.right = side === 'right'; };
canvasEl.addEventListener('pointerdown', (e) => {
  if (!coarse) return;
  e.preventDefault();
  if (G.state !== 'playing') return;
  applyTouchSide(touchSide(e));
  touch.down = true;
  touch.hold = 0.3;          // a quick tap still steers for ~0.3 s
});
canvasEl.addEventListener('pointermove', (e) => {
  if (!coarse || !touch.down) return;
  applyTouchSide(touchSide(e));
});
const clearTouch = () => { touch.down = false; };
canvasEl.addEventListener('pointerup', clearTouch);
canvasEl.addEventListener('pointercancel', clearTouch);
canvasEl.addEventListener('pointerleave', clearTouch);

/* ---------------- audio ---------------- */
const audio = { ctx: null, osc: null, gain: null, filter: null, on: true };
function initAudio() {
  if (audio.ctx) { if (audio.ctx.state === 'suspended') audio.ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  try {
    audio.ctx = new AC();
    const osc = audio.ctx.createOscillator(); osc.type = 'sawtooth';
    const osc2 = audio.ctx.createOscillator(); osc2.type = 'square';
    const filter = audio.ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 500;
    const gain = audio.ctx.createGain(); gain.gain.value = 0;
    osc.connect(filter); osc2.connect(filter); filter.connect(gain); gain.connect(audio.ctx.destination);
    osc.start(); osc2.start();
    audio.osc = osc; audio.osc2 = osc2; audio.gain = gain; audio.filter = filter;
  } catch (err) { audio.ctx = null; }
}
let engRpm = 900, engGear = 1;
function updateEngine(dt = 0.016) {
  if (!audio.ctx || !audio.osc) return;
  const kmh = G.speed * 3.6;
  // 5-speed gearbox: rpm rises within a gear, drops on upshift
  const gearTop = [0, 42, 78, 118, 165, 400];
  let g = 1;
  while (g < 5 && kmh > gearTop[g]) g++;
  if (g !== engGear) { engGear = g; }
  const lo = gearTop[g - 1], hi = gearTop[g];
  const frac = Math.min(1, Math.max(0, (kmh - lo) / (hi - lo)));
  const targetRpm = G.state === 'playing' ? 950 + frac * 5200 + (keys.up ? 350 : 0) : 850;
  engRpm += (targetRpm - engRpm) * Math.min(1, dt * 6);
  const t = audio.ctx.currentTime;
  const base = engRpm / 60 * 2;                       // firing frequency (2 cyl events / rev)
  const wobble = Math.sin(performance.now() * 0.011) * 3 + Math.sin(performance.now() * 0.031) * 1.4;
  audio.osc.frequency.setTargetAtTime(base + wobble, t, 0.035);
  audio.osc2.frequency.setTargetAtTime(base * 0.5 + wobble * 0.4, t, 0.035);
  audio.filter.frequency.setTargetAtTime(280 + (engRpm / 6000) * 2400 + (keys.up ? 500 : 0), t, 0.06);
  const load = (keys.up ? 1 : 0.55);
  const vol = audio.on && G.state === 'playing' ? (0.012 + (engRpm / 6000) * 0.045) * load : 0;
  audio.gain.gain.setTargetAtTime(vol, t, 0.08);
}
function beep(freq = 880, dur = 0.09, type = 'triangle', vol = 0.07) {
  if (!audio.ctx || !audio.on) return;
  const t = audio.ctx.currentTime;
  const o = audio.ctx.createOscillator(); const g = audio.ctx.createGain();
  o.type = type; o.frequency.value = freq;
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(audio.ctx.destination);
  o.start(t); o.stop(t + dur + 0.03);
}
function toggleMute() {
  audio.on = !audio.on;
}

/* ---------------- HUD ---------------- */
const gaugeArc = $('gaugeArc');
const needle = $('needle');
const GAUGE_START = 135, GAUGE_SWEEP = 270, GAUGE_R = 82, GAUGE_MAX = 350;
function polar(cx, cy, r, deg) { const a = (deg * Math.PI) / 180; return [cx + r * Math.cos(a), cy + r * Math.sin(a)]; }
function arcPath(from, to) {
  const [x1, y1] = polar(110, 110, GAUGE_R, from);
  const [x2, y2] = polar(110, 110, GAUGE_R, to);
  const large = to - from > 180 ? 1 : 0;
  return `M ${x1.toFixed(2)} ${y1.toFixed(2)} A ${GAUGE_R} ${GAUGE_R} 0 ${large} 1 ${x2.toFixed(2)} ${y2.toFixed(2)}`;
}
(function initGauge() {
  $('gaugeTrack').setAttribute('d', arcPath(GAUGE_START, GAUGE_START + GAUGE_SWEEP));
  const ticks = $('gaugeTicks');
  const NS = 'http://www.w3.org/2000/svg';
  for (let i = 0; i <= 24; i++) {
    const deg = GAUGE_START + (GAUGE_SWEEP * i) / 24;
    const major = i % 3 === 0;
    const [x1, y1] = polar(110, 110, major ? 66 : 71, deg);
    const [x2, y2] = polar(110, 110, 77, deg);
    const line = document.createElementNS(NS, 'line');
    line.setAttribute('x1', x1.toFixed(1)); line.setAttribute('y1', y1.toFixed(1));
    line.setAttribute('x2', x2.toFixed(1)); line.setAttribute('y2', y2.toFixed(1));
    line.setAttribute('stroke', major ? 'rgba(255,255,255,.65)' : 'rgba(255,255,255,.25)');
    line.setAttribute('stroke-width', major ? '2' : '1.2');
    ticks.appendChild(line);
    if (major) {
      const [lx, ly] = polar(110, 110, 54, deg);
      const tx = document.createElementNS(NS, 'text');
      tx.setAttribute('x', lx.toFixed(1)); tx.setAttribute('y', ly.toFixed(1));
      tx.setAttribute('fill', 'rgba(200,210,225,.75)');
      tx.setAttribute('font-size', '9');
      tx.setAttribute('text-anchor', 'middle'); tx.setAttribute('dominant-baseline', 'middle');
      tx.textContent = String((i / 24) * GAUGE_MAX);
      ticks.appendChild(tx);
    }
  }
})();

function setGauge(kmh) {
  const frac = clamp(kmh / GAUGE_MAX, 0, 1);
  if (frac < 0.005) gaugeArc.setAttribute('d', '');
  else gaugeArc.setAttribute('d', arcPath(GAUGE_START, GAUGE_START + GAUGE_SWEEP * frac));
  needle.setAttribute('transform', `rotate(${(GAUGE_START + GAUGE_SWEEP * frac - 270).toFixed(1)} 110 110)`);
}

const NITRO_COST = 50;
let nitroTime = 0;
let nitroUsed = 0;
function makeNitroFlame() {
  const flame = new THREE.Group();
  flame.position.set(.56, .34, -2.17);
  flame.visible = false;
  for (const [radius, length, color, opacity] of [[.115, .81, 0xff392d, .68], [.082, .57, 0x2255ff, .90], [.046, .33, 0x7eeeff, .95]]) {
    const jet = new THREE.Mesh(new THREE.ConeGeometry(radius, length, 12), new THREE.MeshBasicMaterial({ color, transparent:true, opacity, depthWrite:false, blending:THREE.AdditiveBlending }));
    jet.rotation.x = -Math.PI / 2;
    jet.position.z = -length / 2;
    flame.add(jet);
  }
  return flame;
}
$('nitroBtn').addEventListener('click', () => {
  if (G.state !== 'playing' || garageSelection !== 1 || nitroTime > 0 || G.coins - nitroUsed < NITRO_COST) return;
  nitroUsed += NITRO_COST;
  nitroTime = 4;
  toast('نیترو فعال شد!');
  updateHud();
});
function updateHud() {
  const charge = Math.min(NITRO_COST, G.coins - nitroUsed);
  $('nitroBtn').disabled = nitroTime > 0 || charge < NITRO_COST;
  $('nitroStatus').textContent = nitroTime > 0 ? `${faNum(Math.ceil(nitroTime))} ثانیه` : charge === NITRO_COST ? 'آماده' : `${faNum(charge)} / ۵۰`;
  const kmh = G.speed * 3.6;
  $('hSpeed').textContent = faNum(Math.round(kmh));
  $('hOdo').textContent = faNum(G.dist.toFixed(2));
  $('hDist').textContent = faNum(G.dist.toFixed(1));
  $('hCoins').textContent = faNum(G.coins);
  $('hLevel').textContent = faNum(G.level);
  $('coinBar').style.width = ((G.coins % 30) / 30 * 100) + '%';
  $('livesChip').setAttribute('aria-label', `${faNum(G.lives)} جان`);
  Array.from($('livesChip').children).forEach((heart,i) => heart.classList.toggle('lost', i >= G.lives));
  setGauge(kmh);
  $('specSpeed').textContent = faNum(G.maxKmh) + ' km/h';
  $('specCoins').textContent = faNum(G.coins);
}

function toast(text, cls = '') {
  const wrap = $('toastWrap');
  const el = document.createElement('div');
  el.className = 'toast ' + cls;
  el.textContent = text;
  wrap.appendChild(el);
  while (wrap.children.length > 3) wrap.removeChild(wrap.firstChild);
  setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 400); }, 2000);
}

function flashScreen() {
  const f = $('flash');
  f.classList.add('on');
  setTimeout(() => f.classList.remove('on'), 110);
}

const gameRadio = $('gameRadio');
const radioButton = $('btnRadio');
let radioWanted = false;
let radioRequest = 0;
async function syncRadio() {
  const request = ++radioRequest;
  if (!radioWanted || G.state !== 'playing') {
    gameRadio.pause();
    radioButton.setAttribute('aria-pressed', 'false');
    return;
  }
  if (!gameRadio.getAttribute('src') || gameRadio.error) gameRadio.src = './audio/radio.mp3';
  radioButton.setAttribute('aria-pressed', 'true');
  try {
    await gameRadio.play();
  } catch {
    if (request !== radioRequest) return;
    radioWanted = false;
    radioButton.setAttribute('aria-pressed', 'false');
    toast('رادیو پخش نشد؛ فایل audio/radio.mp3 را بررسی کن.');
  }
}

/* ---------------- game flow ---------------- */
function setState(s) {
  G.state = s;
  $('hudActions').hidden = s !== 'playing';
  if (s !== 'paused' && s !== 'playing') radioWanted = false;
  syncRadio();
  $('nitroBtn').hidden = s !== 'playing' || garageSelection !== 1;
  if (nitroFlame && s !== 'playing') nitroFlame.visible = false;
  $('startScreen').classList.toggle('hidden', s !== 'start');
  $('garageUI').classList.toggle('hidden', s !== 'garage');
  $('hud').classList.toggle('hidden', !(s === 'playing' || s === 'paused' || s === 'over'));
  $('vignette').classList.toggle('hidden', !(s === 'playing' || s === 'paused' || s === 'over'));
  garageControls.enabled = (s === 'start' || s === 'garage');
  showGarageSelection();
}

function goStart() {
  $('playerName').value = '';
  $('playerName').dir = 'auto';
  $('nameHint').textContent = '';
  hideModals();
  setState('start');
  garageControls.target.set(-1.15, 0.78, 0);
  garageCam.position.set(3.6, 2.2, 6.6);
  garageControls.autoRotate = true;
  garageControls.autoRotateSpeed = 0.55;
}
const recordKey = 'p206_run_history';
const recordLimit = 50;
let runHistory = [];
try {
  const saved = JSON.parse(localStorage.getItem(recordKey));
  if (Array.isArray(saved)) runHistory = saved.filter(run => run &&
    typeof run.name === 'string' && Number.isFinite(run.distance) && run.distance >= 0
  ).slice(0, recordLimit);
} catch { /* Keep an in-memory history if storage is unavailable. */ }

function renderRunHistory() {
  const [latest] = runHistory;
  $('lastRunSummary').textContent = latest
    ? `آخرین بازی: ${latest.name} · ${faNum(latest.distance.toFixed(1))} کیلومتر`
    : 'هنوز رکوردی ثبت نشده';
  const list = $('runHistoryList');
  list.replaceChildren(...runHistory.map(run => {
    const row = document.createElement('li');
    const name = document.createElement('bdi');
    name.textContent = run.name;
    row.append(name, ` · ${faNum(run.distance.toFixed(1))} کیلومتر`);
    return row;
  }));
  $('runHistoryEmpty').hidden = !!latest;
}

function goGarage() {
  if (!garageReady) { prepareGarage(); return; }
  renderRunHistory();
  hideModals();
  setState('garage');
  $('gName').textContent = G.name;
  $('gAvatar').textContent = G.name.trim().charAt(0) || 'ر';
  frameGarageCar();
  garageControls.autoRotate = true;
  garageControls.autoRotateSpeed = 0.9;
  updateHud();
}
function startRun() {
  if (!garageReady || bayTransition) return;
  if (shahinRoad) {
    for (const visual of playerCar.children) {
      visual.visible = visual === shahinRoad ? garageSelection === 1 : garageSelection === 0;
    }
  }
  hideModals();
  initAudio();
  nitroUsed = 0; nitroTime = 0;
  G.coins = 0; G.level = 1; G.lives = 3; G.dist = 0; G.speed = 0; G.maxKmh = 240;
  G.nextSpeedKm = rand(3, 5);
  G.x = 0; G.targetX = 0; G.yaw = 0; G.invuln = 0; G.time = 0; G.camMode = 0;
  G.biome = 0;
  playerCar.position.set(0, 0, 0);
  playerCar.rotation.set(0, Math.PI, 0);
  playerCar.visible = true;
  resetWorld();
  camPos.set(0, 3.05, 8.4); camLook.set(0, 1, -10);
  roadCam.fov = 56; roadCam.updateProjectionMatrix();
  setState('playing');
  updateHud();
  toast(`${G.name} عزیز، جاده منتظرته! 🏁`, 'gold');
}
function pauseGame() {
  if (G.state !== 'playing') return;
  setState('paused');
  $('pCoins').textContent = faNum(G.coins);
  $('pDist').textContent = faNum(G.dist.toFixed(1));
  $('pLevel').textContent = faNum(G.level);
  $('pauseModal').classList.remove('hidden');
  $('btnResume').focus({ preventScroll: true });
}
function resumeGame() {
  if (G.state !== 'paused') return;
  $('pauseModal').classList.add('hidden');
  setState('playing');
  lastFrame = performance.now();
}
function gameOver() {
  if (G.state !== 'playing') return;
  setState('over');
  G.best = Math.max(G.best, G.dist);
  runHistory.unshift({ name: G.name, distance: G.dist });
  runHistory.length = Math.min(runHistory.length, recordLimit);
  try { localStorage.setItem(recordKey, JSON.stringify(runHistory)); } catch { /* Keep the in-memory history. */ }
  $('oCoins').textContent = faNum(G.coins);
  $('oDist').textContent = faNum(G.dist.toFixed(1));
  $('oLevel').textContent = faNum(G.level);
  $('oBest').textContent = faNum(G.best.toFixed(1));
  $('overModal').classList.remove('hidden');
  beep(120, 0.5, 'sawtooth', 0.12);
}
function hideModals() {
  $('pauseModal').classList.add('hidden');
  $('overModal').classList.add('hidden');
}

/* ---------------- gameplay update ---------------- */
function crash() {
  if (G.invuln > 0) return;
  G.lives--;
  G.speed *= 0.32;
  G.invuln = 1.8;
  flashScreen();
  beep(90, 0.32, 'sawtooth', 0.14);
  updateHud();
  if (G.lives <= 0) gameOver();
  else toast(`آخ! ${faNum(G.lives)} جان باقی مونده`, '');
}

function updateGame(dt) {
  G.time += dt;

  // ---- input / steering ----
  if (touch.hold > 0) touch.hold = Math.max(0, touch.hold - dt);
  if (!touch.down && touch.hold <= 0) { touch.left = false; touch.right = false; }
  let steer = 0;
  if (keys.left || touch.left) steer -= 1;
  if (keys.right || touch.right) steer += 1;
  const brake = keys.brake || touch.brake;
  const gas = keys.gas || touch.gas || coarse;

  G.targetX = clamp(G.targetX + steer * 8.2 * dt, -3.9, 3.9);
  G.x = lerp(G.x, G.targetX, 1 - Math.exp(-13 * dt));

  const boosting = nitroTime > 0 && !brake;
  nitroTime = Math.max(0, nitroTime - dt);
  if (nitroFlame) {
    nitroFlame.visible = boosting;
    if (boosting) nitroFlame.scale.set(rand(.75, 1.2), rand(.75, 1.2), rand(.75, 1.35));
  }
  const maxSpeed = (G.maxKmh + (boosting ? 65 : 0)) / 3.6;
  if (brake) G.speed = Math.max(0, G.speed - 30 * dt);
  else if (G.speed < maxSpeed) G.speed = Math.min(maxSpeed, G.speed + (boosting ? 28 : gas ? 15 : 9.5) * dt);
  else G.speed = Math.max(maxSpeed, G.speed - 8 * dt);

  const dz = G.speed * dt;
  G.dist += dz / 1000;
  bend = roadFrame(G.dist * 1000);
  bendRoad(bend);
  if (G.dist >= G.nextSpeedKm) {
    G.nextSpeedKm += rand(3, 5);
    if (G.maxKmh < 350) {
      G.maxKmh = Math.min(350, G.maxKmh + 12);
      toast(`حداکثر سرعت به ${faNum(G.maxKmh)} کیلومتر بر ساعت رسید!`, 'gold');
      updateHud();
    }
  }
  gravelTex.offset.y += dz*115/ROAD_LEN;

  // ---- player visuals ----
  G.yaw = lerp(G.yaw, steer * 0.075, 1 - Math.exp(-8 * dt));
  playerCar.position.x = G.x;
  playerCar.position.y = Math.sin(G.time * 19) * 0.004 * clamp(G.speed / 30, 0, 1);
  playerCar.rotation.y = Math.PI + G.yaw;
  playerCar.rotation.z = lerp(playerCar.rotation.z, -steer * 0.05 * clamp(G.speed / 18, 0, 1), 1 - Math.exp(-8 * dt));
  playerCar.userData.wheels.forEach((w) => { w.rotation.x -= (G.speed * dt) / (WHEEL_DIAMETER / 2); });

  if (G.invuln > 0) {
    G.invuln -= dt;
    playerCar.visible = Math.floor(G.time * 14) % 2 === 0;
    if (G.invuln <= 0) playerCar.visible = true;
  }

  // ---- scroll world ----
  const roadOffset = (roadMaps[0].offset.y + dz / ROAD_TILE) % 1;
  for (const texture of roadMaps) texture.offset.y = roadOffset;
  groundTex.offset.y += dz / (GROUND_SIZE / GROUND_REPEAT);

  for (const s of scenery) {
    s.position.z += dz;
    if (s.position.z > 42) {
      s.position.z -= 38 * 10;
      s.userData.baseX = s.userData.side * rand(10, 52);
      dressScenery(s, BIOMES[G.biome].key);
    }
    s.position.x = (s.userData.baseX ??= s.position.x) + bend(s.position.z);
  }
  for (const p of posts) {
    p.position.z += dz;
    if (p.position.z > 42) p.position.z -= 9 * 24;
    p.position.x = (p.userData.baseX ??= p.position.x) + bend(p.position.z);
  }

  // ---- biome ----
  const bIdx = Math.floor(G.dist / 0.7) % 3;
  if (bIdx !== G.biome) {
    G.biome = bIdx;
    toast(`وارد ${BIOMES[bIdx].name} شدی!`);
  }
  const B = BIOMES[G.biome];
  const k = 1 - Math.exp(-0.9 * dt);
  groundMat.color.lerp(B.ground, k);
  roadScene.fog.color.lerp(B.fog, k);
  skyMat.uniforms.horizon.value.lerp(B.horizon, k);
  skyMat.uniforms.top.value.lerp(B.top, k);
  hemi.color.lerp(tmpColor.copy(B.horizon).lerp(new THREE.Color(0xffffff), 0.4), k);

  // ---- traffic ----
  let activeTraffic = 0;
  for (const c of traffic) {
    if (!c.active) continue;
    c.z += dz - c.speed * dt;
    c.mesh.position.set(c.x + bend(c.z),0,c.z);
    c.mesh.rotation.y = Math.PI + Math.atan2(bend(c.z-1)-bend(c.z+1),2) * -1;
    for (const wheel of c.mesh.userData.wheels) wheel.rotation.x += c.speed * dt / wheel.userData.radius;
    if (c.z > 45 || c.z < -490) { c.active = false; c.mesh.visible = false; }
    else activeTraffic++;
  }
  if (activeTraffic < Math.min(3 + G.level, 8)) spawnTrafficCar();

  // ---- obstacles ----
  let activeObs = 0;
  for (const o of obstacles) {
    if (!o.active) continue;
    activeObs++;
    o.z += dz;
    o.mesh.position.set(o.x+bend(o.z),0,o.z);
    o.mesh.rotation.y = Math.atan2(bend(o.z+1)-bend(o.z-1),2);
    if (o.z > 45) { o.active = false; o.mesh.visible = false; }
  }
  const targetObs = Math.min(1 + Math.floor(G.level / 2), 6);
  if (activeObs < targetObs) {
    const lane = (Math.random() * 3) | 0;
    let clear = true;
    for (const o of obstacles) if (o.active && o.lane === lane && o.z < -220) { clear = false; break; }
    if (clear) spawnObstacle();
  }

  // ---- coins ----
  for (const c of coins) {
    if (!c.active) continue;
    c.z += dz;
    const first = c.z + c.rowIndex * 3.4;
    c.mesh.position.x = c.x + lerp(bend(first),bend(first-17),c.rowIndex/5);
    c.mesh.position.z = c.z;
    c.mesh.rotation.y = .19*Math.sin(G.time*2.3);
    if (c.z > 30) { c.active = false; c.mesh.visible = false; }
  }
  coinSpawnZ += dz;
  while (coinSpawnZ > -325) spawnCoinBatch();

  // ---- collisions ----
  if (G.invuln <= 0) {
    for (const c of traffic) {
      if (!c.active) continue;
      if (Math.abs(c.z) < 3.7 && Math.abs(c.x - G.x) < 1.5) { crash(); break; }
    }
    if (G.invuln <= 0) {
      for (const o of obstacles) {
        if (!o.active) continue;
        if (Math.abs(o.z) < 2.2 && Math.abs(o.x - G.x) < 1.2) { crash(); break; }
      }
    }
  }
  for (const c of coins) {
    if (!c.active) continue;
    if (Math.abs(c.z) < 1.7 && Math.abs(c.mesh.position.x - G.x) < 1.05) {
      c.active = false; c.mesh.visible = false;
      G.coins++;
      beep(1250 + (G.coins % 6) * 90, 0.07, 'triangle', 0.05);
      const newLevel = 1 + Math.floor(G.coins / 30);
      if (newLevel > G.level) {
        G.level = newLevel;
        toast(`🔥 سطح ${faNum(G.level)}!`, 'gold');
        beep(660, 0.12, 'square', 0.07); setTimeout(() => beep(990, 0.16, 'square', 0.07), 110);
      }
      updateHud();
    }
  }

  // ---- camera ----
  let px, py, pz, lx, ly, lz;
  if (G.camMode === 0) { px = G.x * 0.55; py = 4.15; pz = 9.8; lx = G.x * 0.85; ly = 0.35; lz = -13; }
  else if (G.camMode === 1) { px = G.x; py = 1.3; pz = 0.05; lx = G.x; ly = 1.22; lz = -30; }
  else { px = G.x * 0.7; py = 5.8; pz = 12.6; lx = G.x; ly = 0.2; lz = -20; }

  const kc = 1 - Math.exp(-7 * dt);
  camPos.lerp(tmpV.set(px, py, pz), kc);
  camLook.lerp(tmpV.set(lx, ly, lz), kc);
  roadCam.position.copy(camPos);
  roadCam.lookAt(camLook);

  const targetFov = 56 + clamp((G.speed * 3.6 - 100) / 140, 0, 1) * 12;
  if (Math.abs(roadCam.fov - targetFov) > 0.05) {
    roadCam.fov = lerp(roadCam.fov, targetFov, 1 - Math.exp(-4 * dt));
    roadCam.updateProjectionMatrix();
  }

  // sun follows player (shadow frustum)
  sun.position.set(45, 85, 35);
}

/* ---------------- main loop ---------------- */
let lastFrame = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const frameMs = now - lastFrame;
  const dt = Math.min(0.05, Math.max(0.0001, frameMs / 1000));
  lastFrame = now;
  sampleGraphics(frameMs, G.state === 'playing', now);

  if (G.state === 'start' || G.state === 'garage' || G.state === 'loading') {
    if (G.state !== 'loading' && now - lastOrbitInteract > 3000) garageControls.autoRotate = true;
    garageControls.update();
    renderer.render(garageScene, garageCam);
  } else {
    if (G.state === 'playing') updateGame(dt);
    else if (G.state === 'over') G.speed = 0;
    renderer.render(roadScene, roadCam);
  }

  updateEngine(dt);
  if (G.state === 'playing' && now - lastHud > 55) { updateHud(); lastHud = now; }
}

/* ---------------- resize ---------------- */
window.addEventListener('resize', () => {
  const w = window.innerWidth, h = window.innerHeight;
  resizeRenderer();
  garageCam.aspect = w / h; garageCam.updateProjectionMatrix();
  if (G.state === 'garage') frameGarageCar();
  roadCam.aspect = w / h; roadCam.updateProjectionMatrix();
});

/* ---------------- UI wiring ---------------- */
$('btnStart').addEventListener('click', () => {
  const name = $('playerName').value.trim();
  if (name.length < 2) {
    $('nameHint').textContent = 'لطفاً یک نام حداقل ۲ حرفی وارد کن!';
    $('playerName').focus();
    return;
  }
  $('nameHint').textContent = '';
  G.name = name;
  initAudio();
  $('hName').textContent = name;
  $('hAvatar').textContent = name.charAt(0);
  goGarage();
});
$('playerName').addEventListener('keydown', (e) => { if (e.key === 'Enter') $('btnStart').click(); });
$('playerName').addEventListener('input', () => { $('nameHint').textContent = ''; $('playerName').dir = /[A-Za-z]/.test($('playerName').value) ? 'ltr' : 'rtl'; });

$('btnDrive').addEventListener('click', startRun);
$('btnBack').addEventListener('click', goStart);
$('btnPause').addEventListener('click', pauseGame);
radioButton.addEventListener('click', () => {
  if (G.state !== 'playing') return;
  radioWanted = !radioWanted;
  syncRadio();
});
$('btnResume').addEventListener('click', resumeGame);
$('btnGarage').addEventListener('click', goGarage);
$('btnAgain').addEventListener('click', startRun);
$('btnGarage2').addEventListener('click', goGarage);

document.addEventListener('visibilitychange', () => { if (document.hidden && G.state === 'playing') pauseGame(); });

/* ---------------- boot ---------------- */
updateHud();
goStart();
requestAnimationFrame(frame);

setTimeout(() => {
  $('loader').classList.add('done');
  setTimeout(() => $('loader').classList.add('hidden'), 600);
}, 500);

// expose for debugging / tests
window.__game = { G, keys, touch, startRun, updateGame, goGarage, goStart, traffic, obstacles, coins, playerCar, roadCam, garageCam, garageControls };
