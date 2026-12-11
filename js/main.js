'use strict';

/* ============================================================
   PAIGHOR  -  game loop, districts, city life, police, missions
   ============================================================ */

let state = 'menu';            // menu | playing | paused | travel | dead
let hours = 9.6;               // 0..24
let nightFactor = 0;
let cash = 12500;
let wanted = 0;
let wantedT = 0;
let copTimer = 0;
let missionCount = 0;
let menuAngle = 0;
let elapsed = 0;
let toastT = 0;
let mmAcc = 0;
let hintTimer = 0;
let pedSepFrame = 0;
let touchUI = false;
let storyMode = true;
let storyDone = false;
let storyStage = 0;
let storyProgress = { islamabad: 0, rawalpindi: 0, peshawar: 0, mansehra: 0 };
let storyShownFor = '';
let storyEndingShown = false;
let pendingTravel = null;
let menuIndex = 0;   // main menu selection
let npcShoutT = 0;
let gameMode = 'story'; // 'story' | 'free'
let izzat = 0; // -100..100
let turf = { mansehra: 0, peshawar: 0, islamabad: 0, rawalpindi: 0 };
let gfxQuality = 'medium';

const DEFAULT_KEYBINDS = {
  forward:'KeyW', backward:'KeyS', left:'KeyA', right:'KeyD',
  sprint:'ShiftLeft', jump:'Space', interact:'KeyE', vehicle:'KeyF',
  fire:'Mouse2', reload:'KeyR', crouch:'KeyC', pause:'Escape',
  map:'KeyM', goals:'KeyG', horn:'KeyH'
};
function loadKeybinds() {
  try {
    const raw = localStorage.getItem('paighor_keybinds');
    if (!raw) return { ...DEFAULT_KEYBINDS };
    const d = JSON.parse(raw);
    return { ...DEFAULT_KEYBINDS, ...(d && typeof d === 'object' ? d : {}) };
  } catch (e) { return { ...DEFAULT_KEYBINDS }; }
}
function saveKeybinds() {
  try { localStorage.setItem('paighor_keybinds', JSON.stringify(keybinds)); } catch (e) {}
}
let keybinds = loadKeybinds();
function bindLabel(code) {
  if (!code) return '?';
  if (code === 'Mouse0') return 'LMB';
  if (code === 'Mouse2') return 'RMB';
  if (code === 'Mouse1') return 'MMB';
  return code.replace('Key','').replace('Digit','').replace('Arrow','Arrow ').replace('Left',' Left').replace('Right',' Right').replace('Control','Ctrl').replace('Shift','Shift').replace('Space','Space').replace('Escape','Esc').trim();
}
function isBindDown(action) {
  const code = keybinds[action];
  if (!code) return false;
  if (code === 'Mouse0') return !!mouseDown0;
  if (code === 'Mouse2') return !!mouseDown2;
  return keys.has(code);
}
let mouseDown0 = false;
let mouseDown2 = false;

/* extended HUD state */
let playerStamina = 350;
const staminaMax = 350;
let playerXp = 0;
let playerLevel = 1;
let xpMax = 15000;
let itemSlot = 1;
let pickupToastT = 0;
let customWaypoint = null;      // user-set map waypoint {x,z,label}
let mapZoom = 1;                // full-map zoom
let playtime = 0;               // seconds this run
let playerArmor = 100;          // armor (white thin bar)
let moneyToastT = 0;            // money +/- toast timer
let moneyToastText = '';
let moneyToastColor = '#9df2ad';
let sessionMoneyEarned = 0;
let lastCash = cash;
let armorMax = 100;
const ITEM_COUNTS = { HEAL: 2, TRAP: 1, POTION: 1 };
const HUD_ITEMS = ['HEAL', 'TRAP', 'POTION'];
const MENU_ITEMS = ['CONTINUE', 'NEW GAME', 'LOAD GAME', 'OPTIONS', 'CREDITS'];
let wpnWheelOpen = false;
let socialWheelOpen = false;
let phoneOpen = false;
let powerCut = false;          // cultural stealth: load-shedding darkness
let vehicleDriveBySide = 0;    // in-vehicle: -1 left window, 0 forward, +1 right window
let vehicleDuck = false;       // in-vehicle: duck below dashboard
let radioStation = 0;          // in-vehicle local radio

const RADIO_STATIONS = [
  { id: 'folk', name: 'Dolphin FM', genre: 'regional folk · khyal / mushaira', tracks: ['Khyal Dhaira', 'Pashto Folk', 'Kashmiri Sufi', 'Lok Geet'] },
  { id: 'fusion', name: 'Vigo Beats', genre: 'fusion tracks', tracks: ['Bazaar Groove', 'Mehran Drift', 'Manshra Rain', 'Punjabi Trap'] },
  { id: 'news', name: 'Safe City Radio', genre: 'breaking news alerts', tracks: ['Traffic bulletin', 'Weather update', 'City alert', 'Court reports'] }
];

const SAVE_KEY = 'paighor_save_v2';
const SAVE_BAK = 'paighor_save_v2_bak';

function saveGame() {
  try {
    if (typeof localStorage === 'undefined') return;
    const payload = JSON.stringify({
      v: 2,
      cash,
      missionCount,
      storyProgress,
      storyDone,
      storyStage,
      muted,
      gameMode,
      izzat,
      turf,
      gfxQuality: (typeof gfxQuality !== 'undefined' ? gfxQuality : 'medium')
    });
    // keep the previous good save as a fallback if the next write is interrupted
    const prev = localStorage.getItem(SAVE_KEY);
    if (prev) {
      try { localStorage.setItem(SAVE_BAK, prev); } catch (e) { /* quota */ }
    }
    localStorage.setItem(SAVE_KEY, payload);
  } catch (e) { /* private mode */ }
}

function applySave(d) {
  if (!d || d.v !== 2) return false;
  if (Number.isFinite(d.cash)) cash = Math.max(0, d.cash);
  if (Number.isFinite(d.missionCount)) missionCount = Math.max(0, Math.floor(d.missionCount));
  if (d.storyProgress && typeof d.storyProgress === 'object') {
    for (const id of REGION_ORDER) {
      const n = Number(d.storyProgress[id]);
      const maxC = (REGIONS[id] && STORY_ACTS[id] && STORY_ACTS[id].chapters) ? STORY_ACTS[id].chapters.length : 5;
      if (Number.isFinite(n)) storyProgress[id] = Math.max(0, Math.min(maxC, Math.floor(n)));
    }
  }
  storyDone = !!d.storyDone;
  storyStage = Number.isFinite(d.storyStage) ? Math.max(0, Math.floor(d.storyStage)) : 0;
  if (typeof d.muted === 'boolean') muted = d.muted;
  if (d.gameMode === 'free' || d.gameMode === 'story') gameMode = d.gameMode;
  if (Number.isFinite(d.izzat)) izzat = Math.max(-100, Math.min(100, d.izzat));
  if (d.turf && typeof d.turf === 'object') { for (const id of REGION_ORDER) { if (Number.isFinite(d.turf[id])) turf[id] = Math.max(0, Math.min(100, d.turf[id])); } }
  if (d.gfxQuality === 'low' || d.gfxQuality === 'medium' || d.gfxQuality === 'high') { gfxQuality = d.gfxQuality; }
  if (storyDone) storyMode = false;
  return true;
}

function loadGame() {
  if (typeof localStorage === 'undefined') return;
  // try the live save, then the backup left by the previous write
  for (const key of [SAVE_KEY, SAVE_BAK]) {
    let raw = null;
    try { raw = localStorage.getItem(key); } catch (e) { return; }
    if (!raw) continue;
    try {
      if (applySave(JSON.parse(raw))) return;
    } catch (e) { /* corrupt: fall through to the backup */ }
  }
}


// adaptive resolution: hold the frame rate on weaker phones by trading pixels
const BASE_PIXEL_RATIO = Math.min(window.devicePixelRatio || 1, 1.75);
let adaptivePixelRatio = BASE_PIXEL_RATIO;
let perfAcc = 0;
let perfFrames = 0;
let perfCooldown = 0;

function adaptResolution(dt) {
  if (typeof renderer === 'undefined' || !renderer || typeof renderer.setPixelRatio !== 'function') return;
  perfAcc += dt;
  perfFrames++;
  if (perfAcc < 3) return;
  const avg = perfAcc / perfFrames;
  perfAcc = 0;
  perfFrames = 0;
  if (perfCooldown > 0) { perfCooldown--; return; }
  if (avg > 0.04 && adaptivePixelRatio > 1) {
    adaptivePixelRatio = Math.max(1, adaptivePixelRatio - 0.15);
    renderer.setPixelRatio(adaptivePixelRatio);
    perfCooldown = 2;
  } else if (avg < 0.0185 && adaptivePixelRatio < BASE_PIXEL_RATIO) {
    adaptivePixelRatio = Math.min(BASE_PIXEL_RATIO, adaptivePixelRatio + 0.1);
    renderer.setPixelRatio(adaptivePixelRatio);
    perfCooldown = 2;
  }
}


const overlay = document.getElementById('overlay');
const hud = document.getElementById('hud');
const elCash = document.getElementById('cash');
const elStars = document.getElementById('stars');
const elMissionDist = document.getElementById('missionDist');
const elMissionLabel = document.getElementById('missionLabel');
const elMissionTitle = document.getElementById('missionTitle');
const elMissionBrief = document.getElementById('missionBrief');
const elMissionStep = document.getElementById('missionStep');
const elRegion = document.getElementById('regionTag');
const elVehicle = document.getElementById('vehicleTag');
const elPrompt = document.getElementById('prompt');
const elSpeed = document.getElementById('speed');
const elGear = document.getElementById('gear');
const elHint = document.getElementById('hint');
const btnFs = document.getElementById('fsBtn');
async function toggleFullscreenLandscape() {
  try {
    if (document.fullscreenElement || document.webkitFullscreenElement) {
      if (screen.orientation && screen.orientation.unlock) try { screen.orientation.unlock(); } catch (e) {}
      if (document.exitFullscreen) await document.exitFullscreen();
      else if (document.webkitExitFullscreen) document.webkitExitFullscreen();
      return;
    }
    const el = document.documentElement;
    if (el.requestFullscreen) await el.requestFullscreen();
    else if (el.webkitRequestFullscreen) await el.webkitRequestFullscreen();
    else if (el.msRequestFullscreen) await el.msRequestFullscreen();
    // Try to lock landscape on phones (works after fullscreen on supported browsers)
    const lock = screen.orientation && screen.orientation.lock ? screen.orientation.lock.bind(screen.orientation) : null;
    if (lock) {
      let ok = false;
      for (const mode of ['landscape', 'landscape-primary', 'landscape-secondary']) {
        try { await lock(mode); ok = true; break; } catch (e) {}
      }
      if (!ok) showToast('Rotate phone to landscape / افقی کریں', '#ffd27a', 2.2);
    } else {
      showToast('Rotate phone to landscape / افقی کریں', '#ffd27a', 2.2);
    }
  } catch (e) {
    try { showToast('Rotate phone to landscape', '#ffd27a', 2.0); } catch (e2) {}
  }
}
if (btnFs) {
  btnFs.addEventListener('click', () => { toggleFullscreenLandscape(); });
}

// HUD quick buttons: phone, full map, exit vehicle, drift, nitro
const hudPhone = document.getElementById('hPhone');
if (hudPhone) {
  hudPhone.addEventListener('click', () => { if (state === 'playing') togglePhone(); });
}
const hudMap = document.getElementById('hMap');
if (hudMap) {
  hudMap.addEventListener('click', () => { if (state === 'playing') toggleBigMap(); });
}
const hudExit = document.getElementById('hExit');
if (hudExit) {
  hudExit.addEventListener('click', () => { if (state === 'playing') toggleVehicle(); });
}
const hudDrift = document.getElementById('hDrift');
if (hudDrift) {
  hudDrift.addEventListener('click', () => { touchDrift = !touchDrift; });
}
const hudNitro = document.getElementById('hNitro');
if (hudNitro) {
  hudNitro.addEventListener('click', () => { touchNitro = !touchNitro; });
}
const btnExit = document.getElementById('btnExit');
const btnMap = document.getElementById('btnMap');
const minimap = document.getElementById('minimap');
const mctx = minimap.getContext('2d');
const compass = document.getElementById('compass');
const cctx = compass ? compass.getContext('2d') : null;
const actCardEl = document.getElementById('actCard');
const actKickerEl = document.getElementById('actKicker');
const actTitleEl = document.getElementById('actTitle');
const actIntroEl = document.getElementById('actIntro');
let actCardT = 0;
const bigMapEl = document.getElementById('bigmap');
const mapCanvas = document.getElementById('mapCanvas');
const mapCtx = mapCanvas ? mapCanvas.getContext('2d') : null;
const mapTitle = document.getElementById('mapTitle');
const mapSub = document.getElementById('mapSub');
const mapSide = document.getElementById('mapSide');
let bigMapOpen = false;
let bigMapAcc = 0;

/* health bar lives in the player card markup */
const hpBar = document.getElementById('hpBar');
const hpFill = document.getElementById('hpFill');

/* clock + weather strip lives under the minimap */
const clockEl = document.getElementById('clock') || document.createElement('div');
if (!clockEl.parentNode) {
  clockEl.id = 'clock';
  hud.appendChild(clockEl);
}

/* real headlights for the player car */
const carHeadlight = new THREE.SpotLight(0xfff1c8, 0, 62, Math.PI / 5.4, 0.55, 1.45);
carHeadlight.position.set(0, 1.1, 2);
scene.add(carHeadlight);
scene.add(carHeadlight.target);

/* toast */
const toastEl = document.createElement('div');
toastEl.style.cssText =
  'position:fixed;left:50%;top:20%;transform:translateX(-50%);z-index:5;' +
  'font:800 16px/1.3 system-ui,sans-serif;letter-spacing:.08em;color:#ffd27a;' +
  'text-shadow:0 2px 12px rgba(0,0,0,.8);opacity:0;transition:opacity .45s;' +
  'pointer-events:none;text-align:center;white-space:nowrap';
document.body.appendChild(toastEl);

/* ============================================================
   setup
   ============================================================ */

buildWorld();
initEffects();
initPlayer();
buildStars();
setupTouchControls();
setupKeyboard();
setupMapUI();
setupOverlay();
loadGame();
applySettings();
setWeather(region.weather);
syncRegionHUD();
spawnMission();
updateEnvironment(hours);
renderer.render(scene, camera);
showMenu();
animate();

function buildStars() {
  elStars.innerHTML = '<b>★</b>'.repeat(5);
}

/* ============================================================
   missions
   ============================================================ */

function randomRoadPoint(minFromPlayer) {
  const p = playerPosition();
  let fallback = { x: 0, z: 0 };
  for (let n = 0; n < 40; n++) {
    const i = randInt(0, GRID);
    const j = randInt(0, GRID);
    const x = i * CELL + ROAD / 2 - HALF + rand(-2.5, 2.5);
    const z = j * CELL + ROAD / 2 - HALF + rand(-2.5, 2.5);
    fallback = { x, z };
    if (Math.hypot(x - p.x, z - p.z) >= minFromPlayer) return { x, z };
  }
  return fallback;
}

function placeMissionMarker(pt) {
  missionMarker.x = pt.x;
  missionMarker.z = pt.z;
  missionMarker.mesh.position.set(pt.x, 0, pt.z);
  missionMarker.mesh.visible = true;
  missionMarker.ring.visible = true;
  missionMarker.beam.visible = true;
  updateMissionHUD();
}

function storyChapter(regionId) {
  const act = (typeof storyAct === 'function') ? storyAct(regionId) : null;
  if (!act || !act.chapters || !act.chapters.length) return null;
  const prog = (typeof storyProgress !== 'undefined' && storyProgress && Number.isFinite(storyProgress[regionId])) ? storyProgress[regionId] : 0;
  const idx = Math.max(0, Math.min(prog, act.chapters.length - 1));
  return act.chapters[idx] || null;
}
if (typeof window !== 'undefined' && typeof window.storyChapter === 'undefined') window.storyChapter = 1;



function storyTotal() {
  let n = 0;
  const order = (typeof REGION_ORDER !== 'undefined') ? REGION_ORDER : Object.keys(STORY_ACTS || {});
  for (const id of order) { const a = (typeof STORY_ACTS!=='undefined' && STORY_ACTS[id]) ? STORY_ACTS[id] : null; if (a && a.chapters) n += a.chapters.length; }
  return n;
}
function storyCompleted() {
  let n = 0;
  const order = (typeof REGION_ORDER !== 'undefined') ? REGION_ORDER : Object.keys(STORY_ACTS || {});
  for (const id of order) { n += Math.max(0, Math.min((storyProgress && storyProgress[id]) || 0, (STORY_ACTS[id] && STORY_ACTS[id].chapters ? STORY_ACTS[id].chapters.length : 0))); }
  return n;
}
function storyAllDone() { return storyCompleted() >= storyTotal() && storyTotal() > 0; }
function storyTargetPoint(kind) {
  const p = (typeof playerPosition === 'function') ? playerPosition() : {x:0,z:0};
  if (kind === 'landmark') {
    // near center-ish landmark/road
    return randomRoadPoint(120);
  }
  if (kind === 'far') {
    return randomRoadPoint(260);
  }
  if (kind === 'park' || kind === 'plaza') {
    return randomRoadPoint(140);
  }
  return randomRoadPoint(150);
}
function spawnMission() {
  if (typeof storyChapter === 'undefined') { window.storyChapter = 1; }
  const act = (typeof storyAct === 'function') ? storyAct(region.id) : null;
  const chapterFn = (typeof storyChapter === 'function') ? storyChapter : (typeof window !== 'undefined' && typeof window.storyChapter === 'function' ? window.storyChapter : null);
  const ch = act ? (chapterFn ? chapterFn(region.id) : null) : null;

  if (!storyMode || storyDone || !ch) {
    if (storyMode && storyAllDone()) storyMode = false;
    placeMissionMarker(randomRoadPoint(150));
    return;
  }

  if (storyStage >= ch.stages.length) storyStage = 0;
  const stage = ch.stages[Math.min(storyStage, ch.stages.length - 1)];

  let pt = storyTargetPoint(stage.at);
  const p = playerPosition();
  if (!pt || Math.hypot(pt.x - p.x, pt.z - p.z) < 80) pt = randomRoadPoint(150);
  placeMissionMarker(pt);
}

function updateMissionHUD() {
  if (!missionMarker.mesh) return;
  const p = playerPosition();
  const d = Math.hypot(missionMarker.x - p.x, missionMarker.z - p.z);
  elMissionDist.textContent = Math.round(d) + ' m';

  const act = storyAct(region.id);
  const ch = act ? storyChapter(region.id) : null;

  if (storyMode && !storyDone && ch) {
    const idx = Math.min(storyStage, ch.stages.length - 1);
    elMissionLabel.textContent = act.act + ' · ' + act.title;
    elMissionTitle.textContent = ch.title;
    elMissionBrief.textContent = ch.stages[idx].brief;
    elMissionStep.textContent = 'STAGE ' + (idx + 1) + ' / ' + ch.stages.length;
  } else {
    elMissionLabel.textContent = region.missionLabel + ' · FREE ROAM';
    elMissionTitle.textContent = region.missionText;
    elMissionBrief.textContent = 'Endless contract. Reach the gold marker to get paid.';
    elMissionStep.textContent = 'CONTRACT';
  }
}

function nextStoryRegion() {
  for (const id of REGION_ORDER) {
    const act = storyAct(id);
    if (act && storyProgress[id] < act.chapters.length) return id;
  }
  return null;
}

function updateMission() {
  if (!missionMarker.mesh || !missionMarker.mesh.visible) return;
  const p = playerPosition();
  const d = Math.hypot(missionMarker.x - p.x, missionMarker.z - p.z);
  elMissionDist.textContent = Math.round(d) + ' m';

  if (d >= 7) return;

  missionCount++;
  gainXp(50);
  showPickupToast('+24% Health added to the Medicine Pouch');
  pc.health = Math.min(pc.maxHealth, pc.health + pc.maxHealth * 0.16);

  if (storyMode && !storyDone) {
    const act = storyAct(region.id);
    const ch = act ? storyChapter(region.id) : null;
    if (ch) {
      const stages = ch.stages.length;
      const reward = Math.max(240, Math.round((ch.reward / stages) * region.reward));
      cash += reward;
      saveGame();
      beep(660, 0.1, 0.06, 'triangle');
      setTimeout(() => beep(880, 0.14, 0.06, 'triangle'), 110);

      if (storyStage + 1 < stages) {
        storyStage++;
        showToast('STAGE CLEAR   +Rs ' + reward + '   ·   NEXT: ' + ch.stages[storyStage].brief, '#8ef0a2', 3.4);
        spawnMission();
        return;
      }

      storyProgress[region.id] = Math.min(storyProgress[region.id] + 1, act.chapters.length);
      storyStage = 0;
      saveGame();

      const actDone = storyProgress[region.id] >= act.chapters.length;
      if (storyAllDone()) {
        storyDone = true;
        storyMode = false;
        cash += 15000;
        saveGame();
        showToast('THE PAIGHOR RUN IS COMPLETE   +Rs ' + reward, '#ffd27a', 4);
        setTimeout(() => beep(980, 0.2, 0.07, 'triangle'), 220);
        setTimeout(showEnding, 900);
        return;
      }

      let nextId = null;
      if (actDone) nextId = nextStoryRegion();
      showToast(actDone
        ? (nextId
            ? act.act + ' COMPLETE   +Rs ' + reward + '   ·   ROUTE SET FOR ' + REGIONS[nextId].name
            : act.act + ' COMPLETE   +Rs ' + reward)
        : 'CHAPTER COMPLETE   +Rs ' + reward, actDone ? '#ffd27a' : '#8ef0a2', 3.2);
      if (actDone) {
        showActCard(act.act + ' · COMPLETE', act.title,
          nextId ? 'Act cleared. The road bends toward ' + REGIONS[nextId].name + '.' : 'Act cleared. Final run.');
        if (nextId) pendingTravel = { id: nextId, t: 2.6 };
      }
      spawnMission();
      return;
    }
  }

  const reward = Math.round((1500 + missionCount * 150) * region.reward);
  cash += reward;
  saveGame();
  showToast(region.missionText + ' COMPLETE   +Rs ' + reward, '#8ef0a2');
  beep(660, 0.1, 0.06, 'triangle');
  setTimeout(() => beep(880, 0.14, 0.06, 'triangle'), 110);
  spawnMission();
}

