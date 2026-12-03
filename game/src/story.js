// =====================================================================
// STORY: la deuda de 1.000.000 con Vargas, robos, cobros y llegada
// =====================================================================
import { THREE, scene, camera, S, G, $, MR, clamp, enemies } from './core.js';
import { POI, makeAirliner } from './world.js';
import { spawnEnemy, alertEnemies, panicPeds, spawnLoot } from './actors.js';
import { animHuman } from './humans.js';
import { sfx, setSiren } from './fx.js';
import { A, BINDS, keyName } from './settings.js';

export const DEBT0 = 1000000, DUE_EVERY = 48, DUE_MIN = 50000;
export const STORY = { cine: null, hold: null, holdT: 0, target: null, sirenT: 0, wonShown: false };
const fmt = n => '$' + Math.round(n).toLocaleString('es-AR');

export const LORE = [
  'Hace tres años tu hermano Leo le pidió prestado un millón de dólares a Iván Vargas, el prestamista que controla el puerto de Ciudad Libre, para salvar el taller de la familia.',
  'El taller cerró igual. Leo desapareció una noche de lluvia y nadie volvió a saber de él. La deuda pasó a tu nombre.',
  'Vargas te dejó un mensaje: «Un millón. Cada dos días paso a cobrar, como mínimo cincuenta mil. Si no pagás, mando a los muchachos».',
  'No tenés trabajo, no tenés amigos en la ciudad y no tenés tiempo. Tiendas, cajeros, joyerías, el Banco Central… Todo lo que brilla en Ciudad Libre puede pagar tu libertad.',
];
export const ARRIVALS = {
  avion: { name: 'En avión', place: 'Aeropuerto Internacional', desc: 'Un vuelo barato con escala. Llegás al aeropuerto del oeste, lejos del centro y sin que nadie te espere.' },
  barco: { name: 'En barco', place: 'Puerto de Ciudad Libre', desc: 'Un ferry de carga desde la costa. Bajás en el puerto, justo en el territorio de Vargas.' },
  metro: { name: 'En tren / metro', place: 'Estación Plaza Libertad', desc: 'El tren regional te deja bajo tierra. Subís las escaleras del metro en pleno centro.' },
};

// ---------- estado y guardado
export function newStory(arrival) { S.debt = DEBT0; S.hours = 0; S.nextDue = DUE_EVERY; S.paidPeriod = 0; S.arrival = arrival; S.robs = 0; S.won = false; }
export function storySave() { return { debt: S.debt, hours: S.hours, nextDue: S.nextDue, paidPeriod: S.paidPeriod, arrival: S.arrival, robs: S.robs, won: S.won }; }
export function storyLoad(d) { if (!d || d.debt === undefined) { newStory('metro'); return; } Object.assign(S, { debt: d.debt, hours: d.hours || 0, nextDue: d.nextDue || DUE_EVERY, paidPeriod: d.paidPeriod || 0, arrival: d.arrival || 'metro', robs: d.robs || 0, won: !!d.won }); }

// ---------- robos
const ROB = {
  shop: { verb: 'Robar la caja', time: 4, min: 450, max: 1900, heat: 3.4, cool: 240, weapon: true, alarm: false },
  atm: { verb: 'Reventar el cajero', time: 7, min: 1500, max: 5200, heat: 2.6, cool: 300, weapon: false, alarm: false },
  jewelry: { verb: 'Saquear la joyería', time: 10, min: 12000, max: 32000, heat: 6.2, cool: 480, weapon: true, alarm: true },
  bank: { verb: 'Forzar la bóveda del Banco Central', time: 32, min: 110000, max: 220000, heat: 12, cool: 1200, weapon: true, alarm: true, guards: true },
};
function targets() { const t = []; for (const s of POI.shops) t.push(['shop', s]); for (const s of POI.atms) t.push(['atm', s]); for (const s of POI.jewelry) t.push(['jewelry', s]); if (POI.bank) t.push(['bank', POI.bank]); return t; }
let TG = null;
export function storyPrompt(pl) {
  if (!TG) TG = targets(); const p = pl.pos;
  if (POI.pawn && Math.hypot(POI.pawn.x - p.x, POI.pawn.z - p.z) < 3 && S.debt > 0) return { k: keyName(BINDS.interact), t: pl.cash > 0 ? `Pagarle a Vargas (${fmt(Math.min(pl.cash, S.debt))})` : 'Vargas: «Volvé cuando tengas plata»', hold: pl.cash > 0 ? 1.2 : 0, kind: 'pay' };
  let best = null, bd = 2.6;
  for (const [kind, s] of TG) { const d = Math.hypot(s.x - p.x, s.z - p.z); if (d < bd && Math.abs(p.y) < 2.5) { bd = d; best = [kind, s]; } }
  if (!best) return null; const [kind, s] = best, R = ROB[kind];
  if (s.cool > S.time) return { k: '', t: kind === 'atm' ? 'Cajero vacío' : 'Ya robaste acá — volvé más tarde', hold: 0 };
  const it = pl.slots[pl.cur]; if (R.weapon && (!it || it.id === 'pickaxe')) return { k: '', t: 'Necesitás un arma en la mano para ' + R.verb.toLowerCase(), hold: 0 };
  return { k: keyName(BINDS.interact), t: 'Mantené: ' + R.verb, hold: R.time, kind, s };
}

