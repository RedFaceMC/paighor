'use strict';

/* ============================================================
   PAIGHOR — weapons, carry rules, ballistic hitscan,
   melee / throwables, weapon wheel, social interactions.

   Carry model (RDR2-inspired):
   - on-body concealed: two concealed sidearms + light melee
   - long guns: slung over shoulder, chadar/duffel, or vehicle trunk
   - condition 0..100; dust/rain/use cause jams unless cleaned
   ============================================================ */

const WEAPONS = {
  danda: {
    id: 'danda', name: 'Danda', nameUrdu: 'ڈنڈا', kind: 'melee',
    damage: 18, range: 2.2, cooldown: 0.55, concealed: true,
    silent: true, conditionLoss: 0.35, description: 'Wooden staff for silent street defence.'
  },
  iron_rod: {
    id: 'iron_rod', name: 'Iron Rod', nameUrdu: 'آئرن روڈ', kind: 'melee',
    damage: 26, range: 1.9, cooldown: 0.65, concealed: false,
    silent: false, conditionLoss: 0.55, description: 'Heavy roadside iron bar.'
  },
  tire_iron: {
    id: 'tire_iron', name: 'Tire Iron / Wrench', nameUrdu: 'ٹائر آئرن', kind: 'melee',
    damage: 23, range: 1.85, cooldown: 0.6, concealed: false,
    silent: false, conditionLoss: 0.45, description: 'Improvised wrench or spanner.'
  },
  chaku: {
    id: 'chaku', name: 'Peshawari Chaku', nameUrdu: 'چَکو', kind: 'melee',
    damage: 15, range: 1.55, cooldown: 0.38, concealed: true,
    silent: true, conditionLoss: 0.25, description: 'Folding knife for silent takedowns.'
  },
  tt_pistol: {
    id: 'tt_pistol', name: 'TT Pistol (30 Bore)', nameUrdu: 'ٹی ٹی پستول', kind: 'pistol',
    damage: 42, range: 42, pellets: 1, spread: 0.025,
    magazine: 7, reserveMax: 28, loaded: 7, reserve: 28,
    reloadTime: 1.25, cooldown: 0.34, recoil: 0.42,
    concealed: true, loud: 1.4, conditionLoss: 0.42,
    description: 'High muzzle flash, loud report, heavy stopping power; easily concealed.'
  },
  glock: {
    id: 'glock', name: '9mm Semi-Auto', nameUrdu: 'جی لاک', kind: 'pistol',
    damage: 22, range: 48, pellets: 1, spread: 0.018,
    magazine: 17, reserveMax: 68, loaded: 17, reserve: 68,
    reloadTime: 1.0, cooldown: 0.18, recoil: 0.18,
    concealed: true, loud: 1.0, conditionLoss: 0.24,
    description: 'High magazine capacity, lower recoil; city syndicate / security sidearm.'
  },
  snub: {
    id: 'snub', name: 'Snub-Nose Revolver', nameUrdu: 'سنب نوز', kind: 'pistol',
    damage: 34, range: 32, pellets: 1, spread: 0.032,
    magazine: 5, reserveMax: 20, loaded: 5, reserve: 20,
    reloadTime: 1.45, cooldown: 0.32, recoil: 0.34,
    concealed: true, loud: 1.15, conditionLoss: 0.3, jamResist: true,
    description: 'Compact backup; zero jamming risk, slower reload.'
  },
  ak47: {
    id: 'ak47', name: 'AK-47 / Type 56', nameUrdu: 'اے کے ٤٧', kind: 'rifle',
    damage: 28, range: 95, pellets: 1, spread: 0.045,
    magazine: 30, reserveMax: 90, loaded: 30, reserve: 90,
    reloadTime: 1.5, cooldown: 0.105, recoil: 0.5,
    concealed: false, loud: 1.55, conditionLoss: 0.32,
    stock: 'wood or folding stock variants', dustProof: true,
    description: 'High recoil, heavy damage; reliable in dust and mud.'
  },
  shotgun: {
    id: 'shotgun', name: '12-Gauge Pump-Action Shotgun', nameUrdu: 'شوٹ گن', kind: 'shotgun',
    damage: 14, range: 22, pellets: 8, spread: 0.12,
    magazine: 5, reserveMax: 25, loaded: 5, reserve: 25,
    reloadTime: 0.55, cooldown: 0.75, recoil: 0.65,
    concealed: false, loud: 1.7, conditionLoss: 0.38,
    description: 'Devastating close-range spread for galis and indoor raids.'
  },
  hunting: {
    id: 'hunting', name: 'Bolt-Action Hunting Rifle', nameUrdu: 'ہنٹنگ رائفل', kind: 'sniper',
    damage: 95, range: 160, pellets: 1, spread: 0.008,
    magazine: 3, reserveMax: 15, loaded: 3, reserve: 15,
    reloadTime: 1.3, cooldown: 1.15, recoil: 0.55,
    concealed: false, loud: 1.45, conditionLoss: 0.3,
    description: 'Long-range precision; rooftops and northern mountain passes.'
  },
  mp5: {
    id: 'mp5', name: 'MP5 Submachine Gun', nameUrdu: 'ایم پی ٥', kind: 'smg',
    damage: 18, range: 55, pellets: 1, spread: 0.032,
    magazine: 30, reserveMax: 120, loaded: 30, reserve: 120,
    reloadTime: 1.1, cooldown: 0.075, recoil: 0.22,
    concealed: false, loud: 1.3, conditionLoss: 0.26,
    description: 'High fire-rate compact SMG for tactical squads / VIP escorts.'
  },
  firecracker: {
    id: 'firecracker', name: 'Firecrackers (Patakhas)', nameUrdu: 'پٹاکھے', kind: 'throwable',
    damage: 0, range: 0, count: 4, countMax: 4,
    cooldown: 0.45, concealed: true, loud: 1.0, conditionLoss: 0,
    throwRange: 18, panicRadius: 38, silent: false,
    description: 'Sound distractions; wedding-firework noise cover.'
  },
  molotov: {
    id: 'molotov', name: 'Molotov Cocktail', nameUrdu: 'مولوتوف', kind: 'throwable',
    damage: 32, range: 0, count: 2, countMax: 2,
    cooldown: 0.9, concealed: false, loud: 1.2, conditionLoss: 0,
    throwRange: 22, panicRadius: 32, areaDamage: true,
    description: 'Homemade area denial; damage and panic in an area.'
  },
  tear_gas: {
    id: 'tear_gas', name: 'Tear Gas / Smoke Canister', nameUrdu: 'گیس', kind: 'throwable',
    damage: 0, range: 0, count: 3, countMax: 3,
    cooldown: 0.65, concealed: false, loud: 0.4, conditionLoss: 0,
    throwRange: 20, panicRadius: 30, smoke: true,
    description: 'Smoke / tear gas for crowd control and room clearing.'
  }
};

