'use strict';

/* ============================================================
   PAIGHOR — world generation (region aware)
   ============================================================ */

const TAU = Math.PI * 2;

const worldGroup = new THREE.Group();
scene.add(worldGroup);

const buildings = [];     // colliders { x, z, hw, hd, h, t }
const blockTypes = [];    // 'city' | 'park' | 'plaza' | 'wild'
const peds = [];
const traffic = [];
const parkedCars = [];
let policeCars = [];
let lampSpots = [];
const streetLights = [];
for (let i = 0; i < 4; i++) {
  const L = new THREE.PointLight(0xffcf8f, 0, 34, 1.7);
  L.position.set(0, -60, 0);
  scene.add(L);
  streetLights.push(L);
}
const missionMarker = { mesh: null, ring: null, beam: null, gem: null, x: 0, z: 0 };

let currentRegionId = 'islamabad';
let region = REGIONS.islamabad;

const WORLD_SHARED = new Set([
  matBlack, matTyre, matChrome, matGlass, matHeadlight, matTaillight,
  sharedWheelGeo, shadowMat
]);

function disposeObject3D(root) {
  root.traverse((o) => {
    if (o.isInstancedMesh && o.dispose) o.dispose();
    if (o.geometry && !WORLD_SHARED.has(o.geometry)) o.geometry.dispose();
    const list = o.material
      ? (Array.isArray(o.material) ? o.material : [o.material])
      : [];
    for (const m of list) {
      if (!m || WORLD_SHARED.has(m)) continue;
      if (m.map && !WORLD_SHARED.has(m.map)) m.map.dispose();
      if (m.emissiveMap && m.emissiveMap !== m.map) m.emissiveMap.dispose();
      m.dispose();
    }
  });
}

function clearWorld() {
  while (worldGroup.children.length) {
    const child = worldGroup.children[0];
    worldGroup.remove(child);
    disposeObject3D(child);
  }
  buildings.length = 0;
  blockTypes.length = 0;
  peds.length = 0;
  traffic.length = 0;
  parkedCars.length = 0;
  windowMaterials.length = 0;
  missionMarker.mesh = null;
  missionMarker.ring = null;
  missionMarker.beam = null;
  missionMarker.gem = null;
  missionMarker.x = 0;
  missionMarker.z = 0;
  trafficBodies = trafficCabins = trafficWheels = null;
  trafficHeadlights = trafficTaillights = null;
  signalPoles = signalHeads = signalBulbs = null;
  signalHeadsData.length = 0;
  signalPhaseKey = -1;
  lampSpots = [];
  pedBodies = pedHeads = pedLegs = pedArms = pedHats = null;
  lampGlowMat = null;
}

function buildWorld(regionId) {
  if (regionId && REGIONS[regionId]) currentRegionId = regionId;
  region = REGIONS[currentRegionId];

  clearWorld();
  setEnvironmentTheme(region.env);

  assignBlocks();
  placeBuildings();
  buildGround();
  buildBuildingMeshes();
  if (region.awnings) buildAwnings();
  buildTrees();
  buildLamps();
  buildSignals();
  buildLandmark();
  buildHills();
  if (region.river) buildRiver();
  if (region.stalls) buildStalls();
  buildStreetProps();
  buildTraffic();
  buildPeds();
  buildParkedCars();
  buildMarker();
}

/* ------------------------------------------------------------
   city blocks & buildings
   ------------------------------------------------------------ */

function assignBlocks() {
  for (let i = 0; i < GRID; i++) {
    blockTypes[i] = [];
    for (let j = 0; j < GRID; j++) {
      const r = Math.random();
      let t = 'city';
      if (r < region.parkChance) t = 'park';
      else if (r < region.parkChance + region.plazaChance) t = 'plaza';
      else if (r < region.parkChance + region.plazaChance + region.wildChance) t = 'wild';
      blockTypes[i][j] = t;
    }
  }
  for (const [i, j] of region.reserved) blockTypes[i][j] = 'plaza';
}

function placeBuildings() {
  for (let i = 0; i < GRID; i++) {
    for (let j = 0; j < GRID; j++) {
      if (blockTypes[i][j] !== 'city') continue;

      // low-density districts grow empty lots instead of towers
      if (Math.random() > region.density) {
        blockTypes[i][j] = Math.random() < 0.5 ? 'plaza' : 'park';
        continue;
      }

      const bx = i * CELL + ROAD;
      const bz = j * CELL + ROAD;

      if (Math.random() < region.towerChance) {
        const inset = rand(6, 12);
        addBuilding(bx + BLOCK / 2, bz + BLOCK / 2, BLOCK - inset * 2, BLOCK - inset * 2, 1);
      } else {
        const half = BLOCK / 2;
        for (let lx = 0; lx < 2; lx++) {
          for (let lz = 0; lz < 2; lz++) {
            if (Math.random() < 0.12) continue;
            const inset = rand(3, 6);
            const x = bx + lx * half + half / 2;
            const z = bz + lz * half + half / 2;
            addBuilding(x, z, half - inset * 2, half - inset * 2, 0);
          }
        }
      }
    }
  }
}

function addBuilding(cx, cz, w, d, towerBoost) {
  const wx = cx - HALF;
  const wz = cz - HALF;
  const dc = Math.min(1, Math.hypot(wx, wz) / HALF);
  let h = rand(7, 16) + (1 - dc) * rand(4, 30) + towerBoost * rand(14, 34);
  if (w > 42) h += rand(4, 18);
  h *= region.heightScale;
  h = clamp(h, 5, 20 + region.heightScale * 48);

  buildings.push({
    x: wx, z: wz, hw: w / 2, hd: d / 2, h,
    t: randInt(0, 2)
  });
}

/* ------------------------------------------------------------
   ground (roads baked into one big canvas texture)
   ------------------------------------------------------------ */

function makeGroundTexture(baseColor, mul) {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 256;
  const g = cv.getContext('2d');
  const c = new THREE.Color(baseColor).multiplyScalar(mul);
  g.fillStyle = '#' + c.getHexString();
  g.fillRect(0, 0, 256, 256);
  for (let n = 0; n < 2200; n++) {
    const light = Math.random() < 0.5;
    g.fillStyle = `rgba(${light ? 255 : 0},${light ? 255 : 0},${light ? 255 : 0},${rand(0.015, 0.065)})`;
    g.fillRect(rand(0, 256), rand(0, 256), rand(1, 6), rand(1, 6));
  }
  for (let n = 0; n < 90; n++) {
    g.fillStyle = `rgba(${randInt(40, 80)},${randInt(60, 100)},${randInt(34, 64)},${rand(0.06, 0.18)})`;
    g.beginPath();
    g.arc(rand(0, 256), rand(0, 256), rand(2, 12), 0, TAU);
    g.fill();
  }
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(26, 26);
  t.anisotropy = renderer.capabilities.getMaxAnisotropy();
  return t;
}

