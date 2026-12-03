// =====================================================================
// ACTORS: humanoides, peatones, enemigos, vehiculos, botin y cofres
// =====================================================================
import { THREE, scene, M, TEX, std, boxGeo, clamp, damp, MR, mpick, wrapA, S, G, N, P, RW, roadLine, LIM, ISLAND, PH, GRAV,
  enemies, cars, peds, chests, loots, rockets, pieces, collideCircle, groundAt, raycastWorld, hasLOS } from './core.js';
import { emit, smoke, tracer, muzzleFlash, sfx, fireball } from './fx.js';
import { blocks, warZones, parkedSpots } from './world.js';
import { makeGunModel } from './weapons.js';
const _v1 = new THREE.Vector3(), _v2 = new THREE.Vector3(), _v3 = new THREE.Vector3();

// ---------- humanoides (ver humans.js)
import { makeHumanoid, setGunShape, animHuman, poseHuman, setHumanShadow, freeHuman, makePedModel, makeDog, animDog } from './humans.js';
export { makeHumanoid, setGunShape, animHuman };

// ---------- peatones
const INS = 2.3;
function corner(b, k) { return [k === 0 || k === 3 ? b.x0 + INS : b.x1 - INS, k < 2 ? b.z0 + INS : b.z1 - INS]; }
const blockAt = (i, j) => (i < 0 || j < 0 || i >= N || j >= N) ? null : blocks[i * N + j];
function spawnPed(focus) {
  for (let t = 0; t < 14; t++) { const a = Math.random() * Math.PI * 2, r = MR(55, 175); const i = Math.floor((focus.x + Math.cos(a) * r + N * P / 2) / P), j = Math.floor((focus.z + Math.sin(a) * r + N * P / 2) / P); const b = blockAt(i, j); if (!b) continue;
    const k = Math.floor(Math.random() * 4), k2 = (k + 1) % 4; const [ax, az] = corner(b, k), [bx, bz] = corner(b, k2); const f = Math.random();
    const m = makePedModel(b.zone); scene.add(m.g); const p = { m, pos: new THREE.Vector3(lerp(ax, bx, f), 0.25, lerp(az, bz, f)), vy: 0, b, target: k2, dir: 1, spd: m.spd, panic: 0, dead: false, deadT: 0, phase: Math.random() * 6, yaw: 0, hp: 40, idle: 0, talk: false, dog: null };
    if (m.dog) { p.dog = makeDog(); p.dog.pos = p.pos.clone(); p.dog.yaw = 0; scene.add(p.dog.g); }
    peds.push(p); return p; }
}
function removePed(i) { const p = peds[i]; freeHuman(p.m); if (p.dog) freeHuman(p.dog); peds.splice(i, 1); }
const lerp = (a, b, t) => a + (b - a) * t;
function nextCorner(p) {
  const k = p.target; const b = p.b; const i = b.i, j = b.j;
  if (!p.panic && Math.random() < 0.3) { // cruzar la calle por el paso de cebra
    const opts = []; const sx = (k === 1 || k === 2) ? 1 : -1, sz = (k >= 2) ? 1 : -1;
    const nx = blockAt(i + sx, j); if (nx) opts.push([nx, sx > 0 ? (k === 1 ? 0 : 3) : (k === 0 ? 1 : 2)]);
    const nz = blockAt(i, j + sz); if (nz) opts.push([nz, sz > 0 ? (k === 3 ? 0 : 1) : (k === 0 ? 3 : 2)]);
    if (opts.length) { const [nb, nk] = mpick(opts); p.b = nb; p.target = nk; return; }
  }
  p.target = (k + p.dir + 4) % 4;
}
export function panicPeds(pos, r) {
  for (const p of peds) { if (p.dead) continue; if (p.pos.distanceTo(pos) >= r) continue;
    if (!p.panic) { if (Math.random() < 0.3) sfx('scream', G.player.pos.distanceTo(p.pos));
      const prev = (p.target - p.dir + 4) % 4; const [ax, az] = corner(p.b, prev), [bx, bz] = corner(p.b, p.target);
      if (Math.hypot(bx - pos.x, bz - pos.z) < Math.hypot(ax - pos.x, az - pos.z)) { p.dir = -p.dir; p.target = prev; } }
    p.panic = MR(8, 14); p.idle = 0; if (!p.cower && p.pos.distanceTo(pos) < r * 0.45 && Math.random() < 0.35) p.cower = MR(2.5, 5); }
}
export function damagePed(p, d, head, point, fling = 1) { if (p.dead) return; p.hp -= d * (head ? 2 : 1); G.dmgNum(point, d * (head ? 2 : 1), head); G.blood(point, null, head ? 1.6 : 1, p.pos.y); if (p.hp <= 0) { p.dead = true; p.deadT = 0; p.fall = fling; setTimeout(() => G.bloodPool(p.pos, MR(1.3, 2)), 500); S.civKills++; S.heat += 0.7; G.toast('Civil herido — sube la amenaza', '#ff8a3a'); G.checkStars(); } panicPeds(p.pos, 30); }
export function updPeds(dt, focus, maxPeds) {
  let alive = 0; const raining = S.rain > 0.3;
  for (let i = peds.length - 1; i >= 0; i--) { const p = peds[i]; const g = p.m.g, m = p.m;
    if (p.dead) { p.deadT += dt; const k = Math.min(p.deadT * 3.5, 1); g.rotation.x = k * Math.PI / 2 * p.fall; g.position.y = p.pos.y + k * 0.15; if (k < 1) poseHuman(m, { dead: k }, S.time); if (p.dog) { p.dog.g.rotation.y += dt * 4; } if (p.deadT > 12) removePed(i); continue; }
    const df = Math.hypot(p.pos.x - focus.x, p.pos.z - focus.z); if (df > 210) { removePed(i); continue; } alive++;
    const vis = df < 190; g.visible = vis; if (p.dog) p.dog.g.visible = vis;
    p.panic = Math.max(0, p.panic - dt); const spd = p.panic > 0 ? (m.kind === 'elder' ? 2.6 : 5.2) : p.spd * (raining && !m.umbrella ? 1.35 : 1);
    const [tx, tz] = corner(p.b, p.target); const dx = tx - p.pos.x, dz = tz - p.pos.z, d = Math.hypot(dx, dz);
    let moving = true;
    if (p.cower > 0) { p.cower -= dt; moving = false; }
    else if (p.idle > 0 && !p.panic) { p.idle -= dt; moving = false; }
    else if (d < 0.6) { nextCorner(p); if (Math.random() < (m.kind === 'jogger' ? 0.02 : 0.14) && !p.panic) { p.idle = MR(2, 7); p.talk = !!m.phone && Math.random() < 0.6; p.chat = !p.talk && Math.random() < 0.5; } }
    else { p.pos.x += dx / d * spd * dt; p.pos.z += dz / d * spd * dt; p.yaw = p.yaw + wrapA(Math.atan2(-dx, -dz) - p.yaw) * Math.min(1, dt * 8); }
    const pl = G.player; if (!pl.inCar && !pl.dead) { const ox = p.pos.x - pl.pos.x, oz = p.pos.z - pl.pos.z, od = Math.hypot(ox, oz); if (od < 0.8 && od > 0.01) { p.pos.x += ox / od * (0.8 - od); p.pos.z += oz / od * (0.8 - od); } }
    p.pos.y = groundAt(p.pos.x, p.pos.z, p.pos.y + 0.3, 0.2);
    if (!vis) continue; setHumanShadow(m, df < (G.shadowR || 60));
    p.phase += dt * (moving ? spd : 0) * (spd > 2.5 ? 1.9 : 2.6); g.position.copy(p.pos); g.rotation.y = p.yaw;
    animHuman(m, p.phase, moving ? (spd > 2.5 ? 1.6 : Math.min(1, spd / 1.6)) : 0, false, dt);
    if (!moving) { m.lArm.rotation.x = 0.05; m.rArm.rotation.x = Math.sin(S.time * 2 + p.phase) * 0.12 + 0.1; m.lElb.rotation.x = 0.25; m.rElb.rotation.x = 0.3; }
    poseHuman(m, { emote: p.cower > 0 ? 'cower' : (!moving && p.chat ? 'talk' : null), look: !moving && !p.cower ? Math.sin(S.time * 0.6 + p.phase * 3) * 0.7 : 0 }, S.time);
    // telefono / paraguas
    const useUmb = m.umbrella && raining && !p.panic; if (m.umbrella) m.umbrella.visible = useUmb;
    if (useUmb) { m.rArm.rotation.x = 0.5; m.rArm.rotation.z = 0.12; m.rElb.rotation.x = 1.15; }
    if (m.phone) { const on = p.talk && !moving && !useUmb; m.phone.visible = on; if (on) { m.rArm.rotation.x = 0.2; m.rArm.rotation.z = 0.38; m.rElb.rotation.x = 2.5; } }
    // perro siguiendo al dueno
    if (p.dog) { const dg = p.dog, ry = p.yaw; const ttx = p.pos.x + Math.cos(ry) * 0.75 + Math.sin(ry) * 0.7, ttz = p.pos.z - Math.sin(ry) * 0.75 + Math.cos(ry) * 0.7;
      const ddx = ttx - dg.pos.x, ddz = ttz - dg.pos.z, dd = Math.hypot(ddx, ddz); const dmov = dd > 0.15;
      if (dmov) { const ds = Math.min(dd * 4, spd * 1.3 + 1); dg.pos.x += ddx / dd * ds * dt; dg.pos.z += ddz / dd * ds * dt; dg.yaw += wrapA(Math.atan2(-ddx, -ddz) - dg.yaw) * Math.min(1, dt * 8); }
      dg.pos.y = p.pos.y; dg.g.position.copy(dg.pos); dg.g.rotation.y = dg.yaw; animDog(dg, dmov, dt, S.time); }
  }
  if (alive < maxPeds && Math.random() < 0.6) spawnPed(focus);
}

