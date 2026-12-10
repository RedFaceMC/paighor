'use strict';

/* ============================================================
   PAIGHOR — vehicle catalog and model factory
   Six hand-built low-poly vehicles sharing one arcade spec system.
   ============================================================ */

const VEHICLE_SPECS = {
  mehran: {
    name: 'Suzuki Mehran', urdu: 'مہران', cls: 'hatchback',
    len: 4.3, wid: 1.86, max: 30, nitroMax: 46, accel: 13, nitroAccel: 24,
    turn: 2.05, driftTurn: 2.6, grip: 11, driftGrip: 1.9,
    health: 100, camDist: 8.8, camH: 3.7, r: 2.0
  },
  civic: {
    name: 'Honda Civic', urdu: 'سوک', cls: 'sedan',
    len: 4.55, wid: 1.82, max: 38, nitroMax: 58, accel: 15.5, nitroAccel: 26,
    turn: 2.25, driftTurn: 2.8, grip: 11.5, driftGrip: 2.0,
    health: 120, camDist: 9.2, camH: 3.6, r: 2.1
  },
  hilux: {
    name: 'Toyota Hilux', urdu: 'ہائلکس', cls: 'pickup',
    len: 5.2, wid: 2.0, max: 34, nitroMax: 50, accel: 12.5, nitroAccel: 22,
    turn: 1.85, driftTurn: 2.4, grip: 10, driftGrip: 1.7,
    health: 210, camDist: 10.6, camH: 4.4, r: 2.5
  },
  landcruiser: {
    name: 'Land Cruiser', urdu: 'لینڈ کروزر', cls: 'suv',
    len: 4.9, wid: 2.0, max: 36, nitroMax: 53, accel: 13, nitroAccel: 23,
    turn: 1.95, driftTurn: 2.5, grip: 10.5, driftGrip: 1.8,
    health: 190, camDist: 10.2, camH: 4.6, r: 2.4
  },
  rickshaw: {
    name: 'Auto Rickshaw', urdu: 'رکشہ', cls: 'three-wheeler',
    len: 3.2, wid: 1.45, max: 20, nitroMax: 30, accel: 10.5, nitroAccel: 17,
    turn: 2.9, driftTurn: 3.4, grip: 13, driftGrip: 2.6,
    health: 65, camDist: 8.0, camH: 3.5, r: 1.65
  },
  qingqi: {
    name: 'Qingqi Rickshaw', urdu: 'قینقی', cls: 'three-wheeler',
    len: 3.25, wid: 1.5, max: 22, nitroMax: 32, accel: 11, nitroAccel: 18,
    turn: 3.0, driftTurn: 3.5, grip: 12.5, driftGrip: 2.5,
    health: 70, camDist: 8.0, camH: 3.5, r: 1.68, handPainted: true
  },
  cd70: {
    name: 'Honda CD 70', urdu: 'سی ڈی ٧٠', cls: 'motorcycle',
    len: 1.95, wid: 0.72, max: 32, nitroMax: 45, accel: 16, nitroAccel: 24,
    turn: 3.4, driftTurn: 3.9, grip: 11.5, driftGrip: 2.2,
    health: 42, camDist: 6.8, camH: 3.0, r: 1.05, laneSplitting: true
  },
  cg125: {
    name: 'Honda CG 125', urdu: 'سی جی ١٢٥', cls: 'motorcycle',
    len: 2.05, wid: 0.76, max: 34, nitroMax: 48, accel: 15.5, nitroAccel: 24,
    turn: 3.3, driftTurn: 3.8, grip: 11.4, driftGrip: 2.2,
    health: 48, camDist: 6.9, camH: 3.0, r: 1.08, laneSplitting: true
  },
  vigo: {
    name: 'Toyota Vigo', urdu: 'ویگو', cls: 'pickup',
    len: 5.15, wid: 1.95, max: 34, nitroMax: 50, accel: 12.8, nitroAccel: 22,
    turn: 1.9, driftTurn: 2.5, grip: 10.2, driftGrip: 1.7,
    health: 195, camDist: 10.4, camH: 4.3, r: 2.45, colorPreferred: 0x111111
  },
  revo: {
    name: 'Toyota Revo', urdu: 'ریوو', cls: 'pickup',
    len: 5.2, wid: 1.98, max: 34, nitroMax: 50, accel: 12.8, nitroAccel: 22,
    turn: 1.88, driftTurn: 2.45, grip: 10.1, driftGrip: 1.68,
    health: 205, camDist: 10.5, camH: 4.35, r: 2.48, colorPreferred: 0x111111
  },
  bedford: {
    name: 'Hand-Painted Bedford Truck', urdu: 'بیڈفورڈ', cls: 'truck',
    len: 8.4, wid: 2.45, max: 24, nitroMax: 34, accel: 7.5, nitroAccel: 12,
    turn: 1.3, driftTurn: 1.65, grip: 9.2, driftGrip: 1.6,
    health: 300, camDist: 13.0, camH: 5.4, r: 3.3, handPainted: true
  },
  bus: {
    name: 'Daewoo Coach', urdu: 'بس', cls: 'bus',
    len: 9.0, wid: 2.5, max: 26, nitroMax: 36, accel: 6.8, nitroAccel: 12,
    turn: 1.25, driftTurn: 1.6, grip: 9, driftGrip: 1.6,
    health: 340, camDist: 14.0, camH: 5.6, r: 3.5
  },
  police: {
    name: 'Police Cruiser', urdu: 'پولیس', cls: 'police',
    len: 4.55, wid: 1.82, max: 38, nitroMax: 50, accel: 15, nitroAccel: 24,
    turn: 2.3, driftTurn: 2.8, grip: 11.5, driftGrip: 2.0,
    health: 150, camDist: 9.2, camH: 3.7, r: 2.1
  }
};