function buildGround() {
  const S = 2048;
  const cv = document.createElement('canvas');
  cv.width = cv.height = S;
  const g = cv.getContext('2d');
  const k = S / CITY;
  const px = (v) => v * k;
  const gc = region.ground;

  // ---- base asphalt ----
  g.fillStyle = gc.asphalt;
  g.fillRect(0, 0, S, S);

  for (let n = 0; n < 5200; n++) {
    const shade = Math.random() < 0.5 ? 255 : 0;
    g.fillStyle = `rgba(${shade},${shade},${shade},${rand(0.008, 0.032)})`;
    g.fillRect(rand(0, S), rand(0, S), rand(1, 4), rand(1, 4));
  }

  // tar seams and repaired patches
  for (let n = 0; n < 90; n++) {
    const x = rand(0, S);
    const y = rand(0, S);
    g.strokeStyle = `rgba(0,0,0,${rand(0.08, 0.2)})`;
    g.lineWidth = rand(1, 3);
    g.beginPath();
    g.moveTo(x, y);
    g.bezierCurveTo(
      x + rand(-40, 40), y + rand(-40, 40),
      x + rand(-70, 70), y + rand(-70, 70),
      x + rand(-120, 120), y + rand(-120, 120)
    );
    g.stroke();
  }
  for (let n = 0; n < 45; n++) {
    g.fillStyle = `rgba(255,255,255,${rand(0.015, 0.04)})`;
    g.fillRect(rand(0, S), rand(0, S), rand(20, 90), rand(10, 50));
  }

  // tyre wear in every lane
  g.fillStyle = 'rgba(0,0,0,0.13)';
  for (let i = 0; i <= GRID; i++) {
    const c = i * CELL + ROAD / 2;
    g.fillRect(px(c - 6.4), 0, px(3.1), S);
    g.fillRect(px(c + 3.3), 0, px(3.1), S);
    g.fillRect(0, px(c - 6.4), S, px(3.1));
    g.fillRect(0, px(c + 3.3), S, px(3.1));
  }

  // ---- blocks, pavements, parks ----
  for (let i = 0; i < GRID; i++) {
    for (let j = 0; j < GRID; j++) {
      const bx = i * CELL + ROAD;
      const bz = j * CELL + ROAD;
      const t = blockTypes[i][j];

      // tiled sidewalk ring
      g.fillStyle = gc.sidewalk;
      g.fillRect(px(bx - 5), px(bz - 5), px(BLOCK + 10), px(BLOCK + 10));
      g.strokeStyle = 'rgba(0,0,0,0.13)';
      g.lineWidth = 1;
      for (let x = bx - 5; x <= bx + BLOCK + 5; x += 1.9) {
        g.beginPath(); g.moveTo(px(x), px(bz - 5)); g.lineTo(px(x), px(bz + BLOCK + 5)); g.stroke();
      }
      for (let z = bz - 5; z <= bz + BLOCK + 5; z += 1.9) {
        g.beginPath(); g.moveTo(px(bx - 5), px(z)); g.lineTo(px(bx + BLOCK + 5), px(z)); g.stroke();
      }
      g.strokeStyle = gc.edge;
      g.lineWidth = Math.max(1.5, 0.28 * k);
      g.strokeRect(px(bx - 5), px(bz - 5), px(BLOCK + 10), px(BLOCK + 10));
      g.strokeStyle = 'rgba(255,255,255,0.18)';
      g.lineWidth = 1.5;
      g.strokeRect(px(bx - 4.2), px(bz - 4.2), px(BLOCK + 8.4), px(BLOCK + 8.4));

      if (t === 'park' || t === 'wild') {
        g.fillStyle = gc.park;
        g.fillRect(px(bx), px(bz), px(BLOCK), px(BLOCK));

        for (let n = 0; n < 42; n++) {
          g.fillStyle = `rgba(${randInt(26, 60)},${randInt(70, 118)},${randInt(42, 72)},${rand(0.25, 0.6)})`;
          g.beginPath();
          g.arc(px(bx + rand(4, BLOCK - 4)), px(bz + rand(4, BLOCK - 4)), rand(1.5, 6.5), 0, TAU);
          g.fill();
        }

        if (t === 'park') {
          g.strokeStyle = gc.path;
          g.lineWidth = Math.max(2, 2.2 * k);
          g.beginPath();
          g.moveTo(px(bx + 6), px(bz + BLOCK - 6));
          g.lineTo(px(bx + BLOCK - 6), px(bz + 6));
          g.stroke();
          g.lineWidth = Math.max(2, 1.4 * k);
          g.beginPath();
          g.moveTo(px(bx), px(bz + BLOCK / 2));
          g.lineTo(px(bx + BLOCK / 2), px(bz));
          g.stroke();
          g.beginPath();
          g.moveTo(px(bx + BLOCK / 2), px(bz + BLOCK));
          g.lineTo(px(bx + BLOCK), px(bz + BLOCK / 2));
          g.stroke();

          if ((i * 7 + j * 13) % 6 === 0) {
            const cx = bx + BLOCK / 2 + rand(-8, 8);
            const cz = bz + BLOCK / 2 + rand(-8, 8);
            g.fillStyle = 'rgba(198,176,132,0.55)';
            g.beginPath(); g.ellipse(px(cx), px(cz), px(11), px(8), 0, 0, TAU); g.fill();
            g.fillStyle = '#2c5b6b';
            g.beginPath(); g.ellipse(px(cx), px(cz), px(9.2), px(6.4), 0, 0, TAU); g.fill();
            g.fillStyle = 'rgba(150,220,235,0.35)';
            g.beginPath(); g.ellipse(px(cx - 2), px(cz - 2), px(4), px(2.4), 0, 0, TAU); g.fill();
          }
        } else {
          for (let n = 0; n < 26; n++) {
            g.fillStyle = `rgba(${randInt(64, 100)},${randInt(58, 88)},${randInt(38, 60)},0.65)`;
            g.beginPath();
            g.arc(px(bx + rand(4, BLOCK - 4)), px(bz + rand(4, BLOCK - 4)), rand(1.5, 4.5), 0, TAU);
            g.fill();
          }
        }
      } else if (t === 'plaza') {
        g.fillStyle = gc.plaza;
        g.fillRect(px(bx), px(bz), px(BLOCK), px(BLOCK));
        g.strokeStyle = 'rgba(55,50,42,0.28)';
        g.lineWidth = 1;
        for (let n = 1; n < 8; n++) {
          g.beginPath(); g.moveTo(px(bx + (BLOCK / 8) * n), px(bz)); g.lineTo(px(bx + (BLOCK / 8) * n), px(bz + BLOCK)); g.stroke();
          g.beginPath(); g.moveTo(px(bx), px(bz + (BLOCK / 8) * n)); g.lineTo(px(bx + BLOCK), px(bz + (BLOCK / 8) * n)); g.stroke();
        }
        if ((i * 5 + j * 11) % 5 === 0) {
          g.fillStyle = 'rgba(70,64,54,0.6)';
          g.beginPath(); g.arc(px(bx + BLOCK / 2), px(bz + BLOCK / 2), px(9), 0, TAU); g.fill();
          g.fillStyle = '#3d6a78';
          g.beginPath(); g.arc(px(bx + BLOCK / 2), px(bz + BLOCK / 2), px(7.2), 0, TAU); g.fill();
          g.fillStyle = 'rgba(190,235,245,0.5)';
          g.beginPath(); g.arc(px(bx + BLOCK / 2 - 1.5), px(bz + BLOCK / 2 - 1.5), px(2.6), 0, TAU); g.fill();
        }
      } else {
        g.fillStyle = gc.block;
        g.fillRect(px(bx), px(bz), px(BLOCK), px(BLOCK));
        g.fillStyle = 'rgba(0,0,0,0.14)';
        g.fillRect(px(bx), px(bz), px(BLOCK), px(2.2));
        g.fillRect(px(bx), px(bz), px(2.2), px(BLOCK));
      }
    }
  }

  // ---- lane markings ----
  for (let i = 0; i <= GRID; i++) {
    const c = i * CELL + ROAD / 2;
    if (i % 3 === 0) {
      g.strokeStyle = 'rgba(232,206,110,0.9)';
      g.lineWidth = Math.max(1.4, 0.16 * k);
      for (const off of [-0.5, 0.5]) {
        g.beginPath(); g.moveTo(px(c + off), 0); g.lineTo(px(c + off), S); g.stroke();
        g.beginPath(); g.moveTo(0, px(c + off)); g.lineTo(S, px(c + off)); g.stroke();
      }
    } else {
      g.strokeStyle = gc.line;
      g.lineWidth = Math.max(1.6, 0.24 * k);
      g.setLineDash([3.2 * k, 3.4 * k]);
      g.beginPath(); g.moveTo(px(c), 0); g.lineTo(px(c), S); g.stroke();
      g.beginPath(); g.moveTo(0, px(c)); g.lineTo(S, px(c)); g.stroke();
      g.setLineDash([]);
    }
    g.strokeStyle = 'rgba(235,240,245,0.2)';
    g.lineWidth = Math.max(1, 0.12 * k);
    for (const off of [-ROAD / 2 + 1.1, ROAD / 2 - 1.1]) {
      g.beginPath(); g.moveTo(px(c + off), 0); g.lineTo(px(c + off), S); g.stroke();
      g.beginPath(); g.moveTo(0, px(c + off)); g.lineTo(S, px(c + off)); g.stroke();
    }
  }

  // ---- zebra crossings ----
  for (let i = 0; i <= GRID; i++) {
    for (let j = 0; j <= GRID; j++) {
      const cx = i * CELL + ROAD / 2;
      const cz = j * CELL + ROAD / 2;
      g.fillStyle = 'rgba(238,242,245,0.72)';
      for (const dz of [-1, 1]) {
        const z0 = cz + dz * (ROAD / 2 + 1.4);
        for (let s = -ROAD / 2 + 1; s < ROAD / 2 - 0.6; s += 1.7) {
          g.fillRect(px(cx + s), px(z0 - 1.5), Math.max(1.4, 0.75 * k), Math.max(3, 2.6 * k));
        }
      }
      for (const dx of [-1, 1]) {
        const x0 = cx + dx * (ROAD / 2 + 1.4);
        for (let s = -ROAD / 2 + 1; s < ROAD / 2 - 0.6; s += 1.7) {
          g.fillRect(px(x0 - 1.5), px(cz + s), Math.max(3, 2.6 * k), Math.max(1.4, 0.75 * k));
        }
      }
    }
  }

  // ---- stop bars ----
  for (let i = 0; i <= GRID; i++) {
    for (let j = 0; j <= GRID; j++) {
      const cx = i * CELL + ROAD / 2;
      const cz = j * CELL + ROAD / 2;
      g.fillStyle = 'rgba(240,244,248,0.5)';
      g.fillRect(px(cx - ROAD / 2 + 1.2), px(cz - ROAD / 2 - 3.2), px(ROAD - 2.4), Math.max(1.4, 0.45 * k));
      g.fillRect(px(cx - ROAD / 2 + 1.2), px(cz + ROAD / 2 + 2.4), px(ROAD - 2.4), Math.max(1.4, 0.45 * k));
      g.fillRect(px(cx - ROAD / 2 - 3.2), px(cz - ROAD / 2 + 1.2), Math.max(1.4, 0.45 * k), px(ROAD - 2.4));
      g.fillRect(px(cx + ROAD / 2 + 2.4), px(cz - ROAD / 2 + 1.2), Math.max(1.4, 0.45 * k), px(ROAD - 2.4));
    }
  }

  // ---- road arrows, manholes, stains ----
  for (let n = 0; n < 160; n++) {
    const lane = randInt(0, GRID);
    const vertical = Math.random() < 0.5;
    const c = lane * CELL + ROAD / 2 + (Math.random() < 0.5 ? -4.5 : 4.5);
    const along = rand(30, CITY - 30);
    const x = vertical ? c : along;
    const z = vertical ? along : c;
    if (Math.random() < 0.5) {
      g.save();
      g.translate(px(x), px(z));
      g.rotate(vertical ? (Math.random() < 0.5 ? 0 : Math.PI) : (Math.random() < 0.5 ? Math.PI / 2 : -Math.PI / 2));
      g.fillStyle = 'rgba(240,244,248,0.55)';
      g.beginPath();
      g.moveTo(0, -2.4 * k);
      g.lineTo(1.5 * k, 0.6 * k);
      g.lineTo(0.55 * k, 0.6 * k);
      g.lineTo(0.55 * k, 2.4 * k);
      g.lineTo(-0.55 * k, 2.4 * k);
      g.lineTo(-0.55 * k, 0.6 * k);
      g.lineTo(-1.5 * k, 0.6 * k);
      g.closePath();
      g.fill();
      g.restore();
    } else {
      g.fillStyle = 'rgba(0,0,0,0.26)';
      g.beginPath();
      g.arc(px(x), px(z), rand(0.5, 1.4) * k, 0, TAU);
      g.fill();
      g.strokeStyle = 'rgba(160,165,170,0.25)';
      g.lineWidth = 1;
      g.stroke();
    }
  }

  for (let n = 0; n < 120; n++) {
    g.fillStyle = `rgba(10,12,14,${rand(0.08, 0.2)})`;
    g.beginPath();
    g.ellipse(rand(0, S), rand(0, S), rand(4, 26), rand(3, 14), rand(0, TAU), 0, TAU);
    g.fill();
  }

  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = renderer.capabilities.getMaxAnisotropy();

  const wet = region.weather === 'rain';
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(CITY, CITY),
    new THREE.MeshStandardMaterial({
      map: tex,
      roughness: wet ? 0.42 : 0.92,
      metalness: wet ? 0.08 : 0.02,
      envMapIntensity: wet ? 1.5 : 0.6
    })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = 0;
  worldGroup.add(ground);

  // textured terrain outside the grid
  const terrain = new THREE.Mesh(
    new THREE.PlaneGeometry(4000, 4000),
    new THREE.MeshStandardMaterial({ map: makeGroundTexture(region.hills.color, 0.62), roughness: 1 })
  );
  terrain.rotation.x = -Math.PI / 2;
  terrain.position.y = -0.12;
  worldGroup.add(terrain);
}