const CONCEALED_MELEE = ['danda', 'chaku'];
const SIDEARMS = ['tt_pistol', 'glock', 'snub'];
const LONG_GUNS = ['ak47', 'shotgun', 'hunting', 'mp5'];

const weaponState = {
  owned: new Set(['danda']),
  // on-body concealed slots: two sidearms + light melee allowed
  concealedSidearms: [],   // max 2
  melee: 'danda',
  // long-gun carry: 'slung' | 'chadar' | 'trunk' | null
  slung: null,
  slungMode: 'slung',
  vehicleTrunk: [],        // weapon ids stored in vehicle
  condition: {},           // id -> 0..100
  dirty: {},               // id -> 0..100 dust/rain exposure
  selected: 'danda',
  cooldown: 0,
  reloading: 0,
  jammed: {},
  exposedCheckpoint: false
};

for (const id in WEAPONS) weaponState.condition[id] = 100;
for (const id in WEAPONS) weaponState.dirty[id] = 0;

function clampWeapon(v, a, b) { return v < a ? a : v > b ? b : v; }

function toast(msg) {
  if (typeof showToast === 'function') showToast(msg);
}

function weapon(id) { return WEAPONS[id] || null; }

function ownedWeapons() { return Array.from(weaponState.owned); }

function conditionOf(id) { return weaponState.condition[id] == null ? 100 : weaponState.condition[id]; }