/* ---- story presentation / persistence ---- */

function showActCard(kicker, title, intro) {
  if (!actCardEl) return;
  actKickerEl.textContent = kicker;
  actTitleEl.textContent = title;
  actIntroEl.textContent = intro;
  actCardEl.classList.remove('hidden');
  actCardT = 7;
}

function maybeShowActCard() {
  if (!storyMode || storyDone) return;
  if (storyShownFor === region.id) return;
  const act = storyAct(region.id);
  const ch = storyChapter(region.id);
  if (!act) return;
  storyShownFor = region.id;
  showActCard(act.act + ' · ' + act.title, ch ? ch.title : act.title, act.intro);
}

function resetStoryProgress() {
  pendingTravel = null;
  storyProgress = { islamabad: 0, rawalpindi: 0, peshawar: 0, mansehra: 0 };
  storyStage = 0;
  storyDone = false;
  storyMode = true;
  storyShownFor = '';
  storyEndingShown = false;
  cash = 12500;
  missionCount = 0;
  wanted = 0;
  wantedT = 0;
  izzat = 0;
  turf = { mansehra: 0, peshawar: 0, islamabad: 0, rawalpindi: 0 };
  try { currentRegionId = 'mansehra'; region = REGIONS.mansehra; } catch (e) {}
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(SAVE_KEY);
      localStorage.removeItem(SAVE_BAK);
    }
  } catch (e) { /* ignore */ }
}


/* ============================================================
   COMPLETE SETTINGS MENU  -  graphics/display/audio/control/bazaar/online/accessibility
   ============================================================ */
const SETTINGS_KEY = 'paighor_settings';

const DEFAULT_SETTINGS = {
  activeTab: 'graphics',
  quality: 'Balanced',
  gfxQuality: 'medium',
  resolution: '1920x1080',
  fullscreen: false,
  shadows: false,
  antiAliasing: 'Off',
  brightness: 50,
  sensitivity: 50,
  mainVolume: 100,
  musicVolume: 100,
  sfxVolume: 100,
  menuVolume: 100,
  voiceVolume: 100,
  controllerVibration: 'Disabled',
  bazaarAmbience: true,
  cloudSave: false,
  reduceMotion: false,
  highContrast: false,
  subtitles: true
};

let gameSettings = Object.assign({}, DEFAULT_SETTINGS, loadSettingsRaw());

function loadSettingsRaw() {
  try { return JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}'); } catch (e) { return {}; }
}
function saveSettings() {
  try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(gameSettings)); } catch (e) { /* private */ }
  applySettings();
}
function applySettings() {
  try {
    if (typeof renderer !== 'undefined' && renderer) {
      renderer.toneMappingExposure = 0.65 + (Number(gameSettings.brightness) || 50) / 50 * 0.53;
      renderer.shadowMap.enabled = !!gameSettings.shadows;
      const cap = gameSettings.quality === 'Ultra' ? 1.75 : gameSettings.quality === 'High' ? 1.5 : gameSettings.quality === 'Low' ? 1 : 1.25;
      if (renderer.setPixelRatio) renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, cap));
    }
    muted = (Number(gameSettings.mainVolume) || 0) === 0;
    document.documentElement.classList.toggle('high-contrast', !!gameSettings.highContrast);
    document.documentElement.classList.toggle('reduce-motion', !!gameSettings.reduceMotion);
  } catch (e) { /* renderer may not be ready */ }
}

function setSettingDesc(text) {
  const d = document.getElementById('settingDesc');
  if (d) d.innerHTML = text || '';
}

function renderSettingsOverlay() {
  overlay.classList.remove('hidden');
  const tab = gameSettings.activeTab || 'graphics';
  const tabs = [
    ['graphics', 'GRAPHICS'], ['display', 'DISPLAY'], ['audio', 'AUDIO'], ['control', 'CONTROL'],
    ['keybinds', 'KEYBINDS'], ['bazaar', 'BAZAAR'], ['online', 'ONLINE'], ['accessibility', 'ACCESSIBILITY']
  ];

  function slider(key, label, desc, min, max, step) {
    const val = Number(gameSettings[key]) || 0;
    return '<label class="set-row" data-desc="<b>' + label + '</b><span>' + desc + '</span>">' +
      '<span>' + label + '</span><input type="range" min="' + min + '" max="' + max + '" step="' + (step || 1) + '" value="' + val + '" data-setting-key="' + key + '"><b>' + val + '</b></label>';
  }
  function toggle(key, label, desc) {
    const on = !!gameSettings[key];
    return '<label class="set-row" data-desc="<b>' + label + '</b><span>' + desc + '</span>">' +
      '<span>' + label + '</span><button type="button" class="set-toggle' + (on ? ' on' : '') + '" data-toggle-key="' + key + '"><i></i></button></label>';
  }
  function dropdown(key, label, desc, options) {
    const cur = gameSettings[key];
    return '<label class="set-row" data-desc="<b>' + label + '</b><span>' + desc + '</span>">' +
      '<span>' + label + '</span><select data-setting-key="' + key + '">' +
      options.map((o) => '<option value="' + o + '"' + (o === cur ? ' selected' : '') + '>' + o + '</option>').join('') +
      '</select></label>';
  }

  let content = '';
  if (tab === 'graphics') {
    content =
      dropdown('quality', 'Quality', 'Overall graphics quality preset.', ['Low', 'Balanced', 'High', 'Ultra']) +
      slider('brightness', 'Brightness', 'Adjusts display brightness / tone exposure.', 0, 100) +
      slider('sensitivity', 'Sensitivity', 'Controls camera and steering sensitivity.', 1, 100) +
      toggle('shadows', 'Shadows', 'Enable shadows when supported.') +
      dropdown('antiAliasing', 'Anti-Aliasing', 'Edge smoothing mode.', ['Off', 'FXAA', 'MSAA']);
  } else if (tab === 'display') {
    const dm = isDesktopModeForced();
    content =
      dropdown('resolution', 'Resolution', 'Target display resolution.', ['1280x720', '1920x1080', '2560x1440', '3840x2160']) +
      toggle('fullscreen', 'Fullscreen', 'Run the game in fullscreen.') +
      slider('brightness', 'Brightness', 'Screen brightness.', 0, 100) +
      '<div class="set-row" data-desc="<b>Desktop Mode</b><span>Force PC layout (hides touch controls). Use when browser Desktop Site is on.</span>"><span>Desktop Mode</span><button type="button" class="set-toggle' + (dm ? ' on' : '') + '" id="toggleDesktopMode"><i></i></button></div>' +
      '<div class="set-note">PC: desktop HUD/layout (no touch pads). Phone: compact touch controls. On phone you can use browser “Desktop site” + this toggle.</div>';
  } else if (tab === 'audio') {
    content =
      slider('mainVolume', 'Main Volume', 'Controls the overall sound level of the system.', 0, 100) +
      slider('musicVolume', 'Music Volume', 'Music, radio, regional folk, fusion and ambient music.', 0, 100) +
      slider('sfxVolume', 'SFX Volume', 'Weapons, engine, traffic, UI and impacts.', 0, 100) +
      slider('menuVolume', 'Menu Volume', 'Menu navigation and interface sounds.', 0, 100) +
      slider('voiceVolume', 'Voice Volume', 'Dialogue, contacts, NPC lines and alerts.', 0, 100) +
      dropdown('controllerVibration', 'Controller Vibration', 'Gamepad haptic feedback.', ['Disabled', 'Enabled', 'Auto']);
  } else if (tab === 'control') {
    content =
      slider('sensitivity', 'Sensitivity', 'Steering and camera sensitivity.', 1, 100) +
      toggle('controllerVibrationOn', 'Controller Vibration', 'Vibration shortcut.') +
      '<div class="set-note" style="text-align:left;line-height:1.7"><b>PC Controls (Minecraft-style)</b><br>' +
      'Move: ' + bindLabel(keybinds.forward) + ' ' + bindLabel(keybinds.left) + ' ' + bindLabel(keybinds.backward) + ' ' + bindLabel(keybinds.right) + ' / Arrow Keys<br>' +
      'Sprint / Nitro: ' + bindLabel(keybinds.sprint) + '<br>' +
      'Jump / Handbrake: ' + bindLabel(keybinds.jump) + '<br>' +
      'Interact / Talk / Eat: ' + bindLabel(keybinds.interact) + '<br>' +
      'Steal / Drive Car: ' + bindLabel(keybinds.vehicle) + '<br>' +
      'Fire / Shoot: ' + bindLabel(keybinds.fire) + '<br>' +
      'Reload: ' + bindLabel(keybinds.reload) + ' &nbsp;|&nbsp; Crouch: ' + bindLabel(keybinds.crouch) + '<br>' +
      'Map: ' + bindLabel(keybinds.map) + ' &nbsp;|&nbsp; Goals: ' + bindLabel(keybinds.goals) + ' &nbsp;|&nbsp; Pause: ' + bindLabel(keybinds.pause) + '<br>' +
      'Horn: ' + bindLabel(keybinds.horn) + '<br>' +
      'Mouse: look/camera · Click: action</div>' +
      '<div class="set-note">To change keys, open the KEYBINDS tab.</div>';
  } else if (tab === 'keybinds') {
    const groups = [
      ['Movement & Survival', [['forward','Move Forward'],['backward','Move Backward'],['left','Move Left'],['right','Move Right'],['sprint','Sprint'],['jump','Jump / Handbrake'],['crouch','Crouch'],['interact','Interact / Use']]],
      ['Vehicles', [['vehicle','Steal / Enter / Exit Vehicle'],['horn','Horn']]],
      ['Combat & UI', [['fire','Attack / Shoot'],['reload','Reload'],['map','Map'],['goals','Goals / Quests'],['pause','Pause / Menu']]]
    ];
    content =
      '<div class="set-note" style="text-align:left;margin-bottom:8px"><b>Minecraft-style Keybinds</b><br>Click a key slot, then press any key (or mouse button for Fire). Conflicts will ask before replacing.</div>' +
      groups.map(([g, rows]) => '<div class="pause-section" style="margin:10px 0 6px">'+g+'</div>' + rows.map(([k,label]) => '<div class="set-row" data-desc="<b>' + label + '</b><span>Click Change then press a new key.</span>"><span>' + label + '</span><b id="bind_' + k + '" style="min-width:70px;text-align:center">' + bindLabel(keybinds[k]) + '</b><button type="button" class="btn ghost" data-bind="' + k + '" style="padding:6px 10px;font-size:10px">Change</button></div>').join('')).join('') +
      '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px"><button type="button" class="btn ghost" id="bindReset">Reset to Defaults</button></div>' +
      '<div class="set-note">Saved automatically to localStorage (paighor_keybinds).</div>';
  } else if (tab === 'bazaar') {
    content =
      toggle('bazaarAmbience', 'Bazaar Ambience', 'Crowd, khokha, chai-stall and market atmosphere.') +
      slider('menuVolume', 'Bazaar Music', 'Volume for music in bazaars.', 0, 100) +
      '<div class="set-note">Pakistani cultural flavour: khokhas, haggling, shalwar kameez, Bedford trucks, Dhaba nashta, Margalla views.</div>';
  } else if (tab === 'online') {
    content =
      toggle('cloudSave', 'Cloud Save', 'Optional online sync. Browser saves are always kept in localStorage.') +
      '<div class="set-note">Local save key: paighor_save_v2 (+ backup paighor_save_v2_bak). No account required.</div>';
  } else if (tab === 'accessibility') {
    content =
      toggle('reduceMotion', 'Reduce Motion', 'Reduce camera shake and motion.') +
      toggle('highContrast', 'High Contrast', 'Improve HUD contrast.') +
      toggle('subtitles', 'Subtitles', 'Show subtitles / dialogue text.') +
      slider('sensitivity', 'Sensitivity', 'Input sensitivity.', 1, 100);
  }

  overlay.innerHTML =
    '<div class="settings-shell">' +
      '<div class="settings-bg"></div>' +
      '<header class="settings-top"><b>PAIGHOR SETTINGS</b><span>Ver 1.0.0</span></header>' +
      '<nav class="settings-tabs">' + tabs.map(([id, label]) =>
        '<button type="button" class="settings-tab' + (id === tab ? ' active' : '') + '" data-settings-tab="' + id + '">' + label + '</button>'
      ).join('') + '</nav>' +
      '<main class="settings-main">' +
        '<section class="settings-left">' + tabs.map(([id, label]) =>
          '<button type="button" class="' + (id === tab ? 'active' : '') + '" data-settings-tab="' + id + '">' + label + '</button>'
        ).join('') + '</section>' +
        '<section class="settings-panel">' +
          '<h2>' + (tabs.find((t) => t[0] === tab) || tabs[0])[1] + '</h2>' +
          '<div class="settings-fields">' + content + '</div>' +
          '<div class="settings-bottom">' +
            '<button type="button" data-settings-act="back">Back</button>' +
            '<button type="button" data-settings-act="default">Default Settings</button>' +
            '<button type="button" data-settings-act="scan">Scan For Controller</button>' +
            '<button type="button" class="primary" data-settings-act="apply">APPLY</button>' +
            '<button type="button" data-settings-act="reset">RESET TO DEFAULT</button>' +
          '</div>' +
        '</section>' +
        '<aside class="setting-desc" id="settingDesc"><b>Main Volume</b><span>Controls the overall sound level of the system.</span></aside>' +
      '</main>' +
    '</div>';

  // tabs
  overlay.querySelectorAll('[data-settings-tab]').forEach((b) => {
    b.addEventListener('click', () => { gameSettings.activeTab = b.dataset.settingsTab; saveSettings(); renderSettingsOverlay(); });
  });
  // sliders + dropdowns
  overlay.querySelectorAll('[data-setting-key]').forEach((el) => {
    const key = el.dataset.settingKey;
    const sync = () => {
      const val = el.type === 'range' ? Number(el.value) : el.value;
      gameSettings[key] = val;
      const out = el.parentElement && el.parentElement.querySelector('b');
      // find output b (label first b already exists; don't overwrite label)  -  update trailing output only
      if (el.type === 'range') { const nums = el.parentElement.querySelectorAll('b'); if (nums.length) nums[nums.length-1].textContent = val; }
      saveSettings();
    };
    el.addEventListener('input', sync);
    el.addEventListener('change', sync);
    el.addEventListener('mouseover', () => setSettingDesc(el.parentElement.getAttribute('data-desc') || ''));
    el.addEventListener('focus', () => setSettingDesc(el.parentElement.getAttribute('data-desc') || ''));
  });
  // toggles
  overlay.querySelectorAll('[data-toggle-key]').forEach((b) => {
    b.addEventListener('click', () => {
      const key = b.dataset.toggleKey;
      gameSettings[key] = !gameSettings[key];
      saveSettings(); renderSettingsOverlay();
    });
    b.addEventListener('mouseover', () => setSettingDesc(b.parentElement.getAttribute('data-desc') || ''));
  });
  const dmToggle = overlay.querySelector('#toggleDesktopMode');
  if (dmToggle) dmToggle.addEventListener('click', () => { setDesktopModeForced(!isDesktopModeForced()); renderSettingsOverlay(); });

  // keybinds
  overlay.querySelectorAll('[data-bind]').forEach((b) => {
    b.addEventListener('click', () => {
      const action = b.dataset.bind;
      b.textContent = 'Press Any Key...';
      b.style.background = '#ffd45a';
      b.style.color = '#111';
      const cleanup = () => { window.removeEventListener('keydown', onKey, true); window.removeEventListener('mousedown', onMouse, true); };
      const done = (code) => {
        cleanup();
        const conflict = Object.keys(keybinds).find(k => k !== action && keybinds[k] === code);
        if (conflict) {
          const ok = confirm('This key is already used for ' + conflict + '. Replace?');
          if (!ok) { renderSettingsOverlay(); return; }
          keybinds[conflict] = '';
        }
        keybinds[action] = code;
        saveKeybinds();
        renderSettingsOverlay();
      };
      const onKey = (e) => { e.preventDefault(); e.stopPropagation(); if (e.code === 'Escape') { cleanup(); renderSettingsOverlay(); return; } done(e.code); };
      const onMouse = (e) => { if (e.button === 0) { e.preventDefault(); done('Mouse0'); } else if (e.button === 2) { e.preventDefault(); done('Mouse2'); } };
      window.addEventListener('keydown', onKey, true);
      window.addEventListener('mousedown', onMouse, true);
    });
  });
  const bindReset = overlay.querySelector('#bindReset');
  if (bindReset) bindReset.addEventListener('click', () => { keybinds = { ...DEFAULT_KEYBINDS }; saveKeybinds(); renderSettingsOverlay(); });
  // bottom
  overlay.querySelectorAll('[data-settings-act]').forEach((b) => {
    b.addEventListener('click', () => {
      const act = b.dataset.settingsAct;
      if (act === 'back') { showMenu(); return; }
      if (act === 'default' || act === 'reset') { gameSettings = Object.assign({}, DEFAULT_SETTINGS); saveSettings(); renderSettingsOverlay(); return; }
      if (act === 'apply') { saveSettings(); setSettingDesc('<b>Applied</b><span>Settings saved.</span>'); return; }
      if (act === 'scan') {
        let pads = [];
        try { pads = navigator.getGamepads ? Array.from(navigator.getGamepads()).filter(Boolean) : []; } catch (e) { /* ignore */ }
        setSettingDesc('<b>Scan For Controller</b><span>' + (pads.length ? 'Connected: ' + pads.map((p) => p.id).join(', ') : 'No controller detected. Connect a gamepad and press any button.') + '</span>');
        return;
      }
    });
  });
  setSettingDesc('<b>Main Volume</b><span>Controls the overall sound level of the system.</span>');
}

/* ============================================================
   wanted level & police
   ============================================================ */

function addWanted(n) {
  let amount = n;
  // blend into dense bazaar crowds on foot: heat rises slower
  if (mode === 'foot' && n > 0 && typeof peds !== 'undefined' && peds) {
    const pp = playerPosition();
    let near = 0;
    for (const ped of peds) {
      if (ped.dead) continue;
      const dx = ped.x - pp.x, dz = ped.z - pp.z;
      if (dx * dx + dz * dz < 144) near++;
      if (near >= 4) break;
    }
    if (near >= 4) amount *= 0.55;
  }
  wanted = clamp(wanted + amount, 0, 5);
  wantedT = 14;
}

function updateWanted(dt) {
  if (wanted <= 0) return;
  if (wantedT > 0) wantedT -= dt;
  else wanted = Math.max(0, wanted - dt * 0.22);
  if (wanted < 0.04) wanted = 0;
}

function wantedTier(level) {
  if (level >= 4.5) return { name: 'Elite Force 4x4 + Tactical Units', kind: 'elite4x4', speedMul: 1.18 };
  if (level >= 3.5) return { name: 'Elite Force Tactical', kind: 'elite', speedMul: 1.14 };
  if (level >= 2.5) return { name: 'Eagle Patrol', kind: 'eagle', speedMul: 1.25 };
  if (level >= 1.5) return { name: 'Dolphin Patrol', kind: 'dolphin', speedMul: 1.2 };
  return { name: 'Traffic Wardens', kind: 'warden', speedMul: 0.78 };
}

function spawnPolice() {
  const p = playerPosition();
  const tier = wantedTier(wanted);
  let pos = null;
  for (let n = 0; n < 40; n++) {
    const cand = randomRoadPoint(0);
    const d = Math.hypot(cand.x - p.x, cand.z - p.z);
    if (d > 95 && d < 230) { pos = cand; break; }
  }
  if (!pos) pos = randomRoadPoint(70);

  const mesh = createCar(0xf1f0e9, { police: true });
  mesh.position.set(pos.x, 0, pos.z);
  scene.add(mesh);

  const heading = Math.atan2(p.x - pos.x, p.z - pos.z);
  mesh.rotation.y = heading;

  policeCars.push({
    mesh, x: pos.x, z: pos.z, heading,
    speed: 0, flash: rand(0, 10), leave: 0,
    unit: tier.kind, tierName: tier.name, speedMul: tier.speedMul
  });
  beep(520, 0.12, 0.03, 'square');
}

let policeFoot = [];
let policeHeli = [];

function spawnPoliceFoot(x,z) {
  const geo = new THREE.CylinderGeometry(0.35,0.45,1.8,8);
  const mat = new THREE.MeshLambertMaterial({ color: 0x2f4f7a });
  const body = new THREE.Mesh(geo, mat);
  body.position.set(x,0.9,z);
  scene.add(body);
  policeFoot.push({ mesh: body, x, z, speed: 4.2, hp: 55, dead:false, attackCd: rand(0.2,0.8), stuck:0 });
}

function spawnPoliceHeli() {
  if (policeHeli.length >= 1) return;
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(2.8,0.8,1.2), new THREE.MeshLambertMaterial({color:0x445566}));
  body.position.y = 10; g.add(body);
  const rotor = new THREE.Mesh(new THREE.BoxGeometry(4.5,0.05,0.3), new THREE.MeshLambertMaterial({color:0x222222}));
  rotor.position.y = 10.6; g.add(rotor);
  scene.add(g);
  policeHeli.push({ mesh:g, rotor, x: (playerPosition().x||0)+60, z:(playerPosition().z||0)-60, y:10, t:0, fireCd:1.5 });
}

function cleanupPoliceExtras() {
  policeFoot = policeFoot.filter((c) => {
    if (!c.dead && wanted > 0) return true;
    if (c.mesh) { scene.remove(c.mesh); c.mesh.geometry && c.mesh.geometry.dispose(); c.mesh.material && c.mesh.material.dispose && c.mesh.material.dispose(); }
    return false;
  });
  if (wanted < 3) {
    policeHeli = policeHeli.filter((h) => { if (h.mesh) scene.remove(h.mesh); return false; });
  }
}