const VEHICLE_COLORS = [
  0xe9e7df, 0xb9bec5, 0x23262c, 0x7d2f2b, 0x2f4d76,
  0xc8c3b6, 0x3d5b48, 0xc9a23c, 0x8e2f2a, 0x4a6b4c
];

/* ------------------------------------------------------------
   helpers
   ------------------------------------------------------------ */

function addBox(parent, mat, w, h, d, x, y, z) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}

function addWheel(g, wheels, x, y, z, scale) {
  const w = new THREE.Mesh(sharedWheelGeo, matTyre);
  w.position.set(x, y, z);
  w.scale.setScalar(scale || 1);
  g.add(w);
  wheels.push(w);
  return w;
}

function addLightPair(bodyG, z, y, w, tailMat, isTail) {
  for (const sx of [-1, 1]) {
    const m = new THREE.Mesh(
      new THREE.BoxGeometry(w, 0.15, 0.07),
      isTail ? tailMat : matHeadlight
    );
    m.position.set(sx * (w * 0.72), y, z);
    bodyG.add(m);
  }
}

function addBumpers(bodyG, spec, y) {
  const zf = spec.len / 2;
  addBox(bodyG, matBlack, spec.wid * 0.98, 0.18, 0.16, 0, y, zf);
  addBox(bodyG, matBlack, spec.wid * 0.98, 0.18, 0.16, 0, y, -zf);
}

function addVehicleShadow(g, spec) {
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(spec.wid * 1.85, spec.len * 1.22),
    shadowMat
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.03;
  g.add(shadow);
}

function addBeam(g, spec) {
  const beamMat = new THREE.MeshBasicMaterial({
    color: 0xffedb8, transparent: true, opacity: 0,
    depthWrite: false, blending: THREE.AdditiveBlending
  });
  const len = spec.len * 2.6;
  const beam = new THREE.Mesh(
    new THREE.ConeGeometry(spec.wid * 1.9, len, 10, 1, true),
    beamMat
  );
  beam.rotation.x = -Math.PI / 2;
  beam.position.set(0, 0.62, spec.len / 2 + len / 2);
  beam.renderOrder = 2;
  g.add(beam);
  g.userData.beam = beam;
  g.userData.beamMat = beamMat;
}