function startAlarm(kind, s) { const R = ROB[kind]; S.heat += R.heat * 0.5; G.checkStars(); S.lastCombat = S.time; alertEnemies(G.player.pos, 120); panicPeds(G.player.pos, 40); sfx('alarm');
  G.toast(kind === 'bank' ? '🚨 ¡Alarma en el Banco Central! La policía está en camino' : '🚨 ¡Saltó la alarma!', '#ff5050');
  if (R.guards) for (let k = 0; k < 4; k++) spawnEnemy(s.x + MR(-10, 10), s.z + MR(4, 14), null, true); }
function finishRob(kind, s) {
  const R = ROB[kind]; const cash = Math.round(MR(R.min, R.max) / 10) * 10; s.cool = S.time + R.cool; S.robs = (S.robs || 0) + 1;
  G.player.cash += cash; S.heat += R.alarm ? R.heat * 0.5 : R.heat; G.checkStars(); S.lastCombat = S.time; sfx('pick'); sfx('chest');
  G.toast(`💰 ${R.verb.replace('Robar', 'Robaste').replace('Reventar', 'Reventaste').replace('Saquear', 'Saqueaste').replace('Forzar', 'Forzaste')}: +${fmt(cash)}`, '#3fbf4a');
  if (kind === 'bank') for (let k = 0; k < 5; k++) spawnLoot('cash', s.x + MR(-2, 2), 0.25, s.z + MR(0.5, 2.5), null, Math.floor(MR(2000, 6000)));
  if (kind !== 'atm') panicPeds(G.player.pos, 50);
}
function pay(pl) { const amt = Math.min(pl.cash, S.debt); if (amt <= 0) return; pl.cash -= amt; S.debt -= amt; S.paidPeriod += amt; sfx('chest');
  G.toast(`Le pagaste ${fmt(amt)} a Vargas. Deuda restante: ${fmt(S.debt)}`, '#ffd43b');
  if (S.debt <= 0) win(); else if (S.paidPeriod >= DUE_MIN) G.toast('Vargas: «Bien. Nos vemos en el próximo cobro.»', '#9aa3ad'); }

// ---------- cobros de Vargas y final
function sendCollectors(n) { const p = G.player.pos; const zone = { kind: 'cobradores', x: p.x, z: p.z, active: true, cool: 0 };
  for (let k = 0; k < n; k++) { const a = Math.random() * 6.28, d = MR(35, 55); spawnEnemy(p.x + Math.cos(a) * d, p.z + Math.sin(a) * d, { x: p.x, z: p.z }, true, zone); } }
function win() { S.won = true; S.debt = 0; G.onWin?.(); }

