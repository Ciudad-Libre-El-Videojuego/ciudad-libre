// =====================================================================
// HUMANS: personajes humanoides redondeados (capsulas + esferas),
// apariencias variadas de peatones, perros y animacion
// =====================================================================
import { THREE, std, damp, M } from './core.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Un solo material con colores por vertice: cada personaje son ~11 mallas, todas con el mismo material
export const HMAT = std({ vertexColors: true, roughness: 0.72, metalness: 0 });
const shared = g => { g.userData.shared = true; return g; };
const SPH = shared(new THREE.SphereGeometry(1, 16, 12));
const HAIRCAP = shared(new THREE.SphereGeometry(1, 16, 9, 0, Math.PI * 2, 0, Math.PI * 0.55));
const CYL = shared(new THREE.CylinderGeometry(1, 1, 1, 14));
const BOXG = shared(new THREE.BoxGeometry(1, 1, 1));
const lathe = pts => shared(new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), 20));
const CHEST = lathe([[0.15, 0.98], [0.163, 1.06], [0.168, 1.15], [0.182, 1.26], [0.203, 1.36], [0.21, 1.42], [0.19, 1.48], [0.13, 1.53], [0.05, 1.555], [0.001, 1.56]]);
const PELVIS = lathe([[0.001, 0.84], [0.1, 0.845], [0.152, 0.88], [0.17, 0.95], [0.167, 1.02], [0.155, 1.08]]);
const SKIRT = shared(new THREE.CylinderGeometry(0.17, 0.28, 0.42, 18));
const capCache = new Map();
function CAP(r, l) { const k = r.toFixed(3) + '_' + l.toFixed(3); if (!capCache.has(k)) capCache.set(k, shared(new THREE.CapsuleGeometry(r, l, 5, 14))); return capCache.get(k); }

const _m4 = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new THREE.Vector3(), _p = new THREE.Vector3(), _c = new THREE.Color();
function colOf(m) { if (m == null) return _c.set(0x888888); if (m.isColor) return m; if (m.color) return m.color; return _c.set(m); }
function part(list, geo, mat, x, y, z, sx = 1, sy = sx, sz = sx, rx = 0, ry = 0, rz = 0) {
  const g = geo.clone(); g.userData = {}; _m4.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)), _s.set(sx, sy, sz)); g.applyMatrix4(_m4);
  const n = g.attributes.position.count, col = colOf(mat), a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = col.r; a[i * 3 + 1] = col.g; a[i * 3 + 2] = col.b; }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3)); list.push(g);
}
function build(list, parent, mat = HMAT) { const geo = mergeGeometries(list); for (const p of list) p.dispose(); const m = new THREE.Mesh(geo, mat); m.castShadow = true; parent.add(m); return m; }
const EYE = new THREE.Color(0x15110e), LIP = new THREE.Color(0x8a4a3c), WHITE = new THREE.Color(0xf2f2f2);

/* c: { skin, shirt, sleeve, pants, boots, hair, ...opciones }
   opciones: female, build (ancho), height, belly, shortSleeve, shorts, skirt, dress, longHair, bun, bald, cap, helmet,
             vest, pack, tie, goggles (material propio), beard, glasses, umbrella (material), dog, noGun, gunMat, accMat */
