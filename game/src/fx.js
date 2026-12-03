// =====================================================================
// FX: particulas, humo, trazadoras, destellos, audio sintetizado y clima
// =====================================================================
import { THREE, scene, camera, TEX, MR, clamp, damp, S, G, M, canvasTex } from './core.js';
const _v = new THREE.Vector3();

// ---------- particulas (chispas, sangre, astillas, agua)
const PN = 2200, pPos = new Float32Array(PN * 3), pCol = new Float32Array(PN * 3), pVel = new Float32Array(PN * 3), pLife = new Float32Array(PN), pGrav = new Float32Array(PN); let pI = 0;
for (let i = 0; i < PN; i++) pPos[i * 3 + 1] = -9999;
const pGeo = new THREE.BufferGeometry(); pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3)); pGeo.setAttribute('color', new THREE.BufferAttribute(pCol, 3));
const parts = new THREE.Points(pGeo, new THREE.PointsMaterial({ size: 0.2, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, map: TEX.radial }));
parts.frustumCulled = false; scene.add(parts);
export function emit(p, n, r, g, b, spd, life, grav = 1, dir = null) {
  for (let k = 0; k < n; k++) { const i = pI; pI = (pI + 1) % PN; _v.randomDirection().multiplyScalar(spd * MR(0.25, 1)); if (dir) _v.addScaledVector(dir, spd * 0.8);
    pPos[i * 3] = p.x; pPos[i * 3 + 1] = p.y; pPos[i * 3 + 2] = p.z; pVel[i * 3] = _v.x; pVel[i * 3 + 1] = _v.y; pVel[i * 3 + 2] = _v.z; pCol[i * 3] = r; pCol[i * 3 + 1] = g; pCol[i * 3 + 2] = b; pLife[i] = life * MR(0.5, 1); pGrav[i] = grav; }
}
function updParticles(dt) {
  for (let i = 0; i < PN; i++) { if (pLife[i] <= 0) continue; pLife[i] -= dt; if (pLife[i] <= 0) { pPos[i * 3 + 1] = -9999; continue; }
    pVel[i * 3 + 1] -= 9.8 * pGrav[i] * dt; pPos[i * 3] += pVel[i * 3] * dt; pPos[i * 3 + 1] += pVel[i * 3 + 1] * dt; pPos[i * 3 + 2] += pVel[i * 3 + 2] * dt; const f = 1 - dt * 2.5; pCol[i * 3] *= f; pCol[i * 3 + 1] *= f; pCol[i * 3 + 2] *= f; }
  pGeo.attributes.position.needsUpdate = true; pGeo.attributes.color.needsUpdate = true;
}
// ---------- humo
const smokes = []; let smI = 0;
for (let i = 0; i < 140; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: TEX.smoke, color: 0x777777, transparent: true, depthWrite: false, opacity: 0 })); s.visible = false; s.userData = { life: 0 }; scene.add(s); smokes.push(s); }
export function smoke(p, size, life, col = 0x666666, rise = 1.5) { const s = smokes[smI++ % smokes.length]; s.position.set(p.x, p.y, p.z); s.material.color.set(col); s.material.rotation = Math.random() * 6; s.userData = { life, max: life, size, rise, vx: MR(-.4, .4), vz: MR(-.4, .4) }; s.scale.setScalar(size); s.visible = true; }
function updSmoke(dt) { for (const s of smokes) { if (!s.visible) continue; const u = s.userData; u.life -= dt; if (u.life <= 0) { s.visible = false; continue; } const t = 1 - u.life / u.max; s.scale.setScalar(u.size * (1 + t * 2.2)); s.material.opacity = 0.75 * (1 - t) * Math.min(1, t * 6); s.position.y += u.rise * dt; s.position.x += u.vx * dt; s.position.z += u.vz * dt; s.material.rotation += dt * 0.3; } }
// ---------- trazadoras
const trGeo = new THREE.BoxGeometry(0.04, 0.04, 1); trGeo.translate(0, 0, 0.5);
const trMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(6, 4.2, 1.8), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
const tracers = []; let trI = 0;
for (let i = 0; i < 80; i++) { const m = new THREE.Mesh(trGeo, trMat); m.visible = false; m.frustumCulled = false; m.userData = { a: new THREE.Vector3(), dir: new THREE.Vector3(), len: 0, p: 0 }; scene.add(m); tracers.push(m); }
export function tracer(a, b) { const m = tracers[trI++ % tracers.length]; const u = m.userData; u.a.copy(a); u.dir.subVectors(b, a); u.len = u.dir.length(); if (u.len < 0.5) return; u.dir.divideScalar(u.len); u.p = 3; m.visible = true; m.position.copy(a); m.lookAt(b); }
function updTracers(dt) { for (const m of tracers) { if (!m.visible) continue; const u = m.userData; u.p += 550 * dt; const head = Math.min(u.p, u.len), tail = Math.max(0, u.p - 7); if (tail >= u.len) { m.visible = false; continue; } m.position.copy(u.a).addScaledVector(u.dir, tail); m.scale.z = Math.max(0.01, head - tail); } }
// ---------- destellos y explosiones
const flashes = []; let flI = 0;
for (let i = 0; i < 14; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: TEX.flash, color: new THREE.Color(8, 5, 2), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); s.visible = false; s.userData = { t: 0 }; scene.add(s); flashes.push(s); }
export function muzzleFlash(p, size = 0.7) { const s = flashes[flI++ % flashes.length]; s.position.copy(p); s.scale.setScalar(size * MR(0.8, 1.2)); s.material.rotation = Math.random() * 6; s.userData.t = 0.05; s.visible = true; }
export const muzzleLight = new THREE.PointLight(0xffb060, 0, 14, 2); scene.add(muzzleLight);
export const boomLight = new THREE.PointLight(0xff9a40, 0, 60, 1.6); scene.add(boomLight);
const fireballs = []; let fbI = 0;
for (let i = 0; i < 6; i++) { const m = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), new THREE.MeshBasicMaterial({ color: new THREE.Color(7, 2.8, 0.6), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); m.visible = false; m.userData = { t: 0, r: 1 }; scene.add(m); fireballs.push(m); }
// llamas: sprites aditivos naranjas que suben y se apagan
const fires = []; let fiI = 0;
for (let i = 0; i < 60; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: TEX.smoke, color: new THREE.Color(4, 1.6, 0.35), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0 })); s.visible = false; s.userData = { life: 0 }; scene.add(s); fires.push(s); }
export function fire(p, size, life) { const s = fires[fiI++ % fires.length]; s.position.set(p.x, p.y, p.z); s.material.rotation = Math.random() * 6; s.userData = { life, max: life, size, vx: MR(-1, 1), vy: MR(1, 3), vz: MR(-1, 1) }; s.scale.setScalar(size); s.visible = true; }
function updFire(dt) { for (const s of fires) { if (!s.visible) continue; const u = s.userData; u.life -= dt; if (u.life <= 0) { s.visible = false; continue; } const t = 1 - u.life / u.max; s.scale.setScalar(u.size * (0.6 + t * 1.2)); s.material.opacity = (1 - t) * 0.9; s.material.color.setRGB(4 - t * 2.5, 1.6 - t * 1.2, 0.35 - t * 0.3); s.position.x += u.vx * dt; s.position.y += u.vy * dt; s.position.z += u.vz * dt; } }
export function fireball(p, r) { const f = fireballs[fbI++ % fireballs.length]; f.position.copy(p); f.userData.t = 0; f.userData.r = r; f.visible = true; boomLight.position.copy(p); boomLight.intensity = 6000;
  for (let k = 0; k < 16; k++) fire({ x: p.x + MR(-r, r) * 0.6, y: p.y + MR(-0.3, r * 0.6), z: p.z + MR(-r, r) * 0.6 }, MR(r * 0.5, r * 1.1), MR(0.5, 1.1)); }
