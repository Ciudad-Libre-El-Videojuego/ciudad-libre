// =====================================================================
// MAIN: jugador, armas, construccion, camara, cielo, HUD, menu y bucle
// =====================================================================
import { THREE, $, clamp, lerp, damp, wrapA, MR, S, G, renderer, scene, camera, M, TEX, std, FACADES, ALL_EMISSIVE, applySurface,
  enemies, cars, peds, chests, loots, rockets, pieces, ramps, N, P, HALF, RW, ISLAND, WLIM, LIM, STEP, GRAV, PH, PR, roadLine,
  addCol, removeCol, query, collideCircle, groundAt, groundInfo, raycastWorld, rayCands, rayBox, colliders } from './core.js';
import { Sky } from 'three/addons/objects/Sky.js';
import { POST, buildComposer, updPost } from './post.js';
import { SET, PRESETS, GFX_OPTIONS, ACTIONS, BINDS, A, syncActions, actionOf, keyName, loadSettings as loadSet, saveSettings, applyPreset, resetBinds } from './settings.js';
import { NET, netConnect, netDisconnect, send as netSend, netTick, netUpdate, rayRemote, netSplash } from './net.js';
import { poseHuman, freeHuman, setHumanShadow } from './humans.js';
import { BEAM_MAT } from './vehicles.js';
import { STORY, LORE, ARRIVALS, newStory, storySave, storyLoad, storyPrompt, updStory, startArrival, updCine, skipCine } from './story.js';
import { genWorld, updWorld, blocks, bRects, chestSpots, warZones, piers } from './world.js';
import { makeGunModel } from './weapons.js';
import { emit, smoke, tracer, muzzleFlash, muzzleLight, sfx, fireball, initAudio, setEngine, setAmbient, setVolume, muteAll, updWeather, updFx, AC } from './fx.js';
import { makeHumanoid, setGunShape, animHuman, updPeds, panicPeds, damagePed, CAR_TYPES, updCars, damageCar, onPier, spawnCar, spawnEnemy, damageEnemy, updEnemies, updSpawner, alertEnemies,
  explode, spawnLoot, addChest, openChest, updLoot } from './actors.js';
const _v1 = new THREE.Vector3(), _v2 = new THREE.Vector3(), _v3 = new THREE.Vector3();
G.piers = piers; loadSet();

// ---------- cielo / luces
const hemi = new THREE.HemisphereLight(0xcfe0ff, 0x4a3c30, 0.4); scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffffff, 4); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -95, right: 95, top: 95, bottom: -95, near: 10, far: 1000 }); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.05; scene.add(sun, sun.target);
const sky = new Sky(); sky.scale.setScalar(10000); scene.add(sky);
const envSky = new Sky(); envSky.scale.setScalar(10000); const envScene = new THREE.Scene(); envScene.add(envSky);
const pmrem = new THREE.PMREMGenerator(renderer); let envRT = null;
for (const s of [sky, envSky]) { const u = s.material.uniforms; u.turbidity.value = 4.5; u.rayleigh.value = 1.4; u.mieCoefficient.value = 0.006; u.mieDirectionalG.value = 0.85; }
const stars = (() => { const n = 2500, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const v = new THREE.Vector3().randomDirection(); v.y = Math.abs(v.y) + 0.04; v.normalize().multiplyScalar(3000); a.set([v.x, v.y, v.z], i * 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(a, 3)); const p = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xffffff, size: 2, sizeAttenuation: false, transparent: true, opacity: 0, fog: false, depthWrite: false })); p.frustumCulled = false; scene.add(p); return p; })();

// ---------- armas
const WEAP = {
  pickaxe: { name: 'Pico', melee: true, rate: 0.42, rar: '#9aa3ad' },
  pistol: { name: 'Pistola', dmg: 24, rate: 0.2, mag: 12, reload: 1.1, spread: 0.012, range: 160, recoil: 0.018, len: 0.32, snd: 'pistol', rar: '#9aa3ad' },
  smg: { name: 'Subfusil', dmg: 16, rate: 0.068, mag: 30, reload: 1.7, spread: 0.03, auto: true, range: 110, recoil: 0.007, len: 0.5, snd: 'smg', rar: '#3fbf4a' },
  rifle: { name: 'Rifle de asalto', dmg: 30, rate: 0.11, mag: 30, reload: 2.0, spread: 0.016, auto: true, range: 260, recoil: 0.011, len: 0.85, snd: 'rifle', rar: '#3a8cff' },
  shotgun: { name: 'Escopeta', dmg: 11, pellets: 9, rate: 0.85, mag: 6, reload: 2.3, spread: 0.075, range: 45, recoil: 0.06, len: 0.8, snd: 'shotgun', rar: '#3a8cff' },
  sniper: { name: 'Francotirador', dmg: 110, rate: 1.25, mag: 5, reload: 2.6, spread: 0.0015, hip: 0.07, range: 700, recoil: 0.07, len: 1.15, snd: 'sniper', rar: '#b04cff', scope: true },
  rocket: { name: 'Lanzacohetes', dmg: 110, rate: 1.4, mag: 1, reload: 2.4, spread: 0.004, range: 500, recoil: 0.05, len: 1.1, th: 0.22, snd: 'rocket', rar: '#ffb12b', rocket: true },
};
G.WEAP = WEAP;
const LOOT_TABLE = [['smg', 24], ['rifle', 26], ['shotgun', 22], ['sniper', 13], ['rocket', 7], ['pistol', 8]];
G.rollWeapon = () => { let t = 0; for (const [, w] of LOOT_TABLE) t += w; let r = Math.random() * t; for (const [id, w] of LOOT_TABLE) { r -= w; if (r <= 0) return id; } return 'rifle'; };
const newItem = id => ({ id, mag: WEAP[id].mag, res: WEAP[id].mag * 3 });

// ---------- jugador
const PM = { skin: std({ color: SET.skin, roughness: 0.8 }), shirt: std({ color: SET.shirt, roughness: 0.85 }), pants: std({ color: SET.pants, roughness: 0.9 }), boots: std({ color: 0x1d1d1f }), hair: std({ color: SET.hair }), pack: std({ color: 0x5a8a3a }),
  goggles: std({ color: 0x22aaff, emissive: 0x1166aa, emissiveIntensity: 0.6, metalness: 0.8, roughness: 0.2 }), gunMat: std({ color: 0x26292e, metalness: 0.7, roughness: 0.4 }), accMat: std({ color: 0x9aa3ad, metalness: 0.4, roughness: 0.4 }) };
const player = { pos: new THREE.Vector3(6, 0, 14), vx: 0, vz: 0, vy: 0, onGround: true, onRamp: null, hp: 100, shield: 50, mats: 300, cash: 0,
  slots: [{ id: 'pickaxe' }, newItem('pistol'), null, null, null, null], cur: 1, fireCd: 0, reloading: false, reloadT: 0, inCar: null, dead: false, deadT: 0, lastHurt: -99, meleeT: 0, walkPh: 0, moving: false, inWater: false, model: makeHumanoid(PM),
  crouch: 0, emote: null, emoteT: 0, flinch: 0, kick: 0, land: 0, lastHitBy: 0, lastHitT: -99, lastHitW: '' };
scene.add(player.model.g); G.player = player;
let yaw = 0, pitch = -0.12, buildMode = false, buildType = 'wall', lastMouseT = 0, buildCd = 0, camDist = 4, camT0 = 4, recoilKick = 0, curFov = 72, shoulderSide = 1, shoulderX = 0.72;
const keys = {}, mouse = { l: false, r: false, lPressed: false };
// reconstruir el modelo del jugador (al cambiar los colores del personaje)
function rebuildPlayer() { const old = player.model; PM.skin.color.set(SET.skin); PM.shirt.color.set(SET.shirt); PM.pants.color.set(SET.pants); PM.hair.color.set(SET.hair);
  const m = makeHumanoid(PM); m.g.position.copy(old.g.position); m.g.visible = old.g.visible; freeHuman(old); player.model = m; scene.add(m.g); for (const k in gunModels) delete gunModels[k]; setGunForPlayer(); }

// ---------- UI helpers
const hudC = {}; function setT(id, v) { if (hudC[id] !== v) { hudC[id] = v; $(id).textContent = v; } }
function toast(msg, col) { const d = document.createElement('div'); d.textContent = msg; if (col) d.style.borderLeftColor = col; $('feed').prepend(d); setTimeout(() => d.remove(), 3500); while ($('feed').children.length > 6) $('feed').lastChild.remove(); }
G.toast = toast;
const hb = $('hotbar'); for (let i = 0; i < 6; i++) { const d = document.createElement('div'); d.className = 'slot'; d.innerHTML = `<span class="n">${i + 1}</span><span class="w"></span>`; hb.appendChild(d); }
function updHotbar() { [...hb.children].forEach((d, i) => { const it = player.slots[i]; d.classList.toggle('on', i === player.cur && !buildMode); d.querySelector('.w').textContent = it ? WEAP[it.id].name : ''; d.style.borderBottomColor = it ? WEAP[it.id].rar : '#444'; });
  const it = player.slots[player.cur]; const w = it && WEAP[it.id]; setGunForPlayer(); if (w) { setT('wname', w.name); $('wname').style.color = w.rar; } }
const nums = []; for (let i = 0; i < 30; i++) { const d = document.createElement('div'); $('nums').appendChild(d); nums.push({ el: d, pos: new THREE.Vector3(), t: 0 }); } let numI = 0;
G.dmgNum = (p, v, head, shield) => { const n = nums[numI++ % nums.length]; n.pos.copy(p); n.pos.x += MR(-.3, .3); n.t = 0.9; n.el.textContent = Math.round(v); n.el.className = head ? 'h' : shield ? 's' : ''; n.el.style.display = 'block'; };
function updNums(dt) { for (const n of nums) { if (n.t <= 0) continue; n.t -= dt; if (n.t <= 0) { n.el.style.display = 'none'; continue; } n.pos.y += dt * 1.2; _v1.copy(n.pos).project(camera); if (_v1.z > 1) { n.el.style.display = 'none'; continue; }
  n.el.style.display = 'block'; n.el.style.transform = `translate(${(_v1.x * 0.5 + 0.5) * innerWidth - 15}px,${(-_v1.y * 0.5 + 0.5) * innerHeight}px)`; n.el.style.opacity = Math.min(1, n.t * 3); } }