/* ------------------------------------------------------------
   buildings as instanced boxes with lit-window textures
   ------------------------------------------------------------ */

function buildBuildingMeshes() {
  const defs = region.palette;
  const buckets = [[], [], []];
  for (const b of buildings) buckets[b.t].push(b);

  defs.forEach((def, ti) => {
    const list = buckets[ti];
    if (!list.length) return;

    const win = makeWindowTexture(def.base, def.glow, region.id);

    const winMat = new THREE.MeshStandardMaterial({
      map: win.map,
      emissiveMap: win.emit,
      bumpMap: win.bump,
      bumpScale: 0.06,
      emissive: 0xffffff,
      emissiveIntensity: 0.12,
      roughness: 0.8,
      metalness: 0.08
    });
    windowMaterials.push(winMat);

    const roofMat = new THREE.MeshStandardMaterial({ color: def.roof, roughness: 0.96 });
    const mats = [winMat, winMat, roofMat, roofMat, winMat, winMat];

    const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), mats, list.length);
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const v = new THREE.Vector3();
    const sc = new THREE.Vector3();

    list.forEach((b, i) => {
      v.set(b.x, b.h / 2, b.z);
      sc.set(b.hw * 2, b.h, b.hd * 2);
      m.compose(v, q, sc);
      mesh.setMatrixAt(i, m);
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.frustumCulled = false;
    worldGroup.add(mesh);
  });

  // rooftop water tanks — a very Karachi / Pindi silhouette detail
  const tanks = [];
  for (const b of buildings) {
    if (Math.random() < 0.55) continue;
    tanks.push({
      x: b.x + rand(-b.hw * 0.5, b.hw * 0.5),
      z: b.z + rand(-b.hd * 0.5, b.hd * 0.5),
      y: b.h + 0.8,
      s: rand(0.7, 1.5)
    });
  }
  if (tanks.length) {
    const tankMesh = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(1.1, 1.2, 1.6, 8),
      new THREE.MeshStandardMaterial({ color: 0x2a2d2f, roughness: 0.8, metalness: 0.25 }),
      tanks.length
    );
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const v = new THREE.Vector3();
    const sc = new THREE.Vector3();
    tanks.forEach((t, i) => {
      v.set(t.x, t.y, t.z);
      sc.set(t.s, t.s, t.s);
      m.compose(v, q, sc);
      tankMesh.setMatrixAt(i, m);
    });
    tankMesh.instanceMatrix.needsUpdate = true;
    tankMesh.frustumCulled = false;
    worldGroup.add(tankMesh);
  }
}

/* ------------------------------------------------------------
   bazaar awnings, hanging signs and plaza stalls
   ------------------------------------------------------------ */

const AWNING_COLORS = [0xd4552f, 0xe0a23a, 0x2f7f6c, 0x3c5f9e, 0xd8d0c0, 0x9a3b52, 0x6b4f9e];
const STALL_COLORS = [0xd4552f, 0xe0a23a, 0x2f7f6c, 0x3c5f9e, 0xd8d0c0, 0x9a3b52];

function isReservedBlock(i, j) {
  return region.reserved.some((r) => r[0] === i && r[1] === j);
}

function buildAwnings() {
  const awnings = [];
  const signs = [];

  for (let i = 0; i < GRID; i++) {
    for (let j = 0; j < GRID; j++) {
      if (blockTypes[i][j] !== 'city' || isReservedBlock(i, j)) continue;
      const bx = i * CELL + ROAD;
      const bz = j * CELL + ROAD;

      for (let side = 0; side < 4; side++) {
        const n = randInt(2, 4);
        for (let k = 0; k < n; k++) {
          const along = rand(8, BLOCK - 8);
          let x, z, rot;
          if (side === 0) { x = bx + along; z = bz - 2.4; rot = 0; }
          else if (side === 1) { x = bx + along; z = bz + BLOCK + 2.4; rot = 0; }
          else if (side === 2) { x = bx - 2.4; z = bz + along; rot = Math.PI / 2; }
          else { x = bx + BLOCK + 2.4; z = bz + along; rot = Math.PI / 2; }

          awnings.push({
            x: x - HALF, z: z - HALF, rot,
            color: pick(AWNING_COLORS),
            s: rand(0.8, 1.15)
          });
          if (Math.random() < 0.5) {
            signs.push({
              x: x - HALF, z: z - HALF, rot,
              color: pick(AWNING_COLORS)
            });
          }
        }
      }
    }
  }

  if (!awnings.length) return;

  const geo = new THREE.BoxGeometry(3.6, 0.14, 1.5);
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.82, side: THREE.DoubleSide });
  const mesh = new THREE.InstancedMesh(geo, mat, awnings.length);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const v = new THREE.Vector3();
  const sc = new THREE.Vector3();
  const col = new THREE.Color();

  awnings.forEach((a, i) => {
    e.set(0, a.rot, 0);
    q.setFromEuler(e);
    v.set(a.x, 3.15, a.z);
    sc.set(a.s, 1, 1);
    m.compose(v, q, sc);
    mesh.setMatrixAt(i, m);
    mesh.setColorAt(i, col.setHex(a.color));
  });
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  mesh.frustumCulled = false;
  worldGroup.add(mesh);

  if (signs.length) {
    const signMat = new THREE.MeshStandardMaterial({
      color: 0xffffff, emissive: 0xffb257,
      emissiveIntensity: 0.1, roughness: 0.6
    });
    const signMesh = new THREE.InstancedMesh(
      new THREE.BoxGeometry(1.5, 0.85, 0.12),
      signMat, signs.length
    );
    signs.forEach((s, i) => {
      e.set(0, s.rot, 0);
      q.setFromEuler(e);
      v.set(s.x, 2.35, s.z);
      sc.set(1, 1, 1);
      m.compose(v, q, sc);
      signMesh.setMatrixAt(i, m);
      signMesh.setColorAt(i, col.setHex(s.color));
    });
    signMesh.instanceMatrix.needsUpdate = true;
    if (signMesh.instanceColor) signMesh.instanceColor.needsUpdate = true;
    signMesh.frustumCulled = false;
    windowMaterials.push(signMat);
    worldGroup.add(signMesh);
  }
}