// ---------- vehiculos (modelos y tipos en vehicles.js)
import { CAR_TYPES, TRAFFIC, PARKED, CARCOLS, makeCarMesh, burnCar } from './vehicles.js';
export { CAR_TYPES };
G.makeCarMesh = makeCarMesh;
const nodePos = (i, j) => [roadLine(i), roadLine(j)];
function nbrs(i, j) { const r = []; if (i > 0) r.push([i - 1, j]); if (i < N) r.push([i + 1, j]); if (j > 0) r.push([i, j - 1]); if (j < N) r.push([i, j + 1]); return r; }
function aiNext(c) { const [i, j] = c.node; let o = nbrs(i, j).filter(n => !(c.prev && n[0] === c.prev[0] && n[1] === c.prev[1])); if (!o.length) o = nbrs(i, j); const n = mpick(o);
  const [ax, az] = nodePos(i, j), [bx, bz] = nodePos(n[0], n[1]); const dx = Math.sign(bx - ax), dz = Math.sign(bz - az); c.target.set(bx - dz * 3.6, 0, bz + dx * 3.6); c.prev = c.node; c.node = n; return [dx, dz]; }
export function spawnCar(type, x, z, h, ai) { const m = makeCarMesh(type, mpick(CARCOLS)); scene.add(m.g); const T = CAR_TYPES[type];
  const c = { m, T, type, pos: new THREE.Vector3(x, 0, z), h, speed: 0, steer: 0, hp: T.hp, ai, wreck: false, wreckT: 0, node: null, prev: null, target: new THREE.Vector3(), smokeT: 0, hornT: 0, spot: null }; cars.push(c); return c; }