function updatePolice(dt) {
  const p = playerPosition();
  const targetCount = wanted <= 0 ? 0 : Math.max(1, Math.min(4 + Math.floor(wanted), Math.ceil(wanted * 1.2)));

  if (wanted >= 0.9 && policeCars.length < targetCount) {
    copTimer -= dt;
    if (copTimer <= 0) {
      spawnPolice();
      copTimer = Math.max(0.8, 2.4 - wanted * 0.2);
    }
  }
  // spawn foot police
  const footTarget = wanted <= 0 ? 0 : Math.min(2 + Math.floor(wanted * 1.5), 10);
  if (wanted >= 0.8 && policeFoot.length < footTarget && Math.random() < dt * 0.8) {
    const a = rand(0, Math.PI*2); const d = rand(10, 28);
    spawnPoliceFoot(p.x + Math.cos(a)*d, p.z + Math.sin(a)*d);
  }
  if (wanted >= 3) spawnPoliceHeli();
  cleanupPoliceExtras();

  for (const c of policeCars) {
    const dx = p.x - c.x;
    const dz = p.z - c.z;
    const d = Math.hypot(dx, dz) || 0.01;

    const want = Math.atan2(dx, dz);
    let diff = want - c.heading;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    c.heading += clamp(diff, -2.4 * dt, 2.4 * dt);

    const targetSpeed = (d > 20 ? 25 : 9) * (c.speedMul || wantedTier(wanted).speedMul || 1);
    c.speed = damp(c.speed, wanted <= 0 ? 0 : targetSpeed, 2.2, dt);

    const prevX = c.x, prevZ = c.z;
    c.x += Math.sin(c.heading) * c.speed * dt;
    c.z += Math.cos(c.heading) * c.speed * dt;
    const moved = Math.hypot(c.x-prevX, c.z-prevZ);
    c.stuckT = (moved < 0.02 && d < 40 && wanted > 0) ? (c.stuckT||0) + dt : Math.max(0,(c.stuckT||0)-dt*0.5);
    if ((c.stuckT||0) > 1.8 && !c.exited) {
      c.exited = true;
      spawnPoliceFoot(c.x + rand(-1,1), c.z + rand(-1,1));
      if (wanted >= 3) spawnPoliceFoot(c.x + rand(-1,1), c.z + rand(-1,1));
    }

    // building collision
    for (const b of buildings) {
      if (Math.abs(c.x - b.x) > b.hw + 2.4 || Math.abs(c.z - b.z) > b.hd + 2.4) continue;
      const nx = clamp(c.x, b.x - b.hw, b.x + b.hw);
      const nz = clamp(c.z, b.z - b.hd, b.z + b.hd);
      let ddx = c.x - nx;
      let ddz = c.z - nz;
      const dd = Math.hypot(ddx, ddz);
      if (dd < 2.2) {
        if (dd > 0.001) {
          c.x += (ddx / dd) * (2.2 - dd);
          c.z += (ddz / dd) * (2.2 - dd);
        }
        c.speed *= 0.45;
      }
    }

    // ram the player
    if (d < pc.r + 1.7 && mode === 'car' && c.speed > 6 && pc.crashCd <= 0) {
      pc.crashCd = 0.75;
      pc.health = Math.max(0, pc.health - 8);
      camShake = 0.55;
      pc.vx += (dx / d) * 6.5;
      pc.vz += (dz / d) * 6.5;
      pc.heading += rand(-0.1, 0.1);
      beep(80, 0.16, 0.1, 'sawtooth');
      emitSparks((pc.x + c.x) / 2, 0.6, (pc.z + c.z) / 2, 14, 0xffc46a);
    }

    c.mesh.position.set(c.x, 0, c.z);
    c.mesh.rotation.y = c.heading;

    c.flash += dt;
    const on = Math.sin(c.flash * 11) > 0;
    if (c.mesh.userData.redMat) {
      c.mesh.userData.redMat.emissiveIntensity = on ? 2.8 : 0.12;
      c.mesh.userData.blueMat.emissiveIntensity = on ? 0.12 : 2.8;
    }

    if (wanted <= 0) c.leave += dt;
  }

  // foot police: 1-2 stars baton melee, 3+ shoot
  for (const c of policeFoot) {
    if (c.dead) continue;
    const dx = p.x - c.x, dz = p.z - c.z;
    const d = Math.hypot(dx,dz) || 0.01;
    const spd = (wanted >= 4 ? 6.2 : wanted >= 3 ? 5.4 : 4.6);
    c.x += (dx/d) * spd * dt;
    c.z += (dz/d) * spd * dt;
    c.mesh.position.set(c.x,0.9,c.z);
    c.mesh.lookAt(p.x,0.9,p.z);
    c.attackCd -= dt;
    if (d < 1.8 && c.attackCd <= 0) {
      c.attackCd = wanted >= 3 ? 0.8 : 1.1;
      if (wanted <= 2) {
        // baton melee
        pc.health = clamp((pc.health||100) - 6, 0, pc.maxHealth||100);
        camShake = Math.max(camShake, 0.2);
        showToast('POLICE BATON HIT', '#ff8a7a', 0.6);
      } else {
        // gunfire
        const dmg = wanted >= 5 ? 10 : wanted >= 4 ? 8 : 6;
        pc.health = clamp((pc.health||100) - dmg, 0, pc.maxHealth||100);
        camShake = Math.max(camShake, 0.25);
        emitSparks(p.x,1.2,p.z,4,0xffcc66);
      }
      if (pc.health <= 0 && typeof die === 'function') die();
    } else if (wanted >= 3 && d < 45 && c.attackCd <= 0) {
      c.attackCd = wanted >= 5 ? 0.35 : wanted >= 4 ? 0.55 : 0.75;
      const chance = wanted >= 5 ? 0.45 : wanted >= 4 ? 0.35 : 0.22;
      if (Math.random() < chance) {
        const dmg = wanted >= 5 ? 8 : 6;
        pc.health = clamp((pc.health||100) - dmg, 0, pc.maxHealth||100);
        camShake = Math.max(camShake, 0.18);
        emitSparks(p.x,1.2,p.z,3,0xffdd88);
        if (pc.health <= 0 && typeof die === 'function') die();
      }
    }
  }

  // helicopter at 3+ stars
  for (const h of policeHeli) {
    h.t += dt;
    const tx = p.x + Math.sin(h.t*0.4)*35;
    const tz = p.z + Math.cos(h.t*0.4)*35;
    h.x += (tx - h.x) * dt * 0.8;
    h.z += (tz - h.z) * dt * 0.8;
    h.mesh.position.set(h.x, h.y, h.z);
    if (h.rotor) h.rotor.rotation.y += dt * 18;
    h.fireCd -= dt;
    if (wanted >= 3 && h.fireCd <= 0) {
      h.fireCd = wanted >= 5 ? 0.5 : 0.9;
      if (Math.random() < (wanted>=4?0.35:0.2)) {
        pc.health = clamp((pc.health||100) - (wanted>=5?7:5), 0, pc.maxHealth||100);
        camShake = Math.max(camShake,0.15);
        emitSparks(p.x,1.0,p.z,2,0xffeeaa);
        if (pc.health <= 0 && typeof die === 'function') die();
      }
    }
  }

  if (wanted <= 0 && policeCars.length) {
    policeCars = policeCars.filter((c) => {
      if (c.leave > 5) {
        scene.remove(c.mesh);
        disposeObject3D(c.mesh);
        return false;
      }
      return true;
    });
  }
  if (wanted <= 0) cleanupPoliceExtras();
}

/* ==================== WEAPON PICKUPS (hidden spots, 5-min respawn) ==================== */
let weaponPickups = [];
const PICKUP_RESPAWN_MS = 5 * 60 * 1000;

function makePickupMesh(color) {
  const g = new THREE.Group();
  const box = new THREE.Mesh(new THREE.BoxGeometry(1.2,0.4,0.5), new THREE.MeshLambertMaterial({color: color||0x88cc88}));
  box.position.y = 0.35; g.add(box);
  const glow = new THREE.Mesh(new THREE.CylinderGeometry(0.7,0.7,0.05,16), new THREE.MeshBasicMaterial({color:0x66ff99, transparent:true, opacity:0.35}));
  glow.position.y = 0.05; g.add(glow);
  return g;
}

function spawnWeaponPickups() {
  // clear old
  for (const p of weaponPickups) { if (p.mesh) scene.remove(p.mesh); }
  weaponPickups = [];
  const defs = [
    {id:'ak47', name:'AK-47', color:0x8b6b3d, ammo:30},
    {id:'shotgun', name:'Shotgun', color:0x666666, ammo:10},
    {id:'glock', name:'9mm Pistol', color:0x99aacc, ammo:34},
    {id:'snub', name:'Revolver', color:0xc0a060, ammo:10},
    {id:'mp5', name:'MP5', color:0x556677, ammo:60},
    {id:'hunting', name:'Hunting Rifle', color:0x7a5a3a, ammo:9},
    {id:'tt_pistol', name:'TT Pistol', color:0x888888, ammo:14},
  ];
  const spots = [];
  // hidden/side spots around map
  for (let i=0;i<10;i++) {
    const a = (i/10)*Math.PI*2;
    const r = 120 + (i%3)*70;
    spots.push({x: Math.cos(a)*r, z: Math.sin(a)*r});
  }
  // some near landmarks/corners
  spots.push({x:-HALF+30,z:-HALF+30},{x:HALF-40,z:HALF-40},{x:-HALF+40,z:HALF-60},{x:HALF-60,z:-HALF+50});
  for (let i=0;i<spots.length;i++) {
    const def = defs[i % defs.length];
    const m = makePickupMesh(def.color);
    m.position.set(spots[i].x,0,spots[i].z);
    scene.add(m);
    weaponPickups.push({ ...def, x:spots[i].x, z:spots[i].z, mesh:m, available:true, respawnAt:0 });
  }
}

function updateWeaponPickups(dt) {
  const now = Date.now();
  const ppos = playerPosition();
  for (const p of weaponPickups) {
    if (!p.available) {
      if (now >= p.respawnAt) { p.available = true; if (p.mesh) p.mesh.visible = true; }
      continue;
    }
    if (p.mesh) { p.mesh.rotation.y += dt*1.2; p.mesh.visible = true; }
    const d = Math.hypot(ppos.x - p.x, ppos.z - p.z);
    if (d < 2.2) {
      // collect
      if (typeof weaponState !== 'undefined' && weaponState.owned) weaponState.owned.add(p.id);
      if (typeof WEAPONS !== 'undefined' && WEAPONS[p.id]) {
        const w = WEAPONS[p.id];
        if (w.loaded != null) w.loaded = Math.max(w.loaded||0, Math.min(w.magazine||0, (w.loaded||0) + p.ammo));
        if (w.reserve != null) w.reserve = Math.min(w.reserveMax||999, (w.reserve||0) + p.ammo);
        if (w.count != null) w.count = (w.count||0) + 1;
      }
      if (typeof weaponState !== 'undefined') weaponState.selected = p.id;
      p.available = false;
      p.respawnAt = now + PICKUP_RESPAWN_MS;
      if (p.mesh) p.mesh.visible = false;
      showToast('Picked up ' + p.name + ' (respawn 5 min)', '#8ef0a2', 1.6);
      saveGame();
    }
  }
}

function drawPickupMinimap(ctx, k) {
  const now = Date.now();
  for (const p of weaponPickups) {
    if (!p.available) continue;
    const mx = (p.x + HALF) * k;
    const mz = (p.z + HALF) * k;
    ctx.fillStyle = '#66ff99';
    ctx.fillRect(mx-2, mz-2, 4, 4);
  }
}

function clearPolice() {
  for (const c of policeCars) {
    scene.remove(c.mesh);
    disposeObject3D(c.mesh);
  }
  policeCars = [];
  for (const c of policeFoot) { if (c.mesh) { scene.remove(c.mesh); if(c.mesh.geometry) c.mesh.geometry.dispose(); if(c.mesh.material) c.mesh.material.dispose(); } }
  policeFoot = [];
  for (const h of policeHeli) { if (h.mesh) scene.remove(h.mesh); }
  policeHeli = [];
}

/* ============================================================
   traffic
   ============================================================ */

function updateTraffic(dt) {
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const v = new THREE.Vector3();
  const s = new THREE.Vector3();

  const pp = playerPosition();

  // signal phase (visuals handled by updateSignals in world.js)
  const phase = elapsed % 27;
  const nsState = phase < 11 ? 0 : phase < 13.5 ? 1 : 2;
  const ewState = phase >= 13.5 && phase < 24.5 ? 0 : phase >= 24.5 ? 1 : 2;

  traffic.forEach((t, i) => {
    const k = t.kind;
    let desired = t.baseSpeed;

    // ---- brake for the player in this lane ----
    if (t.axis === 'z') {
      if (Math.abs(pp.x - t.lane) < 4.4) {
        const ahead = (pp.z - t.pos) * t.dir;
        if (ahead > 0 && ahead < 26) desired = Math.min(desired, clamp((ahead - 5) * 0.42, 0, t.baseSpeed));
      }
    } else if (Math.abs(pp.z - t.lane) < 4.4) {
      const ahead = (pp.x - t.pos) * t.dir;
      if (ahead > 0 && ahead < 26) desired = Math.min(desired, clamp((ahead - 5) * 0.42, 0, t.baseSpeed));
    }

    // ---- brake for pedestrians ----
    if (desired > 0.5) {
      for (const ped of peds) {
        if (ped.dead) continue;
        if (t.axis === 'z') {
          if (Math.abs(ped.x - t.lane) < 3.2) {
            const ahead = (ped.z - t.pos) * t.dir;
            if (ahead > 0 && ahead < 15) { desired = Math.min(desired, 0.6); break; }
          }
        } else if (Math.abs(ped.z - t.lane) < 3.2) {
          const ahead = (ped.x - t.pos) * t.dir;
          if (ahead > 0 && ahead < 15) { desired = Math.min(desired, 0.6); break; }
        }
      }
    }

    // ---- queue behind the car in front ----
    for (const o of traffic) {
      if (o === t || o.axis !== t.axis || o.dir !== t.dir) continue;
      if (Math.abs(o.lane - t.lane) > 1.2) continue;
      const gap = (o.pos - t.pos) * t.dir;
      if (gap > 0 && gap < 13) {
        desired = Math.min(desired, Math.max(0, (gap - 5.2) * 1.35));
      }
    }

    // ---- obey the red / amber light (only where a signal actually stands) ----
    const state = t.axis === 'z' ? nsState : ewState;
    if (state !== 0) {
      const laneIdx = Math.round((t.lane + HALF - ROAD / 2) / CELL);
      const along = (t.pos + HALF - ROAD / 2) / CELL;
      const crossIdx = t.dir > 0 ? Math.floor(along) + 1 : Math.ceil(along) - 1;
      if ((laneIdx + crossIdx) % 2 === 0) {
        const cross = crossIdx * CELL + ROAD / 2 - HALF;
        const gap = (cross - t.pos) * t.dir;
        if (gap > 0 && gap < 18) {
          const stop = 9.2;
          if (gap > stop - 1.5) {
            desired = Math.min(desired, clamp((gap - stop) * 1.6, 0, t.baseSpeed));
          }
        }
      }
    }

    t.speed = damp(t.speed, desired, 2.6, dt);

    t.pos += t.speed * t.dir * dt;
    if (t.pos > HALF + 30) t.pos = -HALF - 30;
    if (t.pos < -HALF - 30) t.pos = HALF + 30;

    let x, z;
    if (t.axis === 'z') { x = t.lane; z = t.pos; }
    else { x = t.pos; z = t.lane; }

    const sc = t.scale || 1;
    const w = k.w * sc;
    const h = k.h * sc;
    const l = k.l * sc;
    const cw = k.cw * sc;
    const chh = k.ch * sc;
    const cl = k.cl * sc;

    e.set(0, t.angle, 0);
    q.setFromEuler(e);

    v.set(x, 0.16 + h / 2, z);
    s.set(w, h, l);
    m.compose(v, q, s);
    trafficBodies.setMatrixAt(i, m);

    v.set(x, 0.16 + h + chh / 2 - 0.04, z);
    s.set(cw, chh, cl);
    m.compose(v, q, s);
    trafficCabins.setMatrixAt(i, m);

    const cos = Math.cos(t.angle);
    const sin = Math.sin(t.angle);
    const wx = w / 2 - 0.1;
    const wz = l / 2 - k.axle * 0.62;
    const wheelSpots = [[-wx, wz], [wx, wz], [-wx, -wz], [wx, -wz]];
    s.set(sc, sc, sc);
    for (let wI = 0; wI < 4; wI++) {
      const lx = wheelSpots[wI][0];
      const lz = wheelSpots[wI][1];
      v.set(x + lx * cos + lz * sin, 0.42 * sc, z - lx * sin + lz * cos);
      m.compose(v, q, s);
      trafficWheels.setMatrixAt(i * 4 + wI, m);
    }

    // headlights and taillights follow the body
    s.set(1, 1, 1);
    for (let n = 0; n < 2; n++) {
      const lx = (n === 0 ? -1 : 1) * (w / 2 - 0.36);
      const ly = 0.16 + h * 0.62;
      const hz = l / 2 + 0.06;
      v.set(x + lx * cos + hz * sin, ly, z - lx * sin + hz * cos);
      m.compose(v, q, s);
      trafficHeadlights.setMatrixAt(i * 2 + n, m);

      const tz = -l / 2 - 0.06;
      v.set(x + lx * cos + tz * sin, ly, z - lx * sin + tz * cos);
      m.compose(v, q, s);
      trafficTaillights.setMatrixAt(i * 2 + n, m);
    }
  });

  trafficBodies.instanceMatrix.needsUpdate = true;
  trafficCabins.instanceMatrix.needsUpdate = true;
  trafficWheels.instanceMatrix.needsUpdate = true;
  trafficHeadlights.instanceMatrix.needsUpdate = true;
  trafficTaillights.instanceMatrix.needsUpdate = true;
}

/* ============================================================
   pedestrians  -  sidewalk walking, road crossing, panic, legs
   ============================================================ */

function dailyRoutine() {
  // time-of-day schedules
  if (hours >= 5 && hours < 9.5) return 'nashta';      // morning dhaba / nashta crowds
  if (hours >= 11.5 && hours < 17) return 'bazaar';     // heavy afternoon bazaar
  if (hours >= 19.5 || hours < 4) return 'chai';        // late-night chai stalls
  return 'normal';
}

const NPC_DIALOGUE = {
  islamabad: ["Assalam-o-Alaikum!", "Ao bhai, chai piyo!", "Islamabad kitna pyara hai na?", "Photo lo, photo!", "Margalla ki hawa kamaal hai!"],
  rawalpindi: ["Ao bhai, ao!", "Sasta le lo!", "Pindi boy!", "Chai garam hai!", "Bohat rush hai yaar!"],
  peshawar: ["Ao bhai ao!", "Khairey?", "Chai piyo, mehmaan ho!", "Peshawar ki chapli famous hai!", "Qehwa try karo!"],
  mansehra: ["Trout khao, garam hai!", "Thand hai na?", "Naran ka rasta idhar se hai!", "Chai piyo, garam ho jao!", "Mausam zabardast hai!"]
};

function npcShout(p) {
  if (npcShoutT > 0) return;
  const pool = NPC_DIALOGUE[region.id] || NPC_DIALOGUE.islamabad;
  const line = pool[Math.floor(Math.random() * pool.length)];
  showToast(line, '#ffd27a', 1.6);
  npcShoutT = 4.5;
}

function nextPedTarget(p) {
  // 45% of trips are a proper road crossing
  if (Math.random() < 0.45) {
    const cx = p.x + HALF;
    const cz = p.z + HALF;
    const i = clamp(Math.round((cx - ROAD - BLOCK / 2) / CELL), 0, GRID - 1);
    const j = clamp(Math.round((cz - ROAD - BLOCK / 2) / CELL), 0, GRID - 1);
    const bx = i * CELL + ROAD;
    const bz = j * CELL + ROAD;

    const sides = [
      { d: Math.abs(cz - (bz - 3)), side: 0 },
      { d: Math.abs(cx - (bx + BLOCK + 3)), side: 1 },
      { d: Math.abs(cz - (bz + BLOCK + 3)), side: 2 },
      { d: Math.abs(cx - (bx - 3)), side: 3 }
    ].sort((a, b) => a.d - b.d);
    const side = sides[0].side;

    let tx = null;
    let tz = null;
    if (side === 0 && j > 0) { tx = p.x; tz = (bz - ROAD + 3) - HALF; }
    else if (side === 1 && i < GRID - 1) { tx = (bx + BLOCK + ROAD - 3) - HALF; tz = p.z; }
    else if (side === 2 && j < GRID - 1) { tx = p.x; tz = (bz + BLOCK + ROAD - 3) - HALF; }
    else if (side === 3 && i > 0) { tx = (bx - ROAD + 3) - HALF; tz = p.z; }

    if (tx !== null) {
      p.tx = clamp(tx, -HALF + 8, HALF - 8);
      p.tz = clamp(tz, -HALF + 8, HALF - 8);
      return;
    }
  }

  const sp = localSidewalkTarget(p.x, p.z);
  p.tx = sp.x;
  p.tz = sp.z;
}