function buildStalls() {
  const tables = [];
  const umbrellas = [];

  for (let i = 0; i < GRID; i++) {
    for (let j = 0; j < GRID; j++) {
      if (blockTypes[i][j] !== 'plaza' || isReservedBlock(i, j)) continue;
      const bx = i * CELL + ROAD;
      const bz = j * CELL + ROAD;
      const n = randInt(3, 6);
      for (let k = 0; k < n; k++) {
        const x = bx + rand(10, BLOCK - 10) - HALF;
        const z = bz + rand(10, BLOCK - 10) - HALF;
        tables.push({ x, z, color: pick(STALL_COLORS) });
        umbrellas.push({ x, z, color: pick(STALL_COLORS) });
      }
    }
  }

  if (!tables.length) return;

  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const v = new THREE.Vector3();
  const sc = new THREE.Vector3(1, 1, 1);
  const col = new THREE.Color();

  const tableMesh = new THREE.InstancedMesh(
    new THREE.BoxGeometry(2.2, 0.8, 1.4),
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 }),
    tables.length
  );
  const umbrellaMesh = new THREE.InstancedMesh(
    new THREE.ConeGeometry(2.4, 0.9, 8),
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85, side: THREE.DoubleSide }),
    umbrellas.length
  );

  tables.forEach((t, i) => {
    v.set(t.x, 0.4, t.z);
    m.compose(v, q, sc);
    tableMesh.setMatrixAt(i, m);
    tableMesh.setColorAt(i, col.setHex(t.color));
  });
  umbrellas.forEach((u, i) => {
    v.set(u.x, 2.4, u.z);
    m.compose(v, q, sc);
    umbrellaMesh.setMatrixAt(i, m);
    umbrellaMesh.setColorAt(i, col.setHex(u.color));
    if (i < tables.length) v.set(u.x, 1.6, u.z);
  });

  tableMesh.instanceMatrix.needsUpdate = true;
  umbrellaMesh.instanceMatrix.needsUpdate = true;
  if (tableMesh.instanceColor) tableMesh.instanceColor.needsUpdate = true;
  if (umbrellaMesh.instanceColor) umbrellaMesh.instanceColor.needsUpdate = true;
  tableMesh.frustumCulled = false;
  umbrellaMesh.frustumCulled = false;
  worldGroup.add(tableMesh, umbrellaMesh);
}

/* ------------------------------------------------------------
   trees, lamps
   ------------------------------------------------------------ */

function buildTrees() {
  const spots = [];
  const tr = region.trees;

  for (let i = 0; i < GRID; i++) {
    for (let j = 0; j < GRID; j++) {
      const t = blockTypes[i][j];
      if (t !== 'park' && t !== 'plaza' && t !== 'wild') continue;
      if (t === 'plaza' && isReservedBlock(i, j)) continue;

      const bx = i * CELL + ROAD;
      const bz = j * CELL + ROAD;
      const range = tr[t] || tr.plaza;
      const n = randInt(range[0], range[1]);
      for (let k = 0; k < n; k++) {
        spots.push({
          x: bx + rand(6, BLOCK - 6) - HALF,
          z: bz + rand(6, BLOCK - 6) - HALF,
          s: rand(0.7, 1.6)
        });
      }
    }
  }

  if (!spots.length) return;

  const trunks = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.16, 0.24, 2.2, 6),
    new THREE.MeshStandardMaterial({ color: 0x4a3524, roughness: 1 }),
    spots.length
  );
  const canopies = new THREE.InstancedMesh(
    new THREE.IcosahedronGeometry(1.5, 0),
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, flatShading: true }),
    spots.length
  );

  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const v = new THREE.Vector3();
  const sc = new THREE.Vector3();
  const hue = region.id === 'mansehra' ? [0.3, 0.39] : [0.23, 0.34];

  spots.forEach((p, i) => {
    v.set(p.x, 1.1, p.z);
    sc.set(p.s, p.s, p.s);
    m.compose(v, q, sc);
    trunks.setMatrixAt(i, m);

    v.set(p.x, 2.1 + p.s * 0.9, p.z);
    sc.set(p.s, p.s * 0.85, p.s);
    m.compose(v, q, sc);
    canopies.setMatrixAt(i, m);
    canopies.setColorAt(i, new THREE.Color().setHSL(rand(hue[0], hue[1]), rand(0.28, 0.5), rand(0.18, 0.3)));
  });

  trunks.instanceMatrix.needsUpdate = true;
  canopies.instanceMatrix.needsUpdate = true;
  if (canopies.instanceColor) canopies.instanceColor.needsUpdate = true;
  trunks.frustumCulled = false;
  canopies.frustumCulled = false;
  worldGroup.add(trunks, canopies);
}

const lampBulbMat = new THREE.MeshStandardMaterial({
  color: 0x2a2a26,
  emissive: 0xffdf9f,
  emissiveIntensity: 0.1,
  roughness: 0.4
});
WORLD_SHARED.add(lampBulbMat);

let lampGlowMat = null;

function buildLamps() {
  const spots = [];
  const step = region.id === 'mansehra' ? 3 : 2;
  for (let i = 0; i <= GRID; i += step) {
    for (let j = 0; j <= GRID; j += step) {
      spots.push({ x: i * CELL + 3 - HALF, z: j * CELL + 3 - HALF });
      spots.push({ x: i * CELL + ROAD - 3 - HALF, z: j * CELL + ROAD - 3 - HALF });
    }
  }
  lampSpots = spots;

  const poles = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.09, 0.14, 6.2, 6),
    new THREE.MeshStandardMaterial({ color: 0x2d3036, roughness: 0.7, metalness: 0.5 }),
    spots.length
  );
  const bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.24, 8, 6), lampBulbMat, spots.length);

  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const v = new THREE.Vector3();
  const sc = new THREE.Vector3(1, 1, 1);

  spots.forEach((p, i) => {
    v.set(p.x, 3.1, p.z); m.compose(v, q, sc); poles.setMatrixAt(i, m);
    v.set(p.x, 6.2, p.z); m.compose(v, q, sc); bulbs.setMatrixAt(i, m);
  });

  poles.instanceMatrix.needsUpdate = true;
  bulbs.instanceMatrix.needsUpdate = true;
  poles.frustumCulled = false;
  bulbs.frustumCulled = false;
  windowMaterials.push(lampBulbMat);
  worldGroup.add(poles, bulbs);

  // soft warm pools under the lamps (fake baked lighting, very cheap)
  lampGlowMat = new THREE.MeshBasicMaterial({
    color: 0xffce7d, transparent: true, opacity: 0.14,
    depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false
  });
  const glowGeo = new THREE.CircleGeometry(7.4, 14);
  const glow = new THREE.InstancedMesh(glowGeo, lampGlowMat, spots.length);
  spots.forEach((p, i) => {
    v.set(p.x, 0.045, p.z);
    q.setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0));
    sc.set(1, 1, 1);
    m.compose(v, q, sc);
    glow.setMatrixAt(i, m);
  });
  glow.instanceMatrix.needsUpdate = true;
  glow.frustumCulled = false;
  worldGroup.add(glow);
}

/* ------------------------------------------------------------
   landmarks — one per district, all at the reserved plaza
   ------------------------------------------------------------ */

function buildLandmark() {
  const group = new THREE.Group();
  group.position.set(-80, 0, -320);

  if (region.landmark === 'mosque') buildMosqueLandmark(group);
  else if (region.landmark === 'clock') buildClockLandmark(group);
  else if (region.landmark === 'fort') buildFortLandmark(group);
  else buildRockLandmark(group);

  worldGroup.add(group);
}

function buildMosqueLandmark(group) {
  const stone = new THREE.MeshStandardMaterial({ color: 0xe8e4da, roughness: 0.72 });
  const stone2 = new THREE.MeshStandardMaterial({ color: 0xd6d1c5, roughness: 0.8 });

  const court = new THREE.Mesh(new THREE.BoxGeometry(110, 0.4, 88), stone2);
  court.position.y = 0.2;
  group.add(court);

  const hall = new THREE.Mesh(new THREE.ConeGeometry(26, 24, 4), stone);
  hall.position.y = 12.4;
  hall.rotation.y = Math.PI / 4;
  group.add(hall);

  const hallBase = new THREE.Mesh(new THREE.BoxGeometry(34, 4, 34), stone);
  hallBase.position.y = 2.2;
  group.add(hallBase);

  for (const sx of [-46, 46]) {
    for (const sz of [-34, 34]) {
      const minaret = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.8, 44, 8), stone);
      minaret.position.set(sx, 22, sz);
      group.add(minaret);
      const cap = new THREE.Mesh(new THREE.ConeGeometry(2.6, 6, 8), stone);
      cap.position.set(sx, 47, sz);
      group.add(cap);
    }
  }

  buildings.push({ x: -80, z: -320, hw: 20, hd: 20, h: 26, t: 0 });
  const ca = Math.cos(0.2);
  const sa = Math.sin(0.2);
  for (const sx of [-46, 46]) {
    for (const sz of [-34, 34]) {
      buildings.push({
        x: -80 + sx * ca + sz * sa,
        z: -320 - sx * sa + sz * ca,
        hw: 2.2, hd: 2.2, h: 47, t: 0
      });
    }
  }
}