function spawnAICar(focus, minD, maxD) {
  for (let tries = 0; tries < 30; tries++) { const i = Math.floor(Math.random() * (N + 1)), j = Math.floor(Math.random() * (N + 1)); const [x, z] = nodePos(i, j); const d = Math.hypot(x - focus.x, z - focus.z); if (d < minD || d > maxD) continue;
    const c = spawnCar(mpick(TRAFFIC), x, z, 0, true); c.node = [i, j]; const [dx, dz] = aiNext(c); c.pos.set(x - dz * 3.6, 0, z + dx * 3.6); c.h = Math.atan2(-dx, -dz); c.speed = 8; return c; }
}
export function removeCar(c) { const i = cars.indexOf(c); if (i >= 0) cars.splice(i, 1); scene.remove(c.m.g); if (c.spot) c.spot.car = null; }
function circles(c) { const fx = -Math.sin(c.h), fz = -Math.cos(c.h), k = c.T.L / 2 - 1.05; return [[c.pos.x + fx * k, c.pos.z + fz * k], [c.pos.x - fx * k, c.pos.z - fz * k]]; }
function carCollide(c) {
  let hit = false; const fx = -Math.sin(c.h), fz = -Math.cos(c.h), k = c.T.L / 2 - 1.05, r = c.T.W / 2 + 0.12;
  for (const s of [k, -k]) { const p = { x: c.pos.x + fx * s, z: c.pos.z + fz * s }; const ox = p.x, oz = p.z; if (collideCircle(p, c.pos.y, 1.5, r)) { c.pos.x += p.x - ox; c.pos.z += p.z - oz; hit = true; } }
  const ca = circles(c), rr = r;
  for (const o of cars) { if (o === c || Math.abs(o.pos.x - c.pos.x) > 8 || Math.abs(o.pos.z - c.pos.z) > 8) continue; const cb = circles(o), ro = o.T.W / 2 + 0.12;
    for (const [ax, az] of ca) for (const [bx, bz] of cb) { const dx = ax - bx, dz = az - bz, d = Math.hypot(dx, dz), min = rr + ro; if (d < min && d > 0.001) { const push = (min - d) / 2; c.pos.x += dx / d * push; c.pos.z += dz / d * push; o.pos.x -= dx / d * push; o.pos.z -= dz / d * push; hit = true;
      if (c === G.player.inCar && Math.abs(c.speed) > 8) { damageCar(o, Math.abs(c.speed) * 1.2); o.speed = c.speed * 0.5; } } } }
  const L = Math.max(Math.abs(c.pos.x), Math.abs(c.pos.z)); if (L > ISLAND - 3) { const s = (ISLAND - 3) / L; if (!onPier(c.pos.x, c.pos.z)) { c.pos.x = clamp(c.pos.x, -(ISLAND - 3), ISLAND - 3); c.pos.z = clamp(c.pos.z, -(ISLAND - 3), ISLAND - 3); hit = true; } }
  return hit;
}
export function onPier(x, z) { for (const p of G.piers) if (x > p.x0 && x < p.x1 && z > p.z0 && z < p.z1) return true; return false; }
export function damageCar(c, d) { if (c.wreck) return; c.hp -= d; if (c === G.player.inCar) G.damagePlayer(d * 0.15, null);
  if (c.hp <= 0) { c.wreck = true; c.ai = false; c.speed = 0; burnCar(c.m);
    if (c === G.player.inCar) G.exitCar(true); explode(c.pos.clone().setY(c.pos.y + 1), 8, 120); } }