let hitmT = 0, dmgT = 0, dmgDirT = 0;
G.hitMarker = (head, kill) => { $('hitm').querySelector('path').setAttribute('stroke', kill ? '#ff3b3b' : head ? '#ffd43b' : '#fff'); hitmT = 0.18; };
G.checkStars = () => { const ns = Math.min(5, Math.floor(S.heat / 3)); if (ns > S.stars) { S.stars = ns; toast('⚠ Nivel de amenaza ' + '★'.repeat(ns), '#ffd43b'); } };

// ---------- construccion
const G_WX = new THREE.BoxGeometry(0.3, 4, 4), G_WZ = new THREE.BoxGeometry(4, 4, 0.3), G_F = new THREE.BoxGeometry(4, 0.2, 4), G_RX = new THREE.BoxGeometry(5.66, 0.2, 4), G_RZ = new THREE.BoxGeometry(4, 0.2, 5.66);
[G_WX, G_WZ, G_F, G_RX, G_RZ].forEach(g => { const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 1.5, uv.getY(i) * 1.5); });
const ghost = new THREE.Mesh(G_WX, new THREE.MeshBasicMaterial({ color: 0x4aa8ff, transparent: true, opacity: 0.35, depthWrite: false })); ghost.visible = false; scene.add(ghost);
const pieceKey = t => t.type === 'wall' ? `w${t.axis}${t.e},${t.c},${t.level}` : t.type === 'floor' ? `f${t.cx},${t.cz},${t.level}` : `r${t.cx},${t.cz},${t.level}`;
function pieceSpec(t) {
  if (t.type === 'wall') { if (t.axis === 'x') { const x = t.e * 4, z0 = t.c * 4; return { geo: G_WX, pos: [x, t.level + 2, z0 + 2], rot: [0, 0, 0], cols: [[x - 0.15, t.level, z0, x + 0.15, t.level + 4, z0 + 4, 1]] }; }
    const z = t.e * 4, x0 = t.c * 4; return { geo: G_WZ, pos: [x0 + 2, t.level + 2, z], rot: [0, 0, 0], cols: [[x0, t.level, z - 0.15, x0 + 4, t.level + 4, z + 0.15, 1]] }; }
  const x0 = t.cx * 4, z0 = t.cz * 4;
  if (t.type === 'floor') return { geo: G_F, pos: [x0 + 2, t.level - 0.1, z0 + 2], rot: [0, 0, 0], cols: [[x0, t.level - 0.2, z0, x0 + 4, t.level, z0 + 4, 1]] };
  const cols = []; for (let s = 0; s < 4; s++) { let a = x0, b = x0 + 4, c = z0, d = z0 + 4; if (t.dir === 0) { a = x0 + s; b = a + 1; } else if (t.dir === 1) { b = x0 + 4 - s; a = b - 1; } else if (t.dir === 2) { c = z0 + s; d = c + 1; } else { d = z0 + 4 - s; c = d - 1; } cols.push([a, t.level + s, c, b, t.level + s + 1, d, 0]); }
  const rot = [[0, 0, Math.PI / 4], [0, 0, -Math.PI / 4], [-Math.PI / 4, 0, 0], [Math.PI / 4, 0, 0]][t.dir];
  return { geo: t.dir < 2 ? G_RX : G_RZ, pos: [x0 + 2, t.level + 2, z0 + 2], rot, cols, ramp: { x0, x1: x0 + 4, z0, z1: z0 + 4, y0: t.level, dir: t.dir, cx: t.cx, cz: t.cz } };
}
function buildTarget() {
  const fx = -Math.sin(yaw), fz = -Math.cos(yaw); const level = Math.floor((player.pos.y + 0.3) / 4) * 4; const pcx = Math.floor(player.pos.x / 4), pcz = Math.floor(player.pos.z / 4); const ax = Math.abs(fx) > Math.abs(fz), sx = fx > 0 ? 1 : -1, sz = fz > 0 ? 1 : -1;
  if (buildType === 'wall') return ax ? { type: 'wall', axis: 'x', e: pcx + (sx > 0 ? 1 : 0), c: pcz, level } : { type: 'wall', axis: 'z', e: pcz + (sz > 0 ? 1 : 0), c: pcx, level };
  const ncx = pcx + (ax ? sx : 0), ncz = pcz + (ax ? 0 : sz);
  if (buildType === 'floor') return { type: 'floor', cx: ncx, cz: ncz, level: pitch > 0.35 ? level + 4 : level };
  const dir = ax ? (sx > 0 ? 0 : 1) : (sz > 0 ? 2 : 3); const r = player.onRamp;
  if (r && r.dir === dir) return { type: 'ramp', cx: r.cx + (ax ? sx : 0), cz: r.cz + (ax ? 0 : sz), level: r.y0 + 4, dir };
  return { type: 'ramp', cx: ncx, cz: ncz, level, dir };
}
function addPiece(t) { const key = pieceKey(t); if (pieces.has(key)) return false; const sp = pieceSpec(t);
  const m = new THREE.Mesh(sp.geo, M.wood); m.position.set(...sp.pos); m.rotation.set(...sp.rot); m.castShadow = m.receiveShadow = true; m.scale.setScalar(0.6); scene.add(m);
  const pc = { key, mesh: m, cols: [], ramp: null, hp: 150, center: new THREE.Vector3(...sp.pos) };
  for (const [a, b, c, d, e, f, solid] of sp.cols) pc.cols.push(addCol(a, b, c, d, e, f, { piece: pc, block: !!solid, ground: !!solid }));
  if (sp.ramp) { pc.ramp = sp.ramp; ramps.push(sp.ramp); } pieces.set(key, pc); return true; }
function destroyPiece(pc) { if (!pieces.has(pc.key)) return; pieces.delete(pc.key); scene.remove(pc.mesh); for (const c of pc.cols) removeCol(c); if (pc.ramp) { const i = ramps.indexOf(pc.ramp); if (i >= 0) ramps.splice(i, 1); }
  emit(pc.center, 40, 0.5, 0.3, 0.12, 5, 1.2, 1); smoke(pc.center, 2.5, 1.5, 0x8a7a60, 0.5); sfx('break', pc.center.distanceTo(player.pos)); }
G.damagePiece = (pc, d) => { pc.hp -= d; pc.mesh.scale.setScalar(0.94); if (pc.hp <= 0) destroyPiece(pc); };
function placeBuild() { if (player.mats < 10) { toast('Sin materiales — usa el pico (1)', '#ff5050'); buildCd = 0.6; return; } if (addPiece(buildTarget())) { player.mats -= 10; sfx('build'); } }
function updGhost() { if (!buildMode || player.inCar || player.dead) { ghost.visible = false; return; } const t = buildTarget(), sp = pieceSpec(t); ghost.geometry = sp.geo; ghost.position.set(...sp.pos); ghost.rotation.set(...sp.rot);
  ghost.material.color.set(!pieces.has(pieceKey(t)) && player.mats >= 10 ? 0x4aa8ff : 0xff4040); ghost.visible = true; }
function updPieces(dt) { for (const pc of pieces.values()) if (pc.mesh.scale.x < 1) pc.mesh.scale.setScalar(Math.min(1, pc.mesh.scale.x + dt * 3)); }

// ---------- coches: subir / bajar
function enterCar() { if (player.inCar) { exitCar(); return; } let best = null, bd = 4.2; for (const c of cars) { if (c.wreck) continue; const d = c.pos.distanceTo(player.pos); if (d < bd) { bd = d; best = c; } }
  if (!best) return; player.inCar = best; best.ai = false; best.spot = null; buildMode = false; player.reloading = false; player.model.g.visible = false; if (best.speed > 3 || best.type === 'police') { toast(best.type === 'police' ? '🚓 ¡Patrulla robada!' : '¡Coche robado!'); S.heat += best.type === 'police' ? 2 : 0.3; G.checkStars(); } updHotbar(); }
function exitCar(force) { const c = player.inCar; if (!c) return; const lx = -Math.cos(c.h), lz = Math.sin(c.h); const p = { x: c.pos.x + lx * (c.T.W / 2 + 1.2), z: c.pos.z + lz * (c.T.W / 2 + 1.2) }; collideCircle(p, c.pos.y, PH, PR);
  player.pos.set(p.x, c.pos.y + 0.3, p.z); player.vy = 0; player.inCar = null; player.model.g.visible = true; if (!force) c.speed *= 0.5; }
G.exitCar = exitCar;

// ---------- danio / muerte
G.damagePlayer = (a, from) => { if (player.dead || a <= 0) return; const s = Math.min(player.shield, a); player.shield -= s; a -= s; player.hp -= a; player.lastHurt = S.time; dmgT = 0.5;
  if (a > 0) { bloodScr = Math.min(1, bloodScr + a / 45); G.blood(_v1.copy(player.pos).setY(player.pos.y + 1.25), null, Math.min(1.5, a / 25), player.pos.y); player.flinch = Math.max(player.flinch, Math.min(1, a / 30)); }
  if (from) { const rel = wrapA(Math.atan2(-(from.x - player.pos.x), -(from.z - player.pos.z)) - yaw); $('dmgdir').style.transform = `rotate(${-rel}rad)`; dmgDirT = 1; }
  if (Math.random() < 0.4) sfx('hurt'); if (player.hp <= 0) killPlayer(); };
function killPlayer() { player.hp = 0; player.dead = true; player.deadT = 0; player.emote = null; if (player.inCar) exitCar(true); buildMode = false; $('dead').style.display = 'flex'; for (const e of enemies) if (!e.dead) { e.state = 'patrol'; e.home = { x: e.pos.x, z: e.pos.z }; e.alertT = 0; }
  const byRemote = NET.on && player.lastHitBy && S.time - player.lastHitT < 6; $('deadby').textContent = byRemote ? `Te eliminó ${NET.players.get(player.lastHitBy)?.name || 'otro jugador'} · Reapareciendo…` : 'Reapareciendo…';
  if (NET.on) netSend({ t: 'kill', by: byRemote ? player.lastHitBy : 0, w: byRemote ? player.lastHitW : '' }); }