// ---------- actualizacion por frame
let warned = false;
export function updStory(dt, pl) {
  if (S.debt === undefined) newStory('metro');
  S.hours += dt / 90 * (G.timeScale || 1);
  // cobro cada 48 h de juego
  if (!S.won && S.hours >= S.nextDue) { if (S.paidPeriod < DUE_MIN) { const n = 3 + Math.min(5, Math.floor(S.hours / DUE_EVERY));
      S.debt = Math.round(S.debt * 1.08); G.toast(`☠ No pagaste el mínimo. Vargas sube la deuda a ${fmt(S.debt)} y manda a sus sicarios`, '#ff5050'); sendCollectors(n); sfx('alarm'); }
    S.nextDue += DUE_EVERY; S.paidPeriod = 0; warned = false; }
  if (!warned && !S.won && S.nextDue - S.hours < 8 && S.paidPeriod < DUE_MIN) { warned = true; G.toast(`📱 Vargas: «En ${Math.ceil(S.nextDue - S.hours)} horas paso a cobrar. Mínimo ${fmt(DUE_MIN)}.»`, '#ffb12b'); }
  // robo en curso (mantener la tecla)
  const pr = S.prompt;
  if (pr && pr.hold > 0 && A.interact && !pl.inCar && !pl.dead) {
    if (STORY.target !== pr.s && !(pr.kind === 'pay' && STORY.kind === 'pay')) { STORY.target = pr.s; STORY.kind = pr.kind; STORY.holdT = 0; if (ROB[pr.kind]?.alarm) startAlarm(pr.kind, pr.s); }
    STORY.holdT += dt; const k = STORY.holdT / pr.hold; $('holdbar').style.display = 'block'; $('holdfill').style.width = Math.min(100, k * 100) + '%'; $('holdtxt').textContent = pr.t.replace('Mantené: ', '');
    if (k >= 1) { if (pr.kind === 'pay') pay(pl); else finishRob(pr.kind, pr.s); STORY.target = null; STORY.kind = null; STORY.holdT = 0; }
  } else { if (STORY.holdT > 0 && STORY.target && ROB[STORY.kind] && !ROB[STORY.kind].alarm && STORY.holdT > 1) { S.heat += 1; G.checkStars(); } STORY.target = null; STORY.kind = null; STORY.holdT = 0; $('holdbar').style.display = 'none'; }
  // sirenas cuando te busca la policia
  setSiren(S.stars > 0 && G.playing ? Math.min(1, 0.35 + S.stars * 0.15) : 0, S.time);
  // HUD del objetivo
  const left = Math.max(0, S.nextDue - S.hours), day = Math.floor(S.hours / 24) + 1;
  $('objective').innerHTML = S.won ? `<b>LIBRE</b> · Pagaste la deuda. La ciudad es tuya.` :
    `<b>Deuda con Vargas: ${fmt(S.debt)}</b><span>Día ${day} · Próximo cobro en ${Math.floor(left)} h ${Math.floor((left % 1) * 60)} min · pagado ${fmt(Math.min(S.paidPeriod, DUE_MIN))} / ${fmt(DUE_MIN)}</span>`;
}

// ---------- llegada a la ciudad (escena corta)
const SUB = (t) => { $('cinetext').textContent = t; $('cinetext').style.opacity = t ? 1 : 0; };
function ferry() { const g = new THREE.Group(); const W = new THREE.MeshStandardMaterial({ color: 0xeeeeee, roughness: 0.5 }), R = new THREE.MeshStandardMaterial({ color: 0x8a1f1a, roughness: 0.6 }), D = new THREE.MeshStandardMaterial({ color: 0x0c1218, roughness: 0.1, metalness: 0.4 });
  const hull = new THREE.Mesh(new THREE.BoxGeometry(12, 4, 44), R); hull.position.y = 0.5; g.add(hull); const deck = new THREE.Mesh(new THREE.BoxGeometry(11, 4, 24), W); deck.position.set(0, 4.5, 4); g.add(deck);
  const bridge = new THREE.Mesh(new THREE.BoxGeometry(9, 3, 8), W); bridge.position.set(0, 8, -4); g.add(bridge); const win = new THREE.Mesh(new THREE.BoxGeometry(9.1, 1, 8.1), D); win.position.set(0, 8.4, -4); g.add(win);
  const bow = new THREE.Mesh(new THREE.ConeGeometry(6, 8, 4), R); bow.rotation.x = -Math.PI / 2; bow.rotation.y = Math.PI / 4; bow.position.set(0, 0.5, -25.5); bow.scale.set(1, 1, 0.5); g.add(bow);
  const stack = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.4, 5, 12), R); stack.position.set(0, 9, 8); g.add(stack);
  g.traverse(o => { if (o.isMesh) o.castShadow = true; }); return g; }
