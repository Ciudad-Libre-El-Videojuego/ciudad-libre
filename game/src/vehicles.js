// =====================================================================
// VEHICLES: tipos de vehiculo y modelos con carroceria redondeada
// (silueta lateral suavizada + extruida con bisel, ventanas de vidrio)
// =====================================================================
import { THREE, M, std } from './core.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// L largo, W ancho, H alto de carroceria (hasta la linea de cintura), cabL/cabH/cabZ cabina, wr radio de rueda
export const CAR_TYPES = {
  sedan: { L: 4.5, W: 1.95, H: 0.66, cabL: 2.3, cabH: 0.6, cabZ: 0.2, wr: 0.36, max: 44, acc: 15, hp: 220, hood: 1.1 },
  hatch: { L: 3.9, W: 1.85, H: 0.7, cabL: 2.25, cabH: 0.62, cabZ: 0.5, wr: 0.34, max: 38, acc: 14, hp: 180, hood: 0.95 },
  compact: { L: 3.3, W: 1.7, H: 0.68, cabL: 1.95, cabH: 0.66, cabZ: 0.4, wr: 0.3, max: 34, acc: 13, hp: 150, hood: 0.7 },
  suv: { L: 4.8, W: 2.1, H: 0.88, cabL: 2.9, cabH: 0.72, cabZ: 0.35, wr: 0.46, max: 40, acc: 13, hp: 300, hood: 1.1 },
  sport: { L: 4.5, W: 2.05, H: 0.5, cabL: 1.85, cabH: 0.44, cabZ: 0.35, wr: 0.37, max: 62, acc: 25, hp: 190, hood: 1.35 },
  muscle: { L: 4.9, W: 2.05, H: 0.62, cabL: 1.95, cabH: 0.5, cabZ: 0.55, wr: 0.4, max: 56, acc: 22, hp: 240, hood: 1.6, stripe: true },
  taxi: { L: 4.5, W: 1.95, H: 0.66, cabL: 2.3, cabH: 0.6, cabZ: 0.2, wr: 0.36, max: 44, acc: 15, hp: 220, hood: 1.1, color: 0xf2c200, taxi: true },
  police: { L: 4.7, W: 2.0, H: 0.68, cabL: 2.3, cabH: 0.6, cabZ: 0.2, wr: 0.38, max: 52, acc: 19, hp: 280, hood: 1.15, color: 0xf4f4f4, police: true },
  pickup: { L: 5.3, W: 2.1, H: 0.85, cabL: 2.0, cabH: 0.7, cabZ: -0.55, wr: 0.45, max: 40, acc: 14, hp: 280, hood: 1.2, bed: true },
  van: { L: 5.4, W: 2.15, H: 1.9, cabL: 0, cabH: 0, cabZ: 0, wr: 0.42, max: 34, acc: 11, hp: 330, box: true },
  ambulance: { L: 5.8, W: 2.25, H: 2.1, cabL: 0, cabH: 0, cabZ: 0, wr: 0.44, max: 40, acc: 13, hp: 360, box: true, color: 0xf6f6f6, ambulance: true },
  truck: { L: 7.4, W: 2.4, H: 2.6, cabL: 0, cabH: 0, cabZ: 0, wr: 0.5, max: 30, acc: 9, hp: 520, box: true, truck: true },
  bus: { L: 11.5, W: 2.55, H: 2.7, cabL: 0, cabH: 0, cabZ: 0, wr: 0.52, max: 28, acc: 8, hp: 700, box: true, bus: true, color: 0x1f7ad1 },
};
for (const T of Object.values(CAR_TYPES)) { T.bodyY = T.wr - 0.08 + T.H / 2; T.bodyTop = T.wr - 0.08 + T.H; T.top = T.bodyTop + T.cabH + 0.06; }
export const TRAFFIC = ['sedan', 'sedan', 'sedan', 'sedan', 'hatch', 'hatch', 'compact', 'compact', 'suv', 'suv', 'suv', 'sport', 'muscle', 'taxi', 'taxi', 'taxi', 'van', 'pickup', 'pickup', 'police', 'bus', 'truck', 'ambulance'];
export const PARKED = ['sedan', 'sedan', 'hatch', 'compact', 'suv', 'suv', 'sport', 'muscle', 'pickup', 'van'];
export const CARCOLS = [0xb01818, 0x1d3f8a, 0xe8e8e8, 0x111111, 0xc9a227, 0x2f6b3a, 0x7a7f88, 0xe06a12, 0x5b2a86, 0x8fb8d8, 0x6a0f14, 0x2b2b2b, 0xd8d2c4, 0x0f5a5a, 0x9aa3ab, 0x3a2418];