const carLight = new THREE.SpotLight(0xfff0dd, 0, 70, 0.55, 0.5, 1.4); scene.add(carLight, carLight.target);
export function updCars(dt, focus, keys, aiTarget) {
  const pl = G.player; let aiCount = 0;
  for (let ci = cars.length - 1; ci >= 0; ci--) { const c = cars[ci]; const df = Math.hypot(c.pos.x - focus.x, c.pos.z - focus.z);
    c.m.g.visible = df < 360;
    if (c.wreck) { c.wreckT += dt; c.smokeT -= dt; if (c.smokeT <= 0 && c.wreckT < 25 && df < 200) { c.smokeT = 0.25; smoke(_v1.copy(c.pos).setY(c.pos.y + 1.6), 1.6, 2.5, 0x2a2a2a, 2.5); if (c.wreckT < 6) emit(_v1, 4, 4, 1.5, 0.3, 1.5, 0.6, -0.3); }
      if (c.wreckT > 45 && df > 60) removeCar(c); continue; }
    if (c !== pl.inCar && df > 320) { removeCar(c); continue; }
    if (c.ai) aiCount++;
    const fx = -Math.sin(c.h), fz = -Math.cos(c.h); const T = c.T;
    if (c === pl.inCar) {
      const th = (keys.forward ? 1 : 0) - (keys.back ? 1 : 0);
      if (th > 0) c.speed += (c.speed < 0 ? 30 : T.acc) * dt; else if (th < 0) c.speed -= (c.speed > 0 ? 28 : 10) * dt; else c.speed -= c.speed * 0.7 * dt;
      if (keys.jump) c.speed -= c.speed * 2.6 * dt;
      c.speed = clamp(c.speed, -12, T.max * (S.wet > 0.4 ? 0.92 : 1));
      c.steer = damp(c.steer, (keys.left ? 1 : 0) - (keys.right ? 1 : 0), 8, dt);
      const sf = clamp(c.speed / 7, -1, 1) * (1 - Math.min(Math.abs(c.speed) / 90, 0.45)); c.h += c.steer * 1.9 * sf * dt * (keys.jump ? 1.6 : 1);
      if (keys.horn) { c.hornT -= dt; if (c.hornT <= 0) { c.hornT = 0.4; sfx('horn'); panicPeds(c.pos, 12); } }
      if (Math.abs(c.speed) > 5) { for (const e of enemies) { if (!e.dead && e.pos.distanceTo(c.pos) < T.L / 2 + 0.3) damageEnemy(e, 250, false, _v1.copy(e.pos).setY(e.pos.y + 1.2), c.speed > 0 ? 1 : -1); }
        for (const p of peds) { if (!p.dead && p.pos.distanceTo(c.pos) < T.L / 2 + 0.2) damagePed(p, 200, false, _v1.copy(p.pos).setY(p.pos.y + 1.2), c.speed > 0 ? 1 : -1); } }
    } else if (c.ai) {
      const tx = c.target.x - c.pos.x, tz = c.target.z - c.pos.z; if (Math.hypot(tx, tz) < 5) aiNext(c);
      const diff = wrapA(Math.atan2(-tx, -tz) - c.h); c.h += clamp(diff, -1.6 * dt, 1.6 * dt);
      let ts = Math.abs(diff) > 0.35 ? 6 : (c.type === 'sport' ? 16 : 13);
      const rx = Math.cos(c.h), rz = -Math.sin(c.h); const look = T.L / 2 + 8;
      const chk = (px, pz) => { const dx = px - c.pos.x, dz = pz - c.pos.z, al = dx * fx + dz * fz, lat = Math.abs(dx * rx + dz * rz); return al > 0 && al < look && lat < 2.4; };
      let blocked = false;
      if (!pl.inCar && !pl.dead && chk(pl.pos.x, pl.pos.z)) { blocked = true; if (Math.random() < dt * 0.5) sfx('horn', df); }
      if (!blocked) for (const o of cars) if (o !== c && Math.abs(o.pos.x - c.pos.x) < 14 && Math.abs(o.pos.z - c.pos.z) < 14 && chk(o.pos.x, o.pos.z)) { blocked = true; break; }
      if (!blocked) for (const p of peds) if (!p.dead && Math.abs(p.pos.x - c.pos.x) < 12 && Math.abs(p.pos.z - c.pos.z) < 12 && chk(p.pos.x, p.pos.z)) { blocked = true; break; }
      if (!blocked) for (const e of enemies) if (!e.dead && Math.abs(e.pos.x - c.pos.x) < 12 && Math.abs(e.pos.z - c.pos.z) < 12 && chk(e.pos.x, e.pos.z)) { blocked = true; break; }
      if (blocked) ts = 0;
      c.speed = damp(c.speed, ts, ts < c.speed ? 4 : 1.5, dt);
    } else c.speed = damp(c.speed, 0, 1.5, dt);
    c.pos.x += fx * c.speed * dt; c.pos.z += fz * c.speed * dt;
    const hit = carCollide(c);
    if (hit && c === pl.inCar) { if (Math.abs(c.speed) > 10) { damageCar(c, Math.abs(c.speed) * 0.8); sfx('crash'); S.shake = Math.max(S.shake, 0.5); emit(_v1.copy(c.pos).addScaledVector({ x: fx, y: 0, z: fz }, T.L / 2).setY(1), 15, 3, 2.2, 1, 5, 0.5); } c.speed *= -0.25; }
    else if (hit && c.ai) c.speed *= 0.5;
    c.pos.y = damp(c.pos.y, Math.max(0, groundAt(c.pos.x, c.pos.z, c.pos.y, 0.6)), 12, dt);
    if (c.m.g.visible) { c.m.g.position.copy(c.pos); c.m.g.rotation.y = c.h;
      const acc = (c.speed - (c.ps ?? c.speed)) / Math.max(dt, 0.001); c.ps = c.speed; const ch = c.m.chassis;
      ch.rotation.x = damp(ch.rotation.x, clamp(acc * 0.0035, -0.06, 0.06), 6, dt); ch.rotation.z = damp(ch.rotation.z, clamp(-c.steer * c.speed * 0.0022, -0.07, 0.07), 6, dt);
      if (c.m.beam) c.m.beam.visible = G.carBeams && S.night > 0.35 && df < 160 && !c.wreck; for (let k = 0; k < c.m.spins.length; k++) { c.m.spins[k].rotation.x -= c.speed * dt / T.wr; if (k < 2) c.m.wheels[k].rotation.y = c.steer * 0.5; } }
    if (c.hp < T.hp * 0.35) { c.smokeT -= dt; if (c.smokeT <= 0) { c.smokeT = 0.2; smoke(_v1.copy(c.pos).addScaledVector({ x: fx, y: 0, z: fz }, T.L / 2 - 0.8).setY(c.pos.y + T.bodyTop + 0.3), 0.9, 1.8, 0x555555, 2); } }
    if (c !== pl.inCar && !pl.inCar && !pl.dead && Math.abs(c.speed) > 6 && c.pos.distanceTo(pl.pos) < T.L / 2) { G.damagePlayer(Math.abs(c.speed) * 2, c.pos); c.speed *= 0.3; }
  }
  if (aiCount < aiTarget) spawnAICar(focus, 110, 260);
  // coches aparcados (streaming)
  for (const s of parkedSpots) { const d = Math.hypot(s[0] - focus.x, s[1] - focus.z); if (!s.car && d < 200 && d > 60) { const c = spawnCar(s[3] || mpick(PARKED), s[0], s[1], s[2], false); c.spot = s; s.car = c; } }
  const pc = pl.inCar; if (pc) { const fx = -Math.sin(pc.h), fz = -Math.cos(pc.h); carLight.position.set(pc.pos.x + fx * 2.3, pc.pos.y + 0.9, pc.pos.z + fz * 2.3); carLight.target.position.set(pc.pos.x + fx * 25, 0, pc.pos.z + fz * 25); }
  carLight.intensity = pc ? S.night * 900 : 0;
}