function updatePeds(dt) {
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const v = new THREE.Vector3();
  const s = new THREE.Vector3();
  const pp = playerPosition();

  // crowd separation (Recast-style local avoidance): keep peds from stacking.
  // Runs every 3rd frame; peds move far less than a metre in 50 ms.
  pedSepFrame = (pedSepFrame + 1) % 3;
  if (pedSepFrame === 0) {
    for (let a = 0; a < peds.length; a++) {
      const pa = peds[a];
      if (pa.dead) continue;
      for (let b = a + 1; b < peds.length; b++) {
        const pb = peds[b];
        if (pb.dead) continue;
        const sdx = pb.x - pa.x;
        const sdz = pb.z - pa.z;
        const sd2 = sdx * sdx + sdz * sdz;
        if (sd2 > 1.0 || sd2 < 0.0001) continue;
        const sd = Math.sqrt(sd2);
        const push = (1.0 - sd) * 0.5;
        const nx = sdx / sd;
        const nz = sdz / sd;
        pa.x -= nx * push;
        pa.z -= nz * push;
        pb.x += nx * push;
        pb.z += nz * push;
      }
    }
  }

  peds.forEach((p, i) => {
    if (!p.dead) {
      const pdx = p.x - pp.x;
      const pdz = p.z - pp.z;
      const pd = Math.hypot(pdx, pdz) || 0.01;

      // pedestrians bolt when the player's car bears down on them
      if (mode === 'car' && pd < 15 && Math.abs(pc.speed) > 4.5) {
        const wasCalm = p.panic <= 0;
        p.panic = Math.max(p.panic, 1.2);
        if (wasCalm && Math.random() < 0.12) npcShout(p);
      }

      if (p.panic > 0) {
        p.panic -= dt;
        p.tx = clamp(p.x + (pdx / pd) * 26, -HALF + 8, HALF - 8);
        p.tz = clamp(p.z + (pdz / pd) * 26, -HALF + 8, HALF - 8);
        p.wait = 0;
      }

      p.moving = false;
      const routine = dailyRoutine();
      p.routine = routine;
      // shopkeepers / idle groups turn to watch you pass on foot
      if (mode === 'foot' && pd < 6 && (p.kind === 'stander' || p.kind === 'vendor' || p.kind === 'elder')) {
        p.angle = Math.atan2(pp.x - p.x, pp.z - p.z);
        p.wait = Math.max(p.wait, 0.35);
      }
      // routine nudges
      if (p.kind === 'vendor') {
        if (routine === 'bazaar') p.reaction = p.wait > 0 ? 'haggle' : p.reaction;
        if (routine === 'nashta') p.reaction = 'nashta-breakfast';
        if (routine === 'chai') p.reaction = 'chai-stall';
      }
      if (p.wait > 0) {
        p.wait -= dt;
        p.action = ((p.kind === 'elder' || p.kind === 'oldman' || p.kind === 'stander') && !p.panic) ? 'sit' : null;
      } else {
        p.action = null;
        const dx = p.tx - p.x;
        const dz = p.tz - p.z;
        const d = Math.hypot(dx, dz);
        if (d < 1.25) {
          p.wait = rand(0.3, p.panic > 0 ? 0.7 : 2.6);
          nextPedTarget(p);
        } else {
          let spd = p.panic > 0 ? 4.3 : p.speed;
          if (!p.panic) {
            if (routine === 'nashta') spd *= p.kind === 'vendor' ? 0.85 : 1.18;   // morning dhaba/nashta
            else if (routine === 'bazaar') spd *= p.kind === 'vendor' ? 0.9 : 1.15; // afternoon bazaar
            else if (routine === 'chai') spd *= p.kind === 'vendor' ? 0.45 : 0.72;  // late-night chai
          }
          p.angle = Math.atan2(dx, dz);
          p.x += Math.sin(p.angle) * spd * dt;
          p.z += Math.cos(p.angle) * spd * dt;
          p.walk += spd * dt * 2.4;
          p.moving = true;
        }
      }

      p.x = clamp(p.x, -HALF + 6, HALF - 6);
      p.z = clamp(p.z, -HALF + 6, HALF - 6);

      if (p.moving || p.panic > 0) {
        for (const b of buildings) {
          if (Math.abs(p.x - b.x) > b.hw + 0.5 || Math.abs(p.z - b.z) > b.hd + 0.5) continue;
          const nx = clamp(p.x, b.x - b.hw, b.x + b.hw);
          const nz = clamp(p.z, b.z - b.hd, b.z + b.hd);
          const ddx = p.x - nx;
          const ddz = p.z - nz;
          const dd = Math.hypot(ddx, ddz);
          if (dd < 0.36 && dd > 0.001) {
            p.x += (ddx / dd) * (0.36 - dd);
            p.z += (ddz / dd) * (0.36 - dd);
          }
        }
      }

      // run them over
      if (mode === 'car' && Math.abs(pc.speed) > 4) {
        const dx = p.x - pc.x;
        const dz = p.z - pc.z;
        const hitR = pc.r + 0.3;
        if (dx * dx + dz * dz < hitR * hitR) {
          p.dead = true;
          p.deadT = 18;
          addWanted(1.1);
          camShake = Math.max(camShake, 0.45);
          pc.vx *= 0.82;
          pc.vz *= 0.82;
          beep(60, 0.18, 0.12, 'sawtooth');
          emitSmoke(p.x, 0.5, p.z, 4, 0x9a2f26, 1.1);
          showToast('CIVILIAN DOWN  -  SAFE CITY ALERT', '#ff7b63');
        }
      }

      const ps = p.scale || 1;
      const sit = (p.action || '') === 'sit';
      const bob = p.moving ? Math.abs(Math.sin(p.walk)) * 0.045 : 0;
      const bodyY = sit ? 0.42 : (0.64 + bob);
      const headY = sit ? 1.18 : (1.5 + bob);
      const hatY = sit ? 1.32 : (1.63 + bob);
      e.set(0, p.angle, 0);
      q.setFromEuler(e);
      v.set(p.x, bodyY * ps, p.z);
      s.set(ps, ps, ps);
      m.compose(v, q, s);
      pedBodies.setMatrixAt(i, m);

      v.set(p.x, headY * ps, p.z);
      m.compose(v, q, s);
      pedHeads.setMatrixAt(i, m);

      v.set(p.x, hatY * ps, p.z);
      m.compose(v, q, s);
      pedHats.setMatrixAt(i, m);

      const rightX = Math.cos(p.angle);
      const rightZ = -Math.sin(p.angle);
      const idleSway = Math.sin(elapsed * 1.7 + p.phase) * 0.06;
      for (let l = 0; l < 2; l++) {
        const side = sit ? 0 : (l === 0 ? -1 : 1);

        let swing = p.moving ? Math.sin(p.walk + l * Math.PI) * 0.62 : 0;
        if (sit) swing = 0;
        e.set(swing, p.angle, 0);
        q.setFromEuler(e);
        const legY = sit ? 0.28 : (0.3 + (p.moving ? Math.abs(Math.sin(p.walk)) * 0.04 : 0));
        v.set(
          p.x + rightX * side * 0.11 * ps,
          legY * ps,
          p.z + rightZ * side * 0.11 * ps
        );
        m.compose(v, q, s);
        pedLegs.setMatrixAt(i * 2 + l, m);

        let armSwing = p.moving
          ? Math.sin(p.walk + (l === 0 ? Math.PI : 0)) * 0.55
          : idleSway * (l === 0 ? 1 : -1);
        if (sit) armSwing = 0;
        e.set(armSwing, p.angle, 0);
        q.setFromEuler(e);
        const armY = sit ? 0.62 : (1.15 + bob * 0.7);
        v.set(
          p.x + rightX * side * 0.28 * ps,
          armY * ps,
          p.z + rightZ * side * 0.28 * ps
        );
        m.compose(v, q, s);
        pedArms.setMatrixAt(i * 2 + l, m);
      }
    } else {
      p.moving = false;
      p.deadT -= dt;
      const ds = p.scale || 1;
      e.set(0, p.angle, 0);
      q.setFromEuler(e);

      if (p.deadT > 0) {
        v.set(p.x, 0.18 * ds, p.z);
        s.set(ds, 0.28 * ds, ds);
        m.compose(v, q, s);
        pedBodies.setMatrixAt(i, m);
        v.set(p.x, 0.28 * ds, p.z);
        m.compose(v, q, s);
        pedHeads.setMatrixAt(i, m);
      } else {
        v.set(0, -60, 0);
        s.set(0.001, 0.001, 0.001);
        m.compose(v, q, s);
        pedBodies.setMatrixAt(i, m);
        pedHeads.setMatrixAt(i, m);
      }

      v.set(0, -60, 0);
      s.set(0.001, 0.001, 0.001);
      m.compose(v, q, s);
      pedHats.setMatrixAt(i, m);
      pedLegs.setMatrixAt(i * 2, m);
      pedLegs.setMatrixAt(i * 2 + 1, m);
      pedArms.setMatrixAt(i * 2, m);
      pedArms.setMatrixAt(i * 2 + 1, m);
    }
  });

  pedBodies.instanceMatrix.needsUpdate = true;
  pedHeads.instanceMatrix.needsUpdate = true;
  pedHats.instanceMatrix.needsUpdate = true;
  pedLegs.instanceMatrix.needsUpdate = true;
  pedArms.instanceMatrix.needsUpdate = true;
}

/* ============================================================
   HUD
   ============================================================ */

function syncRegionHUD() {
  const w = region.weather === 'rain' ? ' · RAIN'
    : region.weather === 'snow' ? ' · SNOW' : '';
  elRegion.textContent = region.name.toUpperCase() + ' // ' + region.urdu + ' • ' + (region.weather === 'rain' ? 'RAIN' : region.weather === 'snow' ? 'SNOW' : 'CLEAR');
  const actPill = document.getElementById('hud-act-pill');
  if (actPill) { try { const a = (typeof storyAct==='function'?storyAct(region.id):null); actPill.textContent = a ? (a.act + ': ' + a.title) : 'FREE ROAM'; } catch(e){} }
  document.body.dataset.region = region.id;
  if (document.documentElement && document.documentElement.style) {
    document.documentElement.style.setProperty('--region-top', '#' + region.env.top.toString(16).padStart(6, '0'));
  }
}

const speedoWrap = document.getElementById('speedo');

function drawCompass() {
  if (!cctx) return;
  const W = compass.width;
  const H = compass.height;
  const heading = mode === 'car' ? pc.heading : foot.heading;
  let deg = (heading * 180) / Math.PI + 180;   // world +z is south on the atlas
  deg = ((deg % 360) + 360) % 360;

  cctx.clearRect(0, 0, W, H);

  const bg = cctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, 'rgba(4, 8, 13, 0.62)');
  bg.addColorStop(0.5, 'rgba(4, 8, 13, 0.22)');
  bg.addColorStop(1, 'rgba(4, 8, 13, 0.62)');
  cctx.fillStyle = bg;
  cctx.fillRect(0, 0, W, H);

  const span = 80;            // degrees visible each side
  const pxPerDeg = W / (span * 2);
  const labels = { 0: 'N', 45: 'NE', 90: 'E', 135: 'SE', 180: 'S', 225: 'SW', 270: 'W', 315: 'NW' };

  cctx.textAlign = 'center';
  cctx.textBaseline = 'middle';

  const first = Math.ceil((deg - span) / 15) * 15;
  for (let a = first; a <= deg + span; a += 15) {
    const x = W / 2 + (a - deg) * pxPerDeg;
    const na = ((a % 360) + 360) % 360;
    const major = na % 45 === 0;
    cctx.strokeStyle = major ? 'rgba(255, 220, 150, 0.85)' : 'rgba(255, 255, 255, 0.3)';
    cctx.lineWidth = major ? 2 : 1;
    cctx.beginPath();
    cctx.moveTo(x, H - (major ? 18 : 11));
    cctx.lineTo(x, H - 5);
    cctx.stroke();

    const key = labels[na];
    if (key) {
      cctx.font = key.length === 1 ? '900 22px system-ui, sans-serif' : '800 15px system-ui, sans-serif';
      cctx.fillStyle = key === 'N' ? '#ffd27a' : 'rgba(240, 246, 253, 0.85)';
      cctx.fillText(key, x, 15);
    }
  }

  // centre needle
  cctx.fillStyle = '#ffd27a';
  cctx.beginPath();
  cctx.moveTo(W / 2, 1);
  cctx.lineTo(W / 2 - 6, 10);
  cctx.lineTo(W / 2 + 6, 10);
  cctx.closePath();
  cctx.fill();

  cctx.fillStyle = 'rgba(255,255,255,0.55)';
  cctx.font = '700 12px system-ui, sans-serif';
  cctx.fillText(String(Math.round(deg)).padStart(3, '0') + '°', W / 2, H - 22);
}

function renderHudExtras(dt) {
  // stamina
  const sprinting = keys.has('ShiftLeft') || keys.has('ShiftRight') || touchNitro || touchSprint;
  const moving = foot.moving || Math.abs(pc.speed || 0) > 4;
  playerStamina = clamp(playerStamina + ((sprinting && moving ? -22 : 14) * dt), 0, staminaMax);

  const stamFill = document.getElementById('stamFill');
  const stamText = document.getElementById('stamText');
  if (stamFill) stamFill.style.width = (playerStamina / staminaMax * 100) + '%';
  if (stamText) stamText.textContent = Math.round(playerStamina) + ' / ' + staminaMax;

  // armor (white thin bar)
  const armorFill = document.getElementById('armorFill');
  if (armorFill) armorFill.style.width = (clamp(playerArmor, 0, armorMax) / armorMax * 100) + '%';

  const hpText = document.getElementById('hpText');
  if (hpText) hpText.textContent = Math.round(pc.health) + ' / ' + Math.round(pc.maxHealth);

  // XP + level
  const xpFill = document.getElementById('xpFill');
  const xpText = document.getElementById('xpText');
  if (xpFill) xpFill.style.width = clamp(playerXp / xpMax, 0, 1) * 100 + '%';
  if (xpText) xpText.textContent = Math.floor(playerXp) + ' / ' + xpMax + ' · LEVEL ' + playerLevel;

  // cash + session extra
  const cashExtra = document.getElementById('cashExtra');
  if (cashExtra) cashExtra.textContent = '+ Rs ' + Math.max(0, Math.floor(cash - 12500)).toLocaleString('en-US');

  const timeLocation = document.getElementById('timeLocation');
  if (timeLocation) {
    const hh = Math.floor(hours) % 24, mm = Math.floor((hours % 1) * 60);
    const wWord = region.weather === 'rain' ? 'RAIN' : region.weather === 'snow' ? 'SNOW' : 'CLEAR';
    timeLocation.textContent =
      String(hh).padStart(2, '0') + ':' + String(mm).padStart(2, '0') + ' · ' + region.name + ' · ' + wWord;
  }

  // quest box
  try {
    const info = objectiveInfo();
    const questTitle = document.getElementById('questTitle');
    const questGoal = document.getElementById('questGoal');
    const questProgress = document.getElementById('questProgress');
    if (questTitle) questTitle.textContent = info.title || 'MISSION';
    if (questGoal) questGoal.textContent = info.brief || 'Reach the marker.';
    if (questProgress) questProgress.textContent = (info.stage || '0 / 1') + ' · ' + Math.round(Math.hypot(missionMarker.x - playerPosition().x, missionMarker.z - playerPosition().z)) + 'm';
  } catch (e) { /* ignore */ }

  // compass meta: quest diamond + enemy X
  const cq = document.getElementById('compassQuest');
  const ce = document.getElementById('compassEnemy');
  if (cq) cq.classList.toggle('icon-off', !(storyMode && !storyDone));
  if (ce) ce.classList.toggle('icon-off', !(wanted > 0.08 || policeCars.length > 0));

  // radio box
  const rb = document.getElementById('radioBox');
  if (rb) rb.textContent = (mode === 'car' && vehicleSpec ? vehicleSpec.name : 'ON FOOT') + ' · ' + (RADIO_STATIONS[radioStation] ? RADIO_STATIONS[radioStation].name : 'RADIO');

  // wanted clear timer
  const ws = document.getElementById('wantedState');
  if (ws) ws.textContent = wanted > 0.08 ? 'LOSE THE COPS: ' + Math.max(0, Math.ceil(wantedT)) + 's' : '';

  // world marker
  const wmDist = document.getElementById('worldMarkerDist');
  const wmName = document.getElementById('worldMarkerName');
  if (wmDist) wmDist.textContent = Math.round(Math.hypot(missionMarker.x - playerPosition().x, missionMarker.z - playerPosition().z)) + 'm';
  if (wmName) wmName.textContent = (storyMode && !storyDone ? (objectiveInfo().title || 'MISSION') : 'CONTRACT');

  // stealth / detection
  const stealthState = document.getElementById('stealthState');
  const stealthLabel = document.getElementById('stealthLabel');
  const stealthEye = document.getElementById('stealthEye');
  const detected = wanted > 0.08;
  const hidden = (keys.has('KeyZ') || touchCover) && !detected;
  if (stealthState) { stealthState.classList.toggle('detected', detected); stealthState.classList.toggle('hidden', hidden); }
  if (stealthLabel) stealthLabel.textContent = detected ? 'DETECTED' : hidden ? 'BLENDED' : 'UNDETECTED';
  if (stealthEye) stealthEye.textContent = detected ? 'SEEN' : hidden ? 'LOW' : 'EYE';

  // weapon wheel hint + weapon box
  let selId = null, selW = null, ammoText = '∞';
  try {
    if (typeof weaponState !== 'undefined' && weaponState) {
      selId = weaponState.selected;
      selW = (typeof WEAPONS !== 'undefined' && WEAPONS[selId]) ? WEAPONS[selId] : null;
      if (selW) {
        if (selW.kind === 'throwable') ammoText = String(selW.count || 0);
        else if (selW.kind === 'melee') ammoText = '∞';
        else ammoText = (selW.loaded || 0) + ' / ' + (selW.reserve || 0);
      }
    }
  } catch (e) { /* ignore */ }
  const weaponName = document.getElementById('weaponName');
  const weaponAmmo = document.getElementById('weaponAmmo');
  const weaponIcon = document.getElementById('weaponIcon');
  if (weaponName) weaponName.textContent = selW ? selW.name : 'Danda';
  if (weaponAmmo) weaponAmmo.textContent = ammoText;
  if (weaponIcon) weaponIcon.textContent = selW ? (selW.kind === 'melee' ? 'M' : selW.kind === 'throwable' ? 'T' : 'W') : 'M';

  // item pouch
  for (let i = 0; i < 3; i++) {
    const el = document.getElementById('itemSlot' + i);
    if (!el) continue;
    el.classList.toggle('on', i === itemSlot);
    const b = el.querySelector('b'); if (b) b.textContent = HUD_ITEMS[i];
  }

  // pickup toast
  if (pickupToastT > 0) { pickupToastT -= dt; if (pickupToastT <= 0) { const pt=document.getElementById('pickupToast'); if (pt) pt.classList.remove('show'); } }

  // HUD visibility + wanted-only stars
  if (hud) { hud.classList.toggle('gameplay', state === 'playing'); hud.classList.toggle('wanted', wanted > 0.08); }
}

function showMoneyToast(text, color) {
  const mt = document.getElementById('moneyToast');
  const t = document.getElementById('moneyToastText');
  if (t) t.textContent = text || '+Rs 500';
  if (mt) { mt.classList.add('show'); mt.style.color = color || '#9df2ad'; }
  moneyToastT = 2.6;
}

function showPickupToast(text) {
  const pt = document.getElementById('pickupToast');
  const ptxt = document.getElementById('pickupText');
  if (ptxt) ptxt.textContent = text || '+24% Health added to the Medicine Pouch';
  if (pt) pt.classList.add('show');
  pickupToastT = 2.8;
}

function gainXp(amount) {
  playerXp = Math.max(0, playerXp + amount);
  while (playerXp >= xpMax) { playerXp -= xpMax; playerLevel++; xpMax = Math.round(xpMax * 1.08); }
}
function renderHp() {}

function updateHUD(dt) {
  renderHudExtras(dt);
  // adaptive HUD: fade calm indicators; reveal on combat/sprint/driving
  let inp = {};
  try { inp = readInput(); } catch (e) { /* ignore */ }
  const hudActive =
    wanted > 0.08 ||
    mode === 'car' ||
    pc.health < pc.maxHealth * 0.55 ||
    pc.driftAmount > 0.2 ||
    Math.abs(pc.speed || 0) > 3 ||
    (foot.moving && (keys.has('ShiftLeft') || keys.has('ShiftRight') || touchNitro)) ||
    Math.abs(inp.throttle || 0) > 0.05 || Math.abs(inp.steer || 0) > 0.05;
  if (hud) hud.classList.toggle('calm', !hudActive);

  elCash.textContent = 'Rs ' + Math.floor(cash).toLocaleString('en-US');

  const hh = Math.floor(hours) % 24;
  const mm = Math.floor((hours % 1) * 60);
  const wIcon = region.weather === 'rain' ? 'RAIN' : region.weather === 'snow' ? 'SNOW' : 'CLEAR';
  const dayIcon = nightAmount > 0.5 ? '☾' : '☀';
  clockEl.innerHTML =
    dayIcon + ' ' + String(hh).padStart(2, '0') + ':' + String(mm).padStart(2, '0') +
    '<br><span>' + wIcon + ' · ' + region.name + '</span>';

  const filled = Math.ceil(wanted);
  for (let i = 0; i < 5; i++) {
    elStars.children[i].className = i < filled ? (wanted >= 3 ? 'on hot' : 'on') : '';
  }

  const hp = clamp(pc.health / pc.maxHealth, 0, 1);
  hpFill.style.width = (hp * 100) + '%';
  hpFill.style.background = 'linear-gradient(90deg,#e02d24,#ff5b4d)';

  const kmh = Math.round(Math.abs(pc.speed) * 3.6);
  elSpeed.textContent = mode === 'car' ? kmh : 0;
  elGear.textContent = mode === 'car' ? (pc.speed < -0.4 ? 'R' : 'D') : 'FOOT';
  if (mode === 'car') {
    const radioName = RADIO_STATIONS[radioStation] ? RADIO_STATIONS[radioStation].name : 'RADIO';
    elVehicle.textContent = vehicleSpec.name.toUpperCase() + ' · ' + radioName.toUpperCase();
  } else elVehicle.textContent = 'ON FOOT';
  if (speedoWrap && speedoWrap.style && typeof speedoWrap.style.setProperty === 'function') {
    speedoWrap.style.setProperty('--spd', clamp(kmh / 170, 0, 1).toFixed(3));
  }

  if (btnExit) btnExit.textContent = mode === 'car' ? 'EXIT' : 'ENTER';
  const speedoEl = document.getElementById('speedo');
  if (speedoEl) speedoEl.style.display = mode === 'car' ? '' : 'none';
  const vehControlsEl = document.getElementById('vehControls');
  if (vehControlsEl) vehControlsEl.style.display = mode === 'car' ? '' : 'none';

  const ctx = getContextAction();
  if (ctx) {
    elPrompt.innerHTML = '<span class="k">' + ctx.key + '</span>' + ctx.label;
    elPrompt.classList.add('show');
  } else {
    elPrompt.classList.remove('show');
    elPrompt.innerHTML = '';
  }

  document.body.classList.toggle('wanted', wanted > 0.5);
  drawCompass();

  mmAcc += dt;
  if (mmAcc > 0.1) {
    mmAcc = 0;
    drawMinimap();
  }
}

