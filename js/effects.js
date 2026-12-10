'use strict';

/* ============================================================
   PAIGHOR — lightweight effects: skid marks, smoke, dust
   ============================================================ */

const SKID_MAX = 320;
const SMOKE_MAX = 180;
const SPARK_MAX = 240;
const WEATHER_MAX = 560;

let skidMesh = null;
let skidIndex = 0;

let smokePoints = null;
let smokeGeo = null;
let smokePositions = null;
let smokeColors = null;
const smokeData = [];

let sparkPoints = null;
let sparkGeo = null;
let sparkPositions = null;
let sparkColors = null;
const sparkData = [];
let sparkCursor = 0;

let weatherPoints = null;
let weatherGeo = null;
let weatherPositions = null;
const weatherData = [];
let weatherMode = 'clear';

function initEffects() {
  // ---- skid marks ----
  const geo = new THREE.PlaneGeometry(0.42, 1.6);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({
    color: 0x0c0d0f, transparent: true, opacity: 0.42,
    depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3
  });
  skidMesh = new THREE.InstancedMesh(geo, mat, SKID_MAX);
  skidMesh.frustumCulled = false;
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const v = new THREE.Vector3();
  const sc = new THREE.Vector3(0.001, 0.001, 0.001);
  for (let i = 0; i < SKID_MAX; i++) {
    v.set(0, -40, 0);
    m.compose(v, q, sc);
    skidMesh.setMatrixAt(i, m);
  }
  skidMesh.instanceMatrix.needsUpdate = true;
  scene.add(skidMesh);

  // ---- smoke / dust points ----
  smokeGeo = new THREE.BufferGeometry();
  smokePositions = new Float32Array(SMOKE_MAX * 3);
  smokeColors = new Float32Array(SMOKE_MAX * 3);
  for (let i = 0; i < SMOKE_MAX; i++) {
    smokePositions[i * 3 + 1] = -100;
    smokeData.push({ life: 0, x: 0, y: -100, z: 0, vx: 0, vy: 0, vz: 0 });
  }
  smokeGeo.setAttribute('position', new THREE.BufferAttribute(smokePositions, 3));
  smokeGeo.setAttribute('color', new THREE.BufferAttribute(smokeColors, 3));

  smokePoints = new THREE.Points(smokeGeo, new THREE.PointsMaterial({
    size: 1.15, transparent: true, opacity: 0.42,
    depthWrite: false, sizeAttenuation: true, vertexColors: true
  }));
  smokePoints.frustumCulled = false;
  scene.add(smokePoints);

  // ---- collision sparks (additive points with gravity) ----
  sparkGeo = new THREE.BufferGeometry();
  sparkPositions = new Float32Array(SPARK_MAX * 3);
  sparkColors = new Float32Array(SPARK_MAX * 3);
  for (let i = 0; i < SPARK_MAX; i++) {
    sparkPositions[i * 3 + 1] = -100;
    sparkData.push({ life: 0, x: 0, y: -100, z: 0, vx: 0, vy: 0, vz: 0 });
  }
  sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPositions, 3));
  sparkGeo.setAttribute('color', new THREE.BufferAttribute(sparkColors, 3));
  sparkPoints = new THREE.Points(sparkGeo, new THREE.PointsMaterial({
    size: 0.34, transparent: true, opacity: 0.95,
    depthWrite: false, sizeAttenuation: true, vertexColors: true,
    blending: THREE.AdditiveBlending
  }));
  sparkPoints.frustumCulled = false;
  scene.add(sparkPoints);

  // ---- weather particles (rain / snow), rebuilt around the camera ----
  weatherGeo = new THREE.BufferGeometry();
  weatherPositions = new Float32Array(WEATHER_MAX * 3);
  for (let i = 0; i < WEATHER_MAX; i++) {
    weatherData.push({
      x: rand(-55, 55), y: rand(0, 70), z: rand(-55, 55),
      fall: rand(26, 44), sway: rand(0, TAU)
    });
    weatherPositions[i * 3 + 1] = -100;
  }
  weatherGeo.setAttribute('position', new THREE.BufferAttribute(weatherPositions, 3));
  weatherPoints = new THREE.Points(weatherGeo, new THREE.PointsMaterial({
    color: 0xd8e8f4, size: 0.42, transparent: true, opacity: 0,
    depthWrite: false, sizeAttenuation: true
  }));
  weatherPoints.frustumCulled = false;
  weatherPoints.visible = false;
  scene.add(weatherPoints);
}