function finishVehicle(g, type, spec, bodyMat, tailMat, wheels, frontWheels) {
  g.rotation.order = 'YXZ';
  g.userData.type = type;
  g.userData.spec = spec;
  g.userData.bodyMat = bodyMat;
  g.userData.tailMat = tailMat;
  g.userData.wheels = wheels;
  g.userData.frontWheels = frontWheels;
  g.userData.health = spec.health;
  g.userData.maxHealth = spec.health;
  return g;
}

/* ------------------------------------------------------------
   individual models
   ------------------------------------------------------------ */

function buildMehran(bodyG, bodyMat, tailMat, spec) {
  const W = spec.wid, L = spec.len;
  addBox(bodyG, bodyMat, W, 0.5, L, 0, 0.58, 0);
  addBox(bodyG, bodyMat, W * 0.93, 0.26, L * 0.3, 0, 0.92, L * 0.31);
  addBox(bodyG, bodyMat, W * 0.93, 0.24, L * 0.24, 0, 0.9, -L * 0.36);
  addBox(bodyG, matGlass, W * 0.86, 0.5, L * 0.42, 0, 1.03, -0.06);
  addBox(bodyG, bodyMat, W * 0.8, 0.1, L * 0.39, 0, 1.31, -0.06);
  addBumpers(bodyG, spec, 0.44);
  addLightPair(bodyG, L / 2 + 0.02, 0.74, 0.4, tailMat, false);
  addLightPair(bodyG, -L / 2 - 0.02, 0.76, 0.38, tailMat, true);
}

function buildCivic(bodyG, bodyMat, tailMat, spec) {
  const W = spec.wid, L = spec.len;
  addBox(bodyG, bodyMat, W, 0.42, L, 0, 0.55, 0);
  addBox(bodyG, bodyMat, W * 0.95, 0.2, L * 0.32, 0, 0.8, L * 0.31);
  addBox(bodyG, bodyMat, W * 0.95, 0.22, L * 0.22, 0, 0.82, -L * 0.39);
  addBox(bodyG, matGlass, W * 0.85, 0.46, L * 0.4, 0, 1.0, -0.02);
  addBox(bodyG, bodyMat, W * 0.78, 0.08, L * 0.34, 0, 1.26, -0.04);
  addBox(bodyG, matChrome, W * 0.55, 0.1, 0.06, 0, 0.74, L / 2 + 0.01);
  addBox(bodyG, matBlack, W * 0.55, 0.06, 0.28, 0, 0.98, -L / 2 + 0.2);
  addBox(bodyG, bodyMat, W * 0.86, 0.12, 0.3, 0, 0.9, -L / 2 + 0.16);
  addBumpers(bodyG, spec, 0.4);
  addLightPair(bodyG, L / 2 + 0.02, 0.72, 0.42, tailMat, false);
  addLightPair(bodyG, -L / 2 - 0.02, 0.74, 0.42, tailMat, true);
}

