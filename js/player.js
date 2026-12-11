'use strict';

/* ============================================================
   PAIGHOR — player, per-vehicle physics, camera, on-foot mode
   ============================================================ */

const keys = new Set();
let touchSteer = 0;
let touchThrottle = 0;
let touchDrift = false;
let touchNitro = false;
let touchAttack = false;        // mobile FIRE hold
let touchGas = false;           // mobile GAS hold
let touchBrake = false;         // mobile BRAKE hold
let touchSprint = false;        // mobile SPRINT hold
let touchCover = false;         // mobile COVER hold

let mode = 'car';               // 'car' | 'foot'
let playerCar = null;
let footMesh = null;

/* the active vehicle profile */
let vehicleType = 'mehran';
let vehicleSpec = VEHICLE_SPECS.mehran;

const pc = {
  x: 0, z: 0,
  heading: 0,
  vx: 0, vz: 0,
  speed: 0,
  health: 100,
  maxHealth: 100,
  crashCd: 0,
  type: 'mehran',
  r: 2.0,
  wheelSpin: 0,
  driftAmount: 0,
  skidT: 0,
  smokeT: 0,
  exhaustT: 0
};

const foot = { x: 0, z: 0, heading: 0, walk: 0, moving: false };

const camLookSmooth = new THREE.Vector3(0, 1, 0);
let camShake = 0;
let camShakeTime = 0;

/* ------------------------------------------------------------
   init
   ------------------------------------------------------------ */

function initPlayer() {
  playerCar = createVehicle('mehran', 0xe9e7df, { beam: true });
  playerCar.position.set(0, 0, 0);
  scene.add(playerCar);
  setVehicleProfile('mehran');
  pc.health = pc.maxHealth;

  pc.x = 0;
  pc.z = 0;
  pc.heading = 0;
  playerCar.rotation.y = 0;

  footMesh = createFootMesh();
  footMesh.visible = false;
  scene.add(footMesh);

  // start in the car, camera settled behind it
  camera.position.set(0, 4, -10);
  camLookSmooth.set(0, 1.4, 4);
  camera.lookAt(camLookSmooth);
}

function setVehicleProfile(type) {
  vehicleType = VEHICLE_SPECS[type] ? type : 'mehran';
  vehicleSpec = VEHICLE_SPECS[vehicleType];
  pc.type = vehicleType;
  pc.maxHealth = vehicleSpec.health;
  pc.r = vehicleSpec.r;
  if (playerCar) playerCar.userData.spec = vehicleSpec;
}

function createFootMesh() {
  const g = new THREE.Group();

  const kameez = new THREE.MeshStandardMaterial({ color: 0xe9e5da, roughness: 0.92 });
  const waskat = new THREE.MeshStandardMaterial({ color: 0x2e3138, roughness: 0.9 });
  const trousers = new THREE.MeshStandardMaterial({ color: 0x2b2e33, roughness: 0.95 });
  const skin = new THREE.MeshStandardMaterial({ color: 0xb07c52, roughness: 0.82 });
  const hair = new THREE.MeshStandardMaterial({ color: 0x171615, roughness: 1 });

  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.26, 0.72, 4, 8), kameez);
  torso.position.y = 0.92;
  g.add(torso);

  const vest = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.62, 0.3), waskat);
  vest.position.y = 1.0;
  g.add(vest);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), skin);
  head.position.y = 1.6;
  g.add(head);

  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.205, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), hair);
  cap.position.y = 1.62;
  g.add(cap);

  // hinged limbs so the walk cycle can swing (ozz-style procedural rig)
  const legs = [];
  const arms = [];
  for (let s = 0; s < 2; s++) {
    const side = s === 0 ? -1 : 1;

    const hip = new THREE.Group();
    hip.position.set(0.12 * side, 0.62, 0);
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.58, 0.18), trousers);
    leg.position.y = -0.29;
    hip.add(leg);
    g.add(hip);
    legs.push(hip);

    const shoulder = new THREE.Group();
    shoulder.position.set(0.3 * side, 1.26, 0);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.54, 0.15), kameez);
    arm.position.y = -0.25;
    shoulder.add(arm);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.07, 6, 5), skin);
    hand.position.y = -0.54;
    shoulder.add(hand);
    g.add(shoulder);
    arms.push(shoulder);
  }

  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 1.2), shadowMat);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.04;
  g.add(shadow);

  g.userData.legs = legs;
  g.userData.arms = arms;
  g.position.set(0, 0, 0);
  return g;
}