function addSkid(x, z, angle) {
  if (!skidMesh) return;
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const v = new THREE.Vector3();
  const sc = new THREE.Vector3(1, 1, 1);
  q.setFromEuler(new THREE.Euler(0, angle, 0));
  v.set(x, 0.05, z);
  m.compose(v, q, sc);
  skidMesh.setMatrixAt(skidIndex, m);
  skidMesh.instanceMatrix.needsUpdate = true;
  skidIndex = (skidIndex + 1) % SKID_MAX;
}

let smokeCursor = 0;

function emitSmoke(x, y, z, count, colorHex, power) {
  if (!smokePoints) return;
  const col = new THREE.Color(colorHex || 0xc9c5bd);
  for (let n = 0; n < count; n++) {
    smokeCursor = (smokeCursor + 1) % SMOKE_MAX;
    const s = smokeData[smokeCursor];
    s.life = rand(0.55, 1.15);
    s.x = x + rand(-0.35, 0.35);
    s.y = y + rand(0, 0.25);
    s.z = z + rand(-0.35, 0.35);
    const p = power || 1.6;
    s.vx = rand(-0.8, 0.8) * p;
    s.vy = rand(0.5, 1.6) * p;
    s.vz = rand(-0.8, 0.8) * p;
    smokeColors[smokeCursor * 3] = col.r;
    smokeColors[smokeCursor * 3 + 1] = col.g;
    smokeColors[smokeCursor * 3 + 2] = col.b;
  }
  smokeGeo.attributes.color.needsUpdate = true;
}

function emitSparks(x, y, z, count, colorHex) {
  if (!sparkPoints) return;
  const col = new THREE.Color(colorHex || 0xffb040);
  for (let n = 0; n < count; n++) {
    sparkCursor = (sparkCursor + 1) % SPARK_MAX;
    const s = sparkData[sparkCursor];
    s.life = rand(0.28, 0.62);
    s.x = x + rand(-0.2, 0.2);
    s.y = y + rand(-0.15, 0.25);
    s.z = z + rand(-0.2, 0.2);
    s.vx = rand(-7, 7);
    s.vy = rand(2.5, 9);
    s.vz = rand(-7, 7);
    sparkColors[sparkCursor * 3] = col.r;
    sparkColors[sparkCursor * 3 + 1] = col.g;
    sparkColors[sparkCursor * 3 + 2] = col.b;
  }
  sparkGeo.attributes.color.needsUpdate = true;
}

/* a crash burst: hot metal + smoke + a little debris */
function explodeAt(x, y, z) {
  emitSparks(x, y + 0.4, z, 34, 0xffb040);
  emitSparks(x, y + 0.5, z, 12, 0xfff0b0);
  emitSmoke(x, y + 0.7, z, 18, 0x3c3a38, 2.4);
}

function setWeather(mode) {
  weatherMode = (mode === 'rain' || mode === 'snow') ? mode : 'clear';
  if (!weatherPoints) return;
  weatherPoints.visible = weatherMode !== 'clear';
  weatherPoints.material.color.setHex(weatherMode === 'snow' ? 0xffffff : 0xaecbe0);
  weatherPoints.material.size = weatherMode === 'snow' ? 0.72 : 0.4;
  weatherPoints.material.opacity = weatherMode === 'snow' ? 0.85 : 0.5;
  for (let i = 0; i < WEATHER_MAX; i++) {
    const w = weatherData[i];
    w.fall = weatherMode === 'snow' ? rand(2.2, 4.4) : rand(26, 44);
    w.y = rand(0, 70);
  }
}