export function makeHumanoid(c) {
  const g = new THREE.Group(); g.rotation.order = 'YXZ'; const root = new THREE.Group(); g.add(root);
  const fem = !!c.female, bw = c.build ?? 1, sw = fem ? 0.9 : 1, lw = (fem ? 0.95 : 1) * (0.9 + bw * 0.1);
  const skin = c.skin, shirt = c.dress || c.shirt, sleeve = c.sleeve || shirt, pants = c.pants, shoe = c.boots, hair = c.hair;
  // ----- torso (una malla)
  const t = [];
  part(t, PELVIS, c.dress || pants, 0, 0, 0, bw * (fem ? 1.1 : 1), 1, 0.72);
  part(t, CHEST, shirt, 0, 0, 0, bw * sw, 1, 0.64);
  if (c.belly) part(t, SPH, shirt, 0, 1.12, -0.045, 0.185 * bw, 0.2, 0.165);
  if (c.skirt) part(t, SKIRT, c.skirt, 0, 0.8, 0, bw, 1, 0.82);
  if (c.dress) part(t, SKIRT, c.dress, 0, 0.78, 0, bw * 1.05, 1.1, 0.85);
  if (c.vest) part(t, CHEST, c.vest, 0, 0.01, 0, bw * sw * 1.08, 0.985, 0.74);
  if (c.pack) { part(t, SPH, c.pack, 0, 1.26, 0.15, 0.15, 0.19, 0.085); part(t, SPH, c.pack, 0, 1.15, 0.2, 0.11, 0.07, 0.05); }
  if (c.tie) { part(t, SPH, c.tie, 0, 1.36, -0.122, 0.024, 0.12, 0.012); part(t, SPH, WHITE, 0, 1.49, -0.088, 0.075, 0.038, 0.035); }
  part(t, SPH, pants, 0, 0.99, 0, 0.172 * bw * (fem ? 1.1 : 1), 0.03, 0.125);                       // cinturon
  part(t, CYL, skin, 0, 1.58, 0, 0.055, 0.1, 0.052);
  const body = build(t, root);
  // ----- cabeza (articulada en el cuello para mirar alrededor)
  const neck = new THREE.Group(); neck.position.set(0, 1.6, 0); root.add(neck); const hd = []; const hp = (geo, mat, x, y, z, ...r) => part(hd, geo, mat, x, y - 1.6, z, ...r);
  hp(CYL, skin, 0, 1.625, 0, 0.052, 0.06, 0.05);
  hp(SPH, skin, 0, 1.72, 0, 0.112, 0.13, 0.118);                              // craneo
  hp(SPH, skin, 0, 1.655, -0.03, 0.085, 0.06, 0.08);                          // mandibula
  for (const s of [-1, 1]) {
    hp(SPH, skin, s * 0.111, 1.715, 0.006, 0.017, 0.032, 0.026);              // orejas
    hp(SPH, WHITE, s * 0.041, 1.737, -0.1, 0.021, 0.018, 0.012);              // ojo
    hp(SPH, EYE, s * 0.041, 1.736, -0.109, 0.011, 0.012, 0.006);              // pupila
    hp(SPH, hair || EYE, s * 0.043, 1.766, -0.104, 0.026, 0.007, 0.01, 0, 0, s * -0.12); // cejas
    hp(SPH, skin, s * 0.06, 1.69, -0.095, 0.03, 0.022, 0.02);                 // mejillas
  }
  hp(SPH, skin, 0, 1.703, -0.119, 0.019, 0.026, 0.022);                       // nariz
  hp(SPH, LIP, 0, 1.668, -0.107, 0.027, 0.007, 0.01);                         // boca
  if (c.beard) hp(SPH, hair, 0, 1.655, -0.045, 0.094, 0.07, 0.085);
  if (c.glasses) for (const s of [-1, 1]) hp(CYL, EYE, s * 0.041, 1.738, -0.114, 0.027, 0.006, 0.027, Math.PI / 2);
  if (c.helmet) hp(HAIRCAP, c.helmet, 0, 1.735, 0.005, 0.136, 0.15, 0.143, 0.3);
  else if (c.cap) { hp(HAIRCAP, c.cap, 0, 1.73, 0.006, 0.122, 0.125, 0.128, 0.22); hp(CYL, c.cap, 0, 1.775, -0.135, 0.085, 0.012, 0.07); }
  else if (hair && !c.bald) hp(HAIRCAP, hair, 0, 1.725, 0.008, 0.12, 0.135, 0.127, 0.6);
  if (hair && c.longHair && !c.helmet) hp(CAP(0.1, 0.2), hair, 0, 1.6, 0.085, 1.02, 1, 0.55);
  if (hair && c.bun && !c.helmet && !c.cap) hp(SPH, hair, 0, 1.8, 0.11, 0.058);
  const head = build(hd, neck);
  if (c.goggles) { const gm = new THREE.Mesh(SPH, c.goggles); gm.scale.set(0.1, 0.026, 0.03); gm.position.set(0, 0.142, -0.103); neck.add(gm); }
  // ----- piernas (muslo + rodilla + pantorrilla + zapato)
  const legSkin = c.skirt || c.dress;
  const leg = x => { const hip = new THREE.Group(); hip.position.set(x, 0.92, 0); root.add(hip);
    const th = []; part(th, CAP(0.078 * lw, 0.3), legSkin ? skin : pants, 0, -0.2, 0); build(th, hip);
    const knee = new THREE.Group(); knee.position.y = -0.42; hip.add(knee);
    const sh = []; part(sh, CAP(0.064 * lw, 0.28), (c.shorts || legSkin) ? skin : pants, 0, -0.19, 0); part(sh, SPH, shoe, 0, -0.43, -0.035, 0.068, 0.055, 0.13); part(sh, SPH, EYE, 0, -0.475, -0.03, 0.066, 0.015, 0.128); build(sh, knee);
    return [hip, knee]; };
  const [lLeg, lKnee] = leg(-0.09 * bw), [rLeg, rKnee] = leg(0.09 * bw);
  // ----- brazos (hombro + codo + mano con pulgar)
  const arm = s => { const sh = new THREE.Group(); sh.position.set(s * (0.2 * bw * sw + 0.035), 1.44, 0); root.add(sh);
    const up = []; part(up, SPH, sleeve, 0, 0, 0, 0.066); part(up, CAP(0.055 * (fem ? 0.92 : 1) * (0.85 + bw * 0.15), 0.2), sleeve, 0, -0.14, 0); build(up, sh);
    const el = new THREE.Group(); el.position.y = -0.29; sh.add(el);
    const lo = []; part(lo, CAP(0.047 * (fem ? 0.92 : 1), 0.17), c.shortSleeve ? skin : sleeve, 0, -0.12, 0); part(lo, SPH, skin, 0, -0.27, -0.005, 0.048, 0.06, 0.04);
    part(lo, SPH, skin, -s * 0.035, -0.25, -0.03, 0.018, 0.03, 0.018, 0.3); build(lo, el);
    return [sh, el]; };
  const [lArm, lElb] = arm(-1), [rArm, rElb] = arm(1);
  // ----- arma
  const gun = new THREE.Group(); gun.position.set(0.1, 1.36, -0.45); root.add(gun);
  const gb = new THREE.Mesh(BOXG, c.gunMat || M.dark); gb.castShadow = true; gun.add(gb); const ga = new THREE.Mesh(BOXG, c.accMat || M.dark); gun.add(ga);
  if (c.noGun) gun.visible = false;
  // ----- telefono y paraguas (peatones)
  let phone = null, umbrella = null;
  if (c.phone) { phone = new THREE.Mesh(BOXG, M.dark); phone.scale.set(0.035, 0.075, 0.012); phone.position.set(0, -0.28, -0.04); rElb.add(phone); phone.visible = false; }
  if (c.umbrella) { umbrella = new THREE.Group(); umbrella.position.set(0.24, 1.18, -0.22); root.add(umbrella);
    const pole = new THREE.Mesh(CYL, M.dark); pole.scale.set(0.012, 1.0, 0.012); pole.position.y = 0.5; umbrella.add(pole);
    const top = new THREE.Mesh(UMB, c.umbrella); top.position.y = 1.0; top.castShadow = true; umbrella.add(top); umbrella.visible = false; }
  if (c.height) g.scale.setScalar(c.height);
  const meshes = []; g.traverse(o => { if (o.isMesh) meshes.push(o); });
  return { g, root, body, neck, head, lLeg, rLeg, lKnee, rKnee, lArm, rArm, lElb, rElb, gun, gb, ga, phone, umbrella, meshes, shadow: true, breath: Math.random() * 6 };
}
// sombras solo para personajes cercanos (optimizacion)
export function setHumanShadow(m, on) { if (m.shadow === on) return; m.shadow = on; for (const o of m.meshes) o.castShadow = on; }
const UMB = shared(new THREE.ConeGeometry(0.62, 0.3, 10, 1, true)); UMB.translate(0, -0.15, 0);