function buildClockLandmark(group) {
  const brown = new THREE.MeshStandardMaterial({ color: 0x7a6248, roughness: 0.82 });
  const cream = new THREE.MeshStandardMaterial({
    color: 0xf1e6c8, emissive: 0xffe2a0,
    emissiveIntensity: 0.22, roughness: 0.5
  });
  const dark = new THREE.MeshStandardMaterial({ color: 0x2a2119, roughness: 0.8 });
  const gold = new THREE.MeshStandardMaterial({ color: 0xb08a3e, roughness: 0.4, metalness: 0.65 });

  const court = new THREE.Mesh(new THREE.BoxGeometry(48, 0.3, 48), new THREE.MeshStandardMaterial({ color: 0x9a8a6c, roughness: 0.9 }));
  court.position.y = 0.15;
  group.add(court);

  addBox(group, brown, 16, 10, 16, 0, 5, 0);
  addBox(group, brown, 8, 22, 8, 0, 20, 0);
  addBox(group, gold, 10, 0.5, 10, 0, 30.8, 0);

  for (const side of [0, 1, 2, 3]) {
    const face = new THREE.Mesh(new THREE.CircleGeometry(2.7, 24), cream);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(2.7, 0.18, 6, 24), dark);
    let x = 0, z = 0, ry = 0;
    if (side === 0) { z = 4.07; ry = 0; }
    if (side === 1) { z = -4.07; ry = Math.PI; }
    if (side === 2) { x = 4.07; ry = Math.PI / 2; }
    if (side === 3) { x = -4.07; ry = -Math.PI / 2; }
    face.position.set(x, 26, z);
    face.rotation.y = ry;
    ring.position.set(x, 26, z);
    ring.rotation.y = ry;
    group.add(face, ring);
  }

  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(5.3, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2),
    gold
  );
  dome.position.y = 31.1;
  group.add(dome);

  const finial = new THREE.Mesh(new THREE.ConeGeometry(0.5, 3.4, 8), gold);
  finial.position.y = 37;
  group.add(finial);

  for (const sx of [-6.8, 6.8]) {
    for (const sz of [-6.8, 6.8]) {
      const turret = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.2, 9, 8), brown);
      turret.position.set(sx, 14.5, sz);
      group.add(turret);
      const cap = new THREE.Mesh(new THREE.ConeGeometry(1.7, 3, 8), gold);
      cap.position.set(sx, 20.5, sz);
      group.add(cap);
    }
  }

  buildings.push({ x: -80, z: -320, hw: 8, hd: 8, h: 30, t: 0 });
}

function buildFortLandmark(group) {
  const sand = new THREE.MeshStandardMaterial({ color: 0x9a7f56, roughness: 0.94 });
  const sand2 = new THREE.MeshStandardMaterial({ color: 0x8a7048, roughness: 0.96 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x2b2118, roughness: 0.9 });

  // curtain walls
  addBox(group, sand, 84, 10, 4, 0, 5, -28);
  addBox(group, sand, 84, 10, 4, 0, 5, 28);
  addBox(group, sand, 4, 10, 60, -40, 5, 0);
  addBox(group, sand, 4, 10, 60, 40, 5, 0);

  // crenellations
  const cren = [];
  for (let x = -41; x <= 41; x += 4.5) {
    cren.push({ x, z: -28 }, { x, z: 28 });
  }
  for (let z = -27; z <= 27; z += 4.5) {
    cren.push({ x: -40, z }, { x: 40, z });
  }
  const cm = new THREE.InstancedMesh(new THREE.BoxGeometry(2.2, 1.8, 2.2), sand2, cren.length);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const v = new THREE.Vector3();
  const sc = new THREE.Vector3(1, 1, 1);
  cren.forEach((c, i) => {
    v.set(c.x, 11.6, c.z);
    m.compose(v, q, sc);
    cm.setMatrixAt(i, m);
  });
  cm.instanceMatrix.needsUpdate = true;
  cm.frustumCulled = false;
  group.add(cm);

  // gate towers
  for (const sx of [-12, 12]) {
    const tower = new THREE.Mesh(new THREE.CylinderGeometry(4.6, 5.2, 18, 12), sand);
    tower.position.set(sx, 9, 30);
    group.add(tower);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(5.6, 4.5, 12), sand2);
    cap.position.set(sx, 20.2, 30);
    group.add(cap);
    buildings.push({ x: -80 + sx, z: -290, hw: 4.4, hd: 4.4, h: 20, t: 0 });
  }

  // gate arch
  addBox(group, sand2, 12, 9, 3, 0, 4.5, 31);
  addBox(group, dark, 7, 7.5, 0.5, 0, 3.75, 32.6);
  const arch = new THREE.Mesh(new THREE.CylinderGeometry(3.5, 3.5, 0.6, 16, 1, false, 0, Math.PI), dark);
  arch.rotation.x = Math.PI / 2;
  arch.rotation.z = Math.PI;
  arch.position.set(0, 7.4, 32.7);
  group.add(arch);

  // flag
  addBox(group, matBlack, 0.12, 8, 0.12, 0, 26, 28);
  const flag = new THREE.Mesh(
    new THREE.PlaneGeometry(3.6, 2.2),
    new THREE.MeshStandardMaterial({ color: 0x1f6b43, roughness: 0.8, side: THREE.DoubleSide })
  );
  flag.position.set(1.9, 28.6, 28);
  group.add(flag);

  buildings.push(
    { x: -80, z: -348, hw: 42, hd: 2, h: 12, t: 0 },
    { x: -80, z: -292, hw: 42, hd: 2, h: 12, t: 0 },
    { x: -122, z: -320, hw: 2, hd: 30, h: 12, t: 0 },
    { x: -38, z: -320, hw: 2, hd: 30, h: 12, t: 0 }
  );
}

function buildRockLandmark(group) {
  const stone = new THREE.MeshStandardMaterial({ color: 0x6d6557, roughness: 1, flatShading: true });
  const stone2 = new THREE.MeshStandardMaterial({ color: 0x575043, roughness: 1 });
  const gold = new THREE.MeshStandardMaterial({ color: 0xc39a45, roughness: 0.35, metalness: 0.7 });

  addBox(group, stone2, 30, 0.5, 24, 0, 0.25, 0);

  const rock = new THREE.Mesh(new THREE.IcosahedronGeometry(7, 1), stone);
  rock.position.set(0, 6.2, 0);
  rock.scale.set(1.5, 1.0, 0.85);
  rock.rotation.set(0.1, 0.6, -0.05);
  group.add(rock);

  const plaque = addBox(group, gold, 4.4, 2.5, 0.22, 0, 4.4, 6.1);
  plaque.rotation.x = -0.04;
  addBox(group, stone2, 1.0, 0.5, 0.9, 0, 2.8, 6.2);

  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    addBox(group, stone2, 0.35, 1.2, 0.35,
      Math.cos(a) * 11, 0.6, Math.sin(a) * 9);
  }

  buildings.push({ x: -80, z: -320, hw: 9, hd: 6.5, h: 12, t: 0 });
}

/* ------------------------------------------------------------
   hills and river
   ------------------------------------------------------------ */

function buildHills() {
  const cfg = region.hills;
  const hillMat = new THREE.MeshStandardMaterial({ color: cfg.color, roughness: 1, flatShading: true });
  const snowMat = new THREE.MeshStandardMaterial({ color: 0xf2f6fb, roughness: 0.9, flatShading: true });

  function peak(a, rad, h, r) {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(r, h, 5), hillMat);
    cone.position.set(Math.cos(a) * rad, h / 2 - 24, Math.sin(a) * rad);
    cone.rotation.y = rand(0, TAU);
    worldGroup.add(cone);
    if (cfg.snow && h > 215) {
      const sh = h * 0.3;
      const snow = new THREE.Mesh(new THREE.ConeGeometry(r * 0.36, sh, 5), snowMat);
      snow.position.set(cone.position.x, h - 24 - sh / 2 + 2, cone.position.z);
      snow.rotation.y = cone.rotation.y;
      worldGroup.add(snow);
    }
  }

  for (let k = 0; k < cfg.count; k++) {
    const a = (k / cfg.count) * TAU + rand(-0.05, 0.05);
    peak(a, rand(cfg.ring[0], cfg.ring[1]), rand(cfg.height[0], cfg.height[1]), rand(cfg.radius[0], cfg.radius[1]));
  }

  // dominant ridge to the north
  for (let k = 0; k < cfg.ridgeCount; k++) {
    const a = -Math.PI / 2 + rand(-0.75, 0.75);
    peak(a, rand(cfg.ridgeRing[0], cfg.ridgeRing[1]), rand(cfg.ridgeHeight[0], cfg.ridgeHeight[1]), rand(cfg.ridgeRadius[0], cfg.ridgeRadius[1]));
  }
}