export function startArrival(kind, pl, setYaw) {
  const c = { kind, t: 0, dur: kind === 'metro' ? 7 : 11, obj: null };
  if (kind === 'avion' && POI.airport) { c.obj = makeAirliner(1.15); scene.add(c.obj); const a = POI.airport; c.end = () => { pl.pos.set(a.x, 0.3, a.z); setYaw(-Math.PI / 2); }; }
  else if (kind === 'barco') { c.obj = ferry(); scene.add(c.obj); c.end = () => { pl.pos.set(POI.port.x + 20, 0.6, POI.port.z); setYaw(Math.PI / 2); }; }
  else { const m = POI.metro.find(m => m.main) || POI.metro[0]; c.m = m; c.end = () => { pl.pos.set(m.x - 9, 0.3, m.z); setYaw(Math.PI / 2); }; }
  STORY.cine = c; pl.model.g.visible = kind === 'metro'; $('cine').style.display = 'block';
}
export function updCine(dt, pl) {
  const c = STORY.cine; if (!c) return true; c.t += dt; const t = c.t, k = Math.min(1, t / c.dur);
  if (c.kind === 'avion') { const a = POI.airport, rx = a.rx, Z = a.Z; const land = 6.5; const z = t < land ? Z + 520 - (520 + 60) * (t / land) : Z - 60 - 300 * (1 - Math.pow(1 - Math.min(1, (t - land) / (c.dur - land)), 2));
    const y = t < land ? 4.45 + 95 * Math.pow(1 - t / land, 1.6) : 4.45; c.obj.position.set(rx, y, z); c.obj.rotation.x = t < land ? -0.06 : 0;
    camera.position.set(rx + 38 - k * 10, y + 9 + (1 - k) * 8, z + 34); camera.lookAt(rx, y, z - 6);
    SUB(t < 4 ? 'Vuelo 714 · Aproximación final a Ciudad Libre' : t < 8 ? 'Un millón de dólares. Cada dos días, cincuenta mil.' : 'Bienvenido al Aeropuerto Internacional.'); }
  else if (c.kind === 'barco') { const px = POI.port.x, pz = POI.port.z; const x = px + 460 - 400 * (1 - Math.pow(1 - k, 2)); c.obj.position.set(x + 20, Math.sin(t * 1.3) * 0.25, pz + 24); c.obj.rotation.set(Math.sin(t) * 0.02, Math.PI / 2, Math.sin(t * 0.8) * 0.03);
    camera.position.set(x + 70 - k * 20, 12 - k * 3, pz + 62 - k * 12); camera.lookAt(x + 5, 4, pz + 20);
    SUB(t < 4 ? 'Ferry de carga · Llegando al puerto' : t < 8 ? 'El puerto es de Vargas. Él ya sabe que llegaste.' : 'Puerto de Ciudad Libre.'); }
  else { const m = c.m; const p = Math.min(1, t / (c.dur - 1)); const x0 = m.x - 1.6, top = m.x - 5.2, ex = m.x - 9; const x = x0 + (ex - x0) * p; const y = x > top ? -1.6 + (x0 - x) / (x0 - top) * 1.85 : 0.25;
    pl.pos.set(x, y, m.z); const g = pl.model.g; g.position.copy(pl.pos); g.rotation.y = Math.PI / 2; animHuman(pl.model, t * 7, 1, false, dt);
    camera.position.set(m.x - 14, 2.6, m.z + 5.5); camera.lookAt(x, 1.2 + y * 0.5, m.z);
    SUB(t < 3 ? 'Tren regional · Estación Plaza Libertad' : 'Un millón de dólares. Cada dos días, cincuenta mil.'); }
  if (t >= c.dur) { if (c.obj) scene.remove(c.obj); c.end(); pl.model.g.visible = true; STORY.cine = null; SUB(''); $('cine').style.display = 'none'; return true; }
  return false;
}
export function skipCine(pl) { if (STORY.cine) { STORY.cine.t = STORY.cine.dur; updCine(0, pl); } }