function buildHilux(bodyG, bodyMat, tailMat, spec) {
  const W = spec.wid, L = spec.len;
  // frame + lower body
  addBox(bodyG, bodyMat, W, 0.55, L, 0, 0.75, 0);
  addBox(bodyG, matBlack, W * 0.99, 0.28, L * 0.99, 0, 0.48, 0);
  // cab
  addBox(bodyG, bodyMat, W * 0.94, 0.72, L * 0.34, 0, 1.24, L * 0.16);
  addBox(bodyG, matGlass, W * 0.9, 0.46, L * 0.3, 0, 1.38, L * 0.17);
  addBox(bodyG, bodyMat, W * 0.92, 0.1, L * 0.3, 0, 1.66, L * 0.13);
  // bed
  addBox(bodyG, bodyMat, W * 0.92, 0.16, L * 0.42, 0, 0.98, -L * 0.28);
  addBox(bodyG, bodyMat, W * 0.92, 0.44, 0.14, 0, 1.18, -L / 2 + 0.1);
  addBox(bodyG, bodyMat, 0.14, 0.44, L * 0.42, W * 0.46 - 0.07, 1.18, -L * 0.28);
  addBox(bodyG, bodyMat, 0.14, 0.44, L * 0.42, -W * 0.46 + 0.07, 1.18, -L * 0.28);
  // roll bar
  addBox(bodyG, matBlack, W * 0.8, 0.1, 0.1, 0, 1.86, -L * 0.12);
  addBox(bodyG, matBlack, 0.1, 0.6, 0.1, W * 0.38, 1.56, -L * 0.12);
  addBox(bodyG, matBlack, 0.1, 0.6, 0.1, -W * 0.38, 1.56, -L * 0.12);
  // bullbar
  addBox(bodyG, matBlack, W * 0.98, 0.32, 0.14, 0, 0.78, L / 2 + 0.04);
  addBox(bodyG, matChrome, 0.12, 0.7, 0.12, W * 0.3, 0.9, L / 2 + 0.04);
  addBox(bodyG, matChrome, 0.12, 0.7, 0.12, -W * 0.3, 0.9, L / 2 + 0.04);
  // snorkel
  addBox(bodyG, matBlack, 0.12, 0.7, 0.12, -W * 0.47, 1.35, L * 0.3);
  addLightPair(bodyG, L / 2 + 0.03, 0.85, 0.38, tailMat, false);
  addLightPair(bodyG, -L / 2 - 0.03, 0.96, 0.3, tailMat, true);
}

function buildLandCruiser(bodyG, bodyMat, tailMat, spec) {
  const W = spec.wid, L = spec.len;
  addBox(bodyG, bodyMat, W, 0.62, L, 0, 0.85, 0);
  addBox(bodyG, bodyMat, W * 0.96, 0.56, L * 0.96, 0, 1.36, 0);
  addBox(bodyG, matGlass, W * 0.97, 0.38, L * 0.9, 0, 1.48, 0);
  addBox(bodyG, bodyMat, W * 0.94, 0.12, L * 0.86, 0, 1.71, 0);
  // roof rack
  addBox(bodyG, matBlack, W * 0.7, 0.06, 0.06, 0, 1.82, L * 0.28);
  addBox(bodyG, matBlack, W * 0.7, 0.06, 0.06, 0, 1.82, -L * 0.28);
  for (const z of [-L * 0.28, 0, L * 0.28]) {
    addBox(bodyG, matBlack, W * 0.7, 0.05, 0.05, 0, 1.82, z);
  }
  // spare wheel
  const spare = new THREE.Mesh(sharedWheelGeo, matTyre);
  spare.scale.setScalar(0.95);
  spare.rotation.y = Math.PI / 2;
  spare.position.set(0, 1.0, -L / 2 - 0.16);
  bodyG.add(spare);
  // bullbar + steps
  addBox(bodyG, matBlack, W * 0.98, 0.34, 0.16, 0, 0.72, L / 2 + 0.05);
  addBox(bodyG, matBlack, 0.24, 0.08, L * 0.45, W / 2 + 0.02, 0.62, -0.1);
  addBox(bodyG, matBlack, 0.24, 0.08, L * 0.45, -W / 2 - 0.02, 0.62, -0.1);
  addLightPair(bodyG, L / 2 + 0.03, 0.92, 0.34, tailMat, false);
  addLightPair(bodyG, -L / 2 - 0.03, 0.98, 0.26, tailMat, true);
}