function buildRiver() {
  const water = new THREE.Mesh(
    new THREE.PlaneGeometry(140, 1500),
    new THREE.MeshStandardMaterial({
      color: 0x2d6373, roughness: 0.18, metalness: 0.55
    })
  );
  water.rotation.x = -Math.PI / 2;
  water.position.set(585, -0.05, 0);
  worldGroup.add(water);

  const bankMat = new THREE.MeshStandardMaterial({ color: 0x3c523c, roughness: 1 });
  for (const bx of [510, 660]) {
    const bank = new THREE.Mesh(new THREE.PlaneGeometry(28, 1500), bankMat);
    bank.rotation.x = -Math.PI / 2;
    bank.position.set(bx, -0.08, 0);
    worldGroup.add(bank);
  }
}

/* ------------------------------------------------------------
   street furniture: bins, benches, chai carts, bus stops, billboards
   ------------------------------------------------------------ */

function buildStreetProps() {
  const bins = [];
  const benches = [];
  const carts = [];
  const stops = [];
  const boards = [];

  const sideSpot = (bx, bz, along, side) => {
    if (side === 0) return { x: bx + along - HALF, z: bz - 3.2 - HALF, rot: 0 };
    if (side === 1) return { x: bx + BLOCK + 3.2 - HALF, z: bz + along - HALF, rot: Math.PI / 2 };
    if (side === 2) return { x: bx + along - HALF, z: bz + BLOCK + 3.2 - HALF, rot: 0 };
    return { x: bx - 3.2 - HALF, z: bz + along - HALF, rot: Math.PI / 2 };
  };

  for (let i = 0; i < GRID; i++) {
    for (let j = 0; j < GRID; j++) {
      const t = blockTypes[i][j];
      const bx = i * CELL + ROAD;
      const bz = j * CELL + ROAD;

      if (Math.random() < 0.62) {
        const p = sideSpot(bx, bz, rand(6, BLOCK - 6), randInt(0, 3));
        bins.push({ x: p.x, z: p.z });
      }

      if ((t === 'park' || t === 'plaza') && Math.random() < 0.7) {
        benches.push({
          x: bx + rand(10, BLOCK - 10) - HALF,
          z: bz + rand(10, BLOCK - 10) - HALF,
          rot: Math.random() < 0.5 ? 0 : Math.PI / 2
        });
      }

      if ((t === 'plaza' || t === 'city') && Math.random() < 0.3) {
        const p = sideSpot(bx, bz, rand(10, BLOCK - 10), randInt(0, 3));
        carts.push({
          x: p.x + rand(-1, 1),
          z: p.z + rand(-1, 1),
          rot: p.rot + rand(-0.3, 0.3),
          color: pick(AWNING_COLORS)
        });
      }

      if (t === 'city' && i % 3 === 0 && Math.random() < 0.4) {
        const p = sideSpot(bx, bz, rand(14, BLOCK - 14), randInt(0, 3));
        stops.push({ x: p.x, z: p.z, rot: p.rot });
      }
    }
  }

  for (const b of buildings) {
    if (b.h < 15) continue;
    if (Math.random() > 0.13) continue;
    boards.push({
      x: b.x,
      z: b.z,
      y: b.h + 4.6,
      rot: Math.random() < 0.5 ? 0 : Math.PI / 2,
      w: rand(6, 11),
      color: pick([0x2a6fd6, 0xd63a2a, 0x26a565, 0xe0a23a, 0x9a3baf, 0x1f9fb5])
    });
  }

  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const v = new THREE.Vector3();
  const sc = new THREE.Vector3(1, 1, 1);
  const col = new THREE.Color();

  if (bins.length) {
    const mesh = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.34, 0.3, 0.95, 8),
      new THREE.MeshStandardMaterial({ color: 0x3d4a3f, roughness: 0.85, metalness: 0.35 }),
      bins.length
    );
    bins.forEach((b, i) => {
      v.set(b.x, 0.48, b.z);
      q.identity();
      m.compose(v, q, sc);
      mesh.setMatrixAt(i, m);
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.frustumCulled = false;
    worldGroup.add(mesh);
  }

  if (benches.length) {
    const mesh = new THREE.InstancedMesh(
      new THREE.BoxGeometry(2.1, 0.14, 0.62),
      new THREE.MeshStandardMaterial({ color: 0x5a4128, roughness: 0.95 }),
      benches.length
    );
    benches.forEach((b, i) => {
      e.set(0, b.rot, 0);
      q.setFromEuler(e);
      v.set(b.x, 0.55, b.z);
      m.compose(v, q, sc);
      mesh.setMatrixAt(i, m);
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.frustumCulled = false;
    worldGroup.add(mesh);
  }

  if (carts.length) {
    const body = new THREE.InstancedMesh(
      new THREE.BoxGeometry(2.2, 0.9, 1.15),
      new THREE.MeshStandardMaterial({ color: 0xd7c39a, roughness: 0.9 }),
      carts.length
    );
    const canopy = new THREE.InstancedMesh(
      new THREE.BoxGeometry(2.5, 0.1, 1.45),
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85 }),
      carts.length
    );
    carts.forEach((c, i) => {
      e.set(0, c.rot, 0);
      q.setFromEuler(e);
      v.set(c.x, 0.55, c.z);
      m.compose(v, q, sc);
      body.setMatrixAt(i, m);
      v.set(c.x, 2.15, c.z);
      m.compose(v, q, sc);
      canopy.setMatrixAt(i, m);
      canopy.setColorAt(i, col.setHex(c.color));
    });
    body.instanceMatrix.needsUpdate = true;
    canopy.instanceMatrix.needsUpdate = true;
    if (canopy.instanceColor) canopy.instanceColor.needsUpdate = true;
    body.frustumCulled = false;
    canopy.frustumCulled = false;
    worldGroup.add(body, canopy);
  }

  if (stops.length) {
    const roofs = new THREE.InstancedMesh(
      new THREE.BoxGeometry(4.6, 0.18, 1.6),
      new THREE.MeshStandardMaterial({ color: 0x3a5f7a, roughness: 0.7, metalness: 0.3 }),
      stops.length
    );
    const posts = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.07, 0.07, 2.5, 6),
      new THREE.MeshStandardMaterial({ color: 0x9aa3ab, roughness: 0.5, metalness: 0.65 }),
      stops.length * 2
    );
    stops.forEach((sp, i) => {
      e.set(0, sp.rot, 0);
      q.setFromEuler(e);
      v.set(sp.x, 2.6, sp.z);
      m.compose(v, q, sc);
      roofs.setMatrixAt(i, m);
      for (let n = 0; n < 2; n++) {
        const off = (n === 0 ? -1.9 : 1.9);
        v.set(sp.x + Math.cos(sp.rot) * off, 1.25, sp.z - Math.sin(sp.rot) * off);
        m.compose(v, q, sc);
        posts.setMatrixAt(i * 2 + n, m);
      }
    });
    roofs.instanceMatrix.needsUpdate = true;
    posts.instanceMatrix.needsUpdate = true;
    roofs.frustumCulled = false;
    posts.frustumCulled = false;
    worldGroup.add(roofs, posts);
  }

  if (boards.length) {
    const panel = new THREE.InstancedMesh(
      new THREE.BoxGeometry(1, 1, 0.22),
      new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }),
      boards.length
    );
    boards.forEach((b, i) => {
      e.set(0, b.rot, 0);
      q.setFromEuler(e);
      v.set(b.x, b.y, b.z);
      sc.set(b.w, 3.1, 1);
      m.compose(v, q, sc);
      panel.setMatrixAt(i, m);
      panel.setColorAt(i, col.setHex(b.color));
    });
    sc.set(1, 1, 1);
    panel.instanceMatrix.needsUpdate = true;
    if (panel.instanceColor) panel.instanceColor.needsUpdate = true;
    panel.frustumCulled = false;
    worldGroup.add(panel);
  }
}

/* ------------------------------------------------------------
   traffic (instanced cars with lights, queues and signals)
   ------------------------------------------------------------ */

const TRAFFIC_KINDS = [
  { w: 1.84, h: 0.5, l: 4.1, cw: 1.45, ch: 0.44, cl: 1.7, axle: 1.25 },
  { w: 1.98, h: 0.62, l: 4.8, cw: 1.55, ch: 0.5, cl: 2.0, axle: 1.45 },
  { w: 2.12, h: 0.9, l: 6.6, cw: 1.8, ch: 0.66, cl: 3.6, axle: 2.0 },
  { w: 1.55, h: 0.5, l: 3.4, cw: 1.2, ch: 0.42, cl: 1.35, axle: 1.0 }
];

let trafficBodies, trafficCabins, trafficWheels, trafficHeadlights, trafficTaillights;