// impactos y explosiones recibidos de otros jugadores
G.netHit = m => { if (player.dead) return; const r = NET.players.get(m.from); player.lastHitBy = m.from; player.lastHitT = S.time; player.lastHitW = m.w || ''; player.flinch = 1; G.damagePlayer(m.dmg, r ? r.pos : null); };
G.netBoom = (p, r) => { fireball(p, r * 0.7); for (let k = 0; k < 10; k++) smoke(_v1.copy(p).add(_v3.randomDirection().multiplyScalar(r * 0.4)), MR(2, 4), MR(2, 4), 0x3a3632, MR(1, 3)); emit(p, 80, 6, 3, 0.8, 14, 1.1, 0.8); sfx('explosion', p.distanceTo(player.pos)); S.shake = Math.max(S.shake, clamp(1.2 - p.distanceTo(player.pos) / 60, 0, 1.2)); };
G.netKillConfirm = () => { S.kills++; G.hitMarker(false, true); sfx('kill'); };
function respawn() { let best = [6, 14]; for (let k = 0; k < 30; k++) { const i = 1 + Math.floor(Math.random() * (N - 1)), j = 1 + Math.floor(Math.random() * (N - 1)); const x = roadLine(i), z = roadLine(j);
    if (enemies.every(e => e.dead || Math.hypot(e.pos.x - x, e.pos.z - z) > 70)) { best = [x + 4, z + 4]; break; } }
  player.pos.set(best[0], 0, best[1]); player.hp = 100; player.shield = 0; player.cash = Math.floor(player.cash / 2); player.dead = false; player.vy = 0; S.heat = 0; S.stars = 0;
  player.model.g.rotation.x = 0; player.model.g.visible = true; $('dead').style.display = 'none'; toast(NET.on ? 'Has reaparecido.' : 'Has reaparecido en el hospital. Perdiste la mitad del dinero.'); }

// ---------- armas (jugador)
function getMuzzle() { const it = player.slots[player.cur]; const len = it ? WEAP[it.id].len || 0.4 : 0.4; player.model.g.updateMatrixWorld(); return _v1.set(0.1, 1.36, -0.5 - len).applyMatrix4(player.model.g.matrixWorld).clone(); }
const gunModels = {};
function setGunForPlayer() { const m = player.model, it = player.slots[player.cur]; if (!it || buildMode) { m.gun.visible = false; return; } m.gun.visible = true; m.gb.visible = m.ga.visible = false;
  for (const k in gunModels) gunModels[k].visible = false; let gm = gunModels[it.id]; if (!gm) { gm = gunModels[it.id] = makeGunModel(it.id, WEAP[it.id].rar); m.gun.add(gm); } gm.visible = true; }
function selectSlot(i) { if (!player.slots[i] || player.inCar) return; player.cur = i; player.reloading = false; buildMode = false; updHotbar(); }
function startReload() { const it = player.slots[player.cur]; if (!it || WEAP[it.id].melee || player.reloading) return; const w = WEAP[it.id]; if (it.mag >= w.mag || it.res <= 0) return; player.reloading = true; player.reloadT = w.reload; player.emote = null; sfx('reload'); }
function finishReload() { player.reloading = false; const it = player.slots[player.cur]; if (!it || !WEAP[it.id].mag) return; const n = Math.min(WEAP[it.id].mag - it.mag, it.res); it.mag += n; it.res -= n; sfx('reload'); }
const camFwd = out => out.set(-Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch));
function currentSpread(w) { let s = w.spread; if (w.hip && !mouse.r) s = w.hip; if (mouse.r) s *= 0.45; if (player.moving) s *= 1.7; if (!player.onGround) s *= 2.5; if (player.crouch > 0.5) s *= 0.7; return s; }
function handleHit(h, dmg, dir) {
  switch (h.type) {
    case 'enemy': damageEnemy(h.ref, dmg * (h.head ? 2 : 1), h.head, h.point.clone(), 1); G.blood(h.point, dir, h.head ? 1.8 : 1.1, h.ref.pos.y); break;
    case 'ped': damagePed(h.ref, dmg, h.head, h.point.clone(), 1); G.blood(h.point, dir, h.head ? 1.8 : 1.1, h.ref.pos.y); break;
    case 'piece': G.damagePiece(h.ref, dmg); emit(h.point, 8, 0.6, 0.35, 0.15, 3, 0.6); break;
    case 'car': damageCar(h.ref, dmg); emit(h.point, 10, 3, 2.4, 1, 5, 0.3); break;
    case 'col': case 'ground': if (Math.max(Math.abs(h.point.x), Math.abs(h.point.z)) > ISLAND && h.type === 'ground') { emit(h.point, 10, 1.2, 1.5, 1.8, 3, 0.6); break; } emit(h.point, 7, 2.5, 1.9, 1, 4, 0.3); if (Math.random() < 0.5) smoke(h.point, 0.5, 0.8, 0x9a9590, 0.4); break;
  }
}
const rocketGeo = new THREE.CylinderGeometry(0.08, 0.08, 0.7, 8); rocketGeo.rotateX(Math.PI / 2);
function spawnRocket(p, d) { const m = new THREE.Mesh(rocketGeo, M.dark); m.position.copy(p); m.lookAt(_v1.copy(p).add(d)); scene.add(m); rockets.push({ m, pos: p.clone(), dir: d.clone(), life: 6, st: 0 }); }
function updRockets(dt) { for (let i = rockets.length - 1; i >= 0; i--) { const r = rockets[i]; r.life -= dt; const step = 75 * dt; const h = raycastWorld(r.pos, r.dir, step, { enemies: true, peds: true, cars: true, skipCar: player.inCar });
  if (h.type || r.life <= 0) { const p = h.type ? h.point.clone() : r.pos.clone(); scene.remove(r.m); rockets.splice(i, 1); explode(p, 7, 120); netSplash(p, 7, 120, 'Lanzacohetes'); continue; }
  const rh = rayRemote(r.pos, r.dir, step); if (rh) { const p = r.pos.clone().addScaledVector(r.dir, rh.t); scene.remove(r.m); rockets.splice(i, 1); explode(p, 7, 120); netSplash(p, 7, 120, 'Lanzacohetes'); continue; }
  r.pos.addScaledVector(r.dir, step); r.m.position.copy(r.pos); r.st -= dt; if (r.st <= 0) { r.st = 0.02; smoke(r.pos, 0.6, 1, 0xaaaaaa, 0.3); emit(r.pos, 2, 4, 2, 0.5, 1, 0.15, 0); } } }
function fireWeapon() {
  const it = player.slots[player.cur]; if (!it) return; const w = WEAP[it.id]; if (player.fireCd > 0 || player.reloading) return;
  if (w.melee) { doMelee(); player.fireCd = w.rate; return; }
  if (it.mag <= 0) { if (it.res > 0) startReload(); else { sfx('empty'); toast('Sin munición', '#ff5050'); } player.fireCd = 0.3; return; }
  it.mag--; player.fireCd = w.rate; mouse.lPressed = false; player.emote = null; player.kick = 1;
  const o = camera.position.clone(), f = camFwd(new THREE.Vector3()), right = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw)), up = new THREE.Vector3().crossVectors(right, f);
  const muzzle = getMuzzle(); const spread = currentSpread(w); const opt = { enemies: true, peds: true, cars: true, skipCar: player.inCar };
  if (w.rocket) { const h = raycastWorld(_v2.copy(o).addScaledVector(f, camT0), f, 500, opt); const aim = h.point.clone(); spawnRocket(muzzle, aim.sub(muzzle).normalize()); }
  else for (let p = 0; p < (w.pellets || 1); p++) { const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * spread; const d = f.clone().addScaledVector(right, Math.cos(a) * r).addScaledVector(up, Math.sin(a) * r).normalize();
    const ro = _v2.copy(o).addScaledVector(d, camT0).clone(); const h = raycastWorld(ro, d, w.range, opt); let dmg = w.dmg; if (w.pellets) dmg *= 1 - clamp((h.t - 8) / 30, 0, 0.7);
    const rr = NET.on ? rayRemote(ro, d, h.type ? h.t : w.range) : null;
    if (rr) { const hp = ro.clone().addScaledVector(d, rr.t); if (p < 3) tracer(muzzle, hp); netSend({ t: 'hit', to: rr.r.id, dmg: Math.round(dmg * (rr.head ? 2 : 1)), head: rr.head, w: w.name }); G.dmgNum(hp, dmg * (rr.head ? 2 : 1), rr.head); G.hitMarker(rr.head, false); sfx(rr.head ? 'head' : 'hit'); emit(hp, 10, 1.6, 0.08, 0.05, 3, 0.4, 1, d.clone().negate()); if (p === 0) netSend({ t: 'shot', a: muzzle.toArray().map(v => +v.toFixed(2)), b: hp.toArray().map(v => +v.toFixed(2)), s: w.snd }); continue; }
    if (p < 3) tracer(muzzle, h.point); if (h.type) handleHit(h, dmg, d); if (p === 0 && NET.on) netSend({ t: 'shot', a: muzzle.toArray().map(v => +v.toFixed(2)), b: h.point.toArray().map(v => +v.toFixed(2)), s: w.snd }); }
  muzzleFlash(muzzle, w.rocket ? 1.4 : 0.8); muzzleLight.position.copy(muzzle); muzzleLight.intensity = w.pellets ? 220 : 120;
  sfx(w.snd); pitch += w.recoil * (mouse.r ? 0.6 : 1); yaw += MR(-1, 1) * w.recoil * 0.3; recoilKick = w.recoil * 2; S.shake = Math.max(S.shake, w.recoil * 3);
  alertEnemies(player.pos, w.snd === 'pistol' ? 45 : 70); panicPeds(player.pos, 55); S.lastCombat = S.time;
  if (it.mag === 0 && it.res > 0) setTimeout(startReload, 250);
}
function doMelee() { player.meleeT = 0.3; sfx('melee'); const o = camera.position.clone(), f = camFwd(new THREE.Vector3());
  const h = raycastWorld(_v2.copy(o).addScaledVector(f, camT0), f, 3.3, { enemies: true, peds: true, cars: true, skipCar: player.inCar }); if (!h.type || h.type === 'ground') return;
  if (h.type === 'enemy') damageEnemy(h.ref, 35, false, h.point.clone(), 1); else if (h.type === 'ped') damagePed(h.ref, 20, false, h.point.clone(), 1);
  else if (h.type === 'piece') { G.damagePiece(h.ref, 60); player.mats += 3; } else if (h.type === 'car') { damageCar(h.ref, 25); player.mats += 8; G.dmgNum(h.point, 8, false, true); }
  else { const g = Math.floor(MR(6, 12)); player.mats = Math.min(999, player.mats + g); G.dmgNum(h.point, g, false, true); }
  emit(h.point, 10, 2.4, 2, 1.2, 4, 0.4); }