/* ------------------------------------------------------------
   input read
   ------------------------------------------------------------ */

function readInput() {
  let throttle = 0;
  let steer = 0;

  if (keys.has('KeyW') || keys.has('ArrowUp')) throttle += 1;
  if (keys.has('KeyS') || keys.has('ArrowDown')) throttle -= 1;
  if (keys.has('KeyA') || keys.has('ArrowLeft')) steer -= 1;
  if (keys.has('KeyD') || keys.has('ArrowRight')) steer += 1;

  throttle += touchThrottle;
  steer += touchSteer;
  if (touchGas) throttle += 1;
  if (touchBrake) throttle -= 1;

  return {
    throttle: clamp(throttle, -1, 1),
    steer: clamp(steer, -1, 1),
    drift: keys.has('Space') || touchDrift,
    nitro: ((typeof isBindDown === 'function') ? isBindDown('sprint') : (keys.has('ShiftLeft') || keys.has('ShiftRight'))) || touchNitro || touchSprint
  };
}

/* ------------------------------------------------------------
   car physics
   ------------------------------------------------------------ */

function updatePlayer(dt) {
  const inp = readInput();

  if (mode === 'car') {
    updateCar(dt, inp);
    footMesh.visible = false;
  } else {
    updateFoot(dt, inp);
    pc.driftAmount = damp(pc.driftAmount, 0, 6, dt);
    footMesh.visible = true;
    footMesh.position.set(foot.x, 0, foot.z);
    footMesh.rotation.y = foot.heading;
  }

  if (pc.crashCd > 0) pc.crashCd -= dt;
  updateTyreSound(mode === 'car' ? pc.driftAmount : 0);
}