function updFlashes(dt) {
  for (const s of flashes) { if (!s.visible) continue; s.userData.t -= dt; if (s.userData.t <= 0) s.visible = false; }
  muzzleLight.intensity = Math.max(0, muzzleLight.intensity - dt * 1500); boomLight.intensity = Math.max(0, boomLight.intensity - dt * 9000);
  for (const f of fireballs) { if (!f.visible) continue; const u = f.userData; u.t += dt; const k = u.t / 0.6; if (k >= 1) { f.visible = false; continue; } f.scale.setScalar(u.r * (0.3 + k * 1.1)); f.material.opacity = 1 - k; }
}

// ---------- audio sintetizado
export let AC = null; let master, noiseBuf, engOsc, engGain, engFilter, rainGain, cityGain, waveGain, sirenOsc, sirenGain;
function loopNoise(freq, type, gainV) { const s = AC.createBufferSource(); s.buffer = noiseBuf; s.loop = true; const f = AC.createBiquadFilter(); f.type = type; f.frequency.value = freq; const g = AC.createGain(); g.gain.value = gainV; s.connect(f).connect(g).connect(master); s.start(); return g; }
export function initAudio() {
  if (AC) { if (AC.state === 'suspended') AC.resume(); return; }
  AC = new (window.AudioContext || window.webkitAudioContext)(); master = AC.createGain(); master.gain.value = 0.5 * S.vol; master.connect(AC.destination);
  const len = AC.sampleRate * 2; noiseBuf = AC.createBuffer(1, len, AC.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  engOsc = AC.createOscillator(); engOsc.type = 'sawtooth'; engFilter = AC.createBiquadFilter(); engFilter.type = 'lowpass'; engFilter.frequency.value = 380; engGain = AC.createGain(); engGain.gain.value = 0; engOsc.connect(engFilter).connect(engGain).connect(master); engOsc.start();
  rainGain = loopNoise(2600, 'highpass', 0); cityGain = loopNoise(260, 'lowpass', 0.05); waveGain = loopNoise(500, 'lowpass', 0);
}
export function setVolume(v) { S.vol = v; if (master) master.gain.value = 0.5 * v; }
function nz(dur, freq, vol, type = 'lowpass', q = 0.7) { const t = AC.currentTime, s = AC.createBufferSource(); s.buffer = noiseBuf; const f = AC.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q; const g = AC.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); s.connect(f).connect(g).connect(master); s.start(t, Math.random() * 1.2); s.stop(t + dur + 0.05); }
function tone(f0, f1, dur, vol, type = 'sine') { const t = AC.currentTime, o = AC.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur); const g = AC.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); o.connect(g).connect(master); o.start(t); o.stop(t + dur + 0.05); }
export function sfx(n, dist = 0) {
  if (!AC) return; const a = 1 / (1 + dist * 0.045); if (a < 0.03) return;
  switch (n) {
    case 'pistol': nz(0.18, 2800, 0.7 * a); tone(170, 50, 0.1, 0.5 * a); break;
    case 'smg': nz(0.11, 3600, 0.5 * a); tone(180, 60, 0.07, 0.35 * a); break;
    case 'rifle': nz(0.17, 2100, 0.75 * a); tone(140, 45, 0.11, 0.55 * a); break;
    case 'shotgun': nz(0.42, 1100, 1 * a); tone(110, 35, 0.25, 0.9 * a); break;
    case 'sniper': nz(0.7, 1500, 1 * a); tone(100, 28, 0.45, 1 * a); break;
    case 'rocket': nz(0.6, 650, 0.7 * a); tone(300, 90, 0.4, 0.3 * a, 'sawtooth'); break;
    case 'explosion': nz(1.8, 360, 1.5 * a); tone(80, 18, 1.1, 1.3 * a); break;
    case 'hit': tone(1500, 1000, 0.05, 0.22, 'square'); break;
    case 'head': tone(2300, 1700, 0.09, 0.28, 'square'); break;
    case 'kill': tone(500, 1300, 0.18, 0.3, 'triangle'); break;
    case 'pick': tone(700, 1500, 0.12, 0.25, 'triangle'); break;
    case 'alarm': for (let k = 0; k < 6; k++) setTimeout(() => tone(k % 2 ? 880 : 1180, k % 2 ? 880 : 1180, 0.22, 0.12, 'square'), k * 230); break;
      case 'chest': tone(520, 1040, 0.35, 0.22, 'triangle'); setTimeout(() => tone(780, 1560, 0.4, 0.2, 'triangle'), 120); break;
    case 'build': nz(0.12, 900, 0.5, 'bandpass', 2); tone(220, 170, 0.08, 0.25, 'square'); break;
    case 'melee': nz(0.12, 650, 0.55 * a, 'bandpass', 1.5); break;
    case 'empty': tone(900, 800, 0.03, 0.2, 'square'); break;
    case 'reload': nz(0.06, 3000, 0.35, 'highpass'); break;
    case 'crash': nz(0.45, 500, 0.9 * a); break;
    case 'hurt': tone(230, 120, 0.16, 0.3, 'sawtooth'); break;
    case 'break': nz(0.35, 800, 0.7 * a, 'bandpass', 1); break;
    case 'scream': tone(MR(600, 900), MR(400, 500), 0.5, 0.12 * a, 'triangle'); break;
    case 'horn': tone(420, 410, 0.35, 0.18 * a, 'square'); tone(530, 520, 0.35, 0.12 * a, 'square'); break;
    case 'thunder': nz(3.5, 180, 1.2 * a); tone(60, 25, 2.5, 0.6 * a); break;
    case 'splash': nz(0.5, 1200, 0.5 * a, 'bandpass', 0.8); break;
  }
}
export function setEngine(on, speed) { if (!AC) return; engGain.gain.setTargetAtTime(on ? 0.1 : 0, AC.currentTime, 0.1); if (on) engOsc.frequency.setTargetAtTime(42 + Math.abs(speed) * 3.2, AC.currentTime, 0.05); }
export function setAmbient(rain, coast, city) { if (!AC) return; const t = AC.currentTime; rainGain.gain.setTargetAtTime(rain * 0.12, t, 0.5); waveGain.gain.setTargetAtTime(coast * 0.09, t, 0.5); cityGain.gain.setTargetAtTime(city * 0.05, t, 0.5); }
export function muteAll() { if (!AC) return; engGain.gain.value = 0; }