function buildRickshaw(bodyG, bodyMat, tailMat, spec) {
  const W = spec.wid, L = spec.len;
  // rear tub
  addBox(bodyG, bodyMat, W * 0.96, 0.62, L * 0.6, 0, 0.74, -L * 0.16);
  addBox(bodyG, bodyMat, W * 0.8, 0.42, L * 0.34, 0, 0.9, L * 0.3);
  // canopy
  addBox(bodyG, matBlack, W * 1.04, 0.08, L * 0.76, 0, 1.96, -L * 0.16);
  for (const sx of [-1, 1]) {
    addBox(bodyG, matBlack, 0.06, 0.9, 0.06, sx * (W / 2 - 0.05), 1.5, L * 0.16);
    addBox(bodyG, matBlack, 0.06, 0.9, 0.06, sx * (W / 2 - 0.05), 1.5, -L * 0.42);
  }
  // bench + windshield
  addBox(bodyG, matBlack, W * 0.8, 0.22, L * 0.28, 0, 1.02, -L * 0.3);
  const ws = addBox(bodyG, matGlass, W * 0.78, 0.72, 0.05, 0, 1.5, L * 0.44);
  ws.rotation.x = -0.12;
  // single headlight
  const hl = new THREE.Mesh(new THREE.CircleGeometry(0.16, 12), matHeadlight);
  hl.position.set(0, 0.92, L / 2 + 0.03);
  bodyG.add(hl);
  // tail lights
  for (const sx of [-1, 1]) {
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.22, 0.06), tailMat);
    tl.position.set(sx * W * 0.36, 0.82, -L / 2 + 0.02);
    bodyG.add(tl);
  }
  addBox(bodyG, matBlack, W * 0.9, 0.14, 0.12, 0, 0.5, L / 2 - 0.05);
}

function buildMotorcycle(bodyG, bodyMat, tailMat, spec) {
  const W = spec.wid, L = spec.len;
  // frame
  addBox(bodyG, matBlack, W * 0.22, 0.22, L * 0.72, 0, 0.55, 0);
  addBox(bodyG, bodyMat, W * 0.5, 0.26, L * 0.34, 0, 0.72, -L * 0.05);
  // fuel tank + seat
  addBox(bodyG, bodyMat, W * 0.55, 0.24, L * 0.28, 0, 0.86, -L * 0.04);
  addBox(bodyG, matBlack, W * 0.5, 0.12, L * 0.32, 0, 0.9, -L * 0.32);
  // fork + handlebar
  addBox(bodyG, matChrome, W * 0.12, 0.5, 0.12, 0, 0.62, L * 0.38);
  addBox(bodyG, matBlack, W * 0.95, 0.06, 0.06, 0, 0.92, L * 0.42);
  // headlight
  const hl = new THREE.Mesh(new THREE.CircleGeometry(0.13, 12), matHeadlight);
  hl.position.set(0, 0.78, L / 2 + 0.02); bodyG.add(hl);
  // tail light
  const tl = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.12, 0.05), tailMat);
  tl.position.set(0, 0.66, -L / 2 + 0.02); bodyG.add(tl);
  // foot pegs + kickstand
  addBox(bodyG, matBlack, W * 0.5, 0.04, 0.12, 0, 0.34, -0.1);
  addBox(bodyG, matBlack, 0.06, 0.28, 0.05, W * 0.25, 0.3, -0.15);
}

function buildBus(bodyG, bodyMat, tailMat, spec) {
  const W = spec.wid, L = spec.len;
  addBox(bodyG, bodyMat, W, 1.0, L, 0, 0.95, 0);
  addBox(bodyG, matGlass, W * 0.99, 0.7, L * 0.94, 0, 1.65, 0);
  addBox(bodyG, bodyMat, W * 0.98, 0.45, L * 0.96, 0, 2.15, 0);
  addBox(bodyG, bodyMat, W * 1.01, 0.18, L * 0.98, 0, 2.4, 0);
  // window pillars
  for (let i = -3; i <= 3; i++) {
    addBox(bodyG, bodyMat, W * 1.005, 0.74, 0.09, 0, 1.65, i * (L * 0.12));
  }
  // door + destination board
  addBox(bodyG, matBlack, 0.06, 1.4, 1.1, W / 2 + 0.01, 1.1, L * 0.28);
  addBox(bodyG, matHeadlight, W * 0.4, 0.2, 0.06, 0, 2.2, L / 2 + 0.02);
  addBumpers(bodyG, spec, 0.48);
  addLightPair(bodyG, L / 2 + 0.03, 0.8, 0.42, tailMat, false);
  addLightPair(bodyG, -L / 2 - 0.03, 0.85, 0.42, tailMat, true);
}