// ---------- botin
function giveWeapon(id) { const ex = player.slots.findIndex(s => s && s.id === id); if (ex >= 0) { player.slots[ex].res += WEAP[id].mag * 2; toast('+ Munición: ' + WEAP[id].name); return; }
  let idx = player.slots.findIndex((s, i) => i > 0 && !s); if (idx < 0) { idx = player.cur > 0 ? player.cur : 1; spawnLoot('weapon', player.pos.x + 1, player.pos.y, player.pos.z, player.slots[idx].id); }
  player.slots[idx] = newItem(id); player.cur = idx; player.reloading = false; toast('Conseguido: ' + WEAP[id].name, WEAP[id].rar); updHotbar(); }
G.pickLoot = l => { const i = loots.indexOf(l); if (i < 0) return; loots.splice(i, 1); scene.remove(l.g); sfx('pick');
  switch (l.kind) { case 'ammo': for (const s of player.slots) if (s && WEAP[s.id].mag) s.res += Math.ceil(WEAP[s.id].mag * 0.8); toast('+ Munición'); break;
    case 'cash': player.cash += l.amount; toast('+ $' + l.amount, '#3fbf4a'); break; case 'med': player.hp = Math.min(100, player.hp + 35); toast('+35 Salud', '#3fbf4a'); break;
    case 'shield': player.shield = Math.min(100, player.shield + 30); toast('+30 Escudo', '#2f8cff'); break; case 'weapon': giveWeapon(l.id); break; } };
function findPrompt() { if (player.dead) return null; if (player.inCar) return { k: keyName(BINDS.vehicle), t: 'Bajar del vehículo' }; let best = null, bd = 1e9; const ek = keyName(BINDS.interact);
  const sp = storyPrompt(player); if (sp) return sp;
  for (const l of loots) { if (l.kind !== 'weapon') continue; const d = Math.hypot(l.x - player.pos.x, l.z - player.pos.z); if (d < 2.2 && Math.abs(l.y - player.pos.y) < 2 && d < bd) { bd = d; best = { k: ek, t: 'Recoger ' + WEAP[l.id].name, act: () => G.pickLoot(l) }; } }
  for (const c of chests) { if (c.open) continue; const d = Math.hypot(c.x - player.pos.x, c.z - player.pos.z); if (d < 2.6 && Math.abs(c.y - player.pos.y) < 2 && d < bd) { bd = d; best = { k: ek, t: 'Abrir cofre', act: () => openChest(c) }; } }
  if (best) return best; for (const c of cars) { if (!c.wreck && c.pos.distanceTo(player.pos) < 4.2) return { k: keyName(BINDS.vehicle), t: (c.ai ? 'Robar ' : 'Conducir ') + (CAR_NAMES[c.type] || c.type) }; } return null; }
const CAR_NAMES = { sedan: 'sedán', hatch: 'hatchback', compact: 'compacto', suv: 'SUV', sport: 'deportivo', muscle: 'muscle car', taxi: 'taxi', police: 'patrulla', van: 'furgoneta', pickup: 'pickup', ambulance: 'ambulancia', truck: 'camión', bus: 'autobús' };

// ---------- actualizacion del jugador
function clampWorld(p) { const L = Math.max(Math.abs(p.x), Math.abs(p.z)); if (L > WLIM && !onPier(p.x, p.z)) { p.x = clamp(p.x, -WLIM, WLIM); p.z = clamp(p.z, -WLIM, WLIM); } }
function updPlayer(dt) {
  const pm = player.model;
  if (player.dead) { player.deadT += dt; const k = Math.min(player.deadT * 3.5, 1); pm.g.rotation.x = k * Math.PI / 2; if (k < 1) poseHuman(pm, { dead: k }, S.time); if (player.deadT > 4) respawn(); return; }
  if (player.inCar) { player.pos.copy(player.inCar.pos); player.moving = false; player.crouch = 0; return; }
  const fx = -Math.sin(yaw), fz = -Math.cos(yaw), rx = Math.cos(yaw), rz = -Math.sin(yaw); let mx = 0, mz = 0;
  if (A.forward) { mx += fx; mz += fz; } if (A.back) { mx -= fx; mz -= fz; } if (A.right) { mx += rx; mz += rz; } if (A.left) { mx -= rx; mz -= rz; }
  const len = Math.hypot(mx, mz); player.moving = len > 0; if (len) { mx /= len; mz /= len; player.emote = null; }
  player.crouch = damp(player.crouch, A.crouch && player.onGround && !player.inWater ? 1 : 0, 12, dt);
  const sprint = A.sprint && !mouse.r && A.forward && player.crouch < 0.3; player.sprint = sprint && player.moving; let spd = mouse.r && !buildMode ? 3.4 : sprint ? 9.5 : 6.2; if (player.crouch > 0.5) spd = 2.8; if (player.inWater) spd *= 0.5;
  const k = player.onGround ? 14 : 3; player.vx = damp(player.vx, mx * spd, k, dt); player.vz = damp(player.vz, mz * spd, k, dt);
  const p = { x: player.pos.x + player.vx * dt, z: player.pos.z + player.vz * dt }; collideCircle(p, player.pos.y, PH, PR); clampWorld(p);
  player.pos.x = p.x; player.pos.z = p.z;
  if (A.jump && player.onGround && !player.inWater && player.crouch < 0.5) { player.vy = 8.6; player.onGround = false; player.emote = null; }
  const wasGround = player.onGround; player.vy += GRAV * dt; let ny = player.pos.y + player.vy * dt;
  const g = groundAt(p.x, p.z, player.pos.y, PR * 0.7); const rampHere = groundInfo.ramp;
  if (player.vy > 0) { for (const c of query(p.x - 0.3, p.z - 0.3, p.x + 0.3, p.z + 0.3)) { if (!c.block) continue; if (p.x + 0.28 > c.x0 && p.x - 0.28 < c.x1 && p.z + 0.28 > c.z0 && p.z - 0.28 < c.z1 && c.y0 >= player.pos.y + PH - 0.05 && c.y0 < ny + PH) { ny = c.y0 - PH; player.vy = 0; } } }
  if (ny <= g || (wasGround && player.vy <= 0 && player.pos.y - g < 0.45)) { if (player.vy < -20) G.damagePlayer((-player.vy - 20) * 5, null); if (!wasGround && player.vy < -6) player.land = Math.min(1, -player.vy / 18); ny = g; player.vy = 0; player.onGround = true; } else player.onGround = false;
  player.pos.y = ny; player.onRamp = player.onGround ? rampHere : null;
  const wasWater = player.inWater; player.inWater = player.pos.y < -0.5; if (player.inWater && !wasWater) { sfx('splash'); emit(_v1.copy(player.pos).setY(-0.3), 30, 1.5, 1.8, 2, 4, 0.8); }
  if (player.inWater && player.moving && Math.random() < dt * 8) emit(_v1.copy(player.pos).setY(-0.3), 3, 1.2, 1.5, 1.8, 2, 0.5);
  if (S.time - player.lastHurt > 7 && player.hp < 75) player.hp = Math.min(75, player.hp + dt * 3);
  player.walkPh += dt * Math.hypot(player.vx, player.vz) * 1.6;
  pm.g.position.copy(player.pos); pm.g.rotation.y = yaw; pm.g.rotation.x = 0;
  player.kick = Math.max(0, player.kick - dt * 9); player.flinch = Math.max(0, player.flinch - dt * 4); player.land = Math.max(0, player.land - dt * 4);
  const aimPose = !player.sprint && !player.emote && !buildMode; const it = player.slots[player.cur];
  animHuman(pm, player.walkPh, player.moving ? (player.sprint ? 1.6 : player.crouch > 0.5 ? 0.7 : 1) : 0, aimPose, dt);
  const rl = player.reloading && it && WEAP[it.id].reload ? 1 - player.reloadT / WEAP[it.id].reload : -1;
  poseHuman(pm, { crouch: Math.max(player.crouch, player.land * 0.35), air: !player.onGround && !player.inWater, aim: aimPose, emote: player.emote, reload: rl, kick: player.kick, flinch: player.flinch, lookPitch: aimPose ? -pitch * 0.45 : 0 }, S.time);
  if (player.meleeT > 0) { player.meleeT -= dt; pm.rArm.rotation.x = 1.35 + Math.sin((0.3 - player.meleeT) / 0.3 * Math.PI) * 1.2; }
  setGunVisibleForPose();
}
function setGunVisibleForPose() { const m = player.model; if (player.emote) m.gun.visible = false; else if (!buildMode && player.slots[player.cur]) m.gun.visible = true;
  if (player.sprint && !player.emote) { m.gun.position.set(0.22, 1.02, -0.18); m.gun.rotation.set(-1.0, 0.3, 0); m.rArm.rotation.x = 0.35; m.rElb.rotation.x = 1.0; } }
function updWeapons(dt) { player.fireCd -= dt; if (player.reloading) { player.reloadT -= dt; if (player.reloadT <= 0) finishReload(); }
  const it = player.slots[player.cur];
  if (!player.inCar && !player.dead) { if (buildMode) { buildCd -= dt; if (mouse.l && buildCd <= 0) { placeBuild(); buildCd = 0.13; } } else if (mouse.l && it) { const w = WEAP[it.id]; if (w.auto || w.melee || mouse.lPressed) fireWeapon(); } } }