function weaponAmmo(id) {
  const w = weapon(id);
  if (!w) return null;
  if (w.kind === 'throwable') return { loaded: w.count || 0, reserve: 0, magazine: w.countMax || 0 };
  if (w.kind === 'melee') return { loaded: null, reserve: null, magazine: null };
  return { loaded: w.loaded || 0, reserve: w.reserve || 0, magazine: w.magazine || 0 };
}

function canCarry(id) {
  const w = weapon(id);
  if (!w || !weaponState.owned.has(id)) return false;
  if (w.kind === 'melee') return true;
  if (SIDEARMS.includes(id)) return weaponState.concealedSidearms.includes(id);
  if (LONG_GUNS.includes(id)) return weaponState.slung === id || weaponState.vehicleTrunk.includes(id);
  if (w.kind === 'throwable') return (w.count || 0) > 0;
  return false;
}

function carrySlot(id) {
  const w = weapon(id);
  if (!w) return null;
  if (w.kind === 'melee') return 'melee';
  if (SIDEARMS.includes(id)) return weaponState.concealedSidearms.includes(id) ? 'concealed' : 'not-on-body';
  if (LONG_GUNS.includes(id)) {
    if (weaponState.slung === id) return weaponState.slungMode || 'slung';
    if (weaponState.vehicleTrunk.includes(id)) return 'trunk';
    return 'not-on-body';
  }
  if (w.kind === 'throwable') return w.concealed ? 'concealed-throwable' : 'bag/trunk';
  return 'unknown';
}

function isExposedLongGun() {
  return !!weaponState.slung && !weaponState.vehicleTrunk.includes(weaponState.slung) &&
    weaponState.slungMode !== 'chadar';
}

function grantWeapon(id, opts) {
  opts = opts || {};
  const w = weapon(id);
  if (!w) return false;
  weaponState.owned.add(id);
  weaponState.condition[id] = clampWeapon(opts.condition == null ? 100 : opts.condition, 0, 100);

  if (SIDEARMS.includes(id)) {
    // two concealed sidearms max on-body
    if (weaponState.concealedSidearms.includes(id)) { /* noop */ }
    else if (weaponState.concealedSidearms.length < 2) weaponState.concealedSidearms.push(id);
    else if (opts.replace != null && weaponState.concealedSidearms.includes(opts.replace)) {
      const i = weaponState.concealedSidearms.indexOf(opts.replace);
      weaponState.concealedSidearms.splice(i, 1, id);
    } else {
      // can't conceal more than two; store in trunk if available
      if (!weaponState.vehicleTrunk.includes(id)) weaponState.vehicleTrunk.push(id);
    }
  } else if (LONG_GUNS.includes(id)) {
    // long guns must be slung, wrapped, or stored in trunk
    if (opts.store === 'trunk') {
      if (!weaponState.vehicleTrunk.includes(id)) weaponState.vehicleTrunk.push(id);
    } else {
      weaponState.slung = id;
      weaponState.slungMode = opts.slungMode || 'slung';
    }
  } else if (w.kind === 'melee') {
    if (w.concealed || CONCEALED_MELEE.includes(id)) weaponState.melee = weaponState.melee || id;
  }

  if (w.kind === 'throwable') w.count = clampWeapon(opts.count == null ? (w.count || 0) : opts.count, 0, w.countMax || 99);
  return true;
}

function selectWeapon(id) {
  const w = weapon(id);
  if (!w || !weaponState.owned.has(id)) return false;
  // exposed long gun in market/police checkpoint triggers wanted alerts
  if (LONG_GUNS.includes(id) && !canCarry(id)) return false;
  weaponState.selected = id;
  weaponState.exposedCheckpoint = isExposedLongGun() && (w.kind === 'rifle' || w.kind === 'shotgun' || w.kind === 'sniper' || w.kind === 'smg');
  return true;
}