// ---------- enemigos (mercenarios)
const EM = { merc: { skin: std({ color: 0x2a2a2a, roughness: 0.9 }), shirt: std({ color: 0x5a6248, roughness: 0.9 }), pants: std({ color: 0x4d5140, roughness: 0.9 }), boots: std({ color: 0x1d1b18 }), vest: std({ color: 0x3b3f33, roughness: 0.85 }), helmet: std({ color: 0x3f4535, roughness: 0.7 }), goggles: std({ color: 0x111111, metalness: 0.8, roughness: 0.2 }) },
  elite: { skin: std({ color: 0x111111 }), shirt: std({ color: 0x1d1f23, roughness: 0.8 }), pants: std({ color: 0x1a1b1e }), boots: std({ color: 0x0a0a0a }), vest: std({ color: 0x2a2d33, metalness: 0.3, roughness: 0.6 }), helmet: std({ color: 0x15171a, metalness: 0.4, roughness: 0.5 }), goggles: std({ color: 0xff2020, emissive: 0xff1010, emissiveIntensity: 3 }) } };
const POLICE = { skin: std({ color: 0xd8a47c }), shirt: std({ color: 0x1c2a44 }), pants: std({ color: 0x141c2c }), boots: std({ color: 0x0a0a0a }), vest: std({ color: 0x23262b }), cap: std({ color: 0x141c2c }), hair: std({ color: 0x2a1a10 }) };
const SWAT = { skin: std({ color: 0x1a1a1a }), shirt: std({ color: 0x16181c }), pants: std({ color: 0x16181c }), boots: std({ color: 0x0a0a0a }), vest: std({ color: 0x2b2e33 }), helmet: std({ color: 0x111214 }), goggles: std({ color: 0x050505, metalness: 0.9, roughness: 0.15 }) };
const SICARIO = { skin: std({ color: 0xc48a62 }), shirt: std({ color: 0x0e0e10 }), pants: std({ color: 0x0e0e10 }), boots: std({ color: 0x050505 }), tie: std({ color: 0x8a1010 }), hair: std({ color: 0x120c08 }), glasses: true };
export function spawnEnemy(x, z, home, alert = false, zone = null) {
  const kind = zone && zone.kind === 'cobradores' ? 'sicario' : !zone || zone.kind === 'police' ? (S.stars >= 4 ? 'swat' : 'police') : (S.stars >= 3 && Math.random() < 0.5 ? 'elite' : 'merc');
  const elite = kind === 'elite' || kind === 'swat' || kind === 'sicario';
  const look = { police: POLICE, swat: SWAT, sicario: SICARIO, elite: EM.elite, merc: EM.merc }[kind];
  const m = makeHumanoid(look); m.gb.visible = m.ga.visible = false; m.gun.add(makeGunModel(kind === 'police' ? 'pistol' : kind === 'swat' || kind === 'sicario' ? 'smg' : elite ? 'smg' : 'rifle', kind === 'police' ? '#2a3a5a' : elite ? '#b04cff' : '#6b7350')); scene.add(m.g);
  const e = { m, kind, pos: new THREE.Vector3(x, 0, z), vy: 0, hp: elite ? 160 : 100, elite, state: alert ? 'combat' : 'patrol', home: home || { x, z }, wp: null, fireCd: MR(0.5, 1.5), burst: 0, losT: 0, los: false, zone,
    stuck: 0, detour: 0, dx: 0, dz: 0, strafe: 1, strafeT: 0, dead: false, deadT: 0, yaw: Math.random() * 6, alertT: alert ? 10 : 0, phase: Math.random() * 6 };
  e.pos.y = groundAt(x, z, 1, 0.3); enemies.push(e); return e;
}
function randomRoadPoint(focus, minD, maxD) { for (let k = 0; k < 40; k++) { const along = MR(-LIM + 4, LIM - 4), line = roadLine(Math.floor(Math.random() * (N + 1))) + MR(-5, 5); const [x, z] = Math.random() < 0.5 ? [line, along] : [along, line];
  const d = Math.hypot(x - focus.x, z - focus.z); if (d >= minD && d <= maxD) return [x, z]; } return null; }