const paintCache = new Map();
export function paint(color) { if (!paintCache.has(color)) paintCache.set(color, new THREE.MeshPhysicalMaterial({ color, metalness: 0.5, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.06 })); return paintCache.get(color); }
const TRIM = std({ color: 0x18191b, roughness: 0.75, metalness: 0.2 });
const CHROME = std({ color: 0xd0d4d8, metalness: 1, roughness: 0.2 });
const CARGO = std({ color: 0xe9e9e6, roughness: 0.7 });
const BUSWIN = new THREE.MeshPhysicalMaterial({ color: 0x0c1218, metalness: 0.3, roughness: 0.05, clearcoat: 1 });

// ---------- geometria
function chaikin(pts, it = 2) { let p = pts; for (let k = 0; k < it; k++) { const q = []; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; q.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25], [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]); } p = q; } return p; }
// pts en (z, y) del coche (frente = -z); extruye a lo ancho (eje x) y centra
function extrude(pts, width, bevel = 0.05, smooth = 2) {
  const sp = smooth ? chaikin(pts, smooth) : pts; const sh = new THREE.Shape(sp.map(([z, y]) => new THREE.Vector2(-z, y)));
  const bt = bevel ? Math.min(bevel, width * 0.2) : 0;
  const g = new THREE.ExtrudeGeometry(sh, { depth: Math.max(0.01, width - 2 * bt), bevelEnabled: !!bt, bevelThickness: bt, bevelSize: bt * 0.9, bevelSegments: 3, curveSegments: 4 });
  g.rotateY(Math.PI / 2); g.translate(-(width / 2 - bt), 0, 0); g.computeVertexNormals(); return g;
}
function boxAt(w, h, d, x, y, z) { const g = new THREE.BoxGeometry(w, h, d); g.translate(x, y, z); return g; }
const geoCache = new Map();
function carGeo(type) {
  if (geoCache.has(type)) return geoCache.get(type);
  const T = CAR_TYPES[type]; const L = T.L, W = T.W, zf = -L / 2, zb = L / 2, yb = T.wr * 0.55, belt = T.bodyTop, roof = T.bodyTop + T.cabH;
  const out = { paint: [], glass: [], trim: [], chrome: [], cargo: [] };
  if (!T.box) {
    // ----- coches con cabina
    let z1 = T.cabZ - T.cabL / 2 - 0.2, z2 = T.cabZ - T.cabL / 2 + 0.4, z3 = T.cabZ + T.cabL / 2 - 0.35, z4 = T.cabZ + T.cabL / 2 + 0.1;
    if (T.bed) { z3 = T.cabZ + T.cabL / 2 - 0.05; z4 = z3 + 0.05; }
    z4 = Math.min(z4, zb - 0.12); z3 = Math.min(z3, z4 - 0.12);
    const hoodY = belt - 0.04;
    const prof = [[zf + 0.25, yb], [zf, yb + 0.12], [zf - 0.02, belt - 0.22], [zf + 0.15, hoodY - 0.04], [z1, belt], [z2, roof], [z3, roof], [z4, belt], [zb - 0.12, belt - 0.02], [zb + 0.02, belt - 0.2], [zb, yb + 0.12], [zb - 0.25, yb]];
    out.paint.push(extrude(prof, W, 0.07));
    // parabrisas + luneta (sobresalen un poco de la silueta)
    out.glass.push(extrude([[z1 - 0.1, belt + 0.02], [z2 - 0.09, roof - 0.07], [z3 + 0.09, roof - 0.07], [z4 + 0.1, belt + 0.02]], W - 0.4, 0, 1));
    // ventanas laterales
    out.glass.push(extrude([[z1 + 0.14, belt + 0.07], [z2 + 0.06, roof - 0.1], [z3 - 0.06, roof - 0.1], [z4 - 0.1, belt + 0.07]], W + 0.03, 0, 1));
    out.paint.push(boxAt(W + 0.05, (roof - belt) * 0.8, 0.09, 0, (belt + roof) / 2, (z2 + z3) / 2));     // pilar B
    if (T.bed) { out.trim.push(boxAt(W - 0.3, 0.06, zb - z4 - 0.35, 0, belt - 0.02, (z4 + zb) / 2 + 0.05)); }
    // espejos
    for (const s of [-1, 1]) out.paint.push(boxAt(0.18, 0.1, 0.12, s * (W / 2 + 0.07), belt + 0.08, z1 + 0.2));
  } else if (T.bus) {
    const prof = [[zf + 0.1, yb], [zf, yb + 0.3], [zf - 0.05, belt - 0.4], [zf + 0.15, belt], [zb - 0.15, belt], [zb, belt - 0.3], [zb, yb + 0.3], [zb - 0.2, yb]];
    out.paint.push(extrude(prof, W, 0.08, 1));
    out.glass.push(boxAt(W + 0.04, 1.0, L - 2.2, 0, belt - 0.75, 0.6));                                 // banda de ventanas
    out.glass.push(boxAt(W - 0.3, 1.45, 0.06, 0, belt - 0.95, zf - 0.04));                              // parabrisas
    out.trim.push(boxAt(W + 0.05, 0.3, L - 0.3, 0, yb + 0.25, 0));
    out.cargo.push(boxAt(W + 0.05, 0.12, L - 0.4, 0, belt - 0.12, 0));
    for (const z of [zf + 1.4, 0.8]) out.glass.push(boxAt(0.05, 1.9, 1.0, W / 2 + 0.02, yb + 1.15, z));  // puertas
  } else if (T.truck) {
    const cabL = 2.2, czb = zf + cabL; const cabTop = T.wr + 2.05;
    out.paint.push(extrude([[zf + 0.15, yb], [zf, yb + 0.3], [zf - 0.03, cabTop - 1.1], [zf + 0.45, cabTop], [czb, cabTop], [czb, yb]], W, 0.08, 1));
    out.glass.push(extrude([[zf + 0.0, cabTop - 1.0], [zf + 0.43, cabTop - 0.08], [zf + 0.5, cabTop - 0.08], [zf + 0.1, cabTop - 1.0]], W - 0.35, 0, 0));
    out.glass.push(boxAt(W + 0.03, 0.6, 0.8, 0, cabTop - 0.5, zf + 1.1));
    const cb = T.wr + 0.15; out.cargo.push(boxAt(W + 0.1, belt - cb, L - cabL - 0.15, 0, (belt + cb) / 2, czb + (L - cabL) / 2 + 0.05));
    out.trim.push(boxAt(W - 0.2, 0.3, L - 0.2, 0, yb + 0.1, 0));
  } else {
    // furgoneta / ambulancia
    const top = belt; const prof = [[zf + 0.15, yb], [zf, yb + 0.2], [zf - 0.03, yb + 0.85], [zf + 0.55, yb + 1.15], [zf + 1.25, top], [zb - 0.1, top], [zb, top - 0.1], [zb, yb + 0.15], [zb - 0.15, yb]];
    out.paint.push(extrude(prof, W, 0.08, 2));
    out.glass.push(extrude([[zf + 0.5, yb + 1.18], [zf + 1.2, top - 0.08], [zf + 1.32, top - 0.08], [zf + 0.62, yb + 1.18]], W - 0.35, 0, 0));
    out.glass.push(boxAt(W + 0.03, 0.62, 0.95, 0, top - 0.5, zf + 1.65));
    if (T.ambulance) { out.chrome.push(boxAt(W + 0.04, 0.22, L - 2.6, 0, yb + 1.0, 1.0)); }
  }
  // luces y paragolpes
  const hy = T.box ? yb + 0.55 : belt - 0.18, ty = T.box ? yb + 0.6 : belt - 0.12;
  out.lights = { hx: W / 2 - 0.35, hy, hz: zf - 0.03, ty, tz: zb + 0.03 };
  out.trim.push(boxAt(W + 0.04, 0.16, 0.14, 0, yb + 0.12, zf + 0.05), boxAt(W + 0.04, 0.16, 0.14, 0, yb + 0.12, zb - 0.05));
  if (!T.box) out.trim.push(boxAt(W * 0.5, 0.16, 0.05, 0, belt - 0.3, zf - 0.03));                     // parrilla
  const res = {}; for (const k of ['paint', 'glass', 'trim', 'chrome', 'cargo']) res[k] = out[k].length ? mergeAll(out[k]) : null; res.lights = out.lights;
  geoCache.set(type, res); return res;
}
function mergeAll(list) { const ok = list.map(g => { const n = g.index ? g.toNonIndexed() : g; for (const a of Object.keys(n.attributes)) if (!['position', 'normal', 'uv'].includes(a)) n.deleteAttribute(a); return n; }); return mergeGeometries(ok); }