function reloadWeapon(id) {
  const w = weapon(id || weaponState.selected);
  if (!w || w.kind === 'melee' || w.kind === 'throwable') return false;
  if ((w.loaded || 0) >= (w.magazine || 0)) return false;
  const need = (w.magazine || 0) - (w.loaded || 0);
  const take = Math.min(need, w.reserve || 0);
  if (take <= 0) return false;
  w.loaded = (w.loaded || 0) + take;
  w.reserve = (w.reserve || 0) - take;
  weaponState.jammed[w.id] = false;
  return true;
}

function cleanWeapon(id, gunsmith) {
  const wid = id || weaponState.selected;
  if (!weapon(wid)) return false;
  weaponState.condition[wid] = clampWeapon((weaponState.condition[wid] || 0) + (gunsmith ? 45 : 25), 0, 100);
  weaponState.dirty[wid] = clampWeapon((weaponState.dirty[wid] || 0) - (gunsmith ? 100 : 45), 0, 100);
  weaponState.jammed[wid] = false;
  return true;
}

function upgradeWeapon(id) {
  // Darra Adam Khel workshop style
  return cleanWeapon(id, true);
}

function addDust(id, amount) {
  const wid = id || weaponState.selected;
  weaponState.dirty[wid] = clampWeapon((weaponState.dirty[wid] || 0) + amount, 0, 100);
}

function tickWeapons(dt) {
  weaponState.cooldown = Math.max(0, (weaponState.cooldown || 0) - dt);
  weaponState.reloading = Math.max(0, (weaponState.reloading || 0) - dt);
  if (weaponState.reloading === 0 && weaponState._reloadTarget) {
    reloadWeapon(weaponState._reloadTarget);
    weaponState._reloadTarget = null;
  }
}

function beginReload(id) {
  const wid = id || weaponState.selected;
  const w = weapon(wid);
  if (!w || w.kind === 'melee' || w.kind === 'throwable') return false;
  weaponState._reloadTarget = wid;
  weaponState.reloading = w.reloadTime || 1;
  return true;
}

/* ---------- peds + world hit helpers (guarded; no-op if absent) ---------- */
function crowdReaction(x, z, type, radius) {
  if (typeof peds === 'undefined' || !peds) return;
  const R = radius == null ? 28 : radius;
  const reaction = type || 'flee';
  for (const p of peds) {
    if (p.dead) continue;
    const dx = p.x - x, dz = p.z - z;
    const d2 = dx * dx + dz * dz;
    if (d2 > R * R) continue;
    const d = Math.sqrt(d2) || 0.01;
    if (reaction === 'flee' || reaction === 'panic') {
      p.panic = Math.max(p.panic || 0, 2.5);
      p.tx = clampWeapon(p.x + (dx / d) * 30, -480, 480);
      p.tz = clampWeapon(p.z + (dz / d) * 30, -480, 480);
      p.wait = 0;
      p.reaction = 'flee';
      // a fraction stop to record street fights on smartphones
      if (Math.random() < 0.22) { p.reaction = 'record'; p.panic = Math.min(p.panic || 0, 0.8); }
    } else if (reaction === 'record') {
      p.reaction = 'record'; p.wait = Math.max(p.wait || 0, 1.4); p.angle = Math.atan2(x - p.x, z - p.z);
    } else if (reaction === 'gather' || reaction === 'accident') {
      p.reaction = 'gather'; p.tx = x; p.tz = z; p.wait = 0; p.panic = 0;
    } else if (reaction === 'haggle' || reaction === 'bargain') {
      if (p.kind === 'vendor' || p.kind === 'stander') { p.reaction = 'haggle'; p.tx = p.x; p.tz = p.z; p.wait = 2; }
    } else if (reaction === 'defuse') {
      p.panic = 0; p.reaction = null; p.wait = 0.4;
    }
  }
}