function updateCar(dt, inp) {
  const c = pc;
  const spec = vehicleSpec;
  const fwdX = Math.sin(c.heading);
  const fwdZ = Math.cos(c.heading);
  const sideX = fwdZ;
  const sideZ = -fwdX;

  let fSpeed = c.vx * fwdX + c.vz * fwdZ;
  let sSpeed = c.vx * sideX + c.vz * sideZ;

  const maxSpeed = inp.nitro ? spec.nitroMax : spec.max;
  const accel = inp.nitro ? spec.nitroAccel : spec.accel;
  const reverseMax = Math.max(8, spec.max * 0.32);

  if (inp.throttle > 0.05) {
    const headroom = 1 - clamp(fSpeed / maxSpeed, 0, 0.96);
    fSpeed += accel * inp.throttle * dt * headroom;
  } else if (inp.throttle < -0.05) {
    if (fSpeed > 0.5) {
      fSpeed -= (accel * 1.8) * dt;
    } else {
      fSpeed += accel * 0.68 * inp.throttle * dt;
    }
    fSpeed = Math.max(fSpeed, -reverseMax);
  }

  fSpeed *= Math.exp(-(Math.abs(inp.throttle) < 0.05 ? 0.62 : 0.14) * dt);

  if (inp.nitro && inp.throttle > 0) {
    fSpeed += spec.nitroAccel * 0.4 * dt;
  }
  if (fSpeed > maxSpeed) fSpeed = damp(fSpeed, maxSpeed, 3, dt);

  const grip = inp.drift ? spec.driftGrip : spec.grip;
  sSpeed *= Math.exp(-grip * dt);

  const speedFactor = clamp(Math.abs(fSpeed) / 7, 0, 1);
  const turn = (inp.drift ? spec.driftTurn : spec.turn) * dt * speedFactor;
  c.heading -= inp.steer * turn * (0.58 + Math.min(1, Math.abs(fSpeed) / spec.max) * 0.42) * (fSpeed < -0.5 ? -1 : 1);

  c.vx = fwdX * fSpeed + sideX * sSpeed;
  c.vz = fwdZ * fSpeed + sideZ * sSpeed;

  c.x += c.vx * dt;
  c.z += c.vz * dt;

  collideCar();
  collideTraffic();

  // world edge
  const lim = HALF - 10;
  if (c.x < -lim) { c.x = -lim; c.vx = Math.abs(c.vx) * 0.3; }
  if (c.x > lim) { c.x = lim; c.vx = -Math.abs(c.vx) * 0.3; }
  if (c.z < -lim) { c.z = -lim; c.vz = Math.abs(c.vz) * 0.3; }
  if (c.z > lim) { c.z = lim; c.vz = -Math.abs(c.vz) * 0.3; }

  c.speed = fSpeed;
  playerCar.position.set(c.x, 0, c.z);
  playerCar.rotation.y = c.heading;

  // ---- skid marks, tyre smoke, damage smoke ----
  const latSlip = Math.abs(sSpeed);
  const slip = clamp((latSlip - 2.2) / 7, 0, 1) * clamp(Math.abs(fSpeed) / 5, 0, 1);
  const driftNow = inp.drift ? 0.92 : slip;
  c.driftAmount = damp(c.driftAmount, driftNow, 7, dt);

  if (c.driftAmount > 0.2 && Math.abs(fSpeed) > 3.5) {
    c.skidT -= dt;
    if (c.skidT <= 0) {
      c.skidT = 0.05;
      const cosH = Math.cos(c.heading);
      const sinH = Math.sin(c.heading);
      const rearZ = -spec.len * 0.34;
      const halfW = spec.wid * 0.5 - 0.06;
      for (const lx of [-halfW, halfW]) {
        const wx = c.x + lx * cosH + rearZ * sinH;
        const wz = c.z - lx * sinH + rearZ * cosH;
        addSkid(wx, wz, c.heading);
        if (Math.random() < 0.55) emitSmoke(wx, 0.22, wz, 1, 0xd9d5cc, 0.65);
      }
    }
  } else {
    c.skidT = 0;
  }

  if (c.health < c.maxHealth * 0.32 && Math.abs(fSpeed) > 2) {
    c.smokeT -= dt;
    if (c.smokeT <= 0) {
      c.smokeT = 0.14;
      const fwd = spec.len * 0.46;
      emitSmoke(c.x + fwdX * fwd, 0.8, c.z + fwdZ * fwd, 1, 0x45484c, 0.9);
    }
  }

  // exhaust puffs while the throttle is open
  if (inp.throttle > 0.25 && Math.abs(fSpeed) < spec.max * 0.75) {
    c.exhaustT -= dt;
    if (c.exhaustT <= 0) {
      c.exhaustT = 0.1;
      const back = spec.len * 0.52;
      emitSmoke(c.x - fwdX * back, 0.3, c.z - fwdZ * back, 1, 0x9a9a98, 0.5);
    }
  }

  // ---- wheels: spin + front steering ----
  c.wheelSpin += (fSpeed / 0.42) * dt;
  const wheels = playerCar.userData.wheels || [];
  for (const w of wheels) w.rotation.x = c.wheelSpin;
  const front = playerCar.userData.frontWheels || [];
  const steerAngle = -inp.steer * 0.42;
  for (const w of front) w.rotation.y = steerAngle;

  // ---- suspension bob + body roll ----
  const bodyG = playerCar.userData.bodyG;
  if (bodyG) {
    const roll = -inp.steer * clamp(Math.abs(fSpeed) / spec.max, 0, 1) * 0.05;
    const pitch = -inp.throttle * 0.014 + (c.crashCd > 0 ? 0.02 : 0);
    bodyG.rotation.z = damp(bodyG.rotation.z, roll, 7, dt);
    bodyG.rotation.x = damp(bodyG.rotation.x, pitch, 6, dt);
    bodyG.position.y = Math.sin(c.wheelSpin * 2) * 0.007 * clamp(Math.abs(fSpeed) / 9, 0, 1);
  }
}