function buildTraffic() {
  const count = region.trafficCount;
  const unit = new THREE.BoxGeometry(1, 1, 1);
  trafficBodies = new THREE.InstancedMesh(
    unit,
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.42, metalness: 0.4 }),
    count
  );
  trafficCabins = new THREE.InstancedMesh(unit, matGlass, count);
  trafficWheels = new THREE.InstancedMesh(sharedWheelGeo, matTyre, count * 4);
  trafficHeadlights = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.38, 0.17, 0.08),
    new THREE.MeshBasicMaterial({ color: 0xfff3cc, toneMapped: false }),
    count * 2
  );
  trafficTaillights = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.34, 0.16, 0.08),
    new THREE.MeshBasicMaterial({ color: 0xff2a17, toneMapped: false }),
    count * 2
  );
  for (const mesh of [trafficBodies, trafficCabins, trafficWheels, trafficHeadlights, trafficTaillights]) {
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.frustumCulled = false;
  }

  for (let i = 0; i < count; i++) {
    const kind = pick(TRAFFIC_KINDS);
    const axis = Math.random() < 0.5 ? 'x' : 'z';
    const dir = Math.random() < 0.5 ? 1 : -1;
    const laneIndex = randInt(0, GRID);
    const lane = laneIndex * CELL + ROAD / 2 + dir * 3.55 - HALF;
    const pos = rand(0, CITY) - HALF;
    const scale = rand(0.94, 1.08);

    traffic.push({
      axis, dir, lane, pos,
      speed: rand(7, 12) * (kind.l > 6 ? 0.72 : 1),
      baseSpeed: 0,
      scale,
      kind,
      angle: axis === 'z' ? (dir > 0 ? 0 : Math.PI) : (dir > 0 ? Math.PI / 2 : -Math.PI / 2)
    });
    const t = traffic[traffic.length - 1];
    t.baseSpeed = t.speed;
    trafficBodies.setColorAt(i, new THREE.Color(pick(region.trafficColors)));
  }
  if (trafficBodies.instanceColor) trafficBodies.instanceColor.needsUpdate = true;

  worldGroup.add(trafficBodies, trafficCabins, trafficWheels, trafficHeadlights, trafficTaillights);
}

/* ---- intersection signals ---- */

let signalPoles, signalHeads, signalBulbs;
const signalHeadsData = [];
let signalPhaseKey = -1;

function buildSignals() {
  const poles = [];
  const heads = [];
  const bulbs = [];
  signalHeadsData.length = 0;

  for (let i = 0; i <= GRID; i++) {
    for (let j = 0; j <= GRID; j++) {
      if ((i + j) % 2 !== 0) continue;
      const cx = i * CELL + ROAD / 2 - HALF;
      const cz = j * CELL + ROAD / 2 - HALF;
      // one head for north-south traffic, one for east-west traffic
      const spots = [
        { x: cx - ROAD / 2 - 2.2, z: cz + ROAD / 2 + 2.2, axis: 'z', rot: 0 },
        { x: cx + ROAD / 2 + 2.2, z: cz - ROAD / 2 - 2.2, axis: 'x', rot: Math.PI }
      ];
      for (const sp of spots) {
        poles.push(sp);
        heads.push(sp);
        signalHeadsData.push({ axis: sp.axis, base: bulbs.length / 3 });
        for (let n = 0; n < 3; n++) bulbs.push(sp);
      }
    }
  }

  const poleMesh = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.08, 0.11, 5.6, 6),
    new THREE.MeshStandardMaterial({ color: 0x2b2f34, roughness: 0.6, metalness: 0.55 }),
    poles.length
  );
  const headMesh = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.42, 1.28, 0.3),
    new THREE.MeshStandardMaterial({ color: 0x17191d, roughness: 0.7, metalness: 0.3 }),
    heads.length
  );
  const bulbMesh = new THREE.InstancedMesh(
    new THREE.SphereGeometry(0.16, 8, 6),
    new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }),
    bulbs.length
  );

  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const v = new THREE.Vector3();
  const s = new THREE.Vector3(1, 1, 1);

  poles.forEach((p, i) => {
    v.set(p.x, 2.8, p.z);
    q.identity();
    m.compose(v, q, s);
    poleMesh.setMatrixAt(i, m);
  });
  heads.forEach((p, i) => {
    e.set(0, p.rot, 0);
    q.setFromEuler(e);
    v.set(p.x, 5.0, p.z);
    m.compose(v, q, s);
    headMesh.setMatrixAt(i, m);
  });
  bulbs.forEach((p, i) => {
    const n = i % 3;
    v.set(p.x, 5.46 - n * 0.36, p.z);
    q.identity();
    m.compose(v, q, s);
    bulbMesh.setMatrixAt(i, m);
    bulbMesh.setColorAt(i, new THREE.Color(0x2a2110));
  });

  poleMesh.instanceMatrix.needsUpdate = true;
  headMesh.instanceMatrix.needsUpdate = true;
  bulbMesh.instanceMatrix.needsUpdate = true;
  if (bulbMesh.instanceColor) bulbMesh.instanceColor.needsUpdate = true;
  poleMesh.frustumCulled = false;
  headMesh.frustumCulled = false;
  bulbMesh.frustumCulled = false;
  worldGroup.add(poleMesh, headMesh, bulbMesh);

  signalPoles = poleMesh;
  signalHeads = headMesh;
  signalBulbs = bulbMesh;
}

const SIGNAL_DIM = [new THREE.Color(0x35100c), new THREE.Color(0x33280c), new THREE.Color(0x0c2a17)];
const SIGNAL_ON = [new THREE.Color(0xff3a22), new THREE.Color(0xffc02a), new THREE.Color(0x3aff7d)];

function updateSignals() {
  if (!signalBulbs) return;
  const p = elapsed % 27;
  const ns = p < 11 ? 0 : p < 13.5 ? 1 : 2;
  const ew = p >= 13.5 && p < 24.5 ? 0 : p >= 24.5 ? 1 : 2;
  const key = ns * 4 + ew;
  if (key === signalPhaseKey) return;
  signalPhaseKey = key;

  const col = new THREE.Color();
  for (const h of signalHeadsData) {
    const state = h.axis === 'z' ? ns : ew;
    for (let n = 0; n < 3; n++) {
      // n: 0 = red, 1 = amber, 2 = green
      const on = (state === 0 && n === 2) || (state === 1 && n === 1) || (state === 2 && n === 0);
      col.copy(on ? SIGNAL_ON[n] : SIGNAL_DIM[n]);
      signalBulbs.setColorAt(h.base * 3 + n, col);
    }
  }
  if (signalBulbs.instanceColor) signalBulbs.instanceColor.needsUpdate = true;
}

/* ---- streetlight pooling: four real point lights follow the player ---- */

function updateStreetLights(night, px, pz) {
  if (!lampSpots.length) return;
  let best = [];
  for (let i = 0; i < lampSpots.length; i++) {
    const sp = lampSpots[i];
    const d = (sp.x - px) * (sp.x - px) + (sp.z - pz) * (sp.z - pz);
    if (best.length < 4) {
      best.push({ d, sp });
      best.sort((a, b) => a.d - b.d);
    } else if (d < best[3].d) {
      best[3] = { d, sp };
      best.sort((a, b) => a.d - b.d);
    }
  }
  for (let i = 0; i < streetLights.length; i++) {
    const L = streetLights[i];
    if (i < best.length) {
      L.position.set(best[i].sp.x, 5.7, best[i].sp.z);
      L.intensity = 4 + night * 85;
      L.visible = true;
    } else {
      L.intensity = 0;
      L.visible = false;
    }
  }
  if (lampGlowMat) lampGlowMat.opacity = 0.05 + night * 0.26;
}

/* ------------------------------------------------------------
   pedestrians (instanced torso, head, two animated legs)
   ------------------------------------------------------------ */

let pedBodies, pedHeads, pedLegs, pedArms, pedHats;

const PED_PANTS = [0x2b2e33, 0x3a3f46, 0x4a4234, 0x2f3b4a, 0x24242a, 0x5a5347];

function sidewalkSpot() {
  const i = randInt(0, GRID - 1);
  const j = randInt(0, GRID - 1);
  const bx = i * CELL + ROAD;
  const bz = j * CELL + ROAD;
  const side = randInt(0, 3);
  const t = Math.random();
  if (side === 0) return { x: bx + t * BLOCK - HALF, z: bz - 3 - HALF };
  if (side === 1) return { x: bx + BLOCK + 3 - HALF, z: bz + t * BLOCK - HALF };
  if (side === 2) return { x: bx + t * BLOCK - HALF, z: bz + BLOCK + 3 - HALF };
  return { x: bx - 3 - HALF, z: bz + t * BLOCK - HALF };
}

/* a reachable target on the same sidewalk cluster */
function localSidewalkTarget(x, z) {
  let best = null;
  let bestScore = Infinity;
  for (let n = 0; n < 14; n++) {
    const s = sidewalkSpot();
    const d = Math.hypot(s.x - x, s.z - z);
    if (d >= 9 && d <= 72) return s;
    const score = Math.abs(d - 34);
    if (score < bestScore) {
      bestScore = score;
      best = s;
    }
  }
  return best || sidewalkSpot();
}