export function damageEnemy(e, d, head, point, fling = 0) {
  if (e.dead) return; e.hp -= d; e.flinch = 1; G.dmgNum(point, d, head); e.state = 'combat'; e.alertT = 12; G.blood(point, null, head ? 1.6 : 1, e.pos.y);
  if (e.hp <= 0) { setTimeout(() => G.bloodPool(e.pos, MR(1.3, 2)), 500); if (e.zone && e.zone.onKill) e.zone.onKill(e); e.dead = true; e.deadT = 0; e.fall = fling || 1; S.kills++; S.heat += e.kind === 'police' || e.kind === 'swat' ? 2.5 : 1; G.player.cash += Math.floor(MR(40, 120) * (e.elite ? 2 : 1)); sfx('kill'); G.hitMarker(head, true); G.toast(head ? '💀 Disparo a la cabeza' : ({ police: 'Policía abatido', swat: 'Agente SWAT abatido', sicario: 'Sicario de Vargas eliminado', elite: 'Mercenario de élite eliminado', merc: 'Mercenario eliminado' }[e.kind] || 'Enemigo eliminado'), '#ff5050'); dropLoot(e.pos); G.checkStars(); }
  else { sfx(head ? 'head' : 'hit'); G.hitMarker(head, false); }
}
function enemyShoot(e, dist) {
  const pl = G.player; const g = e.m.g; g.updateMatrixWorld(); const muzzle = _v1.set(0.1, 1.36, -1.3).applyMatrix4(g.matrixWorld).clone();
  const tgt = pl.inCar ? _v2.copy(pl.inCar.pos).setY(pl.inCar.pos.y + 1) : _v2.copy(pl.pos).setY(pl.pos.y + 1.2);
  const moving = pl.inCar ? Math.abs(pl.inCar.speed) > 5 : pl.moving;
  const miss = (0.35 + dist * 0.03) * (moving ? 1.5 : 1) / (1 + S.stars * 0.12) * (e.elite ? 0.7 : 1) * (1 + S.rain * 0.3);
  tgt.add(_v3.randomDirection().multiplyScalar(miss * Math.random()));
  const dir = tgt.clone().sub(muzzle).normalize(); const h = raycastWorld(muzzle, dir, 220, { player: true, cars: true, peds: true });
  tracer(muzzle, h.point); muzzleFlash(muzzle, 0.5); sfx('rifle', dist); e.kick = 1;
  if (h.type === 'player') G.damagePlayer(MR(6, 10) * (1 + S.stars * 0.1) * (e.elite ? 1.3 : 1), e.pos);
  else if (h.type === 'piece') { G.damagePiece(h.ref, 12); emit(h.point, 6, 0.6, 0.4, 0.2, 3, 0.5); }
  else if (h.type === 'car') damageCar(h.ref, 10);
  else if (h.type === 'ped') damagePed(h.ref, 25, false, h.point.clone());
  else if (h.type) emit(h.point, 5, 2, 1.6, 0.8, 3, 0.35);
  panicPeds(e.pos, 35);
}
function moveEnt(ent, mx, mz, spd, dt) {
  const p = { x: ent.pos.x + mx * spd * dt, z: ent.pos.z + mz * spd * dt }; collideCircle(p, ent.pos.y, PH, 0.38); p.x = clamp(p.x, -ISLAND, ISLAND); p.z = clamp(p.z, -ISLAND, ISLAND);
  const moved = Math.hypot(p.x - ent.pos.x, p.z - ent.pos.z); ent.pos.x = p.x; ent.pos.z = p.z; const g = groundAt(p.x, p.z, ent.pos.y, 0.25);
  if (g < ent.pos.y - 0.05) { ent.vy += GRAV * dt; ent.pos.y = Math.max(g, ent.pos.y + ent.vy * dt); if (ent.pos.y === g) ent.vy = 0; } else { ent.pos.y = g; ent.vy = 0; } return moved;
}
export function updEnemies(dt) {
  const pl = G.player, tp = pl.pos;
  for (let i = enemies.length - 1; i >= 0; i--) { const e = enemies[i]; const g = e.m.g;
    if (e.dead) { e.deadT += dt; const k = Math.min(e.deadT * 3.5, 1); g.rotation.x = k * Math.PI / 2 * e.fall; g.position.y = e.pos.y + k * 0.15; if (k < 1) poseHuman(e.m, { dead: k }, S.time); if (e.deadT > 9) { freeHuman(e.m); enemies.splice(i, 1); } continue; }
    const dx = tp.x - e.pos.x, dz = tp.z - e.pos.z, dist = Math.hypot(dx, dz);
    if (dist > 320 && e.state === 'patrol') { freeHuman(e.m); enemies.splice(i, 1); continue; }
    g.visible = dist < 300;
    e.losT -= dt; if (e.losT <= 0) { e.losT = MR(0.25, 0.45); e.los = !pl.dead && dist < 150 * (1 - S.rain * 0.3) && hasLOS(_v1.copy(e.pos).setY(e.pos.y + 1.6), _v2.copy(tp).setY(tp.y + 1.3)); }
    e.alertT -= dt; let mx = 0, mz = 0, spd = 0, aim = false;
    if (e.state === 'patrol') {
      if (!pl.dead && ((e.los && dist < 75) || e.alertT > 0)) { e.state = 'combat'; e.alertT = 10; }
      if (!e.wp || Math.hypot(e.wp.x - e.pos.x, e.wp.z - e.pos.z) < 1.5 || Math.random() < dt * 0.1) e.wp = { x: e.home.x + MR(-16, 16), z: e.home.z + MR(-16, 16) };
      const wx = e.wp.x - e.pos.x, wz = e.wp.z - e.pos.z, wl = Math.hypot(wx, wz) || 1; mx = wx / wl; mz = wz / wl; spd = 2; e.yaw = damp(e.yaw, e.yaw + wrapA(Math.atan2(-mx, -mz) - e.yaw), 5, dt);
    } else {
      aim = true;
      if (pl.dead || (dist > 160 && !e.los)) { e.state = 'patrol'; e.home = { x: e.pos.x, z: e.pos.z }; }
      const nx = dx / (dist || 1), nz = dz / (dist || 1);
      if (!e.los || dist > 38) { mx = nx; mz = nz; spd = 4.3; } else if (dist < 11) { mx = -nx; mz = -nz; spd = 3; }
      else { e.strafeT -= dt; if (e.strafeT <= 0) { e.strafeT = MR(1.2, 3); e.strafe = Math.random() < 0.5 ? -1 : 1; if (Math.random() < 0.3) e.strafe = 0; } mx = -nz * e.strafe; mz = nx * e.strafe; spd = 2.6; }
      if (e.detour > 0) { e.detour -= dt; mx = e.dx; mz = e.dz; spd = 4; }
      e.yaw = e.yaw + wrapA(Math.atan2(-dx, -dz) - e.yaw) * Math.min(1, dt * 8);
      if (e.los && dist < 120 && !pl.dead) { e.fireCd -= dt; if (e.fireCd <= 0) { enemyShoot(e, dist); e.burst++; if (e.burst >= 3) { e.burst = 0; e.fireCd = MR(0.9, 1.9) / (1 + S.stars * 0.15); } else e.fireCd = 0.14; } }
      S.lastCombat = S.time;
    }
    if (spd > 0) { const moved = moveEnt(e, mx, mz, spd, dt); if (moved < spd * dt * 0.3) { e.stuck += dt; if (e.stuck > 0.6) { e.stuck = 0; e.detour = MR(0.8, 1.6); const s = Math.random() < 0.5 ? 1 : -1; e.dx = -mz * s; e.dz = mx * s; } } else e.stuck = Math.max(0, e.stuck - dt); }
    else moveEnt(e, 0, 0, 0, dt);
    for (const o of enemies) { if (o === e || o.dead) continue; const ox = e.pos.x - o.pos.x, oz = e.pos.z - o.pos.z, od = Math.hypot(ox, oz); if (od < 0.9 && od > 0.001) { e.pos.x += ox / od * (0.9 - od) * 0.5; e.pos.z += oz / od * (0.9 - od) * 0.5; } }
    e.phase += dt * spd * 2.6; g.position.copy(e.pos); g.rotation.y = e.yaw; animHuman(e.m, e.phase, spd > 0 ? (spd > 4 ? 1.4 : 1) : 0, aim, dt); e.flinch = Math.max(0, (e.flinch || 0) - dt * 4); e.kick = Math.max(0, (e.kick || 0) - dt * 8);
    setHumanShadow(e.m, dist < (G.shadowR || 60)); poseHuman(e.m, { flinch: e.flinch, kick: e.kick, look: 0 }, S.time);
  }
}
let spawnT = 3; const GANG = { kind: 'gang', x: 0, z: 0, active: true, cool: 0 };
export function updSpawner(dt, focus) {
  // zonas de guerra (plazas, patios de contenedores, puerto)
  for (const z of warZones) { const d = Math.hypot(z.x - focus.x, z.z - focus.z); z.cool -= dt;
    if (!z.active && z.cool <= 0 && d < 230) { z.active = true; const n = 3 + Math.floor(Math.random() * 3) + S.stars; for (let k = 0; k < n; k++) spawnEnemy(z.x + MR(-18, 18), z.z + MR(-18, 18), { x: z.x, z: z.z }, false, z); }
    else if (z.active && d > 340) { z.active = false; z.cool = 90; } }
  spawnT -= dt; if (spawnT > 0) return; spawnT = 2.5;
  const roaming = enemies.filter(e => !e.dead && (!e.zone || e.zone === GANG)).length; const target = S.stars > 0 ? 2 + S.stars * 3 : 2;
  if (roaming < target && !G.player.dead) { const p = S.stars > 0 ? randomRoadPoint(focus, 55, 100) : randomRoadPoint(focus, 120, 220); if (p) { const n = S.stars > 0 ? 1 + Math.floor(Math.random() * 2) : 2; for (let k = 0; k < n; k++) spawnEnemy(p[0] + MR(-2, 2), p[1] + MR(-2, 2), null, S.stars > 0, S.stars > 0 ? null : GANG); } }
}
export function alertEnemies(p, r) { for (const e of enemies) { if (!e.dead && e.pos.distanceTo(p) < r) { if (e.state === 'patrol') e.state = 'combat'; e.alertT = 8; } } }