// ---------- camara
const camPos = new THREE.Vector3();
function updCamera(dt) {
  const ads = mouse.r && !buildMode && !player.inCar && !player.dead; const it = player.slots[player.cur]; const scope = ads && it && WEAP[it.id].scope;
  let pivot, dist, shoulder;
  if (player.inCar) { const c = player.inCar; if (S.time - lastMouseT > 1.2) { yaw = yaw + wrapA(c.h - yaw) * Math.min(1, dt * 2.5); pitch = damp(pitch, -0.2, 2, dt); } pivot = _v1.copy(c.pos).setY(c.pos.y + c.T.top + 0.4); dist = 5 + c.T.L * 0.6 + Math.abs(c.speed) * 0.06; shoulder = 0; }
  else { pivot = _v1.copy(player.pos).setY(player.pos.y + 1.55 - player.crouch * 0.4); dist = ads ? 2.1 : player.emote ? 4.6 : 4; shoulderX = damp(shoulderX, 0.72 * shoulderSide, 10, dt); shoulder = player.emote ? 0 : shoulderX; }
  camDist = damp(camDist, dist, 10, dt);
  const f = camFwd(_v2); const right = _v3.set(Math.cos(yaw), 0, -Math.sin(yaw)); const base = pivot.clone().addScaledVector(right, shoulder); const back = f.clone().negate();
  let best = camDist; for (const c of rayCands(base, back, camDist + 0.3)) { if (!c.block) continue; const t = rayBox(base.x, base.y, base.z, back.x, back.y, back.z, c, camDist + 0.3); if (t >= 0 && t - 0.3 < best) best = Math.max(0.3, t - 0.3); }
  camPos.copy(base).addScaledVector(back, best); if (camPos.y < -0.1) camPos.y = -0.1;
  camT0 = Math.max(0, _v1.copy(pivot).sub(camPos).dot(f));
  recoilKick = damp(recoilKick, 0, 12, dt); S.shake = damp(S.shake, 0, 6, dt);
  camera.position.copy(camPos); if (S.shake > 0.01) camera.position.add(_v1.randomDirection().multiplyScalar(S.shake * 0.12));
  camera.rotation.set(pitch + recoilKick, yaw, 0);
  const F = SET.fov; const tf = scope ? 16 : ads ? F * 0.72 : player.sprint ? F + 8 : player.inCar ? F + 4 + Math.abs(player.inCar.speed) * 0.25 : F;
  if (Math.abs(camera.far - (SET.draw + 150)) > 1) { camera.far = SET.draw + 150; camera.updateProjectionMatrix(); }
  curFov = damp(curFov, tf, 14, dt); if (Math.abs(camera.fov - curFov) > 0.01) { camera.fov = curFov; camera.updateProjectionMatrix(); }
  $('scope').style.display = scope && curFov < 25 ? 'block' : 'none'; player.model.g.visible = !player.inCar && !(scope && curFov < 30) && best > 0.8;
}

// ---------- cielo, hora y clima
const sunDir = new THREE.Vector3(); let lastEnvElev = 999, lastEnvTurb = 0;
const cDay = new THREE.Color(0x9fb3c8), cGold = new THREE.Color(0xe2a77a), cNight = new THREE.Color(0x0b1120), cStorm = new THREE.Color(0x6d7680), cTmp = new THREE.Color();
function updSky(focus, flash = 0) {
  const ang = (S.tod - 6) / 24 * Math.PI * 2, elev = Math.sin(ang) * 62, az = 90 + (S.tod - 6) / 12 * 180;
  sunDir.setFromSphericalCoords(1, THREE.MathUtils.degToRad(90 - elev), THREE.MathUtils.degToRad(az));
  const turb = 4.5 + S.cloud * 9; const su = sky.material.uniforms; su.sunPosition.value.copy(sunDir); su.turbidity.value = turb; su.rayleigh.value = 1.4 + S.cloud * 1.2;
  const day = clamp((elev + 4) / 14, 0, 1), gold = clamp(1 - Math.abs(elev - 6) / 14, 0, 1) * day * (1 - S.cloud * 0.7); S.night = 1 - day;
  const dim = 1 - S.cloud * 0.72;
  if (elev > -1) { sun.color.setRGB(1, lerp(1, 0.72, gold), lerp(1, 0.5, gold)); sun.intensity = 4.6 * clamp(elev / 8, 0, 1) * dim; _v1.copy(sunDir); }
  else { sun.color.set(0x9db4ff); sun.intensity = 0.45 * clamp((-elev - 1) / 6, 0, 1) * dim; _v1.set(-sunDir.x, Math.abs(sunDir.y) + 0.4, -sunDir.z).normalize(); }
  const tex = (sun.shadow.camera.right * 2) / sun.shadow.mapSize.x; sun.target.position.set(Math.round(focus.x / tex) * tex, 0, Math.round(focus.z / tex) * tex); sun.position.copy(sun.target.position).addScaledVector(_v1, 450);
  hemi.intensity = 0.1 + 0.28 * day + S.cloud * 0.12 * day + flash * 2.5; hemi.color.setRGB(lerp(0.35, 0.8, day), lerp(0.42, 0.88, day), lerp(0.7, 1, day));
  cTmp.copy(cNight).lerp(cDay, day).lerp(cGold, gold * 0.75).lerp(cStorm.clone().multiplyScalar(0.3 + day * 0.7), S.cloud * 0.6); scene.fog.color.copy(cTmp);
  scene.fog.density = Math.max(0.0009 + S.cloud * 0.0006 + S.rain * 0.0022, 1.6 / SET.draw);
  BEAM_MAT.opacity = S.night * 0.07; G.carBeams = SET.carLights;
  renderer.toneMappingExposure = 0.6 + S.night * 0.45;
  const n = S.night; for (const f of ALL_EMISSIVE.facades) f.emissiveIntensity = 0.04 + n * 1.1 + gold * 0.1; for (const f of ALL_EMISSIVE.houses) f.emissiveIntensity = 0.03 + n * 1.3; for (const f of ALL_EMISSIVE.shops) f.emissiveIntensity = 0.3 + n * 1.6;
  for (const m of M.signs) m.emissiveIntensity = 0.6 + n * 2.6; for (const m of ALL_EMISSIVE.extra) m.emissiveIntensity = m.userData.day + n * m.userData.night; for (const m of M.ads) m.emissiveIntensity = 0.3 + n * 1.8; for (const m of M.crown) m.emissiveIntensity = n * 4; M.canopy.emissiveIntensity = 0.2 + n * 2.5;
  M.lamp.emissiveIntensity = n > 0.35 || S.cloud > 0.85 ? 9 : 0.2; M.pool.opacity = n * 0.55; M.headl.emissiveIntensity = 0.4 + n * 4; M.taill.emissiveIntensity = 0.5 + n * 3; M.taxiSign.emissiveIntensity = 0.5 + n * 3;
  stars.material.opacity = clamp(n * 1.2 - 0.2, 0, 1) * (1 - S.cloud); stars.position.copy(camera.position); stars.scale.setScalar(Math.min(1, (camera.far * 0.9) / 3000)); S.dayK = day * (1 - S.cloud * 0.8);
  scene.environmentIntensity = (0.25 + 0.4 * day) * (1 - S.cloud * 0.3);
  if (Math.abs(elev - lastEnvElev) > 1.2 || Math.abs(turb - lastEnvTurb) > 1) { lastEnvElev = elev; lastEnvTurb = turb; const eu = envSky.material.uniforms; eu.sunPosition.value.copy(sunDir); eu.turbidity.value = turb; eu.rayleigh.value = su.rayleigh.value; if (envRT) envRT.dispose(); envRT = pmrem.fromScene(envScene); scene.environment = envRT.texture; }
}
const ZONE_NAMES = { downtown: 'Distrito Financiero', midtown: 'Midtown', residential: 'Barrio Residencial', industrial: 'Zona Industrial', oldtown: 'Casco Viejo', suburb: 'Las Lomas (suburbios)', resort: 'Paseo Sur', market: 'Barrio del Mercado' };
const MAPCOL = { residential: '#55604f', suburb: '#5a6a4c', industrial: '#5a5650', oldtown: '#6e5f4e', resort: '#5d5a6e', market: '#6e4e4a' };
const TYPE_NAMES = { central: 'Plaza Libertad', park: 'Parque', stadium: 'Estadio Municipal', hospital: 'Hospital Central', police: 'Comisaría', church: 'Catedral', mall: 'Centro Comercial', campus: 'Universidad', construction: 'Obra en construcción', garage: 'Parking', neon: 'Distrito Neón' };
function zoneName(p) { const L = Math.max(Math.abs(p.x), Math.abs(p.z)); if (onPier(p.x, p.z)) return 'Puerto'; if (L > HALF + RW / 2) return L > ISLAND ? 'Mar' : 'Playa'; const i = Math.floor((p.x + HALF) / P), j = Math.floor((p.z + HALF) / P); const b = blocks[clamp(i, 0, N - 1) * N + clamp(j, 0, N - 1)]; return TYPE_NAMES[b.type] || ZONE_NAMES[b.zone]; }

