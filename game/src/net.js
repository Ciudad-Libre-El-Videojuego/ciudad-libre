// =====================================================================
// NET: multijugador online (cliente WebSocket). El servidor corre dentro
// del .exe (Crear servidor) o como servidor dedicado (CiudadLibre.exe --server)
// =====================================================================
import { THREE, scene, camera, S, G, $ } from './core.js';
import { makeHumanoid, animHuman, poseHuman, freeHuman } from './humans.js';
import { makeGunModel } from './weapons.js';
import { makeCarMesh } from './vehicles.js';

export const NET = { ws: null, id: 0, on: false, players: new Map(), scores: [], ping: 0, status: 'Desconectado' };
const col = c => new THREE.Color(c);
const _v = new THREE.Vector3();

function makeRemote(info) {
  const lk = info.look || {}; const m = makeHumanoid({ skin: col(lk.skin || '#e0b08a'), shirt: col(lk.shirt || '#3a8cff'), pants: col(lk.pants || '#2b3d5c'), boots: col('#1d1d1f'), hair: col(lk.hair || '#2a1a10'), pack: col('#4a5a3a') });
  m.gb.visible = m.ga.visible = false; scene.add(m.g);
  const tag = document.createElement('div'); tag.className = 'ntag'; tag.textContent = info.name; $('names').appendChild(tag);
  return { id: info.id, name: info.name, m, tag, pos: new THREE.Vector3(), tgt: new THREE.Vector3(), yaw: 0, tyaw: 0, pitch: 0, st: {}, guns: {}, car: null, carKey: '', phase: 0, seen: false, kills: info.kills || 0, deaths: info.deaths || 0 };
}
function removeRemote(r) { freeHuman(r.m); r.tag.remove(); if (r.car) scene.remove(r.car.g); NET.players.delete(r.id); }

