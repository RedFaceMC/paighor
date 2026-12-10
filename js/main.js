'use strict';

/* ============================================================
   PAIGHOR — game loop, districts, city life, police, missions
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
let storyShownFor = '';
let storyEndingShown = false;
let pendingTravel = null;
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
      muted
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
      if (Number.isFinite(n)) storyProgress[id] = Math.max(0, Math.min(3, Math.floor(n)));
    }
  }
  storyDone = !!d.storyDone;
  storyStage = Number.isFinite(d.storyStage) ? Math.max(0, Math.floor(d.storyStage)) : 0;
  if (typeof d.muted === 'boolean') muted = d.muted;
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
if (btnFs) {
  btnFs.addEventListener('click', () => {
    if (document.documentElement.requestFullscreen) {
      if (document.fullscreenElement) document.exitFullscreen();
      else document.documentElement.requestFullscreen();
    }
  });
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

function spawnMission() {
  const act = storyAct(region.id);
  const ch = act ? storyChapter(region.id) : null;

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
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(SAVE_KEY);
      localStorage.removeItem(SAVE_BAK);
    }
  } catch (e) { /* ignore */ }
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

function updatePolice(dt) {
  const p = playerPosition();
  const targetCount = wanted <= 0 ? 0 : Math.max(1, Math.min(4, Math.ceil(wanted / 1.1)));

  if (wanted >= 0.9 && policeCars.length < targetCount) {
    copTimer -= dt;
    if (copTimer <= 0) {
      spawnPolice();
      copTimer = 2.4;
    }
  }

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

    c.x += Math.sin(c.heading) * c.speed * dt;
    c.z += Math.cos(c.heading) * c.speed * dt;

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
}