const CG = { wheel: new THREE.CylinderGeometry(1, 1, 0.3, 20), rim: new THREE.CylinderGeometry(0.62, 0.62, 0.06, 14), hub: new THREE.CylinderGeometry(0.2, 0.2, 0.08, 8), light: new THREE.BoxGeometry(0.42, 0.15, 0.05), bar: new THREE.BoxGeometry(1, 1, 1) };
export function makeCarMesh(type, color, burnt = false) {
  const T = CAR_TYPES[type]; const g = new THREE.Group(); const ch = new THREE.Group(); g.add(ch); const pm = burnt ? M.burnt : paint(T.color ?? color); const G0 = carGeo(type);
  const add = (geo, mat, cast = true) => { if (!geo) return null; const m = new THREE.Mesh(geo, mat); m.castShadow = cast; m.receiveShadow = true; ch.add(m); return m; };
  const body = add(G0.paint, pm); const cab = add(G0.glass, burnt ? M.burnt : (T.bus ? BUSWIN : M.glass), false);
  const parts = [add(G0.trim, burnt ? M.burnt : TRIM), add(G0.chrome, burnt ? M.burnt : M.polR, false), add(G0.cargo, burnt ? M.burnt : (T.bus ? M.white : CARGO))].filter(Boolean);
  const L0 = G0.lights;
  if (T.stripe && !burnt) { for (const s of [-0.22, 0.22]) { const st = new THREE.Mesh(CG.bar, paint(0xf2f2f2)); st.scale.set(0.16, 0.02, T.L * 0.9); st.position.set(s, T.bodyTop + 0.01, 0.0); ch.add(st); } }
  if (T.police && !burnt) { const bar = new THREE.Mesh(CG.bar, TRIM); bar.scale.set(1.3, 0.08, 0.32); bar.position.set(0, T.top - 0.02, T.cabZ); ch.add(bar);
    const bl = new THREE.Mesh(CG.bar, M.polR); bl.scale.set(0.55, 0.14, 0.28); bl.position.set(-0.33, T.top + 0.07, T.cabZ); ch.add(bl); const br = bl.clone(); br.material = M.polB; br.position.x = 0.33; ch.add(br);
    const stripe = new THREE.Mesh(CG.bar, paint(0x111827)); stripe.scale.set(T.W + 0.03, 0.22, T.L * 0.55); stripe.position.set(0, T.bodyY + 0.02, 0.25); ch.add(stripe); }
  if (T.ambulance && !burnt) { for (const [s, mat] of [[-0.6, M.polR], [0.6, M.polB]]) { const l = new THREE.Mesh(CG.bar, mat); l.scale.set(0.4, 0.14, 0.25); l.position.set(s, T.bodyTop + 0.08, -T.L / 2 + 1.4); ch.add(l); } }
  if (T.taxi && !burnt) { const ts = new THREE.Mesh(CG.bar, M.taxiSign); ts.scale.set(0.7, 0.22, 0.3); ts.position.set(0, T.top + 0.11, T.cabZ); ch.add(ts);
    const chk = new THREE.Mesh(CG.bar, TRIM); chk.scale.set(T.W + 0.03, 0.1, 1.6); chk.position.set(0, T.bodyY + 0.05, 0.2); ch.add(chk); }
  const wheels = [], spins = []; const wz = T.L / 2 - (T.bus ? 2.2 : T.truck ? 1.3 : 0.85), wx = T.W / 2 - 0.08;
  const axles = T.truck ? [[-wz, 0], [wz - 1.4, 0], [wz, 0]] : [[-wz, 0], [wz, 0]];
  for (const [z] of axles) for (const x of [-wx, wx]) { const pv = new THREE.Group(); pv.position.set(x, T.wr, z); const sp = new THREE.Group(); pv.add(sp);
    const w = new THREE.Mesh(CG.wheel, burnt ? M.burnt : M.tire); w.rotation.z = Math.PI / 2; w.scale.set(T.wr, 1, T.wr); w.castShadow = true; sp.add(w);
    if (!burnt) { const rm = new THREE.Mesh(CG.rim, T.sport || type === 'muscle' ? CHROME : M.rim); rm.rotation.z = Math.PI / 2; rm.scale.set(T.wr, 1, T.wr); rm.position.x = x > 0 ? 0.13 : -0.13; sp.add(rm);
      const hb = new THREE.Mesh(CG.hub, TRIM); hb.rotation.z = Math.PI / 2; hb.scale.set(T.wr, 1, T.wr); hb.position.x = x > 0 ? 0.16 : -0.16; sp.add(hb); }
    g.add(pv); wheels.push(pv); spins.push(sp); }
  if (!burnt) for (const x of [-L0.hx, L0.hx]) { const h = new THREE.Mesh(CG.light, M.headl); h.position.set(x, L0.hy, L0.hz); ch.add(h); const t = new THREE.Mesh(CG.light, M.taill); t.position.set(x, L0.ty, L0.tz); ch.add(t); }
  let beam = null; if (!burnt) { beam = new THREE.Mesh(BEAM, BEAM_MAT); beam.position.set(0, L0.hy, L0.hz); beam.userData.noAO = true; beam.visible = false; ch.add(beam); }
  return { g, chassis: ch, wheels, spins, body, cab, roof: null, parts, beam };
}
// haz de luz de los faros (cono aditivo, solo de noche)
const BEAM = new THREE.ConeGeometry(3.2, 16, 20, 1, true); BEAM.translate(0, -8, 0); BEAM.rotateX(Math.PI / 2); BEAM.translate(0, -0.4, 0);
export const BEAM_MAT = new THREE.MeshBasicMaterial({ color: 0xfff1d0, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: true });
export function burnCar(m) { if (m.beam) m.beam.visible = false; m.body.material = M.burnt; if (m.cab) m.cab.material = M.burnt; for (const p of m.parts) p.material = M.burnt; }