export function setGunShape(m, len, th) { m.gb.scale.set(th, th * 1.4, len); m.gb.position.set(0, 0, -len / 2); m.ga.scale.set(th * 1.06, th * 0.45, len * 0.5); m.ga.position.set(0, th * 0.6, -len * 0.45); }

// amt: 0 quieto .. 1 caminar .. 1.6 correr. Resetea la pose base cada frame (poseHuman agrega capas encima)
export function animHuman(m, phase, amt, aim, dt) {
  const a = Math.min(amt, 1.6), s = Math.sin(phase) * 0.55 * a, co = Math.cos(phase), run = Math.max(0, a - 1);
  m.lLeg.rotation.x = s * (1 + run * 0.35); m.rLeg.rotation.x = -s * (1 + run * 0.35);
  m.lKnee.rotation.x = -Math.max(0, co) * (0.9 + run * 0.6) * a - 0.04; m.rKnee.rotation.x = -Math.max(0, -co) * (0.9 + run * 0.6) * a - 0.04;
  m.root.position.set(0, -Math.abs(Math.sin(phase)) * 0.035 * a, 0); m.root.rotation.set(run * 0.12, Math.sin(phase) * 0.05 * a, 0);
  m.neck.rotation.set(-run * 0.1, -Math.sin(phase) * 0.05 * a, 0); m.gun.position.set(0.1, 1.36, -0.45); m.gun.rotation.set(0, 0, 0);
  if (aim) {
    m.lArm.rotation.x = damp(m.lArm.rotation.x, 1.35, 14, dt); m.rArm.rotation.x = damp(m.rArm.rotation.x, 1.35, 14, dt); m.lArm.rotation.z = -0.3; m.rArm.rotation.z = 0.05;
    m.lElb.rotation.x = damp(m.lElb.rotation.x, 0.3, 14, dt); m.rElb.rotation.x = damp(m.rElb.rotation.x, 0.15, 14, dt);
  } else {
    m.lArm.rotation.x = -s * (0.9 + run * 0.5); m.rArm.rotation.x = s * (0.9 + run * 0.5); m.lArm.rotation.z = -0.07; m.rArm.rotation.z = 0.07;
    m.lElb.rotation.x = 0.18 + Math.max(0, -s) * 0.6 + run * 1.3; m.rElb.rotation.x = 0.18 + Math.max(0, s) * 0.6 + run * 1.3;
  }
}
const sm = (a, b, k) => a + (b - a) * k;
/* capas de pose sobre la animacion base. st: { crouch 0..1, air, emote:'dance'|'wave'|'cower'|'talk', reload 0..1 (o -1), kick 0..1, flinch, look, lookPitch, dead 0..1 } */
export function poseHuman(m, st, t) {
  m.breath += 0.016; m.body.scale.y = 1 + Math.sin(m.breath * 1.7) * 0.004;
  if (st.look !== undefined) m.neck.rotation.y = st.look; if (st.lookPitch !== undefined) m.neck.rotation.x = st.lookPitch;
  const cr = st.crouch || 0;
  if (cr > 0.01) { m.root.position.y += -0.38 * cr; m.lLeg.rotation.x += 1.0 * cr; m.rLeg.rotation.x += 1.0 * cr; m.lKnee.rotation.x += -1.85 * cr; m.rKnee.rotation.x += -1.85 * cr; m.root.rotation.x += 0.05 * cr; }
  if (st.air) { m.lLeg.rotation.x = 0.75; m.rLeg.rotation.x = 0.15; m.lKnee.rotation.x = -1.25; m.rKnee.rotation.x = -0.55; if (!st.aim) { m.lArm.rotation.z = -0.55; m.rArm.rotation.z = 0.55; m.lArm.rotation.x = 0.4; m.rArm.rotation.x = 0.4; } }
  if (st.reload >= 0 && st.reload <= 1) { const k = Math.sin(st.reload * Math.PI); m.lArm.rotation.x = sm(1.35, 0.45, k); m.lElb.rotation.x = 0.3 + k * 1.25; m.gun.rotation.z = k * 0.55; m.gun.rotation.x = -k * 0.35; m.neck.rotation.x -= k * 0.25; }
  if (st.kick) { m.rArm.rotation.x += st.kick * 0.22; m.lArm.rotation.x += st.kick * 0.18; m.gun.position.z += st.kick * 0.07; m.gun.rotation.x += st.kick * 0.2; }
  if (st.flinch) { m.root.rotation.x -= st.flinch * 0.22; m.neck.rotation.x -= st.flinch * 0.3; }
  switch (st.emote) {
    case 'dance': { const b = t * 7.5, s = Math.sin(b); m.root.position.x = s * 0.07; m.root.position.y += -Math.abs(Math.cos(b)) * 0.07; m.root.rotation.y = Math.sin(b * 0.5) * 0.45;
      m.lArm.rotation.set(1.1 + s * 1.1, 0, -0.7); m.rArm.rotation.set(1.1 - s * 1.1, 0, 0.7); m.lElb.rotation.x = 1.3; m.rElb.rotation.x = 1.3;
      m.lLeg.rotation.x = Math.max(0, s) * 0.6; m.rLeg.rotation.x = Math.max(0, -s) * 0.6; m.lKnee.rotation.x = -Math.max(0, s) * 1.1; m.rKnee.rotation.x = -Math.max(0, -s) * 1.1; m.neck.rotation.z = s * 0.18; break; }
    case 'wave': m.rArm.rotation.set(0.15, 0, 2.6); m.rElb.rotation.x = 0.4 + Math.sin(t * 11) * 0.45; m.neck.rotation.z = 0.08; break;
    case 'cower': m.root.position.y += -0.3; m.lLeg.rotation.x += 0.85; m.rLeg.rotation.x += 0.85; m.lKnee.rotation.x -= 1.6; m.rKnee.rotation.x -= 1.6; m.root.rotation.x += 0.35;
      m.lArm.rotation.set(2.7, 0, -0.35); m.rArm.rotation.set(2.7, 0, 0.35); m.lElb.rotation.x = 2.0; m.rElb.rotation.x = 2.0; m.neck.rotation.x = 0.45; break;
    case 'talk': { const k = Math.sin(t * 3.1 + m.breath); m.rArm.rotation.x = 0.55 + k * 0.25; m.rElb.rotation.x = 1.1 + Math.sin(t * 4.3) * 0.3; m.lArm.rotation.x = 0.3 - k * 0.15; m.lElb.rotation.x = 0.8; m.neck.rotation.z = k * 0.06; break; }
  }
  if (st.dead) { const k = st.dead; m.lArm.rotation.set(0.2, 0, -1.2 * k); m.rArm.rotation.set(-0.3, 0, 1.4 * k); m.lElb.rotation.x = 0.4; m.rElb.rotation.x = 0.2; m.lKnee.rotation.x = -0.6 * k; m.rKnee.rotation.x = -0.2 * k; m.lLeg.rotation.x = 0.3 * k; m.neck.rotation.set(-0.3 * k, 0.4 * k, 0); }
}