function getContextAction() {
  const p = playerPosition();
  if (mode === 'car') {
    return { key: bindLabel(keybinds.vehicle), label: 'Exit Car', action: 'vehicle' };
  }
  const near = nearbyVehicle(2.8);
  if (near) {
    const owned = playerCar && near.entry === playerCar;
    const label = owned ? 'Drive Car' : 'Steal Car';
    return { key: bindLabel(keybinds.vehicle), label, action: 'vehicle', entry: near.entry };
  }
  // nearest NPC (simple)
  let bestNpc = null, bestD = 2.4;
  if (typeof peds !== 'undefined' && peds) {
    for (const ped of peds) {
      if (ped.dead) continue;
      const d = Math.hypot(ped.x - p.x, ped.z - p.z);
      if (d < bestD) { bestD = d; bestNpc = ped; }
    }
  }
  if (bestNpc) {
    if (bestNpc.kind === 'vendor') return { key: bindLabel(keybinds.interact), label: 'Buy Chai  Rs 80', action: 'buyChai', ped: bestNpc };
    if (bestNpc.kind === 'police') return { key: bindLabel(keybinds.interact), label: 'Talk to Police', action: 'talk', ped: bestNpc };
    return { key: bindLabel(keybinds.interact), label: 'Talk', action: 'talk', ped: bestNpc };
  }
  // mission marker
  if (missionMarker && Math.hypot(missionMarker.x - p.x, missionMarker.z - p.z) < 4.5) {
    return { key: bindLabel(keybinds.interact), label: (typeof objectiveInfo === 'function' ? (objectiveInfo().title || 'Mission') : 'Mission'), action: 'mission' };
  }
  return null;
}

function doContextAction() {
  const ctx = getContextAction();
  if (!ctx) return;
  if (ctx.action === 'vehicle') { toggleVehicle(); return; }
  if (ctx.action === 'talk') { showToast(pick(NPC_DIALOGUE[region.id] || NPC_DIALOGUE.islamabad), '#ffd27a', 1.8); return; }
  if (ctx.action === 'buyChai') { if (cash >= 80) { cash -= 80; health = clamp(health + 8, 0, 100); showToast('+50 Health  -  Chai garam!', '#9df2ad', 1.6); } else showToast('Not enough cash', '#ff8a7a', 1.2); return; }
  if (ctx.action === 'mission') { /* mission pickup handled by existing logic */ return; }
}

const DISTRICT_ZONES = [
  { name: 'BLUE AREA', x: -120, z: -150 },
  { name: 'E-7', x: -270, z: -60 },
  { name: 'F-5', x: -150, z: -260 },
  { name: 'F-6', x: -270, z: -190 },
  { name: 'F-7', x: -330, z: -60 },
  { name: 'F-8', x: -60, z: -330 },
  { name: 'F-9 PARK', x: 60, z: -60 },
  { name: 'F-10', x: 200, z: -190 },
  { name: 'F-11', x: 330, z: -60 },
  { name: 'G-5', x: -150, z: 60 },
  { name: 'G-6', x: -60, z: 60 },
  { name: 'G-7', x: -330, z: 60 },
  { name: 'G-8', x: -60, z: 150 },
  { name: 'G-9', x: 230, z: 230 },
  { name: 'G-10', x: 350, z: 200 },
  { name: 'G-11', x: 330, z: 330 },
  { name: 'I-8', x: -350, z: -250 },
  { name: 'I-10', x: -200, z: -350 },
  { name: 'I-11', x: -300, z: -100 },
  { name: 'RED ZONE', x: 100, z: 330 },
  { name: 'DIPLOMATIC ENCLAVE', x: 330, z: -330 }
];

const AREA_LABELS = {
  islamabad: [
    { x: 0, z: 0, label: 'BLUE AREA' },
    { x: -210, z: 170, label: 'F-6' },
    { x: 200, z: -190, label: 'F-10' },
    { x: -270, z: -190, label: 'E-7' },
    { x: 230, z: 230, label: 'G-9' },
    { x: 300, z: 40, label: 'FAIZABAD' }
  ],
  rawalpindi: [
    { x: 0, z: 0, label: 'SADDAR' },
    { x: -230, z: -20, label: 'RAJA BAZAAR' },
    { x: 210, z: 140, label: 'SATELLITE TOWN' },
    { x: 160, z: -250, label: 'PESHAWAR ROAD' },
    { x: -180, z: 260, label: 'GULZAR COLONY' }
  ],
  peshawar: [
    { x: 0, z: 0, label: 'SADDAR' },
    { x: -230, z: 190, label: 'HAYATABAD' },
    { x: 240, z: -150, label: 'UNIVERSITY TOWN' },
    { x: -260, z: -210, label: 'KHYBER BAZAAR' },
    { x: 190, z: 250, label: 'GULBAHAR' }
  ],
  mansehra: [
    { x: 0, z: 0, label: 'MANSEHRA CITY' },
    { x: -210, z: 210, label: 'SUPPLY BAZAAR' },
    { x: 250, z: 130, label: 'KARAKORAM HWY' },
    { x: -270, z: -190, label: 'BALAKOT ROAD' }
  ]
};

function mapPos(x, z, k) {
  return { x: (x + HALF) * k, y: (z + HALF) * k };
}

function drawMapBlocks(ctx, k, detail) {
  const mm = region.minimap;
  for (let i = 0; i < GRID; i++) {
    for (let j = 0; j < GRID; j++) {
      const t = blockTypes[i][j];
      ctx.fillStyle = t === 'park'
        ? mm.park
        : t === 'wild'
          ? (mm.wild || mm.park)
          : t === 'plaza'
            ? mm.plaza
            : mm.city;
      ctx.fillRect(
        (i * CELL + ROAD) * k,
        (j * CELL + ROAD) * k,
        BLOCK * k,
        BLOCK * k
      );
      if (detail) {
        ctx.strokeStyle = 'rgba(0,0,0,0.35)';
        ctx.lineWidth = 1;
        ctx.strokeRect(
          (i * CELL + ROAD) * k + 0.5,
          (j * CELL + ROAD) * k + 0.5,
          BLOCK * k - 1,
          BLOCK * k - 1
        );
        if (t === 'park' || t === 'wild') {
          ctx.fillStyle = 'rgba(150,220,160,0.18)';
          for (let n = 0; n < 7; n++) {
            const px = (i * CELL + ROAD + 8 + ((n * 17 + i * 11) % (BLOCK - 16))) * k;
            const pz = (j * CELL + ROAD + 8 + ((n * 23 + j * 13) % (BLOCK - 16))) * k;
            ctx.beginPath();
            ctx.arc(px, pz, 1.2, 0, TAU);
            ctx.fill();
          }
        }
      }
    }
  }
  if (detail) {
    // main avenue centre lines
    ctx.strokeStyle = 'rgba(232,206,110,0.22)';
    ctx.lineWidth = 1;
    for (let i = 0; i <= GRID; i += 3) {
      const c = (i * CELL + ROAD / 2) * k;
      ctx.beginPath(); ctx.moveTo(c, 0); ctx.lineTo(c, ctx.canvas.height); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, c); ctx.lineTo(ctx.canvas.width, c); ctx.stroke();
    }
    // river
    if (region.river) {
      const rx = (585 + HALF) * k;
      ctx.fillStyle = '#2d6373';
      ctx.fillRect(rx - 55 * k, 0, 110 * k, ctx.canvas.height);
      ctx.fillStyle = 'rgba(120,190,205,0.25)';
      ctx.fillRect(rx - 40 * k, 0, 8 * k, ctx.canvas.height);
    }
    // city boundary
    ctx.strokeStyle = 'rgba(255,255,255,0.16)';
    ctx.lineWidth = 2;
    ctx.strokeRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  }
}

function drawMinimap() {
  const s = minimap.width;
  const k = (s / CITY) * 2.2; // zoomed for player tracking
  const pp = playerPosition();
  const heading = mode === 'car' ? pc.heading : foot.heading;

  mctx.clearRect(0, 0, s, s);
  mctx.save();
  mctx.beginPath();
  mctx.arc(s / 2, s / 2, s / 2 - 12, 0, TAU);
  mctx.clip();

  mctx.fillStyle = 'rgba(10, 15, 21, 0.82)';
  mctx.fillRect(0, 0, s, s);
  // player-centered tracking (GTA-style)
  mctx.save();
  mctx.translate(s/2 - (pp.x + HALF) * k, s/2 - (pp.z + HALF) * k);
  drawMapBlocks(mctx, k, false);
  if (typeof drawPickupMinimap === 'function') drawPickupMinimap(mctx, k);

  if (region.river) {
    mctx.fillStyle = '#2d6373';
    mctx.fillRect((585 + HALF) * k - 55 * k, 0, 110 * k, s);
  }

  // live traffic
  mctx.fillStyle = 'rgba(111,168,220,0.9)';
  for (const t of traffic) {
    const x = (t.axis === 'z' ? t.lane : t.pos) + HALF;
    const z = (t.axis === 'z' ? t.pos : t.lane) + HALF;
    mctx.fillRect(x * k - 1, z * k - 1, 2, 2);
  }

  // parked cars
  mctx.fillStyle = 'rgba(225,234,245,0.75)';
  for (const c of parkedCars) {
    mctx.beginPath();
    mctx.arc((c.x + HALF) * k, (c.z + HALF) * k, 1.4, 0, TAU);
    mctx.fill();
  }

  // mission beacon (red diamond)
  const mx = (missionMarker.x + HALF) * k;
  const mz = (missionMarker.z + HALF) * k;
  mctx.fillStyle = '#ff4b3d';
  mctx.beginPath();
  mctx.moveTo(mx, mz - 5);
  mctx.lineTo(mx + 5, mz);
  mctx.lineTo(mx, mz + 5);
  mctx.lineTo(mx - 5, mz);
  mctx.closePath();
  mctx.fill();
  mctx.strokeStyle = 'rgba(255,75,61,0.55)';
  mctx.lineWidth = 1.5;
  mctx.beginPath(); mctx.arc(mx, mz, 7 + Math.sin(elapsed * 3) * 1.5, 0, TAU); mctx.stroke();

  // custom waypoint dashed line
  if (customWaypoint) {
    const wx = (customWaypoint.x + HALF) * k;
    const wz = (customWaypoint.z + HALF) * k;
    mctx.save();
    mctx.strokeStyle = 'rgba(255,210,122,0.8)';
    mctx.lineWidth = 1.5;
    mctx.setLineDash([4, 4]);
    mctx.beginPath();
    mctx.moveTo((pp.x + HALF) * k, (pp.z + HALF) * k);
    mctx.lineTo(wx, wz);
    mctx.stroke();
    mctx.restore();
  }

  // police (blue normally, red while wanted)
  mctx.fillStyle = wanted > 0.08 ? '#ff4b3d' : '#4c8fd6';
  for (const c of policeCars) {
    mctx.beginPath();
    mctx.arc((c.x + HALF) * k, (c.z + HALF) * k, 2.8, 0, TAU);
    mctx.fill();
  }

  // player arrow + view cone
  const px = (pp.x + HALF) * k;
  const pz = (pp.z + HALF) * k;
  mctx.save();
  mctx.translate(px, pz);
  mctx.rotate(Math.PI - heading);
  const cone = mctx.createRadialGradient(0, 0, 2, 0, 0, 34);
  cone.addColorStop(0, 'rgba(255,255,255,0.26)');
  cone.addColorStop(1, 'rgba(255,255,255,0)');
  mctx.fillStyle = cone;
  mctx.beginPath();
  mctx.moveTo(0, 0);
  mctx.arc(0, 0, 34, -Math.PI / 2 - 0.42, -Math.PI / 2 + 0.42);
  mctx.closePath();
  mctx.fill();
  mctx.fillStyle = '#ffffff';
  mctx.beginPath();
  mctx.moveTo(0, -6);
  mctx.lineTo(-4, 4);
  mctx.lineTo(4, 4);
  mctx.closePath();
  mctx.fill();
  mctx.restore();

  mctx.restore();
  mctx.restore();

  // health ring
  const hp = clamp(pc.health / pc.maxHealth, 0, 1);
  mctx.lineWidth = 6;
  mctx.strokeStyle = 'rgba(0,0,0,0.55)';
  mctx.beginPath();
  mctx.arc(s / 2, s / 2, s / 2 - 6, 0, TAU);
  mctx.stroke();
  mctx.strokeStyle = hp > 0.5 ? '#6fe08a' : hp > 0.25 ? '#ffd166' : '#ff6b5a';
  mctx.beginPath();
  mctx.arc(s / 2, s / 2, s / 2 - 6, -Math.PI / 2, -Math.PI / 2 + TAU * hp);
  mctx.stroke();

  // wanted heat arc
  if (wanted > 0.05) {
    mctx.lineWidth = 3;
    mctx.strokeStyle = 'rgba(255, 75, 61, 0.9)';
    mctx.beginPath();
    mctx.arc(s / 2, s / 2, s / 2 - 12, -Math.PI / 2, -Math.PI / 2 + TAU * clamp(wanted / 5, 0, 1));
    mctx.stroke();
  }

  // wanted border flash
  if (wanted > 0.05) {
    mctx.strokeStyle = 'rgba(255,60,50,' + (0.35 + 0.35 * Math.sin(elapsed * 5)) + ')';
    mctx.lineWidth = 2;
    mctx.beginPath();
    mctx.arc(s / 2, s / 2, s / 2 - 1.5, 0, TAU);
    mctx.stroke();
  }

  // compass N
  mctx.fillStyle = '#ffd27a';
  mctx.font = '900 13px system-ui, sans-serif';
  mctx.textAlign = 'center';
  mctx.fillText('N', s / 2, 15);

  mctx.strokeStyle = 'rgba(255,255,255,0.16)';
  mctx.lineWidth = 1.5;
  mctx.beginPath();
  mctx.arc(s / 2, s / 2, s / 2 - 1.5, 0, TAU);
  mctx.stroke();
}

/* ============================================================
   full city map
   ============================================================ */

function setupMapUI() {
  if (!bigMapEl) return;
  bigMapEl.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-act]');
    if (!btn) return;
    const act = btn.dataset.act;
    if (act === 'mapclose') {
      closeBigMap();
    } else if (act === 'maptravel') {
      closeBigMap();
      if (state === 'playing' || state === 'paused') openTravel();
    } else if (act === 'travel' && btn.dataset.region) {
      closeBigMap();
      travelTo(btn.dataset.region);
    }
  });
}

function mapWeatherWord() {
  return region.weather === 'rain' ? 'RAIN' : region.weather === 'snow' ? 'SNOW' : 'CLEAR';
}

function updateAimRay() {
  // aim ray from camera center for accurate shooting
  try {
    const dir = new THREE.Vector3(0,0,-1);
    dir.applyQuaternion(camera.quaternion).normalize();
    const origin = camera.position.clone();
    window.aimRay = { origin, dir };
  } catch (e) {}
}

function objectiveInfo() {
  if (storyMode && !storyDone) {
    const act = storyAct(region.id);
    const ch = act ? storyChapter(region.id) : null;
    if (act && ch) {
      const idx = Math.min(storyStage, ch.stages.length - 1);
      return {
        kicker: act.act + ' · ' + act.title,
        title: ch.title,
        brief: ch.stages[idx].brief,
        stage: 'STAGE ' + (idx + 1) + ' / ' + ch.stages.length
      };
    }
  }
  return {
    kicker: 'FREE ROAM',
    title: region.missionText,
    brief: 'Endless contract. Reach the gold marker.',
    stage: 'CONTRACT'
  };
}

function mapSideHTML() {
  const info = objectiveInfo();
  const pp = playerPosition();
  const dist = Math.round(Math.hypot(missionMarker.x - pp.x, missionMarker.z - pp.z));
  const done = storyCompleted();
  const total = storyTotal();
  const pct = total ? Math.round((done / total) * 100) : 0;

  const chips = REGION_ORDER.map((id) => {
    const r = REGIONS[id];
    const cls = id === region.id ? 'district-chip active' : 'district-chip';
    return '<button class="' + cls + '" data-act="travel" data-region="' + id + '">' + r.name + '</button>';
  }).join('');

  return (
    '<div class="side-eyebrow">DISTRICT FILE</div>' +
    '<div class="side-title">' + region.name + '<small>' + region.urdu + ' · ' + region.tag + '</small></div>' +
    '<div class="side-row"><span>WEATHER</span><b>' + mapWeatherWord() + '</b></div>' +
    '<div class="side-row"><span>LANDMARK</span><b>' + region.landmarkName + '</b></div>' +
    '<div class="side-row"><span>CONTRACT PAY</span><b>×' + region.reward.toFixed(2) + '</b></div>' +
    '<div class="side-mission">' +
      '<b>' + info.kicker + '</b>' +
      '<strong>' + info.title + '</strong>' +
      '<span>' + info.brief + '</span>' +
      '<span style="color:#ffd27a;margin-top:5px">' + dist + ' m · ' + info.stage + '</span>' +
    '</div>' +
    '<div class="side-eyebrow">STORY PROGRESS · ' + done + ' / ' + total + '</div>' +
    '<div class="side-progress"><i style="width:' + pct + '%"></i></div>' +
    '<div class="side-switch">' + chips + '</div>' +
    '<div class="side-small">Tap a district to travel there. Cash and your current car come with you.</div>' +
    '<button class="map-btn" data-act="maptravel" style="width:100%">OPEN TRAVEL SCREEN</button>'
  );
}

function openBigMap() {
  if (!bigMapEl || !mapCtx) return;
  bigMapOpen = true;
  bigMapEl.classList.remove('hidden');
  if (mapTitle) mapTitle.textContent = region.name;
  if (mapSub) mapSub.textContent = region.tag + '  ·  ' + region.urdu + '  ·  ' + region.landmarkName;
  if (mapSide) mapSide.innerHTML = mapSideHTML();
  drawBigMap();
}

function closeBigMap() {
  bigMapOpen = false;
  if (bigMapEl) bigMapEl.classList.add('hidden');
}

function toggleBigMap() {
  if (bigMapOpen) { closeBigMap(); return; }
  if (state === 'playing') openBigMap();
}

function drawAtlasMap(ctx, cv) {
  const W = cv.width, H = cv.height;
  ctx.clearRect(0,0,W,H);
  // background
  const g = ctx.createLinearGradient(0,0,0,H);
  g.addColorStop(0,'#14202a'); g.addColorStop(1,'#0b1218');
  ctx.fillStyle = g; ctx.fillRect(0,0,W,H);
  // terrain hints
  ctx.fillStyle = 'rgba(72,110,78,0.25)';
  ctx.beginPath(); ctx.moveTo(W*0.45, H*0.05); ctx.lineTo(W*0.78, H*0.02); ctx.lineTo(W*0.82, H*0.28); ctx.lineTo(W*0.55, H*0.28); ctx.closePath(); ctx.fill(); // Margalla
  ctx.fillStyle = 'rgba(120,150,170,0.18)';
  ctx.beginPath(); ctx.moveTo(W*0.62,H*0.18); ctx.lineTo(W*0.95,H*0.05); ctx.lineTo(W*0.98,H*0.45); ctx.lineTo(W*0.72,H*0.42); ctx.closePath(); ctx.fill(); // Hazara
  ctx.fillStyle = 'rgba(70,140,200,0.10)'; ctx.fillRect(W*0.02,H*0.2,W*0.12,H*0.6); // Indus hint

  const pos = {
    peshawar:  {x:W*0.16, y:H*0.42, w:W*0.20, h:H*0.26, color:'#8a7a5a'},
    islamabad: {x:W*0.45, y:H*0.40, w:W*0.20, h:H*0.20, color:'#6fa36a'},
    rawalpindi:{x:W*0.46, y:H*0.62, w:W*0.18, h:H*0.18, color:'#a07a5a'},
    mansehra:  {x:W*0.70, y:H*0.18, w:W*0.20, h:H*0.22, color:'#7ea0a8'}
  };

  function center(p){ return {x:p.x+p.w/2, y:p.y+p.h/2}; }
  // roads
  ctx.strokeStyle = '#f59e0b'; ctx.lineWidth = 4; ctx.setLineDash([10,8]);
  const P = center(pos.peshawar), I = center(pos.islamabad), R = center(pos.rawalpindi), M = center(pos.mansehra);
  ctx.beginPath(); ctx.moveTo(P.x,P.y); ctx.lineTo(I.x,I.y); ctx.stroke(); // M-1
  ctx.strokeStyle = '#9ca3af'; ctx.beginPath(); ctx.moveTo(R.x,R.y); ctx.lineTo(I.x,I.y); ctx.stroke(); // GT road
  ctx.strokeStyle = '#60a5fa'; ctx.beginPath(); ctx.moveTo(I.x,I.y); ctx.lineTo(M.x,M.y); ctx.stroke(); // N-15
  ctx.setLineDash([]);

  // labels for roads
  ctx.font = 'bold 11px sans-serif'; ctx.fillStyle = '#f6d58a';
  ctx.fillText('M-1 Motorway', (P.x+I.x)/2 - 30, (P.y+I.y)/2 - 10);
  ctx.fillStyle = '#d1d5db'; ctx.fillText('GT Road / N-5', R.x - 20, (R.y+I.y)/2 + 18);
  ctx.fillStyle = '#93c5fd'; ctx.fillText('Hazara (N-15)', (I.x+M.x)/2 - 10, (I.y+M.y)/2 - 10);

  // districts
  REGION_ORDER.forEach((id) => {
    const p = pos[id]; const r = REGIONS[id]; const active = id === region.id;
    ctx.fillStyle = active ? 'rgba(16,185,129,0.18)' : 'rgba(255,255,255,0.04)';
    ctx.strokeStyle = active ? '#10B981' : 'rgba(255,255,255,0.18)';
    ctx.lineWidth = active ? 2.5 : 1.2;
    roundRect(ctx,p.x,p.y,p.w,p.h,10,true,true);
    // inner grid
    ctx.strokeStyle = 'rgba(255,255,255,0.07)'; ctx.lineWidth = 1;
    for(let i=1;i<4;i++){ ctx.beginPath(); ctx.moveTo(p.x+i*p.w/4,p.y+8); ctx.lineTo(p.x+i*p.w/4,p.y+p.h-8); ctx.stroke(); }
    for(let i=1;i<3;i++){ ctx.beginPath(); ctx.moveTo(p.x+8,p.y+i*p.h/3); ctx.lineTo(p.x+p.w-8,p.y+i*p.h/3); ctx.stroke(); }
    // label
    ctx.fillStyle = '#f7fafc'; ctx.font = 'bold 16px sans-serif';
    ctx.fillText(r.name.toUpperCase(), p.x + 10, p.y + 24);
    ctx.fillStyle = '#d7c28a'; ctx.font = '12px sans-serif';
    ctx.fillText(r.urdu, p.x + 10, p.y + 42);
    ctx.fillStyle = '#aebacc'; ctx.font = '10px sans-serif';
    ctx.fillText(r.landmarkName, p.x + 10, p.y + p.h - 10);
    // landmark icon
    ctx.fillStyle = '#F59E0B'; ctx.beginPath(); ctx.arc(p.x+p.w-16,p.y+18,5,0,Math.PI*2); ctx.fill();
  });

  // player / mission markers
  const cp = pos[region.id]; const cc = center(cp);
  // mission marker in current district (approximate)
  if (missionMarker) {
    const mx = cc.x + (missionMarker.x / (CITY.half*2)) * cp.w * 0.6;
    const my = cc.y + (missionMarker.z / (CITY.half*2)) * cp.h * 0.6;
    ctx.fillStyle = '#EF4444'; ctx.beginPath(); ctx.arc(mx,my,6,0,Math.PI*2); ctx.fill();
    ctx.strokeStyle = '#fff'; ctx.lineWidth=1.5; ctx.stroke();
  }
  // player
  const px = cc.x + (playerPosition().x / (CITY.half*2)) * cp.w * 0.6;
  const py = cc.y + (playerPosition().z / (CITY.half*2)) * cp.h * 0.6;
  ctx.save(); ctx.translate(px,py); ctx.rotate(-playerYaw);
  ctx.fillStyle = '#10B981'; ctx.beginPath(); ctx.moveTo(0,-9); ctx.lineTo(6,8); ctx.lineTo(0,5); ctx.lineTo(-6,8); ctx.closePath(); ctx.fill();
  ctx.restore();

  // legend note
  ctx.fillStyle = 'rgba(255,255,255,0.45)'; ctx.font = '11px sans-serif';
  ctx.fillText('Gold dot = landmark · Green arrow = you · Red dot = objective', 14, H - 14);
}