// ---------- minimapa y mapa completo
function drawMap(ctx, size, sc, cx, cz, rot, full) {
  const c = ctx, hs = size / 2; c.clearRect(0, 0, size, size); c.save(); if (!full) { c.beginPath(); c.arc(hs, hs, hs - 1, 0, Math.PI * 2); c.clip(); }
  c.fillStyle = '#1d4a5e'; c.fillRect(0, 0, size, size); c.translate(hs, hs); if (rot) c.rotate(yaw); c.scale(sc, sc); c.translate(-cx, -cz);
  c.fillStyle = '#d8c597'; c.fillRect(-ISLAND, -ISLAND, 2 * ISLAND, 2 * ISLAND); c.fillStyle = '#2b3037'; const E = HALF + RW / 2; c.fillRect(-E, -E, 2 * E, 2 * E);
  c.fillStyle = '#8a8d90'; for (const p of piers) c.fillRect(p.x0, p.z0, p.x1 - p.x0, p.z1 - p.z0);
  for (const b of blocks) { c.fillStyle = b.type === 'park' ? '#3b5a34' : b.type === 'stadium' ? '#4a7a3a' : b.type === 'plaza' || b.type === 'yard' || b.type === 'construction' ? '#6a6455' : b.type === 'hospital' ? '#7a5a5a' : b.type === 'police' ? '#4a5a7a' : MAPCOL[b.zone] || '#4f545b'; c.fillRect(b.x0, b.z0, b.x1 - b.x0, b.z1 - b.z0); }
  c.fillStyle = '#7a8089'; for (const r of bRects) c.fillRect(r.x, r.z, r.w, r.d);
  for (const z of warZones) { c.fillStyle = 'rgba(255,40,40,.22)'; c.beginPath(); c.arc(z.x, z.z, 34, 0, 7); c.fill(); }
  const u = 1 / sc;
  c.fillStyle = '#c08a4a'; for (const pc of pieces.values()) c.fillRect(pc.center.x - 2, pc.center.z - 2, 4, 4);
  for (const ch of chests) { if (ch.open) continue; c.fillStyle = '#ffc21a'; c.fillRect(ch.x - 3 * u, ch.z - 3 * u, 6 * u, 6 * u); }
  if (!full) { for (const cr of cars) { if (cr.wreck || !cr.m.g.visible) continue; c.fillStyle = cr === player.inCar ? '#fff' : cr.type === 'police' ? '#5a8cff' : '#4aa8ff'; c.fillRect(cr.pos.x - 2.5, cr.pos.z - 2.5, 5, 5); }
    c.fillStyle = 'rgba(255,255,255,.5)'; for (const p of peds) if (!p.dead) c.fillRect(p.pos.x - 1, p.pos.z - 1, 2, 2); }
  for (const e of enemies) { if (e.dead) continue; if (e.state !== 'combat' && Math.hypot(e.pos.x - cx, e.pos.z - cz) > 110 && !full) continue; c.fillStyle = e.state === 'combat' ? '#ff3030' : '#c05050'; c.beginPath(); c.arc(e.pos.x, e.pos.z, 4 * u * (full ? 0.8 : 1), 0, 7); c.fill(); }
  for (const r of NET.players.values()) { if (!r.seen) continue; c.fillStyle = '#5fe08a'; c.strokeStyle = '#000'; c.lineWidth = u; c.beginPath(); c.arc(r.pos.x, r.pos.z, 5 * u, 0, 7); c.fill(); c.stroke(); }
  c.restore(); c.save();
  if (full) { const px = hs + (player.pos.x - cx) * sc, pz = hs + (player.pos.z - cz) * sc; c.translate(px, pz); c.rotate(-yaw); } else c.translate(hs, hs);
  c.fillStyle = '#fff'; c.strokeStyle = '#000'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(0, -9); c.lineTo(6.5, 7); c.lineTo(0, 3); c.lineTo(-6.5, 7); c.closePath(); c.fill(); c.stroke(); c.restore();
  if (!full) { const nx = hs + Math.sin(yaw) * (hs - 16), ny = hs - Math.cos(yaw) * (hs - 16); c.fillStyle = '#ffd43b'; c.font = 'bold 14px Segoe UI'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('N', nx, ny); }
}
const mctx = $('mini').getContext('2d'), bctx = $('bigmap').getContext('2d');

// ---------- HUD
function updHUD() {
  setT('sht', Math.ceil(player.shield)); setT('hpt', Math.ceil(Math.max(0, player.hp))); $('shf').style.width = player.shield + '%'; $('hpf').style.width = Math.max(0, player.hp) + '%';
  setT('mats', player.mats); setT('cash', '$' + player.cash); setT('kills', 'Bajas: ' + S.kills);
  const st = S.stars; if (hudC.stars !== st) { hudC.stars = st; $('stars').innerHTML = `<b>${'★'.repeat(st)}</b>${'★'.repeat(5 - st)}`; }
  const it = player.slots[player.cur], w = it && WEAP[it.id];
  if (player.inCar) { setT('amag', ''); setT('ares', ''); } else if (w && w.mag) { setT('amag', it.mag); setT('ares', '/ ' + it.res); } else { setT('amag', '∞'); setT('ares', ''); }
  $('reload').style.display = player.reloading ? 'block' : 'none';
  const pr = S.prompt; const ph = pr ? `<b>${pr.k}</b>${pr.t}` : ''; if (hudC.prompt !== ph) { hudC.prompt = ph; $('prompt').innerHTML = ph; $('prompt').style.display = pr ? 'block' : 'none'; }
  $('buildui').style.display = buildMode ? 'flex' : 'none'; [...$('buildui').children].forEach(s => s.classList.toggle('on', s.dataset.t === buildType));
  const sp = w && !w.melee && !buildMode ? currentSpread(w) : 0.01; $('cross').style.transform = `scale(${clamp(0.7 + sp * 25, 0.7, 3)})`; $('cross').style.display = player.inCar || player.dead ? 'none' : 'block';
  $('speed').style.display = player.inCar ? 'block' : 'none'; if (player.inCar) $('speed').firstChild.nodeValue = Math.round(Math.abs(player.inCar.speed) * 3.6) + ' ';
  $('hitm').style.opacity = hitmT > 0 ? 1 : 0; $('dmg').style.opacity = Math.min(1, dmgT * 1.6 + (player.hp < 30 ? 0.35 + Math.sin(S.time * 5) * 0.1 : 0)); $('dmgdir').style.opacity = dmgDirT;
  const hh = Math.floor(S.tod), mm = Math.floor((S.tod - hh) * 60); const wi = S.weather === 'lluvia' ? '🌧' : S.weather === 'nublado' ? '☁' : (S.night > 0.5 ? '🌙' : '☀');
  setT('clock', `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}  ${wi}  ${zoneName(player.pos)}`);
  if (NET.on) setT('netind', `🌐 Online · ${NET.players.size + 1} jugador(es) · ${NET.ping} ms · ${keyName(BINDS.chat)}: chat · ${keyName(BINDS.scores)}: tabla`);
}

// ---------- opciones graficas (cada una por separado)
let composer = null;
const SHADOW = { off: null, baja: [1024, 60], media: [2048, 85], alta: [4096, 110], ultra: [4096, 150] };
const curPR = () => Math.min(devicePixelRatio * SET.scale, 3);
function applyGraphics() {
  const pr = curPR(); renderer.setPixelRatio(pr); renderer.setSize(innerWidth, innerHeight);
  const sh = SHADOW[SET.shadows]; const wantShadows = !!sh;
  if (renderer.shadowMap.enabled !== wantShadows) { renderer.shadowMap.enabled = wantShadows; scene.traverse(o => { if (o.material) for (const m of [].concat(o.material)) m.needsUpdate = true; }); }
  sun.castShadow = wantShadows;
  if (sh) { const [ms, r] = sh; if (sun.shadow.mapSize.x !== ms) { sun.shadow.mapSize.set(ms, ms); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } }
    Object.assign(sun.shadow.camera, { left: -r, right: r, top: r, bottom: -r }); sun.shadow.camera.updateProjectionMatrix(); G.shadowR = r * 0.75; } else G.shadowR = 0;
  composer = buildComposer(renderer, scene, camera, SET, pr);
  applySurface(SET.normals, { baja: 1, media: 4, alta: 8, ultra: 16 }[SET.textures] || 8);
  camera.far = SET.draw + 150; camera.updateProjectionMatrix();
  $('fps').style.display = SET.showFps ? 'block' : 'none'; S.sens = SET.sens; S.vol = SET.vol;
}
let resizeT = 0;
addEventListener('resize', () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); clearTimeout(resizeT); resizeT = setTimeout(() => { if (composer) applyGraphics(); }, 150); });

// ---------- guardado
const SAVE_KEY = 'ciudadlibre_save_v1';
function saveGame() { if (!S.started) return; try { localStorage.setItem(SAVE_KEY, JSON.stringify({ v: 4, cash: player.cash, mats: player.mats, kills: S.kills, slots: player.slots, tod: S.tod, pos: player.inCar ? null : player.pos.toArray(), story: storySave() })); } catch (e) { } }
function loadGame() { try { const d = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null'); if (!d) return false; player.cash = d.cash || 0; player.mats = d.mats ?? 300; S.kills = d.kills || 0; if (Array.isArray(d.slots)) player.slots = d.slots.map(s => s && WEAP[s.id] ? s : null); if (!player.slots[0]) player.slots[0] = { id: 'pickaxe' };
  S.tod = d.tod ?? S.tod; if (d.pos && (Math.max(Math.abs(d.pos[0]), Math.abs(d.pos[2])) < WLIM || onPier(d.pos[0], d.pos[2]))) player.pos.fromArray(d.pos); storyLoad(d.story); return true; } catch (e) { return false; } }