function updateWeather(dt) {
  if (!weatherPoints || !weatherPoints.visible) return;
  const cx = camera.position.x;
  const cy = camera.position.y;
  const cz = camera.position.z;
  const snow = weatherMode === 'snow';
  for (let i = 0; i < WEATHER_MAX; i++) {
    const w = weatherData[i];
    w.y -= w.fall * dt;
    if (snow) {
      w.sway += dt * 1.7;
      w.x += Math.sin(w.sway) * 0.6 * dt;
      w.z += Math.cos(w.sway * 0.8) * 0.5 * dt;
    } else {
      w.x += 2.2 * dt;
    }
    if (w.y < -2 || Math.abs(w.x) > 58 || Math.abs(w.z) > 58) {
      w.x = rand(-54, 54);
      w.y = rand(42, 72);
      w.z = rand(-54, 54);
    }
    weatherPositions[i * 3] = cx + w.x;
    weatherPositions[i * 3 + 1] = cy + w.y - 38;
    weatherPositions[i * 3 + 2] = cz + w.z;
  }
  weatherGeo.attributes.position.needsUpdate = true;
}

function updateEffects(dt) {
  if (!smokePoints) return;
  for (let i = 0; i < SMOKE_MAX; i++) {
    const s = smokeData[i];
    if (s.life <= 0) continue;
    s.life -= dt;
    if (s.life <= 0) {
      smokePositions[i * 3 + 1] = -100;
      continue;
    }
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.z += s.vz * dt;
    s.vy += 0.35 * dt;
    s.vx *= Math.exp(-1.4 * dt);
    s.vz *= Math.exp(-1.4 * dt);
    smokePositions[i * 3] = s.x;
    smokePositions[i * 3 + 1] = s.y;
    smokePositions[i * 3 + 2] = s.z;
  }
  smokeGeo.attributes.position.needsUpdate = true;

  // sparks: ballistic, short lived
  for (let i = 0; i < SPARK_MAX; i++) {
    const s = sparkData[i];
    if (s.life <= 0) continue;
    s.life -= dt;
    if (s.life <= 0) {
      sparkPositions[i * 3 + 1] = -100;
      continue;
    }
    s.vy -= 24 * dt;
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.z += s.vz * dt;
    if (s.y < 0.06) {
      s.y = 0.06;
      s.vy *= -0.32;
      s.vx *= 0.5;
      s.vz *= 0.5;
    }
    sparkPositions[i * 3] = s.x;
    sparkPositions[i * 3 + 1] = s.y;
    sparkPositions[i * 3 + 2] = s.z;
  }
  sparkGeo.attributes.position.needsUpdate = true;

  // weather is screen-space-ish: keep it raining/snowing around the camera
  if (typeof state === 'undefined' || state !== 'menu') updateWeather(dt);
  if (weatherPoints) weatherPoints.visible = weatherMode !== 'clear' &&
    (typeof state === 'undefined' || state !== 'menu');
}

function resetEffects() {
  if (!skidMesh) return;
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const v = new THREE.Vector3();
  const sc = new THREE.Vector3(0.001, 0.001, 0.001);
  for (let i = 0; i < SKID_MAX; i++) {
    v.set(0, -40, 0);
    m.compose(v, q, sc);
    skidMesh.setMatrixAt(i, m);
  }
  skidMesh.instanceMatrix.needsUpdate = true;
  skidIndex = 0;
  for (let i = 0; i < SMOKE_MAX; i++) {
    smokeData[i].life = 0;
    smokePositions[i * 3 + 1] = -100;
  }
  smokeGeo.attributes.position.needsUpdate = true;
  for (let i = 0; i < SPARK_MAX; i++) {
    sparkData[i].life = 0;
    sparkPositions[i * 3 + 1] = -100;
  }
  sparkGeo.attributes.position.needsUpdate = true;
}