// ---------- clima: lluvia, nubes, relampagos
const RN = 4000; const rPos = new Float32Array(RN * 6);
for (let i = 0; i < RN; i++) { const x = MR(-60, 60), y = MR(0, 50), z = MR(-60, 60); rPos.set([x, y, z, x + 0.05, y - 0.9, z + 0.05], i * 6); }
const rGeo = new THREE.BufferGeometry(); rGeo.setAttribute('position', new THREE.BufferAttribute(rPos, 3));
const rainMat = new THREE.LineBasicMaterial({ color: 0x9fb4c8, transparent: true, opacity: 0, depthWrite: false });
const rain = new THREE.LineSegments(rGeo, rainMat); rain.frustumCulled = false; scene.add(rain);
const cloudMat = new THREE.MeshBasicMaterial({ map: TEX.cloud, transparent: true, opacity: 0.4, depthWrite: false, fog: false, color: 0xffffff });
const clouds = new THREE.Mesh(new THREE.PlaneGeometry(9000, 9000), cloudMat); clouds.rotation.x = Math.PI / 2; clouds.position.y = 700; scene.add(clouds);
let thunderT = 8, lightningT = 0;
const WEATHERS = [['despejado', 0, 0.15], ['nublado', 0, 0.75], ['lluvia', 1, 0.95], ['despejado', 0, 0.35]];
export function updWeather(dt) {
  S.weatherT -= dt; if (S.weatherT <= 0) { S.weatherT = MR(150, 320); const w = WEATHERS[Math.floor(Math.random() * WEATHERS.length)]; S.weather = w[0]; S.targetRain = w[1]; S.targetCloud = w[2]; if (G.toast) G.toast(S.weather === 'lluvia' ? '🌧 Empieza a llover' : S.weather === 'nublado' ? '☁ Se nubla el cielo' : '☀ El cielo se despeja'); }
  S.rain = damp(S.rain, S.targetRain ?? 0, 0.15, dt); S.cloud = damp(S.cloud, S.targetCloud ?? 0.2, 0.15, dt);
  S.wet = clamp(S.wet + (S.rain > 0.3 ? dt * 0.03 : -dt * 0.008), 0, 1);
  rainMat.opacity = S.rain * 0.45; rain.visible = S.rain > 0.02;
  if (rain.visible) { const fall = dt * 38; for (let i = 0; i < RN; i++) { const k = i * 6; rPos[k + 1] -= fall; rPos[k + 4] -= fall; if (rPos[k + 1] < 0) { rPos[k + 1] += 50; rPos[k + 4] += 50; } } rGeo.attributes.position.needsUpdate = true; rain.position.set(camera.position.x, camera.position.y - 20, camera.position.z); }
  clouds.position.x = camera.position.x; clouds.position.z = camera.position.z; TEX.cloud.offset.x = S.time * 0.002 - camera.position.x / 9000 * 4; TEX.cloud.offset.y = -camera.position.z / 9000 * 4;
  cloudMat.opacity = 0.2 + S.cloud * 0.7; const cl = 1 - S.night * 0.85; cloudMat.color.setRGB(cl * (1 - S.cloud * 0.4), cl * (1 - S.cloud * 0.38), cl * (1 - S.cloud * 0.33));
  M.ground.roughness = 1 - S.wet * 0.6; M.walk.roughness = 0.9 - S.wet * 0.45;
  lightningT = Math.max(0, lightningT - dt);
  if (S.rain > 0.7) { thunderT -= dt; if (thunderT <= 0) { thunderT = MR(10, 28); lightningT = 0.25; setTimeout(() => sfx('thunder', MR(10, 60)), MR(300, 2000)); } }
  return lightningT > 0 ? (Math.random() < 0.5 ? 1 : 0.3) : 0;
}

