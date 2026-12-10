'use strict';

/* ============================================================
   PAIGHOR — core engine setup
   ============================================================ */

const canvas = document.getElementById('game');
const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: false,
  powerPreference: 'high-performance'
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.18;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(60, 1, 0.5, 1800);
scene.fog = new THREE.Fog(0xa9c0d4, 180, 850);

const clock = new THREE.Clock();

// fixed game coordinate space: 1980x1020 (landscape)
const BASE_W = 1980;
const BASE_H = 1020;
let W = BASE_W;
let H = BASE_H;

function onResize() {
  // the game root is scaled (cover) to fit the window;
  // the renderer always renders at the fixed base resolution
  renderer.setSize(BASE_W, BASE_H, false);
  camera.aspect = BASE_W / BASE_H;
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', onResize);
onResize();

// scale the fixed game root to cover the window (full screen, horizontal)
function fitGameRoot() {
  const root = document.getElementById('gameRoot');
  if (!root) return;
  const s = Math.max(window.innerWidth / BASE_W, window.innerHeight / BASE_H);
  root.style.transform = 'scale(' + s + ')';
}
window.addEventListener('resize', fitGameRoot);
fitGameRoot();

/* ---------- constants ---------- */
const GRID = 12;               // blocks per side
const CELL = 80;
const ROAD = 16;
const BLOCK = CELL - ROAD;     // 64
const CITY = GRID * CELL + ROAD; // 976, roads around every block
const HALF = CITY / 2;         // 488

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const rand = (a, b) => a + Math.random() * (b - a);
const randInt = (a, b) => Math.floor(rand(a, b + 1));
const damp = (a, b, rate, dt) => lerp(a, b, 1 - Math.exp(-rate * dt));
const pick = (arr) => arr[(Math.random() * arr.length) | 0];

/* ============================================================
   LIGHTING + SKY
   ============================================================ */

const hemi = new THREE.HemisphereLight(0xcfe2f2, 0x40382c, 1.0);
scene.add(hemi);

const ambient = new THREE.AmbientLight(0x2c3a4e, 0.45);
scene.add(ambient);

const sun = new THREE.DirectionalLight(0xffe3b8, 2.0);
sun.position.set(-180, 220, 120);
scene.add(sun);
scene.add(sun.target);

/* cool moonlight so the city never turns pitch black */
const moonLight = new THREE.DirectionalLight(0x9fc0ff, 0);
moonLight.position.set(120, 240, -180);
scene.add(moonLight);
scene.add(moonLight.target);

const skyUniforms = {
  top: { value: new THREE.Color(0x3f6f9f) },
  bottom: { value: new THREE.Color(0xcfdfe9) },
  offset: { value: 0.12 },
  exponent: { value: 0.85 }
};

const sky = new THREE.Mesh(
  new THREE.SphereGeometry(1300, 24, 16),
  new THREE.ShaderMaterial({
    uniforms: skyUniforms,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      uniform vec3 top;
      uniform vec3 bottom;
      uniform float offset;
      uniform float exponent;
      varying vec3 vDir;
      void main() {
        float h = clamp(vDir.y + offset, 0.0, 1.0);
        vec3 col = mix(bottom, top, pow(h, exponent));
        gl_FragColor = vec4(col, 1.0);
      }`
  })
);
sky.frustumCulled = false;
scene.add(sky);

/* ---------- sun, moon, stars, clouds ---------- */

function makeGlowTexture(inner, mid, size) {
  const cv = document.createElement('canvas');
  cv.width = cv.height = size || 128;
  const g = cv.getContext('2d');
  const r = cv.width / 2;
  const grd = g.createRadialGradient(r, r, 0, r, r, r);
  grd.addColorStop(0, inner);
  grd.addColorStop(0.28, mid);
  grd.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, cv.width, cv.height);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const sunSprite = new THREE.Sprite(new THREE.SpriteMaterial({
  map: makeGlowTexture('#fffbe8', 'rgba(255,204,120,0.95)'),
  transparent: true, depthWrite: false, depthTest: false,
  blending: THREE.AdditiveBlending, fog: false
}));
sunSprite.scale.set(190, 190, 1);
sunSprite.renderOrder = -1;
scene.add(sunSprite);

const moonSprite = new THREE.Sprite(new THREE.SpriteMaterial({
  map: makeGlowTexture('#ffffff', 'rgba(190,215,255,0.75)'),
  transparent: true, depthWrite: false, depthTest: false, fog: false
}));
moonSprite.scale.set(105, 105, 1);
moonSprite.renderOrder = -1;
scene.add(moonSprite);

const starGeo = new THREE.BufferGeometry();
{
  const pts = [];
  for (let i = 0; i < 620; i++) {
    const a = Math.random() * Math.PI * 2;
    const y = Math.pow(Math.random(), 0.55);
    const r = Math.sqrt(1 - y * y);
    pts.push(Math.cos(a) * r * 1180, y * 1180 + 30, Math.sin(a) * r * 1180);
  }
  starGeo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
}
const stars = new THREE.Points(starGeo, new THREE.PointsMaterial({
  color: 0xdfe9ff, size: 3.2, sizeAttenuation: false,
  transparent: true, opacity: 0, depthWrite: false, fog: false
}));
stars.frustumCulled = false;
scene.add(stars);

const clouds = [];
{
  const cloudTex = makeGlowTexture('rgba(255,255,255,0.85)', 'rgba(255,255,255,0.4)', 128);
  for (let i = 0; i < 7; i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({
      map: cloudTex, transparent: true, opacity: 0,
      depthWrite: false, depthTest: false, fog: false
    }));
    const a = rand(0, Math.PI * 2);
    const rad = rand(500, 1050);
    s.position.set(Math.cos(a) * rad, rand(170, 330), Math.sin(a) * rad);
    s.scale.set(rand(320, 620), rand(90, 170), 1);
    s.renderOrder = -2;
    scene.add(s);
    clouds.push(s);
  }
}

/* region environment theme (set when a map is loaded) */
let envTheme = null;
let nightAmount = 0;
function setEnvironmentTheme(theme) {
  if (!theme) { envTheme = null; return; }
  envTheme = {
    top: new THREE.Color(theme.top),
    bottom: new THREE.Color(theme.bottom),
    haze: new THREE.Color(theme.haze),
    fogNear: theme.fogNear != null ? theme.fogNear : 190,
    fogFar: theme.fogFar != null ? theme.fogFar : 900
  };
  scene.fog.near = envTheme.fogNear;
  scene.fog.far = envTheme.fogFar;
}

/* day / night palette */
const SKY_DAY_TOP = new THREE.Color(0x3d6fa6);
const SKY_DAY_BOTTOM = new THREE.Color(0xc6d8e4);
const SKY_NIGHT_TOP = new THREE.Color(0x0a1526);
const SKY_NIGHT_BOTTOM = new THREE.Color(0x243750);
const DUSK_COLOR = new THREE.Color(0xff8a4e);
const FOG_DAY = new THREE.Color(0xb9cbd8);
const FOG_NIGHT = new THREE.Color(0x172434);
const GROUND_NIGHT = new THREE.Color(0x1d2634);

const windowMaterials = [];

function updateEnvironment(hours) {
  // hours: 0..24
  const sunHeight = Math.sin(((hours - 6) / 12) * Math.PI); // -1..1
  const day = clamp(sunHeight, 0, 1);
  const dusk = clamp(1 - Math.abs(sunHeight) * 2.6, 0, 1);
  const night = 1 - day;
  nightAmount = night;

  const top = SKY_NIGHT_TOP.clone().lerp(SKY_DAY_TOP, day);
  const bottom = SKY_NIGHT_BOTTOM.clone().lerp(SKY_DAY_BOTTOM, day);
  if (dusk > 0.01) {
    bottom.lerp(DUSK_COLOR, dusk * 0.55);
    top.lerp(DUSK_COLOR, dusk * 0.12);
  }

  if (envTheme) {
    top.lerp(envTheme.top, 0.42);
    bottom.lerp(envTheme.bottom, 0.42);
  }

  skyUniforms.top.value.copy(top);
  skyUniforms.bottom.value.copy(bottom);

  const fog = FOG_NIGHT.clone().lerp(FOG_DAY, day);
  if (dusk > 0.01) fog.lerp(DUSK_COLOR, dusk * 0.22);
  if (envTheme) {
    fog.lerp(envTheme.haze, 0.4);
    scene.fog.near = envTheme.fogNear;
    scene.fog.far = envTheme.fogFar;
  }
  scene.fog.color.copy(fog);
  scene.background = fog.clone();

  const angle = ((hours - 6) / 24) * Math.PI * 2;
  sun.position.set(Math.cos(angle) * 260, Math.max(18, sunHeight * 260), Math.sin(angle) * 140);
  sun.intensity = 0.45 + day * 2.5;
  sun.color.setHSL(0.11, 0.55 - day * 0.2, 0.55 + day * 0.25);
  moonLight.position.set(-Math.cos(angle) * 220, Math.max(40, -sunHeight * 230), -Math.sin(angle) * 180);
  moonLight.intensity = night * 0.95;
  renderer.toneMappingExposure = 1.12 + night * 0.3;

  // sky ornaments
  const sdx = Math.cos(angle);
  const sdy = sunHeight;
  const sdz = Math.sin(angle) * 0.55;
  const sl = Math.hypot(sdx, sdy, sdz) || 1;
  sunSprite.position.set((sdx / sl) * 1160, (sdy / sl) * 1160, (sdz / sl) * 1160);
  moonSprite.position.set((-sdx / sl) * 1160, (-sdy / sl) * 1160, (-sdz / sl) * 1160);
  sunSprite.material.opacity = clamp(sunHeight * 4 + 0.12, 0, 1);
  moonSprite.material.opacity = clamp(-sunHeight * 3 + 0.04, 0, 1);
  stars.material.opacity = clamp(-sunHeight * 1.9 - 0.05, 0, 0.92);

  const cloudAlpha = clamp(day * 0.5, 0, 0.42);
  for (const c of clouds) {
    c.material.opacity = cloudAlpha;
    c.material.color.setRGB(1, 1, 1).lerp(DUSK_COLOR, dusk * 0.45);
  }

  hemi.intensity = 0.62 + day * 0.95;
  hemi.color.copy(SKY_DAY_TOP).lerp(SKY_NIGHT_TOP, night);
  hemi.groundColor.set(0x4b483d).lerp(GROUND_NIGHT, night);
  ambient.intensity = 0.42 + night * 0.55;

  const win = 0.1 + night * 1.7;
  for (const m of windowMaterials) m.emissiveIntensity = win;
}

/* ============================================================
   SHARED MATERIALS / GEOMETRY
   ============================================================ */

const matBlack = new THREE.MeshStandardMaterial({ color: 0x14171c, roughness: 0.85, metalness: 0.2 });
const matTyre = new THREE.MeshStandardMaterial({ color: 0x0c0d10, roughness: 1 });
const matChrome = new THREE.MeshStandardMaterial({ color: 0xbfc6cc, roughness: 0.3, metalness: 0.9 });
const matGlass = new THREE.MeshStandardMaterial({ color: 0x18242f, roughness: 0.15, metalness: 0.6 });
const matHeadlight = new THREE.MeshStandardMaterial({ color: 0xfff2c8, emissive: 0xffe8a0, emissiveIntensity: 1.4, roughness: 0.3 });
const matTaillight = new THREE.MeshStandardMaterial({ color: 0x55110c, emissive: 0xff2a17, emissiveIntensity: 0.8, roughness: 0.4 });

/* soft fake contact shadow shared by cars, people and props */
const shadowMat = new THREE.MeshBasicMaterial({
  color: 0x000000,
  transparent: true,
  opacity: 0.34,
  depthWrite: false,
  polygonOffset: true,
  polygonOffsetFactor: -2
});

const sharedWheelGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.32, 12);
sharedWheelGeo.rotateZ(Math.PI / 2);

/* ============================================================
   WINDOW TEXTURE FACTORY
   ============================================================ */

function makeWindowTexture(baseHex, glowHex, style) {
  const cw = 128, ch = 256;
  const mapCv = document.createElement('canvas');
  mapCv.width = cw; mapCv.height = ch;
  const m = mapCv.getContext('2d');

  const emCv = document.createElement('canvas');
  emCv.width = cw; emCv.height = ch;
  const e = emCv.getContext('2d');

  const bumpCv = document.createElement('canvas');
  bumpCv.width = cw; bumpCv.height = ch;
  const b = bumpCv.getContext('2d');

  m.fillStyle = baseHex;
  m.fillRect(0, 0, cw, ch);
  e.fillStyle = '#000000';
  e.fillRect(0, 0, cw, ch);

  // base wall material per district
  if (style === 'rawalpindi') {
    // brick courses
    m.strokeStyle = 'rgba(0,0,0,0.16)';
    m.lineWidth = 1;
    for (let y = 0; y < ch; y += 7) {
      m.beginPath(); m.moveTo(0, y); m.lineTo(cw, y); m.stroke();
      const off = ((y / 7) | 0) % 2 ? 6 : 0;
      for (let x = off; x < cw; x += 12) {
        m.beginPath(); m.moveTo(x, y); m.lineTo(x, y + 7); m.stroke();
      }
    }
  } else if (style === 'peshawar') {
    // sandstone banding
    for (let y = 0; y < ch; y += 26) {
      m.fillStyle = `rgba(255,235,190,${rand(0.03, 0.07)})`;
      m.fillRect(0, y, cw, 13);
      m.fillStyle = 'rgba(0,0,0,0.1)';
      m.fillRect(0, y + 25, cw, 1);
    }
  } else {
    // concrete panel seams
    m.strokeStyle = 'rgba(0,0,0,0.1)';
    m.lineWidth = 1;
    for (let x = 0; x < cw; x += 32) {
      m.beginPath(); m.moveTo(x, 0); m.lineTo(x, ch); m.stroke();
    }
    for (let y = 0; y < ch; y += 42) {
      m.beginPath(); m.moveTo(0, y); m.lineTo(cw, y); m.stroke();
    }
  }

  // vertical grime streaks
  for (let i = 0; i < 34; i++) {
    m.fillStyle = `rgba(0,0,0,${rand(0.02, 0.08)})`;
    m.fillRect(rand(0, cw), 0, rand(1, 7), ch);
  }

  const shopH = 50;
  const top = 12;
  const rows = 7;
  const cols = 4;
  const gridH = ch - shopH - top - 10;
  const cellW = (cw - 14) / cols;
  const cellH = gridH / rows;

  // ---- ground-floor shops ----
  m.fillStyle = '#141619';
  m.fillRect(0, ch - shopH, cw, shopH);
  b.fillStyle = '#b0b0b0';
  b.fillRect(0, 0, cw, ch - shopH);

  const signColors = ['#d4552f', '#e0a23a', '#2f7f6c', '#3c5f9e', '#9a3b52', '#76508f', '#c9a23c'];
  const signY = ch - shopH;
  m.fillStyle = signColors[(Math.random() * signColors.length) | 0];
  m.fillRect(2, signY, cw - 4, 11);
  e.fillStyle = 'rgba(255,190,110,0.9)';
  e.fillRect(2, signY, cw - 4, 11);
  // fake shop name blocks
  m.fillStyle = 'rgba(255,255,255,0.85)';
  for (let n = 0; n < 3; n++) m.fillRect(10 + n * 16, signY + 3, rand(6, 11), 4);
  m.fillStyle = 'rgba(0,0,0,0.25)';
  m.fillRect(0, signY + 11, cw, 2);

  const shopCols = 3;
  for (let n = 0; n < shopCols; n++) {
    const sx = 6 + n * ((cw - 12) / shopCols) + 2;
    const sw = (cw - 12) / shopCols - 6;
    const sy = signY + 16;
    const sh = shopH - 20;
    const lit = Math.random() < 0.65;
    m.fillStyle = lit ? 'rgba(255,206,138,0.55)' : 'rgba(30,40,52,0.9)';
    m.fillRect(sx, sy, sw, sh);
    if (lit) {
      e.fillStyle = 'rgba(255,196,120,0.8)';
      e.fillRect(sx, sy, sw, sh);
    }
    // shutter slats
    if (!lit) {
      m.strokeStyle = 'rgba(120,130,140,0.22)';
      m.lineWidth = 1;
      for (let y = sy + 2; y < sy + sh; y += 4) {
        m.beginPath(); m.moveTo(sx, y); m.lineTo(sx + sw, y); m.stroke();
      }
    }
    b.fillStyle = '#404040';
    b.fillRect(sx, sy, sw, sh);
    // awning stripe over a few shops
    if (Math.random() < 0.55) {
      m.fillStyle = signColors[(Math.random() * signColors.length) | 0];
      m.fillRect(sx - 2, sy - 5, sw + 4, 5);
    }
  }

  // ---- upper windows + balconies ----
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = 7 + c * cellW + 4;
      const y = top + r * cellH + 4;
      const w = cellW - 8;
      const h = cellH - 8;
      const lit = Math.random() < 0.38;
      m.fillStyle = lit ? glowHex : 'rgba(15,22,32,0.92)';
      m.fillRect(x, y, w, h);
      if (lit) {
        e.fillStyle = 'rgba(255,214,150,1)';
        e.fillRect(x, y, w, h);
      }
      // window frame + sill
      m.strokeStyle = 'rgba(0,0,0,0.35)';
      m.lineWidth = 1;
      m.strokeRect(x, y, w, h);
      m.fillStyle = 'rgba(255,255,255,0.12)';
      m.fillRect(x - 1, y + h, w + 2, 1.5);
      b.fillStyle = '#202020';
      b.fillRect(x, y, w, h);
      b.fillStyle = '#e0e0e0';
      b.fillRect(x - 1, y + h, w + 2, 2);

      // AC unit
      if (Math.random() < 0.14) {
        m.fillStyle = '#9aa0a2';
        m.fillRect(x + w * 0.55, y + h - 2, w * 0.4, 5);
        m.fillStyle = 'rgba(0,0,0,0.4)';
        m.fillRect(x + w * 0.6, y + h, w * 0.3, 1.5);
      }
    }

    // balcony slab + railing on alternating floors
    if (r % 2 === 1) {
      const by = top + r * cellH + cellH - 7;
      m.fillStyle = 'rgba(0,0,0,0.28)';
      m.fillRect(3, by, cw - 6, 3);
      m.strokeStyle = 'rgba(30,32,34,0.75)';
      m.lineWidth = 1;
      for (let x = 5; x < cw - 4; x += 4) {
        m.beginPath(); m.moveTo(x, by - 6); m.lineTo(x, by); m.stroke();
      }
    }
  }

  // rooftop parapet
  m.fillStyle = 'rgba(0,0,0,0.22)';
  m.fillRect(0, 0, cw, 5);
  m.fillStyle = 'rgba(255,255,255,0.1)';
  m.fillRect(0, 5, cw, 1);

  const map = new THREE.CanvasTexture(mapCv);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = renderer.capabilities.getMaxAnisotropy();

  const emit = new THREE.CanvasTexture(emCv);
  emit.colorSpace = THREE.SRGBColorSpace;
  emit.wrapS = emit.wrapT = THREE.RepeatWrapping;

  const bump = new THREE.CanvasTexture(bumpCv);
  bump.wrapS = bump.wrapT = THREE.RepeatWrapping;

  return { map, emit, bump };
}

/* ============================================================
   AUDIO (synth engine)
   ============================================================ */

let audioCtx = null;
let engineOsc = null;
let engineGain = null;
let engineFilter = null;
let tyreSrc = null;
let tyreGain = null;
let muted = false;

function initAudio() {
  if (audioCtx) {
    if (audioCtx.state === 'suspended') audioCtx.resume();
    return;
  }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;

  audioCtx = new AC();
  const master = audioCtx.createGain();
  master.gain.value = 0.5;
  master.connect(audioCtx.destination);

  engineFilter = audioCtx.createBiquadFilter();
  engineFilter.type = 'lowpass';
  engineFilter.frequency.value = 320;
  engineFilter.Q.value = 3;

  engineGain = audioCtx.createGain();
  engineGain.gain.value = 0.0;

  engineOsc = audioCtx.createOscillator();
  engineOsc.type = 'sawtooth';
  engineOsc.frequency.value = 52;

  const sub = audioCtx.createOscillator();
  sub.type = 'square';
  sub.frequency.value = 26;
  const subGain = audioCtx.createGain();
  subGain.gain.value = 0.35;

  engineOsc.connect(engineFilter);
  sub.connect(subGain);
  subGain.connect(engineFilter);
  engineFilter.connect(engineGain);
  engineGain.connect(master);

  engineOsc.start();
  sub.start();

  // looping filtered noise for tyre screech
  const nlen = Math.floor(audioCtx.sampleRate * 1.1);
  const nbuf = audioCtx.createBuffer(1, nlen, audioCtx.sampleRate);
  const nd = nbuf.getChannelData(0);
  for (let i = 0; i < nlen; i++) nd[i] = (Math.random() * 2 - 1) * 0.7;
  tyreSrc = audioCtx.createBufferSource();
  tyreSrc.buffer = nbuf;
  tyreSrc.loop = true;
  const bp = audioCtx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.value = 1850;
  bp.Q.value = 1.4;
  tyreGain = audioCtx.createGain();
  tyreGain.gain.value = 0;
  tyreSrc.connect(bp);
  bp.connect(tyreGain);
  tyreGain.connect(master);
  tyreSrc.start();
}

function updateEngineSound(speed, throttle, driving) {
  if (!audioCtx || !engineOsc) return;
  const rpm = Math.abs(speed) / 30;
  const targetFreq = 48 + rpm * 95 + Math.max(0, throttle) * 18;
  engineOsc.frequency.setTargetAtTime(targetFreq, audioCtx.currentTime, 0.08);
  engineFilter.frequency.setTargetAtTime(260 + rpm * 900, audioCtx.currentTime, 0.1);
  const vol = driving && !muted ? 0.035 + rpm * 0.07 : 0;
  engineGain.gain.setTargetAtTime(vol, audioCtx.currentTime, 0.12);
}

function beep(freq, dur, vol, type) {
  if (!audioCtx || muted) return;
  const o = audioCtx.createOscillator();
  const g = audioCtx.createGain();
  o.type = type || 'sine';
  o.frequency.value = freq;
  g.gain.setValueAtTime(vol || 0.06, audioCtx.currentTime);
  g.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + dur);
  o.connect(g);
  g.connect(audioCtx.destination);
  o.start();
  o.stop(audioCtx.currentTime + dur);
}

function updateTyreSound(amount) {
  if (!tyreGain || !audioCtx) return;
  const vol = muted ? 0 : clamp(amount, 0, 1) * 0.085;
  tyreGain.gain.setTargetAtTime(vol, audioCtx.currentTime, 0.08);
}

function honk() {
  if (!audioCtx || muted) return;
  const now = audioCtx.currentTime;
  for (const freq of [392, 494]) {
    const o = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    o.type = 'square';
    o.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(0.07, now + 0.02);
    g.gain.setValueAtTime(0.07, now + 0.28);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.4);
    o.connect(g);
    g.connect(audioCtx.destination);
    o.start(now);
    o.stop(now + 0.42);
  }
}