// libera la geometria propia de un personaje (las compartidas se conservan)
export function freeHuman(m) { m.g.traverse(o => { if (o.isMesh && o.geometry && !o.geometry.userData.shared) o.geometry.dispose(); }); if (m.g.parent) m.g.parent.remove(m.g); }

// ---------- apariencias de peatones
const C = a => a.map(h => new THREE.Color(h));
const PAL = {
  skin: C(['#f6d0b1', '#eab58f', '#d39b72', '#b87d54', '#8d5a3b', '#6b4229', '#4a2d1c', '#f1c9a5']),
  top: C(['#d64545', '#3f7fd6', '#f2f2f2', '#2a2a2a', '#2e9e6a', '#e6b422', '#8e44ad', '#f07ab0', '#5d6d7e', '#e67e22', '#1abc9c', '#7f5539', '#c0d6e4', '#9b2335', '#556b2f', '#ffb6a6']),
  jeans: C(['#2b3d5c', '#22314a', '#3c4f70', '#1c1c1c', '#6b5b45', '#3a3a3a', '#8a8f99', '#c8b48c', '#4a3b2a']),
  suit: C(['#1d2230', '#2a2a2e', '#3b3f48', '#4a3b30', '#22303f']),
  hair: C(['#120c08', '#2b1a0e', '#4a2e18', '#7a5230', '#b88a4a', '#d9bc7a', '#a0301a', '#2a2a2a']),
  grey: C(['#9a9a9a', '#c8c8c8', '#e6e6e6', '#7a7a7a']),
  shoes: C(['#151515', '#f2f2f2', '#5a3a1c', '#333333', '#7a1f1f', '#1f3a7a']),
  bright: C(['#ff4f6d', '#3fd0ff', '#b8ff3f', '#ffb21f', '#ff6fd8', '#ffffff']),
  tie: C(['#8a1f1f', '#1f3a8a', '#2a5a2a', '#4a2a6a', '#c9a227']),
  umb: ['#1a1a1a', '#c0392b', '#2c5aa0', '#f1c40f', '#7d3c98', '#16a085'].map(c => new THREE.MeshStandardMaterial({ color: c, roughness: 0.6, side: THREE.DoubleSide })),
};
const pk = a => a[Math.floor(Math.random() * a.length)];
const chance = p => Math.random() < p;
export const PED_KINDS = ['casual', 'casual', 'casual', 'casual', 'casual', 'business', 'business', 'jogger', 'tourist', 'elder', 'casual', 'dress'];
export function makePedModel(zone) {
  let kind = pk(PED_KINDS); if (zone === 'industrial' && chance(0.45)) kind = 'worker'; if ((zone === 'beach' || zone === 'resort') && chance(0.5)) kind = 'tourist'; if (zone === 'downtown' && chance(0.3)) kind = 'business';
  const fem = chance(0.5); const c = { female: fem, skin: pk(PAL.skin), hair: pk(PAL.hair), boots: pk(PAL.shoes), noGun: true };
  c.build = fem ? 0.88 + Math.random() * 0.2 : 0.92 + Math.random() * 0.28; if (c.build > 1.1 && chance(0.6)) c.belly = true;
  c.height = fem ? 0.92 + Math.random() * 0.08 : 0.96 + Math.random() * 0.1;
  if (fem) { if (chance(0.55)) c.longHair = true; else if (chance(0.4)) c.bun = true; } else { if (chance(0.12)) c.bald = true; if (chance(0.22)) c.beard = true; }
  if (chance(0.12)) c.glasses = true;
  let spd = 1.1 + Math.random() * 0.5;
  switch (kind) {
    case 'business': c.shirt = pk(PAL.suit); c.pants = fem && chance(0.5) ? c.shirt : c.shirt; if (fem && chance(0.5)) c.skirt = c.shirt; else c.tie = pk(PAL.tie); c.boots = pk([PAL.shoes[0], PAL.shoes[2]]); spd += 0.15; break;
    case 'jogger': c.shirt = pk(PAL.bright); c.shortSleeve = true; c.shorts = true; c.pants = pk(PAL.jeans.slice(3, 6)); c.boots = PAL.shoes[1]; if (fem) { c.longHair = false; c.bun = true; } spd = 3.2 + Math.random() * 0.7; break;
    case 'tourist': c.shirt = pk(PAL.top); c.shortSleeve = true; c.shorts = chance(0.7); c.pants = pk(PAL.jeans); c.cap = chance(0.6) ? pk(PAL.top) : null; c.pack = pk(PAL.jeans); c.glasses = chance(0.4); spd -= 0.15; break;
    case 'elder': c.hair = pk(PAL.grey); c.shirt = pk([PAL.top[6], PAL.top[11], PAL.top[14], PAL.suit[3]]); c.pants = pk(PAL.jeans.slice(4)); c.glasses = chance(0.6); c.height *= 0.96; spd = 0.75 + Math.random() * 0.3; break;
    case 'worker': c.shirt = pk([PAL.top[1], PAL.top[3], PAL.top[8]]); c.vest = pk([new THREE.Color('#ff7a00'), new THREE.Color('#d8ff2a')]); c.helmet = pk([new THREE.Color('#ffd21a'), new THREE.Color('#f2f2f2'), new THREE.Color('#ff7a00')]); c.pants = pk(PAL.jeans); c.boots = PAL.shoes[2]; c.female = fem; break;
    case 'dress': if (fem) { c.dress = pk(PAL.top); c.longHair = true; spd -= 0.05; break; } // si no es mujer, cae a casual
    // falls through
    default: c.shirt = pk(PAL.top); c.shortSleeve = chance(0.5); c.pants = pk(PAL.jeans); if (fem && chance(0.25)) c.skirt = pk(PAL.jeans); if (chance(0.15)) c.cap = pk(PAL.top); if (chance(0.2)) c.pack = pk(PAL.jeans); kind = 'casual';
  }
  if (kind !== 'jogger' && kind !== 'worker') { if (chance(0.4)) c.umbrella = pk(PAL.umb); if (chance(0.3)) c.phone = true; }
  const m = makeHumanoid(c); m.kind = kind; m.spd = spd; m.dog = kind === 'casual' && chance(0.1) || kind === 'elder' && chance(0.25);
  return m;
}