export function updFx(dt) { updParticles(dt); updSmoke(dt); updTracers(dt); updFlashes(dt); updFire(dt); updBlood(dt); }
G.emit = emit; G.smoke = smoke; G.sfx = sfx; G.tracer = tracer; G.muzzleFlash = muzzleFlash; G.fireball = fireball; G.fire = fire;

// ---------- sangre: particulas opacas, salpicaduras y charcos en el suelo
const BN = 1200, bPos = new Float32Array(BN * 3), bVel = new Float32Array(BN * 3), bLife = new Float32Array(BN), bFloor = new Float32Array(BN); let bI = 0;
for (let i = 0; i < BN; i++) bPos[i * 3 + 1] = -9999;
const bGeo = new THREE.BufferGeometry(); bGeo.setAttribute('position', new THREE.BufferAttribute(bPos, 3));
const bPts = new THREE.Points(bGeo, new THREE.PointsMaterial({ size: 0.09, color: 0x6a0000, map: TEX.radial, transparent: true, alphaTest: 0.2, depthWrite: false }));
bPts.frustumCulled = false; scene.add(bPts);
const splatTex = (seed) => canvasTex(256, 256, g => { const rnd = () => Math.random(); g.translate(128, 128);
  for (let k = 0; k < 14; k++) { const a = rnd() * 6.28, r = 20 + rnd() * 70, s = 8 + rnd() * 30; g.fillStyle = `rgba(${70 + rnd() * 40 | 0},0,0,${0.6 + rnd() * 0.4})`; g.beginPath(); g.ellipse(Math.cos(a) * r * 0.5, Math.sin(a) * r * 0.5, s, s * (0.5 + rnd() * 0.6), a, 0, 7); g.fill(); }
  const gr = g.createRadialGradient(0, 0, 4, 0, 0, 70); gr.addColorStop(0, 'rgba(60,0,0,1)'); gr.addColorStop(0.7, 'rgba(80,0,0,.9)'); gr.addColorStop(1, 'rgba(90,0,0,0)'); g.fillStyle = gr; g.beginPath(); g.arc(0, 0, 70, 0, 7); g.fill();
  for (let k = 0; k < 30; k++) { const a = rnd() * 6.28, r = 60 + rnd() * 60; g.fillStyle = 'rgba(80,0,0,.9)'; g.beginPath(); g.arc(Math.cos(a) * r, Math.sin(a) * r, 1 + rnd() * 4, 0, 7); g.fill(); } });