const hasStorySave = () => { try { const d = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null'); return !!(d && d.story); } catch (e) { return false; } };

// ---------- entrada (acciones reasignables)
const cvs = renderer.domElement;
function lockPointer() { try { const p = cvs.requestPointerLock(); if (p && p.catch) p.catch(() => { }); } catch (e) { } }
let chatOpen = false, bindWait = null;
function clearKeys() { for (const k in keys) keys[k] = false; syncActions(keys); mouse.l = mouse.r = false; }
addEventListener('keydown', e => {
  if (bindWait) { e.preventDefault(); if (e.code !== 'Escape') { for (const a in BINDS) if (BINDS[a] === e.code && a !== bindWait) BINDS[a] = BINDS[bindWait]; BINDS[bindWait] = e.code; saveSettings(); } bindWait = null; renderBinds(); return; }
  if (chatOpen || S.state !== 'play') return;
  keys[e.code] = true; syncActions(keys);
  if (['Space', 'Tab', 'ControlLeft', 'ControlRight', 'AltLeft'].includes(e.code) || actionOf(e.code)) e.preventDefault(); if (e.repeat) return;
  if (e.code.startsWith('Digit')) { const n = +e.code.slice(5) - 1; if (n >= 0 && n < 6) { selectSlot(n); player.emote = null; } }
  const act = actionOf(e.code);
  switch (act) {
    case 'reload': startReload(); break;
    case 'build': if (!player.inCar && !player.dead) { buildMode = !buildMode; player.reloading = false; player.emote = null; updHotbar(); } break;
    case 'wall': case 'ramp': case 'floor': if (!player.inCar && !player.dead) { buildType = act; player.emote = null; if (!buildMode) { buildMode = true; updHotbar(); } } break;
    case 'interact': if (S.prompt && S.prompt.act) S.prompt.act(); break;
    case 'vehicle': if (!player.dead) { player.emote = null; enterCar(); } break;
    case 'map': S.bigMap = !S.bigMap; $('mapwrap').style.display = S.bigMap ? 'flex' : 'none'; break;
    case 'shoulder': shoulderSide = -shoulderSide; break;
    case 'dance': case 'wave': if (!player.inCar && !player.dead && player.onGround) { player.emote = player.emote === act ? null : act; player.reloading = false; buildMode = false; updHotbar(); } break;
    case 'chat': if (NET.on) openChat(); else toast('El chat funciona en partidas online', '#9aa3ad'); break;
    case 'scores': if (NET.on) { $('scores').style.display = 'block'; renderScores(); } break;
  }
});
addEventListener('keyup', e => { keys[e.code] = false; syncActions(keys); if (e.code === BINDS.scores) $('scores').style.display = 'none'; });
addEventListener('blur', clearKeys);
cvs.addEventListener('mousedown', e => { if (S.state !== 'play' || chatOpen) return; if (document.pointerLockElement !== cvs) { lockPointer(); return; } if (e.button === 0) { mouse.l = true; mouse.lPressed = true; } if (e.button === 2) mouse.r = true; });
addEventListener('mouseup', e => { if (e.button === 0) { mouse.l = false; mouse.lPressed = false; } if (e.button === 2) mouse.r = false; });
addEventListener('contextmenu', e => e.preventDefault());
addEventListener('mousemove', e => { if (document.pointerLockElement !== cvs || S.state !== 'play') return; const it = player.slots[player.cur]; const sens = 0.0022 * SET.sens * (mouse.r ? (it && WEAP[it.id].scope ? 0.25 : 0.6) : 1);
  yaw -= e.movementX * sens; pitch = clamp(pitch - e.movementY * sens * (SET.invertY ? -1 : 1), -1.25, 1.1); lastMouseT = S.time; });
addEventListener('wheel', e => { if (S.state !== 'play' || buildMode || chatOpen) return; const d = e.deltaY > 0 ? 1 : -1; let i = player.cur; for (let k = 0; k < 6; k++) { i = (i + d + 6) % 6; if (player.slots[i]) { selectSlot(i); break; } } });
function onHidden() { if (S.state === 'play') pause(); else muteAll(); }
document.addEventListener('visibilitychange', () => { if (document.hidden) onHidden(); });
if (window.desktop && window.desktop.onVisibility) window.desktop.onVisibility(v => { if (!v) onHidden(); });
document.addEventListener('pointerlockchange', () => { if (document.pointerLockElement !== cvs && S.state === 'play' && !chatOpen) pause(); });
function pause() { S.state = 'pause'; $('menu').style.display = 'flex'; $('play').textContent = 'CONTINUAR'; $('msub').textContent = NET.on ? 'Pausa — sigues conectado (los demás pueden verte)' : 'Pausa — partida guardada'; clearKeys(); muteAll(); saveGame(); $('scores').style.display = 'none'; }

// ---------- chat y tabla de jugadores (online)
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
function openChat() { chatOpen = true; clearKeys(); const i = $('chatin'); i.style.display = 'block'; i.value = ''; setTimeout(() => i.focus(), 0); }
function closeChat() { chatOpen = false; const i = $('chatin'); i.blur(); i.style.display = 'none'; }
$('chatin').addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') { const v = $('chatin').value.trim(); if (v) netSend({ t: 'chat', msg: v }); closeChat(); } else if (e.key === 'Escape') { e.preventDefault(); closeChat(); } });
G.netChat = (name, msg) => { const d = document.createElement('div'); d.innerHTML = `<b>${esc(name)}:</b> ${esc(msg)}`; $('chatlog').appendChild(d); while ($('chatlog').children.length > 8) $('chatlog').firstChild.remove(); setTimeout(() => d.remove(), 15000); sfx('pick'); };
function renderScores() { const rows = (NET.scores.length ? NET.scores : [{ id: NET.id, name: SET.name, kills: 0, deaths: 0, ping: NET.ping }]).slice().sort((a, b) => b.kills - a.kills);
  $('scorebody').innerHTML = rows.map(r => `<tr class="${r.id === NET.id ? 'me' : ''}"><td>${esc(r.name)}</td><td>${r.kills}</td><td>${r.deaths}</td><td>${r.id === NET.id ? NET.ping : r.ping} ms</td></tr>`).join(''); }

// ---------- menu: pestanas, graficos, controles, online, audio
function showTab(t) { document.querySelectorAll('.tabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === t)); document.querySelectorAll('.tab').forEach(s => s.classList.toggle('on', s.id === 'tab-' + t)); }
document.querySelectorAll('.tabs button').forEach(b => b.addEventListener('click', () => showTab(b.dataset.tab)));
function renderGfx() {
  const g = $('gfxgrid'); g.innerHTML = '';
  for (const [k, label, opts] of GFX_OPTIONS) { const l = document.createElement('label'); l.append(label + ' '); const s = document.createElement('select');
    for (const [v, n] of opts) { const o = document.createElement('option'); o.value = JSON.stringify(v); o.textContent = n; s.appendChild(o); }
    s.value = JSON.stringify(SET[k]); if (s.selectedIndex < 0) { const o = document.createElement('option'); o.value = JSON.stringify(SET[k]); o.textContent = String(SET[k]); s.appendChild(o); s.value = o.value; }
    s.addEventListener('change', () => { const v = JSON.parse(s.value); if (k === 'preset') { if (v === 'custom') SET.preset = 'custom'; else applyPreset(v); } else { SET[k] = v; SET.preset = 'custom'; } saveSettings(); applyGraphics(); renderGfx(); });
    l.appendChild(s); g.appendChild(l); }
}
function renderBinds() {
  const b = $('binds'); b.innerHTML = '';
  for (const [a, label] of ACTIONS) { const d = document.createElement('div'); const sp = document.createElement('span'); sp.textContent = label; const btn = document.createElement('button');
    btn.textContent = bindWait === a ? 'Pulsá una tecla…' : keyName(BINDS[a]); if (bindWait === a) btn.className = 'wait'; btn.addEventListener('click', () => { bindWait = a; renderBinds(); }); d.append(sp, btn); b.appendChild(d); }
  $('helpkeys').innerHTML = [['Ratón', 'Apuntar / mirar'], ['Clic izq.', 'Disparar / construir'], ['Clic der.', 'Apuntar con mira'], ['1-6 / Rueda', 'Cambiar arma'],
    ...ACTIONS.filter(a => a[0] !== 'timefast').map(([a, l]) => [keyName(BINDS[a]), l]), ['F11', 'Pantalla completa'], ['Esc', 'Pausa']].map(([k, l]) => `<div><b>${esc(k)}</b>${esc(l)}</div>`).join('');
  $('mapkey').textContent = keyName(BINDS.map); [...$('buildui').children].forEach(s => { const t = s.dataset.t; s.textContent = `${keyName(BINDS[t === 'exit' ? 'build' : t])} · ${{ wall: 'Pared', ramp: 'Rampa', floor: 'Suelo', exit: 'Salir' }[t]}`; });
}
$('resetbinds').addEventListener('click', () => { resetBinds(); saveSettings(); renderBinds(); });
$('sens').addEventListener('input', e => { SET.sens = +e.target.value; S.sens = SET.sens; saveSettings(); });
$('invy').addEventListener('change', e => { SET.invertY = e.target.value === '1'; saveSettings(); });
$('vol').addEventListener('input', e => { SET.vol = +e.target.value; setVolume(SET.vol); saveSettings(); });
// online
let hostInfo = null;
const look = () => ({ shirt: SET.shirt, pants: SET.pants, skin: SET.skin, hair: SET.hair });
for (const [id, k] of [['cshirt', 'shirt'], ['cpants', 'pants'], ['cskin', 'skin'], ['chair', 'hair']]) $(id).addEventListener('change', () => { SET[k] = $(id).value; saveSettings(); rebuildPlayer(); });
$('pname').addEventListener('input', () => { SET.name = $('pname').value.trim() || 'Jugador'; saveSettings(); });
$('srvaddr').addEventListener('input', () => { SET.server = $('srvaddr').value.trim(); saveSettings(); });
G.netStatus = () => { let s = NET.status; if (hostInfo) s += `\nTu servidor está abierto en el puerto ${hostInfo.port}. Tus amigos se conectan a: ${hostInfo.ips.map(ip => ip + ':' + hostInfo.port).join('  ·  ') || '(sin red detectada)'}`; $('netstat').textContent = s; $('netind').style.display = NET.on ? 'block' : 'none'; };
$('join').addEventListener('click', () => { netConnect(SET.server || 'localhost:7777', SET.name, look()); });
$('host').addEventListener('click', async () => { if (!window.desktop || !window.desktop.host) { NET.status = 'Crear servidor solo está disponible en la versión de escritorio (.exe).'; G.netStatus(); return; }
  NET.status = 'Abriendo servidor…'; G.netStatus(); const r = await window.desktop.host(7777); if (!r.ok) { NET.status = 'No se pudo crear el servidor: ' + r.error; G.netStatus(); return; }
  hostInfo = r; netConnect('localhost:' + r.port, SET.name, look()); });
$('leave').addEventListener('click', async () => { netDisconnect(); if (hostInfo && window.desktop) { await window.desktop.unhost(); hostInfo = null; } G.netStatus(); });
$('play').addEventListener('click', () => { initAudio(); setVolume(SET.vol);
  if (!S.started && !hasStorySave()) { $('menu').style.display = 'none'; showIntro(); return; }
  if (!S.started) startGame(); S.state = 'play'; $('menu').style.display = 'none'; $('hud').style.display = 'block'; lockPointer(); });
// ---------- introduccion: historia y forma de llegar
function showIntro() { $('lore').innerHTML = LORE.map(p => `<p>${esc(p)}</p>`).join(''); $('arrivals').innerHTML = '';
  for (const [k, a] of Object.entries(ARRIVALS)) { const b = document.createElement('button'); b.innerHTML = `<b>${esc(a.name)}</b><i>Llegás a: ${esc(a.place)}</i><span>${esc(a.desc)}</span>`; b.addEventListener('click', () => beginStory(k)); $('arrivals').appendChild(b); }
  $('intro').style.display = 'flex'; }
function beginStory(kind) { $('intro').style.display = 'none'; newStory(kind); S.started = true; player.cash = 0; player.mats = 300; S.kills = 0; S.tod = kind === 'avion' ? 10.5 : kind === 'barco' ? 16.5 : 18.4;
  spawnCar('sport', 12, 22, 0, false); updHotbar(); $('hud').style.display = 'none'; S.state = 'cine'; startArrival(kind, player, (y) => { yaw = y; pitch = -0.08; }); }
function endCine() { S.state = 'play'; $('hud').style.display = 'block'; saveGame(); toast(`Objetivo: juntar $1.000.000 y pagárselo a Vargas en la casa de empeños del Casco Viejo`, '#ffd43b');
  toast(`Robá tiendas, cajeros, joyerías y el Banco Central. Mantené ${keyName(BINDS.interact)} para robar.`, '#4aa8ff'); toast('Hacé clic para tomar el control', '#9aa3ad'); }
G.onWin = () => { $('endtext').textContent = `Le pagaste el último dólar a Iván Vargas. ${S.robs} robos, ${S.kills} bajas y ${Math.floor(S.hours / 24) + 1} días después, la deuda de tu hermano está saldada. Ciudad Libre ya no te debe nada… y vos tampoco a ella.`; document.exitPointerLock?.(); $('ending').style.display = 'flex'; S.state = 'pause'; };
$('endok').addEventListener('click', () => { $('ending').style.display = 'none'; S.state = 'play'; lockPointer(); });
addEventListener('keydown', e => { if (S.state === 'cine' && (e.code === 'Space' || e.code === 'Enter' || e.code === 'Escape')) { e.preventDefault(); skipCine(player); } });
$('newgame').addEventListener('click', () => { if (confirm('¿Borrar la partida guardada y empezar de cero? (tus opciones y controles se conservan)')) { localStorage.removeItem(SAVE_KEY); location.reload(); } });
$('quit').addEventListener('click', () => { saveGame(); netDisconnect(); if (window.desktop) window.desktop.quit(); else window.close(); });
function initMenu() { renderGfx(); renderBinds(); $('sens').value = SET.sens; $('invy').value = SET.invertY ? '1' : '0'; $('vol').value = SET.vol;
  $('pname').value = SET.name; $('srvaddr').value = SET.server; $('cshirt').value = SET.shirt; $('cpants').value = SET.pants; $('cskin').value = SET.skin; $('chair').value = SET.hair; G.netStatus(); }

// ---------- inicio
function startGame() {
  S.started = true; const loaded = loadGame();
  spawnCar('sport', 12, 22, 0, false);
  updHotbar(); toast(loaded ? 'Partida cargada. ¡Bienvenido de vuelta!' : 'Bienvenido a Ciudad Libre. Busca cofres dorados 🟨', '#ffd43b');
  toast(`${keyName(BINDS.map)}: mapa · ${keyName(BINDS.vehicle)}: robar coche · ${keyName(BINDS.dance)}: bailar`, '#4aa8ff');
}

// ---------- bucle principal
let bloodScr = 0; const setSirenOff = () => { if (AC) updStorySirenOff(); }; function updStorySirenOff() { try { G.sirenOff?.(); } catch (e) { } }
const clock = new THREE.Clock(); let fpsT = 0, fpsN = 0, miniT = 0, bigT = 0, saveT = 60, frameAcc = 0, lastFlash = 0;
function myState() {
  const it = player.slots[player.cur], w = it && WEAP[it.id], c = player.inCar;
  return { p: (c ? c.pos : player.pos).toArray().map(v => +v.toFixed(2)), y: +(c ? c.h : yaw).toFixed(3), pi: +pitch.toFixed(2), mv: player.moving ? (player.sprint ? 2 : 1) : 0,
    aim: !player.sprint && !player.emote && !buildMode ? 1 : 0, cr: +player.crouch.toFixed(2), air: player.onGround ? 0 : 1, em: player.emote,
    rl: player.reloading && w && w.reload ? +(1 - player.reloadT / w.reload).toFixed(2) : -1, w: !buildMode && !player.emote && it ? it.id : null, dead: player.dead ? 1 : 0,
    car: c ? { ty: c.type, c: c.m.body.material.color.getHex() } : null };
}
function update(dt) {
  G.timeScale = A.timefast && !NET.on ? 40 : 1; S.time += dt; S.tod = (S.tod + dt / 90 * G.timeScale) % 24; G.playing = true;
  const focus = player.inCar ? player.inCar.pos : player.pos;
  updPlayer(dt); updWeapons(dt); updCars(dt, focus, A, SET.cars); updEnemies(dt); updSpawner(dt, focus); updPeds(dt, focus, SET.peds); updRockets(dt); updLoot(dt, focus); updPieces(dt);
  if (S.time - S.lastCombat > 25 && S.heat > 0) { S.heat = Math.max(0, S.heat - dt * 0.15); S.stars = Math.min(5, Math.floor(S.heat / 3)); }
  updCamera(dt); const flash = updWeather(dt); lastFlash = flash; updSky(focus, flash); updWorld(dt, focus); updGhost();
  const coast = clamp((Math.max(Math.abs(focus.x), Math.abs(focus.z)) - HALF) / 80, 0, 1); setAmbient(S.rain, coast, 1 - coast); setEngine(!!player.inCar, player.inCar ? player.inCar.speed : 0);
  S.prompt = findPrompt(); hitmT -= dt; dmgT = Math.max(0, dmgT - dt); dmgDirT = Math.max(0, dmgDirT - dt * 1.2);
  miniT -= dt; if (miniT <= 0) { miniT = 1 / 15; drawMap(mctx, 200, 0.6, focus.x, focus.z, true, false); }
  if (S.bigMap) { bigT -= dt; if (bigT <= 0) { bigT = 0.25; drawMap(bctx, 720, 700 / (2 * WLIM + 120), 30, 0, false, true); } }
  saveT -= dt; if (saveT <= 0) { saveT = 60; saveGame(); }
  netTick(dt, myState()); setHumanShadow(player.model, !!G.shadowR); updStory(dt, player);
  bloodScr = Math.max(0, bloodScr - dt * 0.22); $('bloodscr').style.opacity = player.dead ? 0.9 : bloodScr * 0.9 + (player.hp < 30 ? 0.25 : 0);
  updHUD();
}
function loop() {
  requestAnimationFrame(loop); frameAcc += clock.getDelta();
  if (SET.fps && frameAcc < 1 / SET.fps - 0.0015) return;
  const dt = Math.min(frameAcc, 0.05); frameAcc = 0;
  if (S.state === 'play') update(dt);
  else if (S.state === 'cine') { S.time += dt; S.tod = (S.tod + dt / 90) % 24; updSky(camera.position, 0); updWorld(dt, camera.position); updPeds(dt, camera.position, SET.peds); updCars(dt, camera.position, {}, SET.cars); if (updCine(dt, player)) endCine(); }
  else { G.playing = false; setSirenOff(); if (S.state === 'menu') { S.menuT += dt; const a = S.menuT * 0.03; camera.position.set(Math.sin(a) * 240, 90, Math.cos(a) * 240); camera.lookAt(0, 35, 0); updSky(_v3.set(0, 0, 0)); updWorld(dt, _v3); }
    else if (NET.on) { S.time += dt; S.tod = (S.tod + dt / 90) % 24; netTick(dt, myState()); } }
  netUpdate(dt, S.time); updFx(dt); updNums(dt);
  const blur = !SET.mblur ? 0 : player.inCar ? clamp((Math.abs(player.inCar.speed) - 14) / 40, 0, 1) : player.sprint ? 0.12 : 0;
  updPost(camera, sunDir, S.dayK ?? 1, S.state === 'play' ? blur : 0, S.time, lastFlash * 0.12);
  composer.render(dt); fpsN++; fpsT += dt; if (fpsT > 0.5) { $('fps').textContent = Math.round(fpsN / fpsT) + ' FPS'; fpsN = 0; fpsT = 0; }
}

// generar el mundo tras pintar la pantalla de carga
setTimeout(() => {
  const t0 = performance.now(); const nb = genWorld();
  for (const s of chestSpots) addChest(s[0], s[1], s[2]); addChest(8, 0.25, 4);
  applyGraphics(); initMenu(); updSky(new THREE.Vector3());
  console.log(`Mundo generado en ${Math.round(performance.now() - t0)} ms · ${nb} lotes estáticos · ${colliders.length} colisionadores · ${chestSpots.length} cofres`);
  if (localStorage.getItem(SAVE_KEY)) $('play').textContent = 'CONTINUAR PARTIDA';
  S.state = 'menu'; $('loading').style.display = 'none'; $('menu').style.display = 'flex'; loop();
}, 60);

// API de depuracion (tests automatizados)
window.__g = { G, S, SET, NET, player, enemies, cars, peds, pieces, chests, mouse, keys, A, applyGraphics, camera, scene, renderer, spawnEnemy, renderGfx,
  setYaw: (y, p = pitch) => { yaw = y; pitch = p; },
  step: (n = 60) => { for (let i = 0; i < n; i++) { if (S.state === 'play') update(1 / 60); netUpdate(1 / 60, S.time); updFx(1 / 60); updNums(1 / 60); } updPost(camera, sunDir, S.dayK ?? 1, 0, S.time, 0); composer.render(1 / 60); } };