function collideCar() {
  const c = pc;
  const r = c.r;
  const reach = r + 2;

  for (const b of buildings) {
    if (Math.abs(c.x - b.x) > b.hw + reach) continue;
    if (Math.abs(c.z - b.z) > b.hd + reach) continue;

    const nx = clamp(c.x, b.x - b.hw, b.x + b.hw);
    const nz = clamp(c.z, b.z - b.hd, b.z + b.hd);
    let dx = c.x - nx;
    let dz = c.z - nz;
    const d2 = dx * dx + dz * dz;

    if (d2 < r * r) {
      const d = Math.sqrt(d2);
      if (d > 0.001) {
        c.x += (dx / d) * (r - d);
        c.z += (dz / d) * (r - d);
      } else {
        // centre inside the building: eject on the shortest axis
        const left = c.x - (b.x - b.hw);
        const right = (b.x + b.hw) - c.x;
        const near = c.z - (b.z - b.hd);
        const far = (b.z + b.hd) - c.z;
        const m = Math.min(left, right, near, far);
        if (m === left) c.x = b.x - b.hw - r;
        else if (m === right) c.x = b.x + b.hw + r;
        else if (m === near) c.z = b.z - b.hd - r;
        else c.z = b.z + b.hd + r;
      }

      const impact = Math.abs(c.speed);
      c.vx *= 0.12;
      c.vz *= 0.12;

      if (impact > 7 && c.crashCd <= 0) {
        c.crashCd = 0.7;
        const dmg = Math.min(42, (impact - 7) * 2.1);
        c.health = Math.max(0, c.health - dmg);
        camShake = Math.min(1.4, impact * 0.035);
        beep(70, 0.2, 0.12, 'sawtooth');
        emitSparks(c.x, 0.55, c.z, impact > 16 ? 18 : 9, 0xffbe55);
        emitSmoke(c.x, 0.7, c.z, 2, 0x5a5650, 0.9);
        if (typeof crowdReaction === 'function') crowdReaction(c.x, c.z, 'accident', 28); // gather + flee
      }
    }
  }
}

function collideTraffic() {
  const c = pc;
  if (Math.abs(c.speed) < 3) return;

  const hitR = c.r + 1.0;
  for (const t of traffic) {
    const x = t.axis === 'z' ? t.lane : t.pos;
    const z = t.axis === 'z' ? t.pos : t.lane;
    const dx = c.x - x;
    const dz = c.z - z;
    if (dx * dx + dz * dz > hitR * hitR) continue;

    const d = Math.sqrt(dx * dx + dz * dz) || 0.01;
    c.x += (dx / d) * 1.2;
    c.z += (dz / d) * 1.2;
    c.vx *= 0.55;
    c.vz *= 0.55;
    if (c.crashCd <= 0 && Math.abs(c.speed) > 6) {
      c.crashCd = 0.8;
      c.health = Math.max(0, c.health - 4);
      camShake = 0.35;
      beep(90, 0.12, 0.08, 'square');
      emitSparks(x, 0.5, z, 8, 0xffc266);
      if (typeof crowdReaction === 'function') crowdReaction(x, z, 'accident', 24);
      t.pos -= t.dir * 1.4;
    }
  }
}

/* ------------------------------------------------------------
   on foot
   ------------------------------------------------------------ */