// ---------- explosiones
export function explode(p, radius, dmg) {
  const pl = G.player; const dp = p.distanceTo(pl.pos); sfx('explosion', dp); fireball(p, radius * 0.7);
  for (let k = 0; k < 14; k++) smoke(_v1.copy(p).add(_v3.randomDirection().multiplyScalar(radius * 0.4)), MR(2, 4), MR(2, 4), 0x3a3632, MR(1, 3));
  emit(p, 120, 6, 3, 0.8, 16, 1.2, 0.8); S.shake = Math.max(S.shake, clamp(1.4 - dp / 60, 0, 1.4));
  for (const e of enemies) { if (e.dead) continue; const d = _v1.copy(e.pos).setY(e.pos.y + 0.9).distanceTo(p); if (d < radius) damageEnemy(e, dmg * (1 - d / radius) + 15, false, _v1.setY(e.pos.y + 1.8), 1); }
  for (const e of peds) { if (e.dead) continue; const d = e.pos.distanceTo(p); if (d < radius) damagePed(e, 200, false, _v1.copy(e.pos).setY(e.pos.y + 1.8)); }
  panicPeds(p, 60);
  if (!pl.dead && dp < radius) G.damagePlayer(dmg * 0.6 * (1 - dp / radius), p);
  for (const c of [...cars]) { if (!c.wreck) { const d = c.pos.distanceTo(p); if (d < radius + 1.5) damageCar(c, dmg * 1.6 * (1 - d / (radius + 1.5))); } }
  for (const pc of [...pieces.values()]) { const d = pc.center.distanceTo(p); if (d < radius) G.damagePiece(pc, 350 * (1 - d / radius) + 50); }
}