function roundRect(ctx,x,y,w,h,r,fill,stroke){
  ctx.beginPath(); ctx.moveTo(x+r,y); ctx.arcTo(x+w,y,x+w,y+h,r); ctx.arcTo(x+w,y+h,x,y+h,r); ctx.arcTo(x,y+h,x,y,r); ctx.arcTo(x,y,x+w,y,r); ctx.closePath();
  if(fill) ctx.fill(); if(stroke) ctx.stroke();
}

function drawMapTo(ctx, cv) {
  if (!ctx || !cv) return;
  const s = cv.width;
  const k = (s / CITY) * (mapZoom > 0 ? mapZoom : 1);
  const pp = playerPosition();
  const heading = mode === 'car' ? pc.heading : foot.heading;

  ctx.clearRect(0, 0, s, s);

  const bg = ctx.createLinearGradient(0, 0, 0, s);
  bg.addColorStop(0, '#101720');
  bg.addColorStop(1, '#070b10');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, s, s);

  // outside-city terrain
  ctx.fillStyle = 'rgba(44, 58, 46, 0.55)';
  ctx.fillRect(0, 0, s, s);
  ctx.fillStyle = '#161d25';
  ctx.fillRect(10, 10, s - 20, s - 20);

  drawMapBlocks(ctx, k, true);

  // route line player -> waypoint (or mission)
  const mpx = ((customWaypoint ? customWaypoint.x : missionMarker.x) + HALF) * k;
  const mpz = ((customWaypoint ? customWaypoint.z : missionMarker.z) + HALF) * k;
  const px = (pp.x + HALF) * k;
  const pz = (pp.z + HALF) * k;
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 207, 110, 0.6)';
  ctx.lineWidth = 2;
  ctx.setLineDash([7, 7]);
  ctx.lineDashOffset = -(elapsed * 16) % 14;
  ctx.beginPath();
  ctx.moveTo(px, pz);
  ctx.lineTo(mpx, mpz);
  ctx.stroke();
  ctx.restore();

  // traffic
  ctx.fillStyle = 'rgba(111,168,220,0.9)';
  for (const t of traffic) {
    const tx = ((t.axis === 'z' ? t.lane : t.pos) + HALF) * k;
    const tz = ((t.axis === 'z' ? t.pos : t.lane) + HALF) * k;
    ctx.beginPath();
    ctx.arc(tx, tz, 2.2, 0, TAU);
    ctx.fill();
  }

  // parked cars
  ctx.fillStyle = 'rgba(225,234,245,0.7)';
  for (const c of parkedCars) {
    ctx.beginPath();
    ctx.arc((c.x + HALF) * k, (c.z + HALF) * k, 2, 0, TAU);
    ctx.fill();
  }

  // area names
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const a of (AREA_LABELS[region.id] || [])) {
    const p = mapPos(a.x, a.z, k);
    ctx.font = '800 12px system-ui, sans-serif';
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(5,8,12,0.75)';
    ctx.strokeText(a.label, p.x, p.y);
    ctx.fillStyle = 'rgba(226,238,250,0.85)';
    ctx.fillText(a.label, p.x, p.y);
  }

  // landmark diamond
  const lm = mapPos(-80, -320, k);
  ctx.fillStyle = '#ffd27a';
  ctx.beginPath();
  ctx.moveTo(lm.x, lm.y - 8);
  ctx.lineTo(lm.x + 7, lm.y);
  ctx.lineTo(lm.x, lm.y + 8);
  ctx.lineTo(lm.x - 7, lm.y);
  ctx.closePath();
  ctx.fill();
  ctx.font = '800 9px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,210,122,0.9)';
  ctx.fillText(region.landmarkName.toUpperCase(), lm.x, lm.y + 19);

  // mission (red diamond)
  ctx.fillStyle = '#ff4b3d';
  ctx.beginPath();
  ctx.moveTo(mpx, mpz - 6);
  ctx.lineTo(mpx + 6, mpz);
  ctx.lineTo(mpx, mpz + 6);
  ctx.lineTo(mpx - 6, mpz);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,75,61,0.6)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(mpx, mpz, 13 + Math.sin(elapsed * 3) * 2.5, 0, TAU); ctx.stroke();

  // distance pill under marker
  const dist = Math.round(Math.hypot(missionMarker.x - pp.x, missionMarker.z - pp.z));
  const label = dist + ' m';
  ctx.font = '800 10px system-ui, sans-serif';
  const tw = ctx.measureText(label).width;
  ctx.fillStyle = 'rgba(8, 12, 18, 0.8)';
  ctx.fillRect(mpx - tw / 2 - 6, mpz + 16, tw + 12, 16);
  ctx.fillStyle = '#ffd27a';
  ctx.fillText(label, mpx, mpz + 24);

  // police
  ctx.fillStyle = '#ff4b3d';
  for (const c of policeCars) {
    const p = mapPos(c.x, c.z, k);
    ctx.beginPath();
    ctx.arc(p.x, p.y, 5, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,75,61,0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(p.x, p.y, 10, 0, TAU); ctx.stroke();
  }

  // player arrow + view cone
  ctx.save();
  ctx.translate(px, pz);
  ctx.rotate(Math.PI - heading);
  const cone = ctx.createRadialGradient(0, 0, 3, 0, 0, 120);
  cone.addColorStop(0, 'rgba(255,255,255,0.24)');
  cone.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = cone;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.arc(0, 0, 120, -Math.PI / 2 - 0.4, -Math.PI / 2 + 0.4);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = 'rgba(0,0,0,0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, -14);
  ctx.lineTo(-9, 9);
  ctx.lineTo(0, 4);
  ctx.lineTo(9, 9);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // scale bar
  const barW = 100 * k;
  const bx = 22;
  const by = s - 22;
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(bx, by);
  ctx.lineTo(bx + barW, by);
  ctx.moveTo(bx, by - 4);
  ctx.lineTo(bx, by + 4);
  ctx.moveTo(bx + barW, by - 4);
  ctx.lineTo(bx + barW, by + 4);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  ctx.font = '700 9px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('100 m', bx + barW + 7, by - 2);

  // coordinates
  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.fillText('X ' + Math.round(pp.x) + '   Z ' + Math.round(pp.z), s - 20, s - 20);
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(255, 207, 110, 0.5)';
  ctx.font = '900 10px system-ui, sans-serif';
  ctx.fillText('PAIGHOR ATLAS', s / 2, s - 20);

  // compass rose
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  ctx.beginPath(); ctx.arc(s - 38, 40, 23, 0, TAU); ctx.fill();
  ctx.strokeStyle = 'rgba(255,207,110,0.4)';
  ctx.lineWidth = 1;
  ctx.beginPath(); ctx.arc(s - 38, 40, 23, 0, TAU); ctx.stroke();
  ctx.fillStyle = '#ffd27a';
  ctx.font = '900 13px system-ui, sans-serif';
  ctx.fillText('N', s - 38, 31);
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.font = '800 8px system-ui, sans-serif';
  ctx.fillText('ATLAS', s - 38, 50);

  // vignette border
  ctx.strokeStyle = 'rgba(255,255,255,0.18)';
  ctx.lineWidth = 2;
  ctx.strokeRect(1, 1, s - 2, s - 2);
}

function drawBigMap() {
  drawMapTo(mapCtx, mapCanvas);
}

/* ============================================================
   toast + visuals
   ============================================================ */

function showToast(text, color, duration) {
  toastEl.textContent = text;
  toastEl.style.color = color || '#ffd27a';
  toastEl.style.opacity = '1';
  toastT = Number.isFinite(duration) ? duration : 2.6;
}

function updateVisuals(dt) {
  if (actCardT > 0) {
    actCardT -= dt;
    if (actCardT <= 0 && actCardEl) actCardEl.classList.add('hidden');
  }

  if (toastT > 0) {
    toastT -= dt;
    if (toastT <= 0) toastEl.style.opacity = '0';
  }
  if (npcShoutT > 0) npcShoutT -= dt;

  if (missionMarker.mesh && missionMarker.mesh.visible) {
    missionMarker.gem.rotation.y += dt * 2.2;
    const pulse = 1 + Math.sin(elapsed * 3) * 0.09;
    missionMarker.ring.scale.set(pulse, pulse, pulse);
    missionMarker.beam.material.opacity = 0.1 + 0.06 * (0.5 + 0.5 * Math.sin(elapsed * 3));
    missionMarker.mesh.position.set(missionMarker.x, 0, missionMarker.z);
  }

  if (playerCar.userData && playerCar.userData.beamMat) {
    playerCar.userData.beamMat.opacity = nightAmount * 0.24;
    playerCar.userData.beam.visible = nightAmount > 0.04;
  }

  if (hintTimer > 0) {
    hintTimer -= dt;
    if (hintTimer <= 0) elHint.classList.add('gone');
  }
}

/* ============================================================
   game loop
   ============================================================ */

function updateGame(dt) {
  playtime += dt;
  if (moneyToastT > 0) { moneyToastT -= dt; if (moneyToastT <= 0) { const mt=document.getElementById('moneyToast'); if (mt) mt.classList.remove('show'); } }
  if (cash !== lastCash) {
    const diff = cash - lastCash;
    lastCash = cash;
    showMoneyToast((diff > 0 ? '+Rs ' : '-Rs ') + Math.abs(diff).toLocaleString('en-US'), diff > 0 ? '#9df2ad' : '#ff8a7a');
  }
  if (typeof tickWeapons === 'function') tickWeapons(dt);
  if (typeof touchAttack !== 'undefined' && touchAttack && typeof attackWeapon === 'function' && !bigMapOpen) attackWeapon();
  updateAimRay();
  updatePlayer(dt);
  updateTraffic(dt);
  updatePeds(dt);
  updatePolice(dt);
  if (typeof spawnWeaponPickups === 'function' && weaponPickups.length === 0) spawnWeaponPickups();
  if (typeof updateWeaponPickups === 'function') updateWeaponPickups(dt);
  updateMission();
  updateWanted(dt);
  updateEffects(dt);
  updateHUD(dt);

  updateEngineSound(
    pc.speed,
    (keys.has('KeyW') || touchThrottle > 0.15) ? 1 : 0,
    mode === 'car'
  );

  if (pendingTravel) {
    pendingTravel.t -= dt;
    if (pendingTravel.t <= 0) {
      const nextId = pendingTravel.id;
      pendingTravel = null;
      travelTo(nextId, true);
      return;
    }
  }

  if (pc.health <= 0 && state === 'playing') die();
}

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  elapsed += dt;
  adaptResolution(dt);

  if (state === 'playing' && !bigMapOpen) {
    hours += dt * (24 / 720);
    if (hours >= 24) hours -= 24;
    updateGame(dt);
    updateCamera(dt);
  } else if (state === 'menu') {
    menuAngle += dt * 0.05;
    camera.position.set(Math.cos(menuAngle) * 300, 150, Math.sin(menuAngle) * 300);
    camera.lookAt(0, 8, 0);
    updateEffects(dt);
  } else {
    updateEffects(dt);
    updateCamera(dt);
  }

  // cultural stealth: power-cut (load-shedding) forces navigation in darkness
  updateEnvironment(powerCut ? 0.0 : hours);
  nightFactor = nightAmount;
  const lightPos = playerPosition();
  updateSignals();
  updateStreetLights(nightAmount, lightPos.x, lightPos.z);
  updateCarHeadlight();
  updateVisuals(dt);
  if (bigMapOpen) {
    bigMapAcc += dt;
    if (bigMapAcc > 0.2) {
      bigMapAcc = 0;
      drawBigMap();
    }
  }
  renderer.render(scene, camera);
}

function updateCarHeadlight() {
  if (mode !== 'car') {
    carHeadlight.intensity = 0;
    carHeadlight.visible = false;
    return;
  }
  const fx = Math.sin(pc.heading);
  const fz = Math.cos(pc.heading);
  carHeadlight.visible = nightAmount > 0.04;
  carHeadlight.position.set(pc.x + fx * 2.2, 1.15, pc.z + fz * 2.2);
  carHeadlight.target.position.set(pc.x + fx * 34, 0.05, pc.z + fz * 34);
  carHeadlight.intensity = nightAmount * 430;
}

/* ============================================================
   overlays / state changes
   ============================================================ */

function pauseTabsHTML(active) {
  const tabs = [
    ['overview', 'RESUME'],
    ['map', 'MAP'],
    ['missions', 'STORY / CONTRACTS'],
    ['stats', 'STATS'],
    ['phone', 'PHONE'],
    ['settings', 'SETTINGS'],
    ['inventory', 'INVENTORY'],
    ['quit', 'QUIT']
  ];
  return tabs.map(([id, label]) =>
    '<button class="pause-tab' + (id === active ? ' active' : '') + '" data-tab="' + id + '">' + label + '</button>'
  ).join('');
}

function pauseStatsHTML() {
  return (
    '<div class="pause-stats">' +
      '<div class="pause-stat"><b>Rs ' + Math.floor(cash).toLocaleString('en-US') + '</b><span>CASH</span></div>' +
      '<div class="pause-stat"><b>' + missionCount + '</b><span>RUNS</span></div>' +
      '<div class="pause-stat"><b>' + Math.ceil(wanted) + '</b><span>HEAT</span></div>' +
      '<div class="pause-stat"><b>' + (typeof izzat!=='undefined'?izzat:0) + '</b><span>IZZAT</span></div>' +
      '<div class="pause-stat"><b>' + storyCompleted() + '/' + storyTotal() + '</b><span>STORY</span></div>' +
    '</div>'
  );
}

function storyRowsHTML(compact) {
  return REGION_ORDER.map((id) => {
    const r = REGIONS[id];
    const act = storyAct(id);
    const total = act ? act.chapters.length : 0;
    const done = act ? Math.min(storyProgress[id], total) : 0;
    const ch = act ? act.chapters[storyProgress[id]] : null;
    const cls = id === region.id ? 'pause-row' : 'pause-row dim';
    return '<div class="' + cls + '">' +
      '<span><b>' + (act ? act.act : '') + '</b> &nbsp;' + r.name +
        (compact ? '' : '<br><span style="font-size:9px;color:#7f90a6">' + (ch ? ch.title : 'ACT COMPLETE') + '</span>') +
      '</span>' +
      '<b>' + done + ' / ' + total + '</b>' +
    '</div>';
  }).join('');
}

function pauseOverviewHTML() {
  const info = objectiveInfo();
  return (
    '<div class="pause-eyebrow">PAUSED · ' + region.name + ' · ' + region.urdu + '</div>' +
    '<h2 class="pause-title">THE CITY WAITS</h2>' +
    '<p class="pause-copy">' + region.tag + '. ' + region.subtitle + '</p>' +
    pauseStatsHTML() +
    '<div class="side-mission">' +
      '<b>' + info.kicker + '</b>' +
      '<strong>' + info.title + '</strong>' +
      '<span>' + info.brief + '</span>' +
    '</div>' +
    '<div class="pause-actions" style="margin-top:16px">' +
      '<button class="btn" data-act="resume">RESUME</button>' +
      '<button class="btn ghost" data-tab="map">CITY MAP</button>' +
      '<button class="btn ghost" data-tab="missions">STORY</button>' +
      '<button class="btn ghost" data-act="travelmenu">TRAVEL</button>' +
    '</div>' +
    '<p class="small" style="text-align:left">M opens the atlas anywhere · V mutes audio · P / Esc resumes.</p>'
  );
}

function pauseMapHTML() {
  const legend = [
    ['#F59E0B','Safehouse'],['#EF4444','Story Mission'],['#10B981','Free-Roam Contract'],
    ['#fbbf24','Chai Dhaba / Food'],['#a78bfa','Mechanic / Garage'],['#60a5fa','Weapon Dealer'],['#38bdf8','Safe City Police']
  ].map(([c,l]) => '<div class="legend-row"><i style="background:'+c+'"></i><span>'+l+'</span></div>').join('');
  const cards = REGION_ORDER.map((id) => {
    const r = REGIONS[id];
    const current = id === region.id;
    return '<button class="travel-card'+(current?' current':'')+'" data-travel="'+id+'" style="text-align:left">' +
      '<b>'+r.name+'</b><span>'+r.urdu+'</span><small>'+(current?'CURRENT LOCATION':'CLICK TO TRAVEL')+'</small></button>';
  }).join('');
  return (
    '<div class="pause-eyebrow">UNIFIED 4-DISTRICT ATLAS · ' + region.name + '</div>' +
    '<h2 class="pause-title" style="font-size:24px">PAIGHOR MAP</h2>' +
    '<p class="pause-copy" style="margin-bottom:10px">Islamabad · Rawalpindi · Peshawar · Mansehra connected by M-1 / GT Road / N-15. Click a district to travel.</p>' +
    '<div class="atlas-layout">' +
      '<aside class="atlas-legend"><div class="pause-section" style="margin-top:0">LEGEND</div>' + legend +
        '<div class="pause-section">ROUTES</div><div class="legend-row"><i style="background:#f59e0b"></i><span>M-1 Motorway</span></div>' +
        '<div class="legend-row"><i style="background:#9ca3af"></i><span>GT Road / N-5</span></div>' +
        '<div class="legend-row"><i style="background:#60a5fa"></i><span>Hazara / N-15</span></div>' +
      '</aside>' +
      '<div class="pause-map-wrap atlas-map-wrap"><canvas id="pauseMap" width="760" height="520"></canvas></div>' +
    '</div>' +
    '<div class="pause-section">DISTRICTS</div>' +
    '<div class="travel-grid">' + cards + '</div>' +
    '<div class="pause-actions" style="margin-top:12px">' +
      '<button class="btn" data-act="resume">RESUME</button>' +
      '<button class="btn ghost" data-tab="missions">STORY</button>' +
    '</div>'
  );
}

function pauseInventoryHTML() {
  return (
    '<div class="pause-eyebrow">INVENTORY · ' + region.name + '</div>' +
    '<h2 class="pause-title">INVENTORY</h2>' +
    '<p class="pause-copy">Carrying: Heal, Trap, Potion</p>' +
    '<div class="pause-rows">' +
      '<div class="pause-row">' +
        '<b>HEAL</b> <span>x' + (typeof ITEM_COUNTS !== 'undefined' && ITEM_COUNTS.HEAL ? ITEM_COUNTS.HEAL : 2) + '</span>' +
      '</div>' +
      '<div class="pause-row">' +
        '<b>TRAP</b> <span>x' + (typeof ITEM_COUNTS !== 'undefined' && ITEM_COUNTS.TRAP ? ITEM_COUNTS.TRAP : 1) + '</span>' +
      '</div>' +
      '<div class="pause-row">' +
        '<b>POTION</b> <span>x' + (typeof ITEM_COUNTS !== 'undefined' && ITEM_COUNTS.POTION ? ITEM_COUNTS.POTION : 1) + '</span>' +
      '</div>' +
    '</div>' +
    '<div class="pause-actions" style="margin-top:12px">' +
      '<button class="btn ghost" data-act="resume">BACK</button>' +
    '</div>'
  );
}