function updateFoot(dt, inp) {
  const camFwd = new THREE.Vector3();
  camera.getWorldDirection(camFwd);
  camFwd.y = 0;
  if (camFwd.lengthSq() < 0.001) camFwd.set(0, 0, 1);
  camFwd.normalize();

  const camRight = new THREE.Vector3(-camFwd.z, 0, camFwd.x);

  let mx = camFwd.x * inp.throttle + camRight.x * inp.steer;
  let mz = camFwd.z * inp.throttle + camRight.z * inp.steer;
  const mag = Math.hypot(mx, mz);
  foot.moving = mag > 0.02;
  if (mag > 0.02) {
    mx /= mag;
    mz /= mag;
    const sprint = ((typeof isBindDown === 'function') ? isBindDown('sprint') : (keys.has('ShiftLeft') || keys.has('ShiftRight'))) || touchSprint || touchNitro;
    const cover = keys.has('KeyZ') || touchCover;       // low cover / blend-into-crowd stealth
    const speed = (sprint ? 7.4 : 4.9) * (cover ? 0.42 : 1);
    foot.x += mx * speed * dt;
    foot.z += mz * speed * dt;
    foot.heading = Math.atan2(mx, mz);
    foot.walk += speed * dt * 1.7;
  }

  // building collision
  const r = 0.42;
  for (const b of buildings) {
    if (Math.abs(foot.x - b.x) > b.hw + r + 1) continue;
    if (Math.abs(foot.z - b.z) > b.hd + r + 1) continue;
    const nx = clamp(foot.x, b.x - b.hw, b.x + b.hw);
    const nz = clamp(foot.z, b.z - b.hd, b.z + b.hd);
    let dx = foot.x - nx;
    let dz = foot.z - nz;
    const d2 = dx * dx + dz * dz;
    if (d2 < r * r) {
      const d = Math.sqrt(d2);
      if (d > 0.001) {
        foot.x += (dx / d) * (r - d);
        foot.z += (dz / d) * (r - d);
      }
    }
  }

  const lim = HALF - 6;
  foot.x = clamp(foot.x, -lim, lim);
  foot.z = clamp(foot.z, -lim, lim);

  // procedural walk cycle: hinged legs and arms swing in opposition
  const swing = foot.moving ? Math.sin(foot.walk) * 0.72 : 0;
  const legs = footMesh.userData.legs;
  const arms = footMesh.userData.arms;
  if (legs && arms) {
    legs[0].rotation.x = damp(legs[0].rotation.x, swing, 16, dt);
    legs[1].rotation.x = damp(legs[1].rotation.x, -swing, 16, dt);
    arms[0].rotation.x = damp(arms[0].rotation.x, -swing * 0.8, 16, dt);
    arms[1].rotation.x = damp(arms[1].rotation.x, swing * 0.8, 16, dt);
  }

  // footstep bounce
  footMesh.position.set(foot.x, Math.abs(Math.sin(foot.walk)) * 0.04, foot.z);
}

/* ------------------------------------------------------------
   entering / leaving the car
   ------------------------------------------------------------ */

function toggleVehicle() {
  if (mode === 'car') exitCar();
  else enterCar();
}

function exitCar() {
  if (Math.abs(pc.speed) > 4) {
    showToast('SLOW DOWN TO GET OUT');
    return;
  }

  mode = 'foot';
  pc.vx = 0;
  pc.vz = 0;
  pc.speed = 0;
  pc.driftAmount = 0;

  const rightX = Math.cos(pc.heading);
  const rightZ = -Math.sin(pc.heading);

  foot.x = pc.x + rightX * 2.6;
  foot.z = pc.z + rightZ * 2.6;
  foot.heading = pc.heading;

  // nudge out of a wall if we exited into one
  for (const b of buildings) {
    if (Math.abs(foot.x - b.x) < b.hw + 0.6 &&
        Math.abs(foot.z - b.z) < b.hd + 0.6) {
      foot.x = pc.x - rightX * 2.6;
      foot.z = pc.z - rightZ * 2.6;
      break;
    }
  }

  // leave the car in the world and remember it as stealable
  parkedCars.push({
    mesh: playerCar,
    type: pc.type,
    x: pc.x, z: pc.z, heading: pc.heading,
    name: vehicleSpec.name,
    health: pc.health
  });
  playerCar.userData.parked = true;
  worldGroup.add(playerCar);

  footMesh.position.set(foot.x, 0, foot.z);
  footMesh.rotation.y = foot.heading;
  footMesh.visible = true;
  camLookSmooth.set(foot.x, 1.3, foot.z);
  beep(320, 0.08, 0.045, 'square');
}