function findMeleeTarget(w) {
  if (typeof foot === 'undefined') return null;
  const px = (mode === 'car' && pc) ? pc.x : foot.x;
  const pz = (mode === 'car' && pc) ? pc.z : foot.z;
  const heading = (mode === 'car' && pc) ? pc.heading : foot.heading;
  const fwdX = Math.sin(heading), fwdZ = Math.cos(heading);
  let best = null, bestD = Infinity;
  const pools = [];
  if (typeof peds !== 'undefined' && peds) pools.push(peds);
  if (typeof policeFoot !== 'undefined' && policeFoot) pools.push(policeFoot);
  for (const pool of pools) {
    for (const p of pool) {
      if (p.dead) continue;
      const dx = p.x - px, dz = p.z - pz;
      const d = Math.hypot(dx, dz);
      if (d > w.range + 0.6 || d < 0.01) continue;
      if ((dx * fwdX + dz * fwdZ) / d < -0.35) continue;
      if (d < bestD) { best = p; bestD = d; }
    }
  }
  return best;
}

function findHitscanTargets(w) {
  if (typeof peds === 'undefined' || !peds || typeof camera === 'undefined') return [];
  let px = (mode === 'car' && pc) ? pc.x : (typeof foot !== 'undefined' ? foot.x : 0);
  let pz = (mode === 'car' && pc) ? pc.z : (typeof foot !== 'undefined' ? foot.z : 0);
  let py = (mode === 'car') ? 1.2 : 1.4;
  let heading = (mode === 'car' && pc) ? pc.heading : (typeof foot !== 'undefined' ? foot.heading : 0);
  // drive-by shooting from windows: fire left / right / forward from inside vehicle
  if (mode === 'car' && pc && typeof vehicleDriveBySide === 'number' && vehicleDriveBySide !== 0) {
    const side = clampWeapon(vehicleDriveBySide, -1, 1);
    const fx = Math.sin(heading), fz = Math.cos(heading);
    px += fz * side * (pc.r || 1.4); pz += -fx * side * (pc.r || 1.4);
    heading += side * Math.PI / 2;
  }
  const aim = (typeof window !== 'undefined' && window.aimRay) ? window.aimRay : null;
  const useAim = aim && mode !== 'car';
  let dirX = Math.sin(heading), dirZ = Math.cos(heading), dirY = 0;
  let ox = px, oy = py, oz = pz;
  if (useAim) {
    ox = aim.origin.x; oy = aim.origin.y; oz = aim.origin.z;
    dirX = aim.dir.x; dirY = aim.dir.y; dirZ = aim.dir.z;
  }
  const spread = w.spread || 0.03;
  const pellets = w.pellets || 1;
  const hits = [];
  for (let n = 0; n < pellets; n++) {
    const ang = ((Math.random() - 0.5) * spread);
    const ca = Math.cos(ang), sa = Math.sin(ang);
    // spread in horizontal plane for simplicity
    const dx = dirX * ca + dirZ * sa;
    const dz = -dirX * sa + dirZ * ca;
    const dy = dirY;
    let best = null, bestD = w.range;
    for (const p of peds) {
      if (p.dead) continue;
      const rx = p.x - ox, ry = (1.0 - oy), rz = p.z - oz;
      const d = Math.hypot(rx, rz);
      if (d < 0.01 || d > w.range) continue;
      // projection toward aim
      let score;
      if (useAim) {
        const t = rx*dx + ry*dy + rz*dz;
        if (t < 0 || t > w.range) continue;
        const cxp = ox + dx*t, cyp = oy + dy*t, czp = oz + dz*t;
        const close = Math.hypot(p.x-cxp, 1.0-cyp, p.z-czp);
        if (close > 1.4) continue;
        score = t;
      } else {
        const cosA = (rx * dx + rz * dz) / d;
        if (cosA < Math.cos(Math.max(spread * 4, 0.09))) continue;
        score = d;
      }
      if (score < bestD) { best = p; bestD = score; }
    }
    // also hit police foot targets
    if (typeof policeFoot !== 'undefined' && policeFoot) {
      for (const c of policeFoot) {
        if (c.dead) continue;
        const rx = c.x - ox, ry = (1.0 - oy), rz = c.z - oz;
        const d = Math.hypot(rx, rz);
        if (d < 0.01 || d > w.range) continue;
        let score;
        if (useAim) {
          const t = rx*dx + ry*dy + rz*dz;
          if (t < 0 || t > w.range) continue;
          const cxp = ox + dx*t, cyp = oy + dy*t, czp = oz + dz*t;
          const close = Math.hypot(c.x-cxp, 1.0-cyp, c.z-czp);
          if (close > 1.6) continue;
          score = t;
        } else {
          const cosA = (rx * dx + rz * dz) / d;
          if (cosA < Math.cos(Math.max(spread * 4, 0.09))) continue;
          score = d;
        }
        if (score < bestD) { best = c; bestD = score; }
      }
    }
    if (best) hits.push(best);
  }
  return hits;
}