// ---------- perros
const DOGCOL = C(['#c8a070', '#3a2a1a', '#f2eadc', '#1a1a1a', '#8a5a2a', '#d9b07a']);
export function makeDog() {
  const g = new THREE.Group(); const col = pk(DOGCOL), col2 = chance(0.5) ? pk(DOGCOL) : col; const s = 0.7 + Math.random() * 0.5;
  const b = []; part(b, CAP(0.13, 0.34), col, 0, 0.42, 0, 1, 1, 1, Math.PI / 2); part(b, SPH, col2, 0, 0.62, -0.32, 0.12, 0.12, 0.13); part(b, SPH, col2, 0, 0.58, -0.44, 0.06, 0.055, 0.08);
  part(b, SPH, EYE, 0, 0.6, -0.515, 0.022); for (const x of [-1, 1]) { part(b, SPH, col, x * 0.08, 0.72, -0.3, 0.035, 0.07, 0.03, 0, 0, x * 0.4); part(b, SPH, EYE, x * 0.045, 0.66, -0.43, 0.014); }
  const body = build(b, g);
  const legs = []; for (const [x, z] of [[-0.08, -0.2], [0.08, -0.2], [-0.08, 0.2], [0.08, 0.2]]) { const p = new THREE.Group(); p.position.set(x, 0.36, z); g.add(p); const l = []; part(l, CAP(0.04, 0.26), col, 0, -0.17, 0); build(l, p); legs.push(p); }
  const tail = new THREE.Group(); tail.position.set(0, 0.5, 0.28); g.add(tail); const tl = []; part(tl, CAP(0.025, 0.2), col, 0, 0.1, 0.05, 1, 1, 1, 0.6); build(tl, tail);
  g.scale.setScalar(s); return { g, body, legs, tail, ph: Math.random() * 6 };
}
export function animDog(d, moving, dt, t) { d.ph += dt * (moving ? 11 : 0); const a = moving ? 0.6 : 0; d.legs[0].rotation.x = Math.sin(d.ph) * a; d.legs[3].rotation.x = Math.sin(d.ph) * a; d.legs[1].rotation.x = -Math.sin(d.ph) * a; d.legs[2].rotation.x = -Math.sin(d.ph) * a; d.tail.rotation.z = Math.sin(t * 12) * 0.5; }