function pauseQuitHTML() {
  return (
    '<div class="pause-eyebrow">QUIT · ' + region.name + '</div>' +
    '<h2 class="pause-title">QUIT THE RUN</h2>' +
    '<p class="pause-copy">Are you sure you want to quit to the main menu? Your progress will be saved.</p>' +
    '<div class="pause-rows">' +
      '<div class="pause-row">' +
        '<button class="btn" data-act="resume">CANCEL</button>' +
      '</div>' +
      '<div class="pause-row">' +
        '<button class="btn ghost" data-act="title">QUIT TO MENU</button>' +
      '</div>' +
    '</div>'
  );
}

function pauseMissionsHTML() {
  const info = objectiveInfo();
  return (
    '<div class="pause-eyebrow">STORY CAMPAIGN · ' + storyCompleted() + ' / ' + storyTotal() + '</div>' +
    '<h2 class="pause-title">THE PAIGHOR RUN</h2>' +
    '<p class="pause-copy">Four acts. Twelve chapters. One road out of the capital and back again. Every stage pays; every chapter pushes the heat higher.</p>' +
    '<div class="side-mission">' +
      '<b>' + info.kicker + '</b>' +
      '<strong>' + info.title + '</strong>' +
      '<span>' + info.brief + '</span>' +
      '<span style="color:#ffd27a;margin-top:5px">' + info.stage + ' · ' + Math.round(Math.hypot(missionMarker.x - playerPosition().x, missionMarker.z - playerPosition().z)) + ' m to marker</span>' +
    '</div>' +
    '<div class="pause-section">ACTS</div>' +
    '<div class="pause-rows">' + storyRowsHTML(false) + '</div>' +
    '<div class="pause-actions" style="margin-top:16px">' +
      '<button class="btn ghost" data-tab="map">OPEN MAP</button>' +
      '<button class="btn ghost" data-act="travelmenu">TRAVEL</button>' +
    '</div>'
  );
}

function pauseControlsHTML() {
  return (
    '<div class="pause-eyebrow">CONTROLS</div>' +
    '<h2 class="pause-title">HOW TO DRIVE</h2>' +
    '<p class="pause-copy">Keyboard on desktop, touch on phones. The city never pauses for you.</p>' +
    '<div class="pause-section">KEYBOARD</div>' +
    '<div class="kbd-row">' +
      '<b>WASD / ARROWS</b><span>Drive, steer, walk</span>' +
      '<b>SHIFT</b><span>Nitro · sprint on foot</span>' +
      '<b>SPACE</b><span>Handbrake drift</span>' +
      '<b>E</b><span>Enter / exit a car</span>' +
      '<b>M</b><span>City atlas</span>' +
      '<b>T</b><span>Travel between districts</span>' +
      '<b>H</b><span>Horn</span>' +
      '<b>R</b><span>Unstick the car</span>' +
      '<b>V</b><span>Mute audio</span>' +
      '<b>P / ESC</b><span>Pause</span>' +
    '</div>' +
    '<div class="pause-section">TOUCH</div>' +
    '<div class="kbd-row">' +
      '<b>LEFT STICK</b><span>Throttle, brake, steering</span>' +
      '<b>DRIFT</b><span>Handbrake</span>' +
      '<b>NITRO</b><span>Boost</span>' +
      '<b>ENTER / EXIT</b><span>Steal or leave a car</span>' +
      '<b>MAP</b><span>Open the city atlas</span>' +
    '</div>'
  );
}

function pauseSettingsHTML() {
  return (
    '<div class="pause-eyebrow">SETTINGS</div>' +
    '<h2 class="pause-title">THE SMALL PRINT</h2>' +
    '<p class="pause-copy">Audio and save data. Progress saves automatically after each stage.</p>' +
    '<div class="pause-rows">' +
      '<div class="pause-row"><span>Audio</span><button class="pause-toggle' + (muted ? ' off' : '') + '" data-act="togglemute">' + (muted ? 'MUTED' : 'ON') + '</button></div>' +
      '<div class="pause-row"><span>District</span><b>' + region.name + '</b></div>' +
      '<div class="pause-row"><span>Story progress</span><b>' + storyCompleted() + ' / ' + storyTotal() + '</b></div>' +
      '<div class="pause-row"><span>Cash</span><b>Rs ' + Math.floor(cash).toLocaleString('en-US') + '</b></div>' +
      '<div class="pause-row"><span>Weather</span><b>' + mapWeatherWord() + '</b></div>' +
    '</div>' +
    '<div class="pause-section">DANGER ZONE</div>' +
    '<div class="pause-actions">' +
      '<button class="btn ghost" data-act="resetstory">RESET STORY</button>' +
      '<button class="btn ghost" data-act="restart">RESTART RUN</button>' +
      '<button class="btn ghost" data-act="title">BACK TO TITLE</button>' +
    '</div>' +
    '<p class="small" style="text-align:left">Reset story clears chapters, cash and save data. Free roam is always available from the title.</p>'
  );
}

function switchPauseTab(tab) {
  const body = document.getElementById('pauseBody');
  if (!body) return;
  if (overlay.querySelectorAll) {
    overlay.querySelectorAll('.pause-tab').forEach((b) => {
      b.classList.toggle('active', b.dataset.tab === tab);
    });
  }
  if (tab === 'map') body.innerHTML = pauseMapHTML();
  else if (tab === 'missions') body.innerHTML = pauseMissionsHTML();
  else if (tab === 'controls') body.innerHTML = pauseControlsHTML();
  else if (tab === 'settings') body.innerHTML = pauseSettingsHTML();
  else if (tab === 'inventory') body.innerHTML = pauseInventoryHTML();
  else if (tab === 'stats') body.innerHTML = pauseOverviewHTML().replace('THE CITY WAITS','PLAYER STATS'); 
  else if (tab === 'phone') { body.innerHTML = '<div class="pause-eyebrow">PHONE</div><h2 class="pause-title">SMARTPHONE</h2><p class="pause-copy">Open the in-game phone with C (or the PHONE button) during gameplay.</p><div class="pause-actions" style="margin-top:12px"><button class="btn" data-act="resume">RESUME & USE PHONE</button></div>'; }
  else if (tab === 'quit') body.innerHTML = pauseQuitHTML();
  else body.innerHTML = pauseOverviewHTML();

  if (tab === 'map') {
    const cv = document.getElementById('pauseMap');
    if (cv && cv.getContext) drawAtlasMap(cv.getContext('2d'), cv);
  }
}

function renderPauseMenu(tab) {
  const clockText = String(Math.floor(hours)).padStart(2, '0') + ':' + String(Math.floor((hours % 1) * 60)).padStart(2, '0');
  overlay.classList.remove('hidden');
  overlay.innerHTML =
    '<div class="pause-shell pause-rockstar">' +
      '<div class="pause-top">' +
        '<div class="pause-mark">PAIGHOR<span>پیغور</span></div>' +
        '<div class="pause-top-tabs">' + pauseTabsHTML(tab) + '</div>' +
        '<div class="pause-top-right"><b>Rs ' + Math.floor(cash).toLocaleString('en-US') + '</b><span>' + ((typeof storyMode!=='undefined' && storyMode && !storyDone) ? (objectiveInfo().title || 'MISSION') : 'FREE ROAM') + ' · ' + region.name + '</span></div>' +
      '</div>' +
      '<section class="pause-body" id="pauseBody"></section>' +
      '<div class="pause-bottom-hint">[Click] Select  ·  [M / Esc] Resume  ·  [T] Travel</div>' +
    '</div>';
  switchPauseTab(tab);
}

/* ============================================================
   overlays / state changes
   ============================================================ */

/* ============================================================
   MAIN MENU  -  cinematic title + saved-game flow
   ============================================================ */

function hasSavedGame() {
  try {
    return !!(localStorage.getItem(SAVE_KEY) || localStorage.getItem(SAVE_BAK));
  } catch (e) { return false; }
}

function renderMainMenu() {
  state = 'menu';
  overlay.classList.remove('hidden');
  const done = storyCompleted();
  const total = storyTotal();
  const started = hasSavedGame() || done > 0 || storyDone || cash !== 12500;
  const items = MENU_ITEMS.map((label, i) => {
    const active = i === menuIndex ? ' active' : '';
    const hint = label === 'CONTINUE' && started ? '<span class="menu-sub">Continue The Game From Last Saved Game</span>' : '';
    return '<button type="button" class="menu-item' + active + '" data-menu-index="' + i + '">' +
      '<span class="menu-num">' + String(i + 1).padStart(2, '0') + '</span>' +
      '<span class="menu-label">' + label + '</span>' + hint + '</button>';
  }).join('');

  const dm = isDesktopModeForced();
  overlay.innerHTML =
    '<div class="title-shell">' +
      '<div class="title-bg"></div><div class="title-fog"></div><div class="title-window"></div>' +
      '<span class="version">Ver 1.0.0</span>' +
      '<h1 class="logo">PAIGHOR</h1>' +
      '<p class="tag">KHAN · PAKISTANI OPEN-WORLD SANDBOX · 4 DISTRICTS</p>' +
      '<nav class="menu-list" aria-label="Main menu">' + items + '</nav>' +
      '<div class="menu-foot">' +
        '<span>' + (started ? 'Continue The Game From Last Saved Game' : 'Start a new PAIGHOR journey') + '</span>' +
        '<span><b>[Enter]</b> Select <b>[Esc]</b> Quit</span>' +
      '</div>' +
      '<div style="margin-top:10px;text-align:center;"><button type="button" id="btnDesktopMode" class="btn ghost" style="padding:8px 14px;font-size:11px;">' + (dm ? 'DESKTOP MODE: ON (tap for Mobile)' : 'DESKTOP MODE: OFF (tap for PC)') + '</button></div>' +
    '</div>';

  overlay.querySelectorAll('[data-menu-index]').forEach((b) => {
    const idx = Number(b.dataset.menuIndex) || 0;
    b.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      menuIndex = idx;
      menuSelect();
    });
    b.addEventListener('mouseenter', () => {
      menuIndex = idx;
      overlay.querySelectorAll('[data-menu-index]').forEach((x) => x.classList.toggle('active', Number(x.dataset.menuIndex) === menuIndex));
    });
  });
  const dmBtn = overlay.querySelector('#btnDesktopMode');
  if (dmBtn) dmBtn.addEventListener('click', (e) => { e.preventDefault(); setDesktopModeForced(!isDesktopModeForced()); renderMainMenu(); });
}

function showMenu() { renderMainMenu(); }

function showModeSelect() {
  overlay.classList.remove('hidden');
  overlay.innerHTML =
    '<div class="title-shell">' +
      '<span class="version">NEW GAME</span>' +
      '<h1 class="logo" style="font-size:42px">CHOOSE MODE</h1>' +
      '<p class="tag">Story Mode = full story, no manual travel. Free Mode = roam & travel freely.</p>' +
      '<div class="menu-list">' +
        '<button type="button" class="menu-item active" data-mode="story"><span class="menu-num">01</span><span class="menu-label">STORY MODE</span><span class="menu-sub">Full story across 4 cities (no manual travel)</span></button>' +
        '<button type="button" class="menu-item" data-mode="free"><span class="menu-num">02</span><span class="menu-label">FREE MODE</span><span class="menu-sub">Free roam, travel between cities anytime</span></button>' +
      '</div>' +
      '<div class="menu-foot"><span>Select your mode</span><button type="button" class="btn ghost" id="modeBack">Back</button></div>' +
    '</div>';
  overlay.querySelectorAll('[data-mode]').forEach((b) => b.addEventListener('click', () => {
    initAudio();
    gameMode = b.dataset.mode === 'free' ? 'free' : 'story';
    resetStoryProgress();
    startStoryGame();
  }));
  const back = overlay.querySelector('#modeBack');
  if (back) back.addEventListener('click', showMenu);
}

function menuSelect() {
  const choice = MENU_ITEMS[menuIndex] || 'CONTINUE';
  initAudio();
  if (choice === 'CONTINUE') { loadGame(); startStoryGame(); }
  else if (choice === 'NEW GAME') { showModeSelect(); }
  else if (choice === 'LOAD GAME') { loadGame(); startStoryGame(); }
  else if (choice === 'OPTIONS') { renderSettingsOverlay(); }
  else if (choice === 'CREDITS') { showCredits(); }
  else if (choice === 'QUIT') { try { window.close(); } catch (err) { /* app blocks */ } }
}

function showCredits() {
  overlay.classList.remove('hidden');
  overlay.innerHTML =
    '<div class="title-shell credits">' +
      '<span class="version">Ver 1.0.0</span><h1 class="logo">PAIGHOR</h1>' +
      '<p class="tag">Four districts · 4-act story · Pakistani open world</p>' +
      '<div class="menu-list credits-list">' +
        '<div class="menu-item static"><span class="menu-label">Game</span><span>PAIGHOR (پیغور)</span></div>' +
        '<div class="menu-item static"><span class="menu-label">Setting</span><span>Islamabad · Rawalpindi · Peshawar · Mansehra</span></div>' +
        '<div class="menu-item static"><span class="menu-label">Engine</span><span>Three.js r160 · procedural world · local saves</span></div>' +
        '<div class="menu-item static"><span class="menu-label">Skills</span><span>268 registered agent skills informed polish</span></div>' +
        '<div class="menu-item static"><span class="menu-label">Thanks</span><span>Pakistani roads, bazaars, tea stalls, mountains</span></div>' +
      '</div>' +
      '<div class="menu-foot"><span>Thank you for playing.</span><button type="button" class="btn ghost" data-credits-back>Back</button></div>' +
    '</div>';
  const back = overlay.querySelector('[data-credits-back]');
  if (back) back.addEventListener('click', showMenu);
}

function startGame() {
  initAudio();
  state = 'playing';
  overlay.classList.add('hidden');
  hintTimer = 8;
  if (touchUI) {
    elHint.textContent = 'STICK drive · DRIFT · NITRO · ENTER steal car · MAP atlas';
  }
  clock.getDelta();
  updateMissionHUD();
  maybeShowActCard();
  saveGame();
}

function startStoryGame() {
  storyMode = !storyDone;
  // For a fresh/new story run, begin in Mansehra (Khan's home).
  if (!storyDone && missionCount === 0 && storyCompleted() === 0) {
    try { currentRegionId = 'mansehra'; region = REGIONS.mansehra; if (typeof buildWorld==='function') buildWorld('mansehra'); } catch (e) {}
  }
  spawnMission();
  startGame();
  if (!storyDone) showToast('KHAN: FOLLOW THE GOLD MARKER  -  ' + objectiveInfo().title, '#ffd27a', 3.2);
  else showToast('FREE ROAM  -  ENDLESS CONTRACTS', '#ffd27a');
}

function startFreeRoam() {
  storyMode = false;
  spawnMission();
  startGame();
  showToast('FREE ROAM  -  ENDLESS CONTRACTS', '#ffd27a', 3);
}

function pauseGame() {
  if (state !== 'playing') return;
  state = 'paused';
  keys.clear();
  touchSteer = 0;
  touchThrottle = 0;
  updateEngineSound(0, 0, false);
  renderPauseMenu('overview');
}

function showEnding() {
  if (storyEndingShown) return;
  storyEndingShown = true;
  state = 'ending';
  keys.clear();
  touchSteer = 0;
  touchThrottle = 0;
  updateEngineSound(0, 0, false);
  saveGame();
  overlay.classList.remove('hidden');
  overlay.innerHTML = `
    <div class="panel wide">
      <p class="pause-eyebrow">EPILOGUE · PAIGHOR</p>
      <h1 class="logo" style="font-size:clamp(30px,8vw,54px)">THE ROAD ENDS</h1>
      <p class="tag">${region.name} · ${region.urdu}</p>
      <p class="copy title-copy">Four acts. Twenty missions. Mansehra, Peshawar, Islamabad, Rawalpindi
        and the mountain pass  -  all of it behind you now. The city keeps moving; the contracts never stop.</p>
      <div class="pause-stats">
        <div class="pause-stat"><b>${missionCount}</b><span>RUNS</span></div>
        <div class="pause-stat"><b>Rs ${Math.floor(cash).toLocaleString('en-US')}</b><span>CASH</span></div>
        <div class="pause-stat"><b>${storyCompleted()}/${storyTotal()}</b><span>STORY</span></div>
        <div class="pause-stat"><b>+Rs 15,000</b><span>FINALE BONUS</span></div>
      </div>
      <div class="title-actions">
        <button class="btn" data-act="freeroam">CONTINUE FREE ROAM</button>
        <button class="btn ghost" data-act="resetstory">RESET STORY</button>
        <button class="btn ghost" data-act="title">BACK TO TITLE</button>
      </div>
      <p class="small">Free roam keeps your cash, car and heat. Reset story starts the campaign again.</p>
    </div>`;
}

function restartStory() {
  resetStoryProgress();
  state = 'paused';
  storyMode = true;
  storyStage = 0;
  wanted = 0;
  wantedT = 0;
  clearPolice();
  buildWorld(currentRegionId);
  placePlayerAtSpawn();
  resetEffects();
  setWeather(region.weather);
  syncRegionHUD();
  spawnMission();
  renderPauseMenu('overview');
  showToast('STORY RESET  -  ACT I BEGINS', '#ffd27a');
}

function resumeGame() {
  if (state !== 'paused') return;
  state = 'playing';
  overlay.classList.add('hidden');
  clock.getDelta();
}

function die() {
  state = 'dead';
  touchSteer = 0;
  touchThrottle = 0;
  updateEngineSound(0, 0, false);
  beep(90, 0.7, 0.2, 'sawtooth');
  explodeAt(pc.x, 0.7, pc.z);
  camShake = 1.2;
  overlay.classList.remove('hidden');
  overlay.innerHTML = `
    <div class="panel">
      <h1 class="wasted">WASTED</h1>
      <p class="tag">The ${VEHICLE_SPECS[pc.type].name} is finished</p>
      <div class="stats">
        <div class="stat"><b>${missionCount}</b><span>Runs</span></div>
        <div class="stat"><b>Rs ${Math.floor(cash).toLocaleString('en-US')}</b><span>Cash</span></div>
        <div class="stat"><b>${Math.ceil(wanted)}</b><span>Heat</span></div>
      </div>
      <button class="btn" data-act="respawn">Respawn</button>
      <p class="small">Hospital bill: Rs 500 &middot; heat cleared</p>
    </div>`;
}

function respawnGame() {
  respawnPlayer();
  cash = Math.max(0, cash - 500);
  wanted = 0;
  wantedT = 0;
  clearPolice();
  resetEffects();
  spawnMission();
  state = 'playing';
  overlay.classList.add('hidden');
  hintTimer = 4;
  clock.getDelta();
}

/* ============================================================
   district travel
   ============================================================ */

function hexOf(n) {
  return '#' + Number(n).toString(16).padStart(6, '0');
}

function travelCardsHTML() {
  return REGION_ORDER.map((id) => {
    const r = REGIONS[id];
    const act = storyAct(id);
    const active = id === currentRegionId;
    const total = act ? act.chapters.length : 0;
    const done = act ? Math.min(storyProgress[id], total) : 0;
    const ch = act ? act.chapters[storyProgress[id]] : null;
    const weather = r.weather === 'rain' ? 'RAIN' : r.weather === 'snow' ? 'SNOW' : 'CLEAR';
    const badge = done >= total ? 'CLEARED' : done > 0 ? 'IN PROGRESS' : 'NEW';
    const c1 = hexOf(r.env.top);
    const c2 = hexOf(r.env.bottom);
    return `<button class="region-card${active ? ' active' : ''}" data-act="travel" data-region="${id}"
      style="--rc1:${c1};--rc2:${c2}">
      <b>${r.name}<small>${r.urdu}</small><em class="rc-badge">${active ? 'HERE' : done >= total ? 'CLEARED' : badge}</em></b>
      <span class="rc-desc">${r.tag}  -  ${r.subtitle}</span>
      <div class="rc-meta">
        <span>STORY <strong>${done}/${total}</strong></span>
        <span>${ch ? ch.title : 'ACT COMPLETE'}</span>
        <span>PAY <strong>×${r.reward.toFixed(2)}</strong></span>
      </div>
      <div class="rc-foot">
        <span>${r.landmarkName.toUpperCase()}</span>
        <span>${weather} · ${active ? 'CURRENT DISTRICT' : 'TAP TO TRAVEL'}</span>
      </div>
    </button>`;
  }).join('');
}

function openTravel() {
  if (state !== 'playing' && state !== 'paused') return;
  if (gameMode === 'story') { showToast('Story Mode: travel happens through the story', '#ffd27a', 1.8); return; }
  if (state === 'playing') {
    keys.clear();
    touchSteer = 0;
    touchThrottle = 0;
    updateEngineSound(0, 0, false);
  }
  state = 'travel';
  overlay.classList.remove('hidden');
  overlay.innerHTML = `
    <div class="panel wide">
      <div class="travel-head">
        <div>
          <p class="pause-eyebrow">DISTRICT ATLAS · پیغور</p>
          <h1 class="logo" style="font-size:clamp(28px,7vw,44px)">TRAVEL</h1>
          <p class="tag" style="margin:6px 0 0">Choose a district · every one runs its own act of the story</p>
        </div>
        <div class="travel-progress">STORY <b>${storyCompleted()} / ${storyTotal()}</b><br>CASH <b>Rs ${Math.floor(cash).toLocaleString('en-US')}</b></div>
      </div>
      <div class="travel-grid">${travelCardsHTML()}</div>
      <div class="pause-actions" style="margin-top:14px;justify-content:center">
        <button class="btn ghost" data-act="closetravel">BACK TO THE CITY</button>
        <button class="btn ghost" data-act="mapopen">CITY ATLAS</button>
      </div>
      <p class="small">Tip: press T anywhere in the city to open this atlas. Progress saves automatically.</p>
    </div>`;
}

function closeTravel() {
  if (state !== 'travel') return;
  state = 'playing';
  overlay.classList.add('hidden');
  clock.getDelta();
}