function emitFx(x, z, kind) {
  if (kind === 'sparks' && typeof emitSparks === 'function') emitSparks(x, 0.8, z, 6, 0xffc266);
  if (kind === 'smoke' && typeof emitSmoke === 'function') emitSmoke(x, 0.5, z, 8, 0x999999, 0.8);
  if (kind === 'fire' && typeof emitSmoke === 'function') emitSmoke(x, 0.5, z, 10, 0xff7a2a, 0.9);
  if (typeof beep === 'function') beep(kind === 'melee' ? 180 : 520, 0.05, 0.05, kind === 'melee' ? 'sawtooth' : 'square');
}

function attackWeapon() {
  const id = weaponState.selected || 'danda';
  const w = weapon(id);
  if (!w || weaponState.cooldown > 0) return false;
  weaponState.cooldown = w.cooldown || 0.3;

  const px = (mode === 'car' && pc) ? pc.x : (typeof foot !== 'undefined' ? foot.x : 0);
  const pz = (mode === 'car' && pc) ? pc.z : (typeof foot !== 'undefined' ? foot.z : 0);

  // exposed long gun in markets / checkpoints
  if (LONG_GUNS.includes(id) && !canCarry(id)) {
    if (typeof addWanted === 'function') addWanted(1);
    if (typeof toast === 'function') toast('EXPOSED WEAPON — WANTED');
    return false;
  }

  if (w.kind === 'melee') {
    const target = findMeleeTarget(w);
    if (target) {
      if (w.id === 'chaku') {
        // Peshawari chaku silent takedown
        target.dead = true;
      } else {
        target.hp = (target.hp == null ? 45 : target.hp) - w.damage;
        if (target.hp <= 0) target.dead = true;
      }
      emitFx(target.x, target.z, 'melee');
      if (!w.silent && typeof addWanted === 'function') addWanted(0.5);
      if (!w.silent) crowdReaction(px, pz, 'flee', 22);
    } else {
      emitFx(px, pz, 'melee');
    }
    weaponState.condition[id] = clampWeapon((weaponState.condition[id] || 100) - (w.conditionLoss || 0.3), 0, 100);
    return true;
  }

  if (w.kind === 'throwable') {
    if ((w.count || 0) <= 0) return false;
    w.count--;
    const hx = px + Math.sin((mode === 'car' && pc ? pc.heading : (typeof foot !== 'undefined' ? foot.heading : 0))) * (w.throwRange ? Math.min(12, w.throwRange * 0.45) : 8);
    const hz = pz + Math.cos((mode === 'car' && pc ? pc.heading : (typeof foot !== 'undefined' ? foot.heading : 0))) * (w.throwRange ? Math.min(12, w.throwRange * 0.45) : 8);
    if (id === 'firecracker') { emitFx(hx, hz, 'sparks'); crowdReaction(hx, hz, 'record', w.panicRadius || 30); }
    if (id === 'molotov') { emitFx(hx, hz, 'fire'); crowdReaction(hx, hz, 'flee', w.panicRadius || 30); }
    if (id === 'tear_gas') { emitFx(hx, hz, 'smoke'); crowdReaction(hx, hz, 'flee', w.panicRadius || 30); }
    if (typeof addWanted === 'function') addWanted(id === 'firecracker' ? 0.25 : 0.75);
    return true;
  }

  // ranged
  if ((w.loaded || 0) <= 0) { beginReload(id); return false; }
  if (w.jamResist) { /* snub-nose revolver: zero jamming risk */ }
  else {
    const cond = conditionOf(id);
    const dusty = weaponState.dirty[id] || 0;
    const jamChance = clampWeapon(((55 - cond) / 100) + dusty / 200, 0, 0.55);
    if (cond < 35 && Math.random() < jamChance && !weaponState.jammed[id]) {
      weaponState.jammed[id] = true;
      if (typeof toast === 'function') toast('JAMMED — CLEAN WEAPON');
      return false;
    }
  }

  w.loaded = Math.max(0, (w.loaded || 0) - 1);
  weaponState.condition[id] = clampWeapon((weaponState.condition[id] || 100) - (w.conditionLoss || 0.3), 0, 100);
  addDust(id, 0.35);

  const hits = findHitscanTargets(w);
  const seen = new Set();
  for (const p of hits) {
    if (seen.has(p)) continue;
    seen.add(p);
    p.hp = (p.hp == null ? 45 : p.hp) - w.damage;
    if (p.hp <= 0) p.dead = true;
    emitFx(p.x, p.z, 'sparks');
  }
  emitFx(px, pz, 'sparks');
  if (typeof addWanted === 'function') addWanted(w.loud ? 1.25 : 0.75);
  crowdReaction(px, pz, 'flee', 34 + (w.loud || 1) * 6);
  // exposed rifle in market / checkpoint
  if (isExposedLongGun() && typeof addWanted === 'function') addWanted(0.5);
  return true;
}