function buildPeds() {
  const count = region.pedCount;
  pedBodies = new THREE.InstancedMesh(
    new THREE.CapsuleGeometry(0.22, 0.5, 3, 6),
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85 }),
    count
  );
  pedHeads = new THREE.InstancedMesh(
    new THREE.SphereGeometry(0.19, 8, 6),
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 }),
    count
  );
  pedHats = new THREE.InstancedMesh(
    new THREE.SphereGeometry(0.2, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.55),
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1 }),
    count
  );
  pedLegs = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.12, 0.52, 0.15),
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95 }),
    count * 2
  );
  pedArms = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.1, 0.44, 0.13),
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95 }),
    count * 2
  );
  for (const mesh of [pedBodies, pedHeads, pedHats, pedLegs, pedArms]) {
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.frustumCulled = false;
  }

  const HAT_COLORS = [0x17181c, 0xe6e2d8, 0x3c5f9e, 0x7d2f2b, 0x3f7a55, 0x8a6a3a];

  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const v = new THREE.Vector3();
  const sc = new THREE.Vector3();
  const col = new THREE.Color();

  for (let i = 0; i < count; i++) {
    const a = sidewalkSpot();
    const b = localSidewalkTarget(a.x, a.z);
    const roll = Math.random();
    let kind = 'walker';
    let pscale = rand(0.94, 1.06);
    let speed = rand(1.1, 2.0);
    let wait = rand(0, 2.6);
    if (roll < 0.12) {
      kind = 'kid'; pscale = rand(0.68, 0.8); speed = rand(1.0, 1.7);
    } else if (roll < 0.18) {
      kind = 'elder'; pscale = rand(0.92, 1.02); speed = rand(0.6, 1.0); wait = rand(4, 12);
    } else if (roll < 0.24) {
      kind = 'family';
    } else if (roll < 0.30) {
      kind = 'stander'; wait = rand(4, 12); speed = rand(0.9, 1.4);
    } else if (roll < 0.36) {
      kind = 'jogger'; speed = rand(2.9, 3.8);
    } else if (roll < 0.44) {
      kind = 'vendor'; wait = rand(6, 16); speed = rand(0.9, 1.2);
    } else if (roll < 0.50) {
      kind = 'student';
    } else if (roll < 0.54) {
      kind = 'biker';
    } else if (roll < 0.58) {
      kind = 'wedding'; wait = rand(6, 14);
    } else if (roll < 0.62) {
      kind = 'police'; speed = rand(0.5, 1.0); wait = rand(4, 10);
    } else if (roll < 0.66) {
      kind = 'monkey'; speed = rand(0.8, 1.4); wait = rand(2, 6);
    } else if (roll < 0.70) {
      kind = 'oldman'; speed = rand(0.6, 1.0); wait = rand(4, 12);
    } else if (roll < 0.74) {
      kind = 'rickshaw'; speed = rand(0.8, 1.2); wait = rand(0, 3);
    } else if (roll < 0.78) {
      kind = 'truck'; speed = rand(0.7, 1.1); wait = rand(0, 2);
    } else if (roll < 0.82) {
      kind = 'jeep'; speed = rand(0.8, 1.2); wait = rand(0, 3);
    } else if (roll < 0.86) {
      kind = 'trout';
    } else if (roll < 0.90) {
      kind = 'tourist';
    }

    const ped = {
      x: a.x, z: a.z,
      tx: b.x, tz: b.z,
      angle: rand(0, TAU),
      speed,
      wait,
      dead: false,
      deadT: 0,
      phase: rand(0, TAU),
      walk: rand(0, TAU),
      moving: false,
      panic: 0,
      kind,
      scale: pscale,
      idleT: rand(0.5, 3.5),
      action: null
    };
    peds.push(ped);

    let shirt = pick(region.shirtColors);
    let pant = pick(PED_PANTS);
    let hatOverride = null;
    if (kind === 'police') shirt = pick([0x8a8a8a, 0x7a7a7a]);
    else if (kind === 'monkey') shirt = pick([0x6b4a2a, 0x4a3726, 0x3a2c1e]);
    else if (kind === 'oldman') hatOverride = pick(HAT_COLORS);
    pedBodies.setColorAt(i, col.setHex(shirt));
    pedHeads.setColorAt(i, col.setHex(pick([0x9c6b45, 0xb07c52, 0x7d5236, 0xc79a72, 0x8a5a3a])));
    pedArms.setColorAt(i * 2, col.setHex(shirt));
    pedArms.setColorAt(i * 2 + 1, col.setHex(shirt));
    if (hatOverride) pedHats.setColorAt(i, col.setHex(hatOverride));
    else if (Math.random() < 0.55) pedHats.setColorAt(i, col.setHex(pick(HAT_COLORS)));
    else pedHats.setColorAt(i, col.setHex(pick(region.shirtColors)));
    pedLegs.setColorAt(i * 2, col.setHex(pant));
    pedLegs.setColorAt(i * 2 + 1, col.setHex(pant));

    // initial stand pose
    const ps = ped.scale;
    sc.set(ps, ps, ps);
    q.setFromEuler(new THREE.Euler(0, ped.angle, 0));
    v.set(a.x, 0.94 * ps, a.z); m.compose(v, q, sc); pedBodies.setMatrixAt(i, m);
    v.set(a.x, 1.5 * ps, a.z); m.compose(v, q, sc); pedHeads.setMatrixAt(i, m);
    v.set(a.x, 1.63 * ps, a.z); m.compose(v, q, sc); pedHats.setMatrixAt(i, m);
    const rightX = Math.cos(ped.angle), rightZ = -Math.sin(ped.angle);
    for (let l = 0; l < 2; l++) {
      const side = l === 0 ? -1 : 1;
      v.set(a.x + rightX * side * 0.11 * ps, 0.3 * ps, a.z + rightZ * side * 0.11 * ps);
      m.compose(v, q, sc);
      pedLegs.setMatrixAt(i * 2 + l, m);
      v.set(a.x + rightX * side * 0.28 * ps, 1.15 * ps, a.z + rightZ * side * 0.28 * ps);
      m.compose(v, q, sc);
      pedArms.setMatrixAt(i * 2 + l, m);
    }
  }

  for (const mesh of [pedBodies, pedHeads, pedHats, pedLegs, pedArms]) {
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.instanceMatrix.needsUpdate = true;
  }

  worldGroup.add(pedBodies, pedHeads, pedHats, pedLegs, pedArms);
}

/* ------------------------------------------------------------
   parked cars you can steal
   ------------------------------------------------------------ */

function buildParkedCars() {
  parkedCars.length = 0;

  function addParked(type, x, z, heading) {
    const color = pick(region.carColors);
    const mesh = createVehicle(type, color);
    const spec = mesh.userData.spec;
    mesh.position.set(x, 0, z);
    mesh.rotation.y = heading;
    mesh.userData.parked = true;
    worldGroup.add(mesh);
    parkedCars.push({
      mesh, type,
      x, z, heading,
      name: spec.name,
      health: spec.health
    });
    return mesh;
  }

  // one showcase car beside the spawn, so the steal loop is obvious
  const showcaseType = region.parkedTypes[0] || 'civic';
  addParked(showcaseType, 5.7, 30, 0);

  const wanted = 9;
  let tries = 0;
  while (parkedCars.length < wanted && tries < 200) {
    tries++;
    const axis = Math.random() < 0.5 ? 'z' : 'x';
    const roadIndex = randInt(0, GRID);
    const side = Math.random() < 0.5 ? -1 : 1;
    const dir = Math.random() < 0.5 ? 1 : -1;
    const lane = roadIndex * CELL + ROAD / 2 + side * 5.7 - HALF;
    const along = rand(-HALF + 40, HALF - 40);
    const x = axis === 'z' ? lane : along;
    const z = axis === 'z' ? along : lane;
    if (Math.hypot(x, z) < 30) continue;

    let clash = false;
    for (const p of parkedCars) {
      if (Math.hypot(p.x - x, p.z - z) < 18) { clash = true; break; }
    }
    if (clash) continue;

    const type = pick(region.parkedTypes);
    const heading = axis === 'z'
      ? (dir > 0 ? 0 : Math.PI)
      : (dir > 0 ? Math.PI / 2 : -Math.PI / 2);
    addParked(type, x, z, heading);
  }
}

/* ------------------------------------------------------------
   mission marker
   ------------------------------------------------------------ */

function buildMarker() {
  const group = new THREE.Group();
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(2.6, 0.16, 8, 40),
    new THREE.MeshBasicMaterial({ color: 0xffc23d, transparent: true, opacity: 0.95 })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.2;

  const beam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.55, 0.55, 42, 10, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0xffc23d, transparent: true, opacity: 0.14,
      side: THREE.DoubleSide, depthWrite: false
    })
  );
  beam.position.y = 21;

  const gem = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.75, 0),
    new THREE.MeshBasicMaterial({ color: 0xffd777 })
  );
  gem.position.y = 3.4;

  group.add(ring, beam, gem);
  group.position.set(0, 0, 0);
  group.visible = false;
  worldGroup.add(group);

  missionMarker.mesh = group;
  missionMarker.ring = ring;
  missionMarker.beam = beam;
  missionMarker.gem = gem;
  missionMarker.x = 0;
  missionMarker.z = 0;
}