function clearPolice() {
  for (const c of policeCars) {
    scene.remove(c.mesh);
    disposeObject3D(c.mesh);
  }
  policeCars = [];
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
   pedestrians — sidewalk walking, road crossing, panic, legs
   ============================================================ */

function dailyRoutine() {
  // time-of-day schedules
  if (hours >= 5 && hours < 9.5) return 'nashta';      // morning dhaba / nashta crowds
  if (hours >= 11.5 && hours < 17) return 'bazaar';     // heavy afternoon bazaar
  if (hours >= 19.5 || hours < 4) return 'chai';        // late-night chai stalls
  return 'normal';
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
        p.panic = Math.max(p.panic, 1.2);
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
      } else {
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
          showToast('CIVILIAN DOWN — SAFE CITY ALERT', '#ff7b63');
        }
      }

      const ps = p.scale || 1;
      const bob = p.moving ? Math.abs(Math.sin(p.walk)) * 0.045 : 0;
      e.set(0, p.angle, 0);
      q.setFromEuler(e);
      v.set(p.x, (0.64 + bob) * ps, p.z);
      s.set(ps, ps, ps);
      m.compose(v, q, s);
      pedBodies.setMatrixAt(i, m);

      v.set(p.x, (1.5 + bob) * ps, p.z);
      m.compose(v, q, s);
      pedHeads.setMatrixAt(i, m);

      v.set(p.x, (1.63 + bob) * ps, p.z);
      m.compose(v, q, s);
      pedHats.setMatrixAt(i, m);

      const rightX = Math.cos(p.angle);
      const rightZ = -Math.sin(p.angle);
      const idleSway = Math.sin(elapsed * 1.7 + p.phase) * 0.06;
      for (let l = 0; l < 2; l++) {
        const side = l === 0 ? -1 : 1;

        const swing = p.moving ? Math.sin(p.walk + l * Math.PI) * 0.62 : 0;
        e.set(swing, p.angle, 0);
        q.setFromEuler(e);
        v.set(
          p.x + rightX * side * 0.11 * ps,
          (0.3 + (p.moving ? Math.abs(Math.sin(p.walk)) * 0.04 : 0)) * ps,
          p.z + rightZ * side * 0.11 * ps
        );
        m.compose(v, q, s);
        pedLegs.setMatrixAt(i * 2 + l, m);

        const armSwing = p.moving
          ? Math.sin(p.walk + (l === 0 ? Math.PI : 0)) * 0.55
          : idleSway * (l === 0 ? 1 : -1);
        e.set(armSwing, p.angle, 0);
        q.setFromEuler(e);
        v.set(
          p.x + rightX * side * 0.28 * ps,
          (1.15 + bob * 0.7) * ps,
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
  elRegion.textContent = region.name + ' · ' + region.urdu + w;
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

function updateHUD(dt) {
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
  hpFill.style.background = hp > 0.5
    ? 'linear-gradient(90deg,#4fd462,#a8e85e)'
    : hp > 0.25
      ? 'linear-gradient(90deg,#e0b13e,#ffd66b)'
      : 'linear-gradient(90deg,#e0432f,#ff7b63)';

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

  const near = mode === 'foot' ? nearbyVehicle(6.2) : null;
  if (near) {
    const touchHint = touchUI ? 'TAP ENTER' : 'E';
    elPrompt.textContent = touchHint + ' · ENTER ' + near.entry.name.toUpperCase();
    elPrompt.classList.add('show');
  } else {
    elPrompt.classList.remove('show');
  }

  drawCompass();

  mmAcc += dt;
  if (mmAcc > 0.1) {
    mmAcc = 0;
    drawMinimap();
  }
}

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
  const k = s / CITY;
  const pp = playerPosition();
  const heading = mode === 'car' ? pc.heading : foot.heading;

  mctx.clearRect(0, 0, s, s);
  mctx.save();
  mctx.beginPath();
  mctx.arc(s / 2, s / 2, s / 2 - 12, 0, TAU);
  mctx.clip();

  mctx.fillStyle = '#0a0f15';
  mctx.fillRect(0, 0, s, s);
  drawMapBlocks(mctx, k, false);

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

  // mission beacon
  const mx = (missionMarker.x + HALF) * k;
  const mz = (missionMarker.z + HALF) * k;
  mctx.fillStyle = '#ffc23d';
  mctx.beginPath(); mctx.arc(mx, mz, 4.2, 0, TAU); mctx.fill();
  mctx.strokeStyle = 'rgba(255,194,61,0.55)';
  mctx.lineWidth = 1.5;
  mctx.beginPath(); mctx.arc(mx, mz, 7 + Math.sin(elapsed * 3) * 1.5, 0, TAU); mctx.stroke();

  // police
  mctx.fillStyle = '#ff4b3d';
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

function drawMapTo(ctx, cv) {
  if (!ctx || !cv) return;
  const s = cv.width;
  const k = s / CITY;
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

  // route line player -> mission
  const mpx = (missionMarker.x + HALF) * k;
  const mpz = (missionMarker.z + HALF) * k;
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

  // mission
  ctx.fillStyle = '#ffc23d';
  ctx.beginPath(); ctx.arc(mpx, mpz, 7, 0, TAU); ctx.fill();
  ctx.strokeStyle = 'rgba(255,194,61,0.6)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(mpx, mpz, 13 + Math.sin(elapsed * 3) * 2.5, 0, TAU); ctx.stroke();
  ctx.fillStyle = '#0a0f15';
  ctx.font = '900 10px system-ui, sans-serif';
  ctx.fillText('!', mpx, mpz + 0.5);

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
  if (typeof tickWeapons === 'function') tickWeapons(dt);
  updatePlayer(dt);
  updateTraffic(dt);
  updatePeds(dt);
  updatePolice(dt);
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
      travelTo(nextId);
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
    ['map', 'CITY MAP'],
    ['missions', 'STORY'],
    ['controls', 'CONTROLS'],
    ['settings', 'SETTINGS']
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
  return (
    '<div class="pause-eyebrow">CITY MAP · ' + region.name + '</div>' +
    '<h2 class="pause-title" style="font-size:24px">' + region.landmarkName + '</h2>' +
    '<p class="pause-copy" style="margin-bottom:10px">' + region.tag + ' · ' + mapWeatherWord() + ' · ' + storyCompleted() + '/' + storyTotal() + ' chapters cleared.</p>' +
    '<div class="pause-map-wrap"><canvas id="pauseMap" width="640" height="640"></canvas></div>' +
    '<div class="pause-actions" style="margin-top:12px">' +
      '<button class="btn" data-act="resume">RESUME</button>' +
      '<button class="btn ghost" data-act="travelmenu">TRAVEL</button>' +
      '<button class="btn ghost" data-tab="missions">STORY</button>' +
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
  else body.innerHTML = pauseOverviewHTML();

  if (tab === 'map') {
    const cv = document.getElementById('pauseMap');
    if (cv && cv.getContext) drawMapTo(cv.getContext('2d'), cv);
  }
}

function renderPauseMenu(tab) {
  const clockText = String(Math.floor(hours)).padStart(2, '0') + ':' + String(Math.floor((hours % 1) * 60)).padStart(2, '0');
  overlay.classList.remove('hidden');
  overlay.innerHTML =
    '<div class="pause-shell">' +
      '<aside class="pause-nav">' +
        '<div class="pause-mark">PAIGHOR<span>پیغور · PAUSED</span></div>' +
        pauseTabsHTML(tab) +
        '<div class="pause-nav-foot">' +
          '<div><b>' + region.name + '</b></div>' +
          '<div>' + clockText + ' · ' + mapWeatherWord() + '</div>' +
          '<div>STORY ' + storyCompleted() + '/' + storyTotal() + '</div>' +
        '</div>' +
      '</aside>' +
      '<section class="pause-body" id="pauseBody"></section>' +
    '</div>';
  switchPauseTab(tab);
}

/* ============================================================
   overlays / state changes
   ============================================================ */

function showMenu() {
  state = 'menu';
  overlay.classList.remove('hidden');
  const done = storyCompleted();
  const total = storyTotal();
  const started = done > 0 || storyDone;
  overlay.innerHTML = `
    <div class="panel wide">
      <h1 class="logo">PAIGHOR<span>پیغور</span></h1>
      <p class="tag">Four districts · One long road · Story campaign</p>
      <p class="copy title-copy">Islamabad to the mountain pass. Run the chapters, steal what you
        need, read the traffic and keep the Safe City off your back.</p>
      <div class="title-meta">
        <span>STORY <b>${done} / ${total}</b></span>
        <span>CASH <b>Rs ${Math.floor(cash).toLocaleString('en-US')}</b></span>
        <span>RUNS <b>${missionCount}</b></span>
        <span>HEAT <b>${Math.ceil(wanted)}</b></span>
      </div>
      <div class="keys">
        <b>WASD / Arrows</b><span>Drive &amp; steer</span>
        <b>SHIFT</b><span>Nitro &middot; sprint on foot</span>
        <b>SPACE</b><span>Handbrake drift</span>
        <b>E</b><span>Get out / steal the nearest car</span>
        <b>M</b><span>City atlas</span>
        <b>T</b><span>Travel between districts</span>
        <b>H</b><span>Horn</span>
        <b>R</b><span>Unstick the car</span>
        <b>V</b><span>Mute audio</span>
        <b>P / ESC</b><span>Pause</span>
      </div>
      <div class="title-actions">
        <button class="btn" data-act="play">${started && !storyDone ? 'CONTINUE STORY' : 'PLAY STORY'}</button>
        <button class="btn ghost" data-act="freeroamstart">FREE ROAM</button>
      </div>
      <p class="small">Touch controls appear automatically on phones. Progress saves after every stage.</p>
    </div>`;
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
  spawnMission();
  startGame();
  if (!storyDone) showToast('FOLLOW THE GOLD MARKER — ' + objectiveInfo().title, '#ffd27a', 3.2);
  else showToast('FREE ROAM — ENDLESS CONTRACTS', '#ffd27a');
}

function startFreeRoam() {
  storyMode = false;
  spawnMission();
  startGame();
  showToast('FREE ROAM — ENDLESS CONTRACTS', '#ffd27a', 3);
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
      <p class="copy title-copy">Four acts. Twelve chapters. The capital, the old city, the frontier
        and the mountain pass — all of it behind you now. The city keeps moving; the contracts never stop.</p>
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
  showToast('STORY RESET — ACT I BEGINS', '#ffd27a');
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
      <span class="rc-desc">${r.tag} — ${r.subtitle}</span>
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

function travelTo(id) {
  if (!REGIONS[id]) return;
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

  showToast('WELCOME TO ' + region.name + ' — ' + region.tag.toUpperCase());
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

    if (state === 'menu' && (e.code === 'Enter' || e.code === 'Space')) {
      startStoryGame();
      return;
    }
    if (state === 'dead' && e.code === 'Enter') {
      respawnGame();
      return;
    }
    if (e.code === 'KeyE' && state === 'playing' && !bigMapOpen) toggleVehicle();
    if (e.code === 'KeyF' && state === 'playing' && !bigMapOpen) {
      if (typeof attackWeapon === 'function') attackWeapon();
    }
    if (e.code === 'KeyQ' && state === 'playing' && !bigMapOpen) toggleWeaponWheel();
    if (e.code === 'KeyI' && state === 'playing' && !bigMapOpen) toggleSocialWheel();
    if (e.code === 'KeyC' && state === 'playing' && !bigMapOpen) togglePhone();
    if (e.code === 'KeyL' && state === 'playing') {
      powerCut = !powerCut;
      showToast(powerCut ? 'LOAD-SHEDDING — DARKNESS' : 'POWER RESTORED');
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
        if (typeof showToast === 'function') showToast('WEAPON SERVICED — DARRA WORKSHOP');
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
      showToast('FREE ROAM — ENDLESS CONTRACTS', '#ffd27a', 3);
    } else if (act === 'title') {
      saveGame();
      showMenu();
    } else if (act === 'ending') {
      showEnding();
    }
  });
}

function setupTouchControls() {
  const isTouch = window.matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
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
}