export function netConnect(addr, name, look) {
  netDisconnect(); let url = addr.trim().replace(/\/+$/, '').replace(/^https?:\/\//, m => m === 'https://' ? 'wss://' : 'ws://');
  if (!/^wss?:\/\//.test(url)) { const host = url.split(':')[0]; const local = host === 'localhost' || /^\d+\.\d+\.\d+\.\d+$/.test(host);
    url = (local ? 'ws://' : 'wss://') + url; if (local && !/:\d+$/.test(url.replace(/^wss?:\/\//, ''))) url += ':7777'; }   // IP o localhost: puerto 7777 · dominio de la nube: wss sin puerto
  NET.status = 'Conectando a ' + url + '…'; G.netStatus?.();
  let ws; try { ws = new WebSocket(url); } catch (e) { NET.status = 'Dirección no válida'; G.netStatus?.(); return; }
  NET.ws = ws;
  ws.onopen = () => { ws.send(JSON.stringify({ t: 'hello', name, look })); };
  ws.onmessage = ev => { let m; try { m = JSON.parse(ev.data); } catch (e) { return; } onMsg(m); };
  ws.onclose = () => { if (NET.ws !== ws) return; const was = NET.on; NET.on = false; NET.ws = null; for (const r of [...NET.players.values()]) removeRemote(r); NET.status = was ? 'Se perdió la conexión con el servidor' : 'No se pudo conectar (¿IP, puerto o firewall?)'; G.netStatus?.(); if (was) G.toast('Desconectado del servidor', '#ff5050'); };
  ws.onerror = () => { };
}
export function netDisconnect() { if (NET.ws) { const w = NET.ws; NET.ws = null; try { w.close(); } catch (e) { } } NET.on = false; for (const r of [...NET.players.values()]) removeRemote(r); NET.status = 'Desconectado'; G.netStatus?.(); }
export function send(o) { if (NET.on && NET.ws && NET.ws.readyState === 1) NET.ws.send(JSON.stringify(o)); }

function onMsg(m) {
  switch (m.t) {
    case 'welcome': NET.id = m.id; NET.on = true; S.tod = m.tod; for (const p of m.players) NET.players.set(p.id, makeRemote(p)); NET.status = `Conectado · ${m.players.length + 1} jugador(es)`; G.netStatus?.(); G.toast('Conectado al servidor', '#3fbf4a'); break;
    case 'join': NET.players.set(m.id, makeRemote(m)); G.toast(`${m.name} se unió a la partida`, '#3fbf4a'); G.netStatus?.(); break;
    case 'leave': { const r = NET.players.get(m.id); if (r) { G.toast(`${r.name} salió`, '#9aa3ad'); removeRemote(r); } G.netStatus?.(); break; }
    case 'state': { const r = NET.players.get(m.id); if (!r) return; r.tgt.fromArray(m.p); r.tyaw = m.y; r.pitch = m.pi || 0; r.st = m; if (!r.seen) { r.pos.copy(r.tgt); r.yaw = r.tyaw; r.seen = true; } break; }
    case 'shot': { const r = NET.players.get(m.id); if (!r) return; const a = _v.fromArray(m.a).clone(), b = new THREE.Vector3().fromArray(m.b); G.tracer(a, b); G.muzzleFlash(a, 0.8); G.sfx(m.s || 'rifle', a.distanceTo(G.player.pos)); r.kick = 1; break; }
    case 'boom': G.netBoom?.(new THREE.Vector3().fromArray(m.p), m.r); break;
    case 'hit': G.netHit?.(m); break;
    case 'kill': { NET.scores = m.scores || NET.scores; const k = NET.players.get(m.killer), v = NET.players.get(m.victim); const kn = m.killer === NET.id ? 'Tú' : k ? k.name : '?', vn = m.victim === NET.id ? 'ti' : v ? v.name : '?';
      G.toast(`☠ ${kn} eliminó a ${vn}${m.w ? ' (' + m.w + ')' : ''}`, m.killer === NET.id ? '#ffd43b' : '#ff7a7a'); if (m.killer === NET.id) G.netKillConfirm?.(); break; }
    case 'chat': G.netChat?.(m.id === NET.id ? 'Tú' : (NET.players.get(m.id)?.name || '?'), m.msg); break;
    case 'tod': if (Math.abs(S.tod - m.tod) > 0.05 && Math.abs(S.tod - m.tod) < 23.9) S.tod = m.tod; NET.scores = m.scores || NET.scores; break;
    case 'pong': NET.ping = Math.round(performance.now() - m.ts); break;
  }
}

// ----- envio periodico del estado propio
let sendT = 0, pingT = 0;
export function netTick(dt, me) {
  if (!NET.on) return; sendT -= dt; pingT -= dt;
  if (pingT <= 0) { pingT = 2; send({ t: 'ping', ts: performance.now(), p: NET.ping }); }
  if (sendT <= 0) { sendT = 1 / 20; send({ t: 'state', ...me }); }
}

// ----- dibujar jugadores remotos (interpolados)
export function netUpdate(dt, t) {
  for (const r of NET.players.values()) {
    const s = r.st; r.pos.lerp(r.tgt, Math.min(1, dt * 12)); let dy = r.tyaw - r.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); r.yaw += dy * Math.min(1, dt * 12);
    const inCar = s.car; r.m.g.visible = !inCar && r.seen;
    if (inCar) { const key = s.car.ty + s.car.c; if (r.carKey !== key) { if (r.car) scene.remove(r.car.g); r.car = makeCarMesh(s.car.ty, s.car.c); scene.add(r.car.g); r.carKey = key; }
      r.car.g.visible = true; r.car.g.position.copy(r.pos); r.car.g.rotation.y = r.yaw; }
    else if (r.car) { scene.remove(r.car.g); r.car = null; r.carKey = ''; }
    if (!inCar) {
      const g = r.m.g; g.position.copy(r.pos); g.rotation.y = r.yaw;
      // arma visible
      for (const k in r.guns) r.guns[k].visible = false; if (s.w && !s.dead) { if (!r.guns[s.w]) { r.guns[s.w] = makeGunModel(s.w, G.WEAP?.[s.w]?.rar); r.m.gun.add(r.guns[s.w]); } r.guns[s.w].visible = true; }
      r.phase += dt * (s.mv ? (s.mv === 2 ? 9.5 : 6.2) : 0) * 1.6; r.kick = Math.max(0, (r.kick || 0) - dt * 8);
      if (s.dead) { r.deadK = Math.min(1, (r.deadK || 0) + dt * 3.5); g.rotation.x = r.deadK * Math.PI / 2; poseHuman(r.m, { dead: r.deadK }, t); }
      else { r.deadK = 0; g.rotation.x = 0; animHuman(r.m, r.phase, s.mv ? (s.mv === 2 ? 1.6 : 1) : 0, !!s.aim, dt);
        poseHuman(r.m, { crouch: s.cr || 0, air: !!s.air, aim: !!s.aim, emote: s.em || null, reload: s.rl ?? -1, kick: r.kick, lookPitch: -(r.pitch || 0) * 0.5 }, t); }
    }
    // etiqueta con el nombre
    _v.copy(r.pos); _v.y += inCar ? 3 : 2.25; const d = _v.distanceTo(camera.position); _v.project(camera);
    const vis = r.seen && _v.z < 1 && d < 250 && Math.abs(_v.x) < 1.1 && Math.abs(_v.y) < 1.1; r.tag.style.display = vis ? 'block' : 'none';
    if (vis) { r.tag.style.transform = `translate(${(_v.x * 0.5 + 0.5) * innerWidth}px,${(-_v.y * 0.5 + 0.5) * innerHeight}px) translate(-50%,-100%)`; r.tag.style.opacity = d > 120 ? 0.6 : 1; }
  }
}

// ----- impactos de bala contra jugadores remotos (cuerpo = capsula, cabeza = esfera)
export function rayRemote(o, d, maxT) {
  let best = null;
  for (const r of NET.players.values()) { if (!r.seen || r.st.dead || r.st.car) continue; const base = r.pos, crouch = r.st.cr ? 0.35 : 0;
    // cabeza
    const hy = base.y + 1.72 - crouch; let t = raySphere(o, d, base.x, hy, base.z, 0.17); if (t >= 0 && t < maxT && (!best || t < best.t)) best = { t, r, head: true };
    // cuerpo: muestreo de esferas a lo largo del eje
    for (const yy of [0.35, 0.75, 1.1, 1.4]) { const tt = raySphere(o, d, base.x, base.y + yy - crouch * (yy / 1.4), base.z, 0.32); if (tt >= 0 && tt < maxT && (!best || tt < best.t)) best = { t: tt, r, head: false }; }
  }
  return best;
}
function raySphere(o, d, cx, cy, cz, rad) { const ox = o.x - cx, oy = o.y - cy, oz = o.z - cz; const b = ox * d.x + oy * d.y + oz * d.z, c = ox * ox + oy * oy + oz * oz - rad * rad; const h = b * b - c; if (h < 0) return -1; const t = -b - Math.sqrt(h); return t >= 0 ? t : -1; }

// ----- explosiones que alcanzan a otros jugadores
export function netSplash(p, radius, dmg, wname) {
  if (!NET.on) return; send({ t: 'boom', p: p.toArray().map(v => +v.toFixed(2)), r: radius });
  for (const r of NET.players.values()) { if (r.st.dead || !r.seen) continue; const d = r.pos.distanceTo(p); if (d < radius) send({ t: 'hit', to: r.id, dmg: Math.round(dmg * (1 - d / radius) + 10), head: false, w: wname }); }
}