/* nearest parked car, for the HUD prompt and for entering */
function nearbyVehicle(maxDist) {
  if (mode !== 'foot' || !parkedCars.length) return null;
  let best = null;
  let bestD = maxDist || 6.2;
  for (const entry of parkedCars) {
    const d = Math.hypot(entry.x - foot.x, entry.z - foot.z);
    if (d < bestD) {
      bestD = d;
      best = entry;
    }
  }
  return best ? { entry: best, dist: bestD } : null;
}

function enterCar() {
  const near = nearbyVehicle(6.2);
  if (!near) {
    showToast('NO CAR NEARBY — WALK TO A PARKED CAR');
    return;
  }

  const entry = near.entry;
  const idx = parkedCars.indexOf(entry);
  if (idx >= 0) parkedCars.splice(idx, 1);

  playerCar = entry.mesh;
  scene.add(playerCar);
  playerCar.userData.parked = false;
  setVehicleProfile(entry.type);

  pc.x = entry.x;
  pc.z = entry.z;
  pc.heading = entry.heading;
  pc.vx = 0;
  pc.vz = 0;
  pc.speed = 0;
  pc.health = clamp(entry.health, 1, pc.maxHealth);
  pc.crashCd = 0;
  playerCar.position.set(pc.x, 0, pc.z);
  playerCar.rotation.y = pc.heading;

  mode = 'car';
  footMesh.visible = false;
  camLookSmooth.set(pc.x, 1.2, pc.z);
  beep(460, 0.08, 0.05, 'square');
  showToast('ENTERED ' + vehicleSpec.name.toUpperCase(), '#8ef0a2');
}

/* keep the active car with the player across a map change */
function attachActiveVehicle() {
  if (!playerCar) return;
  for (let i = parkedCars.length - 1; i >= 0; i--) {
    if (parkedCars[i].mesh === playerCar) parkedCars.splice(i, 1);
  }
  if (playerCar.parent !== scene) scene.add(playerCar);
  playerCar.userData.parked = false;
}

function forceIntoActiveVehicle() {
  attachActiveVehicle();
  mode = 'car';
  if (footMesh) footMesh.visible = false;
}

/* ------------------------------------------------------------
   reset / respawn helpers
   ------------------------------------------------------------ */

function resetCarToRoad() {
  const roadX = Math.round((pc.x + HALF - ROAD / 2) / CELL) * CELL + ROAD / 2 - HALF;
  const roadZ = Math.round((pc.z + HALF - ROAD / 2) / CELL) * CELL + ROAD / 2 - HALF;
  if (Math.abs(pc.x - roadX) < Math.abs(pc.z - roadZ)) {
    pc.x = roadX;
  } else {
    pc.z = roadZ;
  }
  pc.vx = 0;
  pc.vz = 0;
  pc.speed = 0;
  playerCar.position.set(pc.x, 0, pc.z);
}

function placePlayerAtSpawn() {
  forceIntoActiveVehicle();

  pc.x = 0;
  pc.z = 0;
  pc.heading = 0;
  pc.vx = 0;
  pc.vz = 0;
  pc.speed = 0;
  pc.crashCd = 0;
  pc.health = pc.maxHealth;
  pc.wheelSpin = 0;
  pc.driftAmount = 0;
  pc.skidT = 0;
  pc.smokeT = 0;

  playerCar.position.set(0, 0, 0);
  playerCar.rotation.y = 0;
  const bodyG = playerCar.userData.bodyG;
  if (bodyG) {
    bodyG.rotation.x = 0;
    bodyG.rotation.z = 0;
    bodyG.position.y = 0;
  }

  camera.position.set(0, 4, -10);
  camera.fov = 60;
  camera.updateProjectionMatrix();
  camLookSmooth.set(0, 1.4, 4);
}