// ---------- botin y cofres
const lootGeo = new THREE.BoxGeometry(0.5, 0.32, 0.32), gunLootGeo = new THREE.BoxGeometry(0.18, 0.2, 1.0);
const glowMat = c => new THREE.SpriteMaterial({ map: TEX.radial, color: new THREE.Color(c).multiplyScalar(2.5), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
const RING = new THREE.RingGeometry(0.55, 0.75, 32); const ringCache = new Map(); const ringMat = c => { if (!ringCache.has(c)) ringCache.set(c, new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(1.6), transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); return ringCache.get(c); };
export function spawnLoot(kind, x, y, z, id, amount = 0) {
  let col, geo = lootGeo; const W = G.WEAP;
  if (kind === 'weapon') { col = W[id].rar; geo = gunLootGeo; } else if (kind === 'ammo') col = '#8a9a5a'; else if (kind === 'shield') col = '#2f8cff'; else if (kind === 'med') col = '#e8e8e8'; else col = '#3fbf4a';
  const g = new THREE.Group(); let m; if (kind === 'weapon') { m = new THREE.Group(); const gm = makeGunModel(id, col); gm.scale.setScalar(1.7); gm.position.sub(new THREE.Box3().setFromObject(gm).getCenter(new THREE.Vector3())); gm.rotation.z = Math.PI / 2 * 0.15; m.add(gm); const ring = new THREE.Mesh(RING, ringMat(col)); ring.rotation.x = -Math.PI / 2; ring.position.y = -0.55; g.add(ring); }
  else { m = new THREE.Mesh(geo, std({ color: col, emissive: col, emissiveIntensity: 0.5, roughness: 0.4, metalness: 0.3 })); m.castShadow = true; } g.add(m);
  const gl = new THREE.Sprite(glowMat(col)); gl.scale.setScalar(kind === 'weapon' ? 2.2 : 1.4); g.add(gl); g.position.set(x, y + 0.6, z); scene.add(g); loots.push({ kind, id, amount, g, m, x, y, z, age: 0 });
}
export function dropLoot(p) { if (Math.random() < 0.55) spawnLoot('ammo', p.x + MR(-.6, .6), p.y, p.z + MR(-.6, .6)); if (Math.random() < 0.45) spawnLoot('cash', p.x + MR(-.6, .6), p.y, p.z + MR(-.6, .6), null, Math.floor(MR(50, 200)));
  if (Math.random() < 0.12) spawnLoot('med', p.x + MR(-.6, .6), p.y, p.z + MR(-.6, .6)); if (Math.random() < 0.12) spawnLoot('shield', p.x + MR(-.6, .6), p.y, p.z + MR(-.6, .6)); if (Math.random() < 0.14) spawnLoot('weapon', p.x + MR(-.6, .6), p.y, p.z + MR(-.6, .6), G.rollWeapon()); }
export function addChest(x, y, z) {
  const g = new THREE.Group(); const base = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.55, 0.75), M.chest); base.position.y = 0.28; base.castShadow = true; g.add(base);
  const lid = new THREE.Group(); lid.position.set(0, 0.55, 0.37); g.add(lid); const lm = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.25, 0.78), M.chest); lm.position.set(0, 0.12, -0.37); lm.castShadow = true; lid.add(lm);
  for (const s of [-0.45, 0.45]) { const t = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.57, 0.79), M.gold); t.position.set(s, 0.28, 0); g.add(t); }
  const lk = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, 0.05), M.gold); lk.position.set(0, 0.5, -0.39); g.add(lk);
  const gl = new THREE.Sprite(glowMat('#ffb020')); gl.scale.setScalar(3); gl.position.y = 0.6; g.add(gl);
  g.position.set(x, y, z); g.rotation.y = Math.floor(Math.random() * 4) * Math.PI / 2; scene.add(g); chests.push({ g, lid, gl, x, y, z, open: false, respawn: 0 });
}
export function openChest(c) { c.open = true; c.respawn = 150; c.gl.visible = false; sfx('chest'); const f = a => [c.x + Math.cos(a) * 1.3, c.y, c.z + Math.sin(a) * 1.3]; const a0 = Math.random() * 6;
  spawnLoot('weapon', ...f(a0), G.rollWeapon()); spawnLoot('ammo', ...f(a0 + 1.4)); if (Math.random() < 0.5) spawnLoot('shield', ...f(a0 + 2.6)); else spawnLoot('med', ...f(a0 + 2.6)); if (Math.random() < 0.5) spawnLoot('cash', ...f(a0 + 3.9), null, Math.floor(MR(100, 300))); }
export function updLoot(dt, focus) {
  for (const c of chests) { const near = Math.abs(c.x - focus.x) < 250 && Math.abs(c.z - focus.z) < 250; c.g.visible = near; if (!near && !c.open) continue;
    if (c.open) { c.lid.rotation.x = damp(c.lid.rotation.x, -1.9, 8, dt); c.respawn -= dt; if (c.respawn <= 0) { c.open = false; c.gl.visible = true; } } else { c.lid.rotation.x = damp(c.lid.rotation.x, 0, 8, dt); c.gl.material.opacity = 0.6 + Math.sin(S.time * 4) * 0.3; } }
  const pl = G.player;
  for (let i = loots.length - 1; i >= 0; i--) { const l = loots[i]; l.age += dt; l.m.rotation.y += dt * 1.5; l.g.position.y = l.y + 0.6 + Math.sin(l.age * 3) * 0.1;
    if (l.age > 120) { scene.remove(l.g); loots.splice(i, 1); continue; }
    if (l.kind !== 'weapon' && !pl.dead && !pl.inCar && Math.hypot(l.x - pl.pos.x, l.z - pl.pos.z) < 1.6 && Math.abs(l.y - pl.pos.y) < 2) G.pickLoot(l); }
}