/* ------------------------------------------------------------
   factory
   ------------------------------------------------------------ */

function createVehicle(type, color, opts) {
  opts = opts || {};
  const spec = VEHICLE_SPECS[type] || VEHICLE_SPECS.mehran;
  const g = new THREE.Group();
  const bodyG = new THREE.Group();
  g.add(bodyG);

  const bodyMat = new THREE.MeshStandardMaterial({
    color: color != null ? color : 0xe9e7df,
    roughness: 0.38, metalness: 0.48
  });
  const tailMat = new THREE.MeshStandardMaterial({
    color: 0x4a0f0a, emissive: 0xff2a17,
    emissiveIntensity: 0.7, roughness: 0.4
  });

  const wheels = [];
  const frontWheels = [];
  let W = spec.wid, L = spec.len;

  if (type === 'civic' || type === 'police') {
    buildCivic(bodyG, bodyMat, tailMat, spec);
    const wy = 0.4;
    const zf = L * 0.31, zr = -L * 0.31;
    frontWheels.push(addWheel(g, wheels, W / 2 - 0.05, wy, zf, 1));
    frontWheels.push(addWheel(g, wheels, -W / 2 + 0.05, wy, zf, 1));
    addWheel(g, wheels, W / 2 - 0.05, wy, zr, 1);
    addWheel(g, wheels, -W / 2 + 0.05, wy, zr, 1);
  } else if (type === 'hilux') {
    buildHilux(bodyG, bodyMat, tailMat, spec);
    const wy = 0.5;
    frontWheels.push(addWheel(g, wheels, W / 2 - 0.04, wy, L * 0.32, 1.18));
    frontWheels.push(addWheel(g, wheels, -W / 2 + 0.04, wy, L * 0.32, 1.18));
    addWheel(g, wheels, W / 2 - 0.04, wy, -L * 0.31, 1.18);
    addWheel(g, wheels, -W / 2 + 0.04, wy, -L * 0.31, 1.18);
  } else if (type === 'landcruiser') {
    buildLandCruiser(bodyG, bodyMat, tailMat, spec);
    const wy = 0.52;
    frontWheels.push(addWheel(g, wheels, W / 2 - 0.04, wy, L * 0.32, 1.22));
    frontWheels.push(addWheel(g, wheels, -W / 2 + 0.04, wy, L * 0.32, 1.22));
    addWheel(g, wheels, W / 2 - 0.04, wy, -L * 0.32, 1.22);
    addWheel(g, wheels, -W / 2 + 0.04, wy, -L * 0.32, 1.22);
  } else if (type === 'rickshaw' || type === 'qingqi') {
    buildRickshaw(bodyG, bodyMat, tailMat, spec);
    frontWheels.push(addWheel(g, wheels, 0, 0.38, L * 0.42, 0.85));
    addWheel(g, wheels, W / 2 - 0.08, 0.36, -L * 0.28, 0.85);
    addWheel(g, wheels, -W / 2 + 0.08, 0.36, -L * 0.28, 0.85);
  } else if (type === 'cd70' || type === 'cg125') {
    buildMotorcycle(bodyG, bodyMat, tailMat, spec);
    const wy = 0.38;
    frontWheels.push(addWheel(g, wheels, 0, wy, L * 0.38, 0.72));
    addWheel(g, wheels, 0, wy, -L * 0.38, 0.72);
  } else if (type === 'vigo' || type === 'revo') {
    buildHilux(bodyG, bodyMat, tailMat, spec);
    const wy = 0.5;
    frontWheels.push(addWheel(g, wheels, W / 2 - 0.04, wy, L * 0.32, 1.16));
    frontWheels.push(addWheel(g, wheels, -W / 2 + 0.04, wy, L * 0.32, 1.16));
    addWheel(g, wheels, W / 2 - 0.04, wy, -L * 0.31, 1.16);
    addWheel(g, wheels, -W / 2 + 0.04, wy, -L * 0.31, 1.16);
  } else if (type === 'bedford') {
    buildBus(bodyG, bodyMat, tailMat, spec);   // reuse large body; truck readability
    const wy = 0.52;
    frontWheels.push(addWheel(g, wheels, W / 2 - 0.06, wy, L * 0.34, 1.3));
    frontWheels.push(addWheel(g, wheels, -W / 2 + 0.06, wy, L * 0.34, 1.3));
    for (const z of [-L * 0.28, -L * 0.38]) {
      addWheel(g, wheels, W / 2 - 0.06, wy, z, 1.3);
      addWheel(g, wheels, -W / 2 + 0.06, wy, z, 1.3);
    }
  } else if (type === 'bus') {
    buildBus(bodyG, bodyMat, tailMat, spec);
    const wy = 0.52;
    frontWheels.push(addWheel(g, wheels, W / 2 - 0.06, wy, L * 0.34, 1.3));
    frontWheels.push(addWheel(g, wheels, -W / 2 + 0.06, wy, L * 0.34, 1.3));
    for (const z of [-L * 0.28, -L * 0.38]) {
      addWheel(g, wheels, W / 2 - 0.06, wy, z, 1.3);
      addWheel(g, wheels, -W / 2 + 0.06, wy, z, 1.3);
    }
  } else {
    buildMehran(bodyG, bodyMat, tailMat, spec);
    const wy = 0.42;
    const zf = L * 0.31, zr = -L * 0.31;
    frontWheels.push(addWheel(g, wheels, W / 2 - 0.05, wy, zf, 1));
    frontWheels.push(addWheel(g, wheels, -W / 2 + 0.05, wy, zf, 1));
    addWheel(g, wheels, W / 2 - 0.05, wy, zr, 1);
    addWheel(g, wheels, -W / 2 + 0.05, wy, zr, 1);
  }

  if (type === 'police') {
    const redMat = new THREE.MeshStandardMaterial({ color: 0x5a0a08, emissive: 0xff1a10, emissiveIntensity: 2.2, roughness: 0.4 });
    const blueMat = new THREE.MeshStandardMaterial({ color: 0x0a0f4a, emissive: 0x2a5bff, emissiveIntensity: 2.2, roughness: 0.4 });
    addBox(bodyG, matBlack, 1.2, 0.09, 0.3, 0, 1.4, -0.02);
    const red = addBox(bodyG, redMat, 0.5, 0.12, 0.25, -0.3, 1.5, -0.02);
    const blue = addBox(bodyG, blueMat, 0.5, 0.12, 0.25, 0.3, 1.5, -0.02);
    g.userData.redMat = redMat;
    g.userData.blueMat = blueMat;
    g.userData.red = red;
    g.userData.blue = blue;
  }

  addVehicleShadow(g, spec);
  if (opts.beam) addBeam(g, spec);

  g.userData.bodyG = bodyG;
  return finishVehicle(g, type, spec, bodyMat, tailMat, wheels, frontWheels);
}

/* old name kept for the police / traffic code path */
function createCar(colorHex, opts) {
  opts = opts || {};
  return createVehicle(opts.police ? 'police' : 'mehran', colorHex, opts);
}

function pickVehicleColor() {
  return pick(VEHICLE_COLORS);
}