function respawnPlayer() {
  placePlayerAtSpawn();
}

/* ------------------------------------------------------------
   camera
   ------------------------------------------------------------ */

function updateCamera(dt) {
  if (mode === 'car') {
    const spec = vehicleSpec;
    const fwdX = Math.sin(pc.heading);
    const fwdZ = Math.cos(pc.heading);
    const spd = Math.abs(pc.speed);
    // aspect-aware pullback: narrow/portrait screens see less sideways,
    // so ease back + up a touch to keep the whole car in frame
    const aspect = clamp(camera.aspect || 1, 0.4, 3);
    const narrow = clamp((1.45 - aspect) / 0.45, 0, 1);
    const speedT = clamp(spd / spec.max, 0, 1.6);
    const dist = (spec.camDist + spd * 0.06) * (1 + narrow * 0.28);
    const height = spec.camH + spd * 0.012 + narrow * 0.55 -
      ((typeof vehicleDuck !== 'undefined' && vehicleDuck) ? 0.42 : 0);   // duck below dashboard

    const desired = new THREE.Vector3(
      pc.x - fwdX * dist,
      height,
      pc.z - fwdZ * dist
    );
    camera.position.lerp(desired, 1 - Math.exp(-5.5 * dt));

    // keep the car itself in frame at the bottom of the view,
    // looking slightly ahead down the road
    const look = new THREE.Vector3(
      pc.x + fwdX * 6.5,
      1.25,
      pc.z + fwdZ * 6.5
    );
    camLookSmooth.lerp(look, 1 - Math.exp(-9 * dt));

    const targetFov = 58 + speedT * 11 + narrow * 8;
    camera.fov = damp(camera.fov, targetFov, 3.2, dt);
    camera.updateProjectionMatrix();
  } else {
    const fwdX = Math.sin(foot.heading);
    const fwdZ = Math.cos(foot.heading);
    const desired = new THREE.Vector3(
      foot.x - fwdX * 6.2,
      3.1,
      foot.z - fwdZ * 6.2
    );
    camera.position.lerp(desired, 1 - Math.exp(-5 * dt));

    const look = new THREE.Vector3(
      foot.x + fwdX * 3.2,
      1.35,
      foot.z + fwdZ * 3.2
    );
    camLookSmooth.lerp(look, 1 - Math.exp(-8 * dt));

    camera.fov = damp(camera.fov, 60, 3.2, dt);
    camera.updateProjectionMatrix();
  }

  camera.lookAt(camLookSmooth);

  if (camShake > 0.01) {
    // smooth trauma shake: summed sines under a decaying amount,
    // not per-frame random buzz. Trauma-scaled (shake = amount^2).
    camShakeTime += dt * 30;
    const reduceMotion =
      typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    const ducked = typeof vehicleDuck !== 'undefined' && vehicleDuck;
    const strength = (reduceMotion ? 0.3 : 1) * (ducked ? 0.4 : 1);
    const shake = camShake * camShake * strength;
    camera.position.x += Math.sin(camShakeTime * 1.7) * shake * 0.32;
    camera.position.y += Math.sin(camShakeTime * 2.3) * shake * 0.2;
    camera.position.z += Math.sin(camShakeTime * 1.1) * shake * 0.32;
    camShake = Math.max(0, camShake - dt * 2.4);
    if (camShake <= 0.01) camShakeTime = 0;
  }
}

function playerPosition() {
  return mode === 'car' ? { x: pc.x, z: pc.z } : { x: foot.x, z: foot.z };
}