/* vehicle trunk + heavy gear */
function moveWeaponToTrunk(id) {
  const wid = id || weaponState.selected;
  const w = weapon(wid);
  if (!w || !weaponState.owned.has(wid)) return false;
  if (w.kind === 'melee') return false;
  // remove from on-body
  const ci = weaponState.concealedSidearms.indexOf(wid);
  if (ci >= 0) weaponState.concealedSidearms.splice(ci, 1);
  if (weaponState.slung === wid) weaponState.slung = null;
  if (!weaponState.vehicleTrunk.includes(wid)) weaponState.vehicleTrunk.push(wid);
  if (weaponState.selected === wid) weaponState.selected = 'danda';
  return true;
}

function takeWeaponFromTrunk(id, opts) {
  const wid = id || weaponState.selected;
  const w = weapon(wid);
  if (!w) return false;
  const i = weaponState.vehicleTrunk.indexOf(wid);
  if (i < 0) return false;
  weaponState.vehicleTrunk.splice(i, 1);
  opts = opts || {};
  if (SIDEARMS.includes(wid)) {
    if (weaponState.concealedSidearms.length < 2) weaponState.concealedSidearms.push(wid);
    else { weaponState.vehicleTrunk.push(wid); return false; }
  } else if (LONG_GUNS.includes(wid)) {
    weaponState.slung = wid; weaponState.slungMode = opts.slungMode || 'slung';
  }
  weaponState.selected = wid;
  return true;
}

function storeHeavyGear(id) { return moveWeaponToTrunk(id); }

/* ---------- social interaction wheel ---------- */
const SOCIAL_ACTIONS = [
  { id: 'greet', label: 'Greet elder', urdu: 'سلام', hint: 'Respectful salaam; calm nearby vendors.', icon: '🙏' },
  { id: 'bargain', label: 'Bargain', urdu: 'سودا', hint: 'Negotiate khokha / bazaar price.', icon: '🤝' },
  { id: 'intimidate', label: 'Intimidate', urdu: 'دھمکی', hint: 'Pressure rivals; raises heat.', icon: '⚡' },
  { id: 'defuse', label: 'Defuse', urdu: 'صلح', hint: 'Calm a tense street dispute.', icon: '☮' }
];