const SPLATS = [splatTex(), splatTex(), splatTex()];
const decGeo = new THREE.PlaneGeometry(1, 1); decGeo.rotateX(-Math.PI / 2);
const decMats = SPLATS.map(t => new THREE.MeshStandardMaterial({ map: t, color: 0xffffff, transparent: true, depthWrite: false, roughness: 0.25, metalness: 0.1, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }));
const decals = []; let dI = 0;
for (let i = 0; i < 90; i++) { const m = new THREE.Mesh(decGeo, decMats[i % 3]); m.visible = false; m.renderOrder = 1; m.userData = { s: 0, target: 0, life: 0 }; scene.add(m); decals.push(m); }
function decal(x, y, z, size, grow) { const m = decals[dI++ % decals.length]; m.position.set(x, y + 0.03 + (dI % 7) * 0.002, z); m.rotation.y = Math.random() * 6.28; m.userData.target = size; m.userData.s = grow ? size * 0.15 : size; m.userData.grow = grow; m.userData.life = 90; m.scale.setScalar(m.userData.s); m.visible = true; }
export function blood(p, dir, amount = 1, floorY = null) {
  const fy = floorY ?? Math.max(0, p.y - 1.8); const n = Math.round(18 * amount);
  for (let k = 0; k < n; k++) { const i = bI; bI = (bI + 1) % BN; _v.randomDirection().multiplyScalar(MR(0.5, 2.4)); if (dir) _v.addScaledVector(dir, MR(1, 3.5)); _v.y = Math.abs(_v.y) * 0.8 + 0.3;
    bPos[i * 3] = p.x; bPos[i * 3 + 1] = p.y; bPos[i * 3 + 2] = p.z; bVel[i * 3] = _v.x; bVel[i * 3 + 1] = _v.y; bVel[i * 3 + 2] = _v.z; bLife[i] = MR(0.5, 1.1); bFloor[i] = fy; }
  if (Math.random() < 0.7 * amount) { const dx = dir ? dir.x * MR(0.4, 1.6) : 0, dz = dir ? dir.z * MR(0.4, 1.6) : 0; decal(p.x + dx + MR(-.3, .3), fy, p.z + dz + MR(-.3, .3), MR(0.5, 1.1) * Math.min(1.5, amount), false); }
}
export function bloodPool(p, size = 1.6) { decal(p.x, p.y, p.z, size * MR(0.85, 1.2), true); }
function updBlood(dt) {
  for (let i = 0; i < BN; i++) { if (bLife[i] <= 0) continue; bLife[i] -= dt; if (bLife[i] <= 0) { bPos[i * 3 + 1] = -9999; continue; }
    bVel[i * 3 + 1] -= 9.8 * dt; bPos[i * 3] += bVel[i * 3] * dt; bPos[i * 3 + 1] += bVel[i * 3 + 1] * dt; bPos[i * 3 + 2] += bVel[i * 3 + 2] * dt;
    if (bPos[i * 3 + 1] < bFloor[i] + 0.02) { bPos[i * 3 + 1] = bFloor[i] + 0.02; bVel[i * 3] = bVel[i * 3 + 1] = bVel[i * 3 + 2] = 0; } }
  bGeo.attributes.position.needsUpdate = true;
  for (const m of decals) { if (!m.visible) continue; const u = m.userData; if (u.grow && u.s < u.target) { u.s = Math.min(u.target, u.s + dt * 0.35); m.scale.setScalar(u.s); } u.life -= dt; if (u.life <= 0) m.visible = false; }
}
// sirena policial (sube y baja)
let sirOsc = null, sirGain = null;
export function setSiren(level, t) { if (!AC) return; if (!sirOsc) { sirOsc = AC.createOscillator(); sirOsc.type = 'triangle'; sirGain = AC.createGain(); sirGain.gain.value = 0; sirOsc.connect(sirGain).connect(master); sirOsc.start(); }
  sirOsc.frequency.setTargetAtTime(700 + Math.sin(t * 2.4) * 260, AC.currentTime, 0.05); sirGain.gain.setTargetAtTime(level * 0.035, AC.currentTime, 0.3); }
G.blood = blood; G.bloodPool = bloodPool; G.sirenOff = () => { if (sirGain) sirGain.gain.setTargetAtTime(0, AC.currentTime, 0.2); };