function travelTo(id, force) {
  if (!REGIONS[id]) return;
  if (gameMode === 'story' && !force) { showToast('Travel locked in Story Mode', '#ffd27a', 1.6); return; }
  pendingTravel = null;
  if (id === currentRegionId) {
    closeTravel();
    showToast('YOU ARE ALREADY IN ' + REGIONS[id].name);
    return;
  }

  forceIntoActiveVehicle();
  state = 'playing';
  overlay.classList.add('hidden');

  buildWorld(id);
  placePlayerAtSpawn();
  resetEffects();
  clearPolice();
  setWeather(region.weather);
  wanted = 0;
  wantedT = 0;
  copTimer = 0;
  spawnMission();
  syncRegionHUD();
  updateEnvironment(hours);
  clock.getDelta();
  hintTimer = 7;
  storyShownFor = '';
  maybeShowActCard();
  saveGame();

  showToast('WELCOME TO ' + region.name + '  -  ' + region.tag.toUpperCase());
  beep(520, 0.1, 0.05, 'triangle');
  setTimeout(() => beep(700, 0.12, 0.05, 'triangle'), 110);
}

/* ============================================================
   input
   ============================================================ */

function setupKeyboard() {
  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
      e.preventDefault();
    }
    keys.add(e.code);

    if (state === 'menu') {
      if (e.code === 'ArrowUp' || e.code === 'KeyW') { menuIndex = (menuIndex + MENU_ITEMS.length - 1) % MENU_ITEMS.length; renderMainMenu(); return; }
      if (e.code === 'ArrowDown' || e.code === 'KeyS') { menuIndex = (menuIndex + 1) % MENU_ITEMS.length; renderMainMenu(); return; }
      if (e.code === 'Enter') { menuSelect(); return; }
      if (e.code === 'Escape') { try { window.close(); } catch (err) { /* app blocks */ } return; }
      // menu no longer starts on Space
    }
    if (state === 'dead' && e.code === 'Enter') {
      respawnGame();
      return;
    }
    if ((e.code === keybinds.vehicle || e.code === 'KeyF') && state === 'playing' && !bigMapOpen) {
      const near = (mode === 'foot') ? nearbyVehicle(2.8) : null;
      if (mode === 'car' || near) toggleVehicle();
      else if (typeof attackWeapon === 'function') attackWeapon();
    }
    if ((e.code === keybinds.interact || e.code === 'KeyE') && state === 'playing' && !bigMapOpen) {
      const ctx = getContextAction();
      if (ctx && ctx.action !== 'vehicle') doContextAction();
      else {
        // fallback: if near car allow enter via E too
        const near = (mode === 'foot') ? nearbyVehicle(2.8) : null;
        if (near && mode !== 'car') toggleVehicle();
      }
    }
    if (e.code === 'KeyQ' && state === 'playing' && !bigMapOpen) toggleWeaponWheel();
    if (e.code === 'KeyI' && state === 'playing' && !bigMapOpen) toggleSocialWheel();
    if (e.code === 'KeyC' && state === 'playing' && !bigMapOpen) togglePhone();
    if (e.code === 'KeyL' && state === 'playing') {
      powerCut = !powerCut;
      showToast(powerCut ? 'LOAD-SHEDDING  -  DARKNESS' : 'POWER RESTORED');
    }
    // in-vehicle mechanics
    if (e.code === 'BracketLeft' && state === 'playing' && mode === 'car') vehicleDriveBySide = -1;
    if (e.code === 'BracketRight' && state === 'playing' && mode === 'car') vehicleDriveBySide = 1;
    if (e.code === 'Backspace' && state === 'playing' && mode === 'car') vehicleDriveBySide = 0;
    if (e.code === 'KeyB' && state === 'playing' && mode === 'car') {
      vehicleDuck = !vehicleDuck;
      showToast(vehicleDuck ? 'DUCKED BELOW DASHBOARD' : 'UP');
    }
    if (e.code === 'KeyJ' && state === 'playing' && mode === 'car') {
      radioStation = (radioStation + 1) % RADIO_STATIONS.length;
      const st = RADIO_STATIONS[radioStation];
      showToast(st.name + ' · ' + st.genre);
      if (typeof beep === 'function') beep(radioStation === 2 ? 740 : 440 + radioStation * 80, 0.08, 0.04, 'sine');
    }
    if (e.code === 'Comma' && state === 'playing') { itemSlot = (itemSlot + 2) % 3; }
    if (e.code === 'Period' && state === 'playing') { itemSlot = (itemSlot + 1) % 3; }
    if (e.code === 'KeyM' && state === 'playing') toggleBigMap();
    if (e.code === 'KeyT') {
      if (state === 'playing' || state === 'paused') {
        closeBigMap();
        openTravel();
      } else if (state === 'travel') closeTravel();
    }
    if (e.code === 'KeyH' && state === 'playing' && mode === 'car') honk();
    if (e.code === 'KeyR' && state === 'playing' && mode === 'car') {
      resetCarToRoad();
      showToast('CAR RESET');
    }
    if (e.code === 'KeyP' || e.code === 'Escape') {
      if (bigMapOpen) { closeBigMap(); return; }
      if (state === 'playing') pauseGame();
      else if (state === 'paused') resumeGame();
      else if (state === 'travel') closeTravel();
    }
    if (e.code === 'KeyV') {
      muted = !muted;
      showToast(muted ? 'AUDIO MUTED' : 'AUDIO ON');
    }
  });

  window.addEventListener('keyup', (e) => {
    keys.delete(e.code);
    if (e.code === 'BracketLeft' || e.code === 'BracketRight') vehicleDriveBySide = 0;
  });
  window.addEventListener('blur', () => keys.clear());
  window.addEventListener('contextmenu', (e) => { if (state === 'playing') e.preventDefault(); });
  window.addEventListener('mousedown', (e) => {
    if (e.button===0) mouseDown0=true;
    if (e.button===2) mouseDown2=true;
    if (state !== 'playing' || bigMapOpen) return;
    const code = e.button===2 ? 'Mouse2' : 'Mouse0';
    if (keybinds.fire === code) { if (typeof attackWeapon === 'function') attackWeapon(); e.preventDefault(); }
  });
  window.addEventListener('mouseup', (e) => {
    if (e.button===0) mouseDown0=false;
    if (e.button===2) mouseDown2=false;
  });
}

function renderPhoneOverlay() {
  const el = document.getElementById('phone');
  if (!el) return;
  if (!phoneOpen) { el.classList.add('hidden'); return; }
  el.classList.remove('hidden');
  el.innerHTML = typeof phoneRender === 'function' ? phoneRender() : '';
}

function togglePhone() {
  phoneOpen = !phoneOpen;
  if (phoneOpen) { wpnWheelOpen = false; socialWheelOpen = false; renderWpnWheelOverlay(); renderSocialWheelOverlay(); }
  renderPhoneOverlay();
}

function renderWpnWheelOverlay() {
  const el = document.getElementById('wpnWheel');
  if (!el) return;
  if (!wpnWheelOpen) { el.classList.add('hidden'); return; }
  el.classList.remove('hidden');
  el.innerHTML =
    '<div class="wheel-head"><b>WEAPONS</b><span>F attack · Q close · carry: 2 concealed / slung / trunk</span></div>' +
    (typeof renderWeaponWheel === 'function' ? renderWeaponWheel() : '') +
    '<div class="wheel-actions">' +
    '<button type="button" data-act="wpnReload">RELOAD</button>' +
    '<button type="button" data-act="wpnClean">CLEAN</button>' +
    '<button type="button" data-act="wpnToTrunk">STORE TRUNK</button>' +
    '<button type="button" data-act="wpnFromTrunk">RETRIEVE</button>' +
    '<button type="button" data-act="wpnGunsmith">DARRA GUNSMITH</button>' +
    '<button type="button" data-act="wpnClose">CLOSE</button></div>';
}

function renderSocialWheelOverlay() {
  const el = document.getElementById('socialWheel');
  if (!el) return;
  if (!socialWheelOpen) { el.classList.add('hidden'); return; }
  el.classList.remove('hidden');
  el.innerHTML =
    '<div class="wheel-head"><b>SOCIAL</b><span>choose a contextual action</span></div>' +
    (typeof renderSocialWheel === 'function' ? renderSocialWheel() : '') +
    '<div class="wheel-actions"><button type="button" data-act="socialClose">CLOSE</button></div>';
}

function toggleWeaponWheel() {
  wpnWheelOpen = !wpnWheelOpen;
  if (wpnWheelOpen) socialWheelOpen = false;
  renderWpnWheelOverlay();
  renderSocialWheelOverlay();
}

function toggleSocialWheel() {
  socialWheelOpen = !socialWheelOpen;
  if (socialWheelOpen) wpnWheelOpen = false;
  renderWpnWheelOverlay();
  renderSocialWheelOverlay();
}

function setupOverlay() {
  const phoneEl = document.getElementById('phone');
  if (phoneEl) {
    phoneEl.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-act]');
      if (!btn) return;
      const act = btn.dataset.act;
      if (act === 'phoneTransfer') {
        const toEl = document.getElementById('phoneTo');
        const amtEl = document.getElementById('phoneAmt');
        if (typeof phoneAct === 'function') phoneAct('phoneTransfer', toEl ? toEl.value : '', amtEl ? amtEl.value : '');
        renderPhoneOverlay();
        return;
      }
      if (act === 'phoneClose') { phoneOpen = false; renderPhoneOverlay(); return; }
      if (act === 'phoneRide') {
        if (typeof phoneAct === 'function') phoneAct('phoneRide', btn.dataset.id);
        phoneOpen = false; renderPhoneOverlay(); return;
      }
      if (typeof phoneAct === 'function') phoneAct(act, btn.dataset.id);
      renderPhoneOverlay();
    });
  }

  const wpnWheelEl = document.getElementById('wpnWheel');
  if (wpnWheelEl) {
    wpnWheelEl.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-act]');
      if (!btn) return;
      const act = btn.dataset.act;
      if (act === 'wpnSelect') {
        if (typeof selectWeapon === 'function') selectWeapon(btn.dataset.id);
        renderWpnWheelOverlay();
      } else if (act === 'wpnReload') {
        if (typeof beginReload === 'function') beginReload();
        renderWpnWheelOverlay();
      } else if (act === 'wpnClean') {
        if (typeof cleanWeapon === 'function') cleanWeapon();
        renderWpnWheelOverlay();
      } else if (act === 'wpnToTrunk') {
        // heavy gear can be stored in the car trunk
        if (typeof moveWeaponToTrunk === 'function') {
          let id = null;
          if (typeof weaponState !== 'undefined') id = weaponState.selected;
          moveWeaponToTrunk(id);
        }
        renderWpnWheelOverlay();
      } else if (act === 'wpnFromTrunk') {
        if (typeof takeWeaponFromTrunk === 'function') {
          let id = null;
          if (typeof weaponState !== 'undefined') id = weaponState.selected;
          takeWeaponFromTrunk(id);
        }
        renderWpnWheelOverlay();
      } else if (act === 'wpnGunsmith') {
        if (typeof upgradeWeapon === 'function') upgradeWeapon();
        if (typeof showToast === 'function') showToast('WEAPON SERVICED  -  DARRA WORKSHOP');
        renderWpnWheelOverlay();
      } else if (act === 'wpnClose') {
        wpnWheelOpen = false; renderWpnWheelOverlay();
      }
    });
  }
  const socialWheelEl = document.getElementById('socialWheel');
  if (socialWheelEl) {
    socialWheelEl.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-act]');
      if (!btn) return;
      const act = btn.dataset.act;
      if (act === 'social') {
        if (typeof socialAct === 'function') socialAct(btn.dataset.id);
        socialWheelOpen = false; renderSocialWheelOverlay();
      } else if (act === 'socialClose') {
        socialWheelOpen = false; renderSocialWheelOverlay();
      }
    });
  }

  overlay.addEventListener('click', (e) => {
    const tabBtn = e.target.closest('[data-tab]');
    if (tabBtn && state === 'paused') {
      switchPauseTab(tabBtn.dataset.tab);
      return;
    }

    const btn = e.target.closest('[data-act]');
    if (!btn) return;
    const act = btn.dataset.act;

    if (act === 'play') startStoryGame();
    else if (act === 'freeroamstart') startFreeRoam();
    else if (act === 'resume') resumeGame();
    else if (act === 'respawn') respawnGame();
    else if (act === 'restart') restartStory();
    else if (act === 'resetstory') {
      if (state === 'ending') { restartStory(); showMenu(); }
      else restartStory();
    }
    else if (act === 'travelmenu') openTravel();
    else if (act === 'closetravel') closeTravel();
    else if (act === 'travel') travelTo(btn.dataset.region);
    else if (act === 'mapopen') { closeTravel(); openBigMap(); }
    else if (act === 'togglemute') {
      muted = !muted;
      if (state === 'paused') switchPauseTab('settings');
      else showToast(muted ? 'AUDIO MUTED' : 'AUDIO ON');
    } else if (act === 'freeroam') {
      storyMode = false;
      storyDone = true;
      storyStage = 0;
      saveGame();
      buildWorld(currentRegionId);
      placePlayerAtSpawn();
      resetEffects();
      setWeather(region.weather);
      syncRegionHUD();
      spawnMission();
      startGame();
      showToast('FREE ROAM  -  ENDLESS CONTRACTS', '#ffd27a', 3);
    } else if (act === 'title') {
      saveGame();
      showMenu();
    } else if (act === 'ending') {
      showEnding();
    }
  });
}

function isDesktopModeForced() {
  try {
    const v = localStorage.getItem('paighor_desktop_mode');
    if (v === '1') return true;
    if (v === '0') return false;
    // auto-detect: wide screen + fine pointer (desktop / desktop-site)
    const wide = window.innerWidth > 1024;
    const fine = window.matchMedia && window.matchMedia('(pointer: fine)').matches;
    const coarse = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
    return !!(wide && (fine || !coarse));
  } catch (e) { return false; }
}
function setDesktopModeForced(on) {
  try { localStorage.setItem('paighor_desktop_mode', on ? '1' : '0'); } catch (e) {}
  window.PAIGHOR_FORCE_DESKTOP = !!on;
  document.body.classList.toggle('desktop-mode', !!on);
  if (on) { document.body.classList.remove('touch'); touchUI = false; const t = document.getElementById('touch'); if (t) t.style.display = 'none'; }
  else { const isTouch = window.matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window; if (isTouch) { document.body.classList.add('touch'); touchUI = true; const t = document.getElementById('touch'); if (t) t.style.display = ''; } else { touchUI = false; } }
}
window.PAIGHOR_FORCE_DESKTOP = isDesktopModeForced();

function setupTouchControls() {
  const isTouch = window.matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
  const forceDesktop = !!(window.PAIGHOR_FORCE_DESKTOP);
  if (forceDesktop) { document.body.classList.add('desktop-mode'); document.body.classList.remove('touch'); touchUI = false; return; }
  if (!isTouch) return;
  touchUI = true;
  document.body.classList.add('touch');

  const stick = document.getElementById('stick');
  const knob = document.getElementById('knob');
  const RADIUS = 44;
  let stickId = null;
  let ox = 0;
  let oy = 0;

  function setStick(cx, cy) {
    let dx = cx - ox;
    let dy = cy - oy;
    const mag = Math.hypot(dx, dy);
    if (mag > RADIUS) {
      dx = (dx / mag) * RADIUS;
      dy = (dy / mag) * RADIUS;
    }
    knob.style.transform = `translate(${dx}px, ${dy}px)`;
    // radial deadzone + soft response curve so tiny thumb noise does not creep the car
    const len = Math.hypot(dx, dy);
    const dead = RADIUS * 0.1;
    const scaled = len <= dead ? 0 : Math.min((len - dead) / (RADIUS - dead), 1);
    const resp = Math.pow(scaled, 1.25);
    if (scaled === 0) {
      touchSteer = 0;
      touchThrottle = 0;
      return;
    }
    const nx = dx / len;
    const ny = dy / len;
    touchSteer = nx * resp;
    touchThrottle = -ny * resp;
  }

  stick.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    initAudio();
    stickId = e.pointerId;
    stick.setPointerCapture(stickId);
    const r = stick.getBoundingClientRect();
    ox = r.left + r.width / 2;
    oy = r.top + r.height / 2;
    setStick(e.clientX, e.clientY);
  });

  stick.addEventListener('pointermove', (e) => {
    if (e.pointerId !== stickId) return;
    e.preventDefault();
    setStick(e.clientX, e.clientY);
  });

  function releaseStick(e) {
    if (e.pointerId !== stickId) return;
    stickId = null;
    touchSteer = 0;
    touchThrottle = 0;
    knob.style.transform = '';
  }
  stick.addEventListener('pointerup', releaseStick);
  stick.addEventListener('pointercancel', releaseStick);

  function bindHold(el, setter) {
    if (!el) return;
    el.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      initAudio();
      el.classList.add('on');
      setter(true);
    });
    const off = () => {
      el.classList.remove('on');
      setter(false);
    };
    el.addEventListener('pointerup', off);
    el.addEventListener('pointercancel', off);
    el.addEventListener('pointerleave', off);
  }

  bindHold(document.getElementById('btnDrift'), (v) => { touchDrift = v; });
  bindHold(document.getElementById('btnNitro'), (v) => { touchNitro = v; });

  if (btnExit) {
    btnExit.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      initAudio();
      if (state === 'playing') toggleVehicle();
    });
  }

  if (btnMap) {
    btnMap.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      initAudio();
      if (state === 'playing') toggleBigMap();
    });
  }

  /* ---- complete mobile control set ---- */
  function pressOnce(el, fn) {
    if (!el) return;
    el.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      initAudio();
      fn();
    });
  }

  // combat
  bindHold(document.getElementById('btnAttack'), (v) => { touchAttack = v; });
  pressOnce(document.getElementById('btnWeapon'), () => { if (state === 'playing') toggleWeaponWheel(); });
  pressOnce(document.getElementById('btnReload'), () => { if (typeof beginReload === 'function') beginReload(); });
  pressOnce(document.getElementById('btnSocial'), () => { if (state === 'playing') toggleSocialWheel(); });
  pressOnce(document.getElementById('btnPhone'), () => { if (state === 'playing') togglePhone(); });

  // stealth
  bindHold(document.getElementById('btnCover'), (v) => { touchCover = v; });
  bindHold(document.getElementById('btnSprint'), (v) => { touchSprint = v; });

  // vehicle / on-foot shared
  pressOnce(document.getElementById('btnSteal'), () => { if (state === 'playing') toggleVehicle(); });
  pressOnce(document.getElementById('btnInteract'), () => {
    if (state !== 'playing') return;
    const ctx = getContextAction();
    if (!ctx) { showToast('Nothing nearby', '#d7dbe2', 0.8); return; }
    if (ctx.action === 'vehicle') toggleVehicle();
    else doContextAction();
  });
  // Mobile corner/edge quick buttons
  pressOnce(document.getElementById('mBtnPhone'), () => { if (state === 'playing') togglePhone(); else if (phoneOpen) { phoneOpen=false; renderPhoneOverlay(); } });
  pressOnce(document.getElementById('mBtnWeapon'), () => { if (state === 'playing') toggleWeaponWheel(); });
  pressOnce(document.getElementById('mBtnPause'), () => { if (state === 'playing') pauseGame(); else if (state === 'paused') resumeGame(); });
  pressOnce(document.getElementById('mBtnMap'), () => { if (state === 'playing') toggleBigMap(); });
  pressOnce(document.getElementById('mBtnFull'), () => { toggleFullscreenLandscape(); });
  bindHold(document.getElementById('mBtnFire'), (v) => { touchAttack = v; if (v && state === 'playing' && typeof attackWeapon === 'function') attackWeapon(); });
  pressOnce(document.getElementById('btnHorn'), () => { if (mode === 'car') honk(); });
  pressOnce(document.getElementById('btnUnstick'), () => { if (mode === 'car') { resetCarToRoad(); showToast('CAR RESET'); } });

  // movement extra
  bindHold(document.getElementById('btnGas'), (v) => { touchGas = v; });
  bindHold(document.getElementById('btnBrake'), (v) => { touchBrake = v; });

  // navigation + world
  pressOnce(document.getElementById('btnTravel'), () => { if (state === 'playing') { closeBigMap(); openTravel(); } });
  pressOnce(document.getElementById('btnPause'), () => { if (state === 'playing') pauseGame(); else if (state === 'paused') resumeGame(); });
  pressOnce(document.getElementById('btnLoadShed'), () => { powerCut = !powerCut; showToast(powerCut ? 'LOAD-SHEDDING  -  DARKNESS' : 'POWER RESTORED'); });

  // in-vehicle
  bindHold(document.getElementById('btnDuck'), (v) => { vehicleDuck = v; });
  pressOnce(document.getElementById('btnRadio'), () => {
    if (mode !== 'car') return;
    radioStation = (radioStation + 1) % RADIO_STATIONS.length;
    const st = RADIO_STATIONS[radioStation];
    showToast(st.name + ' · ' + st.genre);
    if (typeof beep === 'function') beep(440 + radioStation * 80, 0.08, 0.04, 'sine');
  });
  bindHold(document.getElementById('btnDriveLeft'), (v) => { vehicleDriveBySide = v ? -1 : 0; });
  bindHold(document.getElementById('btnDriveRight'), (v) => { vehicleDriveBySide = v ? 1 : 0; });
  pressOnce(document.getElementById('btnTrunk'), () => {
    if (typeof moveWeaponToTrunk === 'function' && typeof weaponState !== 'undefined') moveWeaponToTrunk(weaponState.selected);
    showToast('STORE IN TRUNK');
  });

  // item pouch
  pressOnce(document.getElementById('itemPrev'), () => { itemSlot = (itemSlot + 2) % 3; });
  pressOnce(document.getElementById('itemNext'), () => { itemSlot = (itemSlot + 1) % 3; });
  pressOnce(document.getElementById('btnSafeCode'), () => showToast('SAFE CODE?'));
  pressOnce(document.getElementById('btnStaffMember'), () => { if (typeof socialAct === 'function') socialAct('greet'); });
}