function socialAct(action) {
  const px = (mode === 'car' && pc) ? pc.x : (typeof foot !== 'undefined' ? foot.x : 0);
  const pz = (mode === 'car' && pc) ? pc.z : (typeof foot !== 'undefined' ? foot.z : 0);
  if (action === 'greet') {
    crowdReaction(px, pz, 'haggle', 10);
    if (typeof toast === 'function') toast('ASSALAM-U-ALAIKUM');
    return true;
  }
  if (action === 'bargain') {
    crowdReaction(px, pz, 'bargain', 12);
    if (typeof toast === 'function') toast('BARGAINING AT KHOKHA');
    return true;
  }
  if (action === 'intimidate') {
    crowdReaction(px, pz, 'flee', 24);
    if (typeof addWanted === 'function') addWanted(0.5);
    if (typeof toast === 'function') toast('RIVALS INTIMIDATED');
    return true;
  }
  if (action === 'defuse') {
    crowdReaction(px, pz, 'defuse', 28);
    if (typeof addWanted === 'function') addWanted(0); // no escalation; wanted cools in updateWanted
    if (typeof toast === 'function') toast('DISPUTE DEFUSED');
    return true;
  }
  return false;
}

/* ---------- rendering helpers ---------- */
function renderWeaponWheel(opts) {
  opts = opts || {};
  const sel = weaponState.selected;
  const ids = ownedWeapons();
  const n = Math.max(ids.length, 1);
  const cx = 170, cy = 170, r = 128;
  const items = ids.map((id, i) => {
    const w = weapon(id); if (!w) return '';
    const ammo = weaponAmmo(id);
    const ammoText = w.kind === 'melee' ? '∞' :
      w.kind === 'throwable' ? String(ammo.loaded || 0) :
      (ammo.loaded + ' / ' + ammo.reserve);
    const on = id === sel ? ' on' : '';
    const a = (-Math.PI/2) + (i * (Math.PI*2/n));
    const x = Math.round(cx + Math.cos(a) * r - 62);
    const y = Math.round(cy + Math.sin(a) * r - 34);
    return '<button type="button" class="wpn radial' + on + '" data-act="wpnSelect" data-id="' + id + '" style="left:'+x+'px;top:'+y+'px">' +
      '<b>' + w.name + '</b><em>' + ammoText + '</em><span>' + w.kind + '</span></button>';
  }).join('');
  const cw = weapon(sel);
  const ca = cw ? weaponAmmo(sel) : {loaded:0,reserve:0};
  const cammo = cw ? (cw.kind==='melee'?'∞':(cw.kind==='throwable'?String(ca.loaded||0):(ca.loaded+' / '+ca.reserve))) : '--';
  return '<div class="wpn-wheel radial-wheel">' +
    '<div class="wpn-ring">' + items +
      '<div class="wpn-center"><div class="wpn-center-name">'+(cw?cw.name:'NO WEAPON')+'</div><div class="wpn-center-ammo">'+cammo+'</div><div class="wpn-center-sub">'+(cw?(cw.kind.toUpperCase()+' • '+(cw.caliber||'')):'')+'</div></div>' +
    '</div>' +
    '<div class="wpn-hint">[Q / CLICK] HIGHLIGHT WEAPON • [RELEASE Q] EQUIP • [R] RELOAD</div>' +
  '</div>';
}

function renderSocialWheel() {
  return '<div class="social-wheel">' +
    SOCIAL_ACTIONS.map((a) =>
      '<button type="button" class="social" data-act="social" data-id="' + a.id + '">' +
      '<b>' + a.icon + ' ' + a.label + '</b><span>' + a.hint + '</span></button>'
    ).join('') + '</div>';
}
