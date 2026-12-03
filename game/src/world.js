// =====================================================================
// WORLD: generacion de la isla, distritos, edificios, costa y ambiente
// =====================================================================
import { THREE, scene, M, FACADES, srand, R, RI, pick, MR, clamp, N, P, RW, HALF, roadLine, ISLAND, LIM,
  addStatic, addBox, addBoxMM, addCol, boxGeo, gableGeo, gableEndGeo, finalizeStatic, TEX, S, G, canvasTex, std, ALL_EMISSIVE, wrapA, NMAP } from './core.js';

export const piers = [], blocks = [], bRects = [], chestSpots = [], warZones = [], parkedSpots = [], vents = [], fountains = [];
// puntos de interes para la historia y los robos
export const POI = { shops: [], jewelry: [], atms: [], bank: null, pawn: null, metro: [], airport: null, port: null };
const lampData = [], treeData = [];
const BOX = new THREE.BoxGeometry(1, 1, 1);
const CYL = new THREE.CylinderGeometry(1, 1, 1, 12);
const CONE = new THREE.ConeGeometry(1, 1, 12);
const PLANE = new THREE.PlaneGeometry(1, 1);

// ---------- helpers
const faceRot = f => [Math.PI / 2, -Math.PI / 2, 0, Math.PI][f];          // +x,-x,+z,-z
const faceOff = (f, w, d, k) => f === 0 ? [w / 2 + k, 0] : f === 1 ? [-w / 2 - k, 0] : f === 2 ? [0, d / 2 + k] : [0, -d / 2 - k];
function sign(x, z, w, d, f, y, mat) { const [ox, oz] = faceOff(f, w, d, 0.12); addStatic(PLANE, mat, x + ox, y, z + oz, { ry: faceRot(f), sx: Math.min(6, (f < 2 ? d : w) * 0.6), sy: 1.4, cast: false }); }
function awning(x, z, w, d, f, y, mat) { const len = (f < 2 ? d : w) * 0.75; const [ox, oz] = faceOff(f, w, d, 0.8);
  addStatic(BOX, mat, x + ox, y, z + oz, { ry: faceRot(f), sx: len, sy: 0.12, sz: 1.6, rx: 0, cast: true }); }
function storefront(x, z, w, d, faces) {
  addBoxMM(w + 0.3, 4.5, d + 0.3, x, 0, z, pick(FACADES.shop), M.roof, { tu: 16, tv: 4 });
  for (const f of faces) { const jew = srand() < 0.06; awning(x, z, w + 0.3, d + 0.3, f, 3.45, jew ? M.awning[2] : pick(M.awning)); sign(x, z, w + 0.3, d + 0.3, f, 4.0, jew ? S_JEW : pick(M.signs));
    const [ox, oz] = faceOff(f, w + 0.3, d + 0.3, 1.1); (jew ? POI.jewelry : POI.shops).push({ x: x + ox, z: z + oz, f, cool: 0 });
    if (!jew && srand() < 0.28) { const len = (f < 2 ? d : w) * 0.42, [ax, az] = faceOff(f, w + 0.3, d + 0.3, 0.32), sx = f < 2 ? 0 : len, sz = f < 2 ? len : 0;
      addStatic(BOX, M.dark, x + ax + sx, 1.05, z + az + sz, { ry: faceRot(f), sx: 0.9, sy: 1.8, sz: 0.55 }); addStatic(PLANE, ATM_SCR, x + ax + sx + Math.sin(faceRot(f)) * 0.29, 1.35, z + az + sz + Math.cos(faceRot(f)) * 0.29, { ry: faceRot(f), sx: 0.55, sy: 0.4, cast: false });
      const [bx, bz] = faceOff(f, w + 0.3, d + 0.3, 1.2); POI.atms.push({ x: x + bx + sx, z: z + bz + sz, f, cool: 0 }); } }
}
function parapet(x, z, w, d, h) { const t = 0.4, ph = 1.2; addBox(w, ph, t, x, h, z - d / 2 + t / 2, M.roof); addBox(w, ph, t, x, h, z + d / 2 - t / 2, M.roof); addBox(t, ph, d - 2 * t, x - w / 2 + t / 2, h, z, M.roof); addBox(t, ph, d - 2 * t, x + w / 2 - t / 2, h, z, M.roof); }
function acUnits(x, z, w, d, h) { const n = 1 + Math.floor(srand() * 3); for (let k = 0; k < n; k++) { const s = R(2, 4); addBox(s, R(1.2, 2), s * R(0.6, 1.2), x + R(-0.3, 0.3) * w, h, z + R(-0.3, 0.3) * d, M.metal); } }
function waterTower(x, z, h) { for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) addStatic(BOX, M.dark, x + a * 1.4, h + 2, z + b * 1.4, { sx: 0.2, sy: 4, sz: 0.2 }); addStatic(CYL, M.wood, x, h + 5.5, z, { sx: 2.2, sy: 3.5, sz: 2.2 }); addStatic(CONE, M.dark, x, h + 7.9, z, { sx: 2.4, sy: 1.3, sz: 2.4 }); addCol(x - 2.2, h, z - 2.2, x + 2.2, h + 8, z + 2.2, { block: true }); }
function billboard(x, z, h, f) { const mat = pick(M.ads); const ry = faceRot(f); const dx = Math.sin(ry), dz = Math.cos(ry);
  addStatic(BOX, M.dark, x - dz * 4, h + 3, z + dx * 4, { sx: 0.3, sy: 6, sz: 0.3 }); addStatic(BOX, M.dark, x + dz * 4, h + 3, z - dx * 4, { sx: 0.3, sy: 6, sz: 0.3 });
  addStatic(BOX, M.dark, x - dx * 0.15, h + 6.5, z - dz * 0.15, { ry, sx: 12.4, sy: 5.4, sz: 0.2 }); addStatic(PLANE, mat, x + dx * 0.02, h + 6.5, z + dz * 0.02, { ry, sx: 12, sy: 5, cast: false }); }
function antenna(x, z, top) { addStatic(CYL, M.pole, x, top + 7, z, { sx: 0.25, sy: 14, sz: 0.25 }); addStatic(new THREE.SphereGeometry(0.4, 8, 6), M.red, x, top + 14.2, z, { cast: false }); }
function helipad(x, z, top, r) { addStatic(CYL, M.helipad, x, top + 0.15, z, { sx: r, sy: 0.3, sz: r }); addCol(x - r * 0.7, top, z - r * 0.7, x + r * 0.7, top + 0.3, z + r * 0.7); }
function tree(x, y, z, s = R(1.8, 2.9)) { treeData.push([x, y, z, s, Math.floor(srand() * 3)]); addCol(x - 0.3, y, z - 0.3, x + 0.3, y + 3.3, z + 0.3); }
function palm(x, z, y = 0) { const h = R(7, 10), lean = R(-0.25, 0.25), ry = R(0, 6);
  addStatic(CYL, M.palm, x + Math.sin(ry) * lean * h / 2, y + h / 2, z + Math.cos(ry) * lean * h / 2, { sx: 0.22, sy: h, sz: 0.22, rx: Math.cos(ry) * lean, rz: -Math.sin(ry) * lean });
  const tx = x + Math.sin(ry) * lean * h, tz = z + Math.cos(ry) * lean * h;
  for (let k = 0; k < 7; k++) { const a = k / 7 * Math.PI * 2; addStatic(BOX, M.palmLeaf, tx + Math.sin(a) * 1.6, y + h - 0.5, tz + Math.cos(a) * 1.6, { ry: a, rx: 0.5, sx: 0.9, sy: 0.05, sz: 3.6 }); }
  addCol(x - 0.3, y, z - 0.3, x + 0.3, y + 3, z + 0.3); }
function bench(x, z, ry) { addStatic(BOX, M.bench, x, 0.7, z, { ry, sx: 2, sy: 0.12, sz: 0.6 }); addStatic(BOX, M.bench, x + Math.sin(ry) * 0.3, 1.05, z + Math.cos(ry) * 0.3, { ry, sx: 2, sy: 0.5, sz: 0.1 }); }
function carWreck(x, z, rot) { const c = G.makeCarMesh('sedan', 0, true); c.g.position.set(x, 0.25, z); c.g.rotation.y = rot ? Math.PI / 2 : 0; scene.add(c.g); const w = rot ? 4.4 : 2, d = rot ? 2 : 4.4; addCol(x - w / 2, 0.25, z - d / 2, x + w / 2, 1.85, z + d / 2); }
function container(x, y, z, rot) { const w = rot ? 12 : 2.6, d = rot ? 2.6 : 12; addBox(w, 2.6, d, x, y, z, pick(M.cont)); }
function crane(x, z, rot, h = 34) { const sp = 14; const [ax, az] = rot ? [0, 1] : [1, 0];
  for (const s of [-1, 1]) for (const t of [-1, 1]) { const px = x + ax * s * sp / 2 + az * t * 5, pz = z + az * s * sp / 2 + ax * t * 5; addBox(1, h, 1, px, 0.25, pz, M.crane); }
  addStatic(BOX, M.crane, x, h + 1, z, { sx: rot ? 12 : 40, sy: 2, sz: rot ? 40 : 12 }); addStatic(BOX, M.crane, x, h - 6, z, { sx: rot ? 11 : 14, sy: 1, sz: rot ? 14 : 11 });
  addStatic(BOX, M.dark, x + (rot ? 0 : 12), h - 2, z + (rot ? 12 : 0), { sx: 3, sy: 3, sz: 3 }); }

// ---------- building types
function tower(x, z, w, d, h, faces) {
  const fac = pick(FACADES.glass); let y = 0, cw = w, cd = d, rem = h; const tiers = h > 90 ? RI(2, 3) : 1;
  if (faces.length && srand() < 0.5) { storefront(x, z, w, d, faces); y = 4.5; rem -= 4.5; }
  for (let t = 0; t < tiers; t++) { const th = t === tiers - 1 ? rem : Math.round(rem * R(0.45, 0.65)); addBoxMM(cw, th, cd, x, y, z, fac, M.roof); y += th; rem -= th;
    if (t < tiers - 1) { parapet(x, z, cw, cd, y); cw *= R(0.68, 0.85); cd *= R(0.68, 0.85); } }
  if (srand() < 0.6) addStatic(BOX, pick(M.crown), x, y - 0.6, z, { sx: cw + 0.25, sy: 0.5, sz: cd + 0.25, cast: false });
  if (cw > 16 && srand() < 0.55) helipad(x, z, y, Math.min(cw, cd) * 0.38); else antenna(x, z, y);
  bRects.push({ x: x - w / 2, z: z - d / 2, w, d });
}
function midrise(x, z, w, d, h, faces, kind) {
  const fac = pick(kind === 'apt' ? FACADES.apt : FACADES.office); let y = 0;
  if (faces.length && srand() < 0.75) { storefront(x, z, w, d, faces); y = 4.5; }
  addBoxMM(w, h - y, d, x, y, z, fac, M.roof); if (srand() < 0.6) parapet(x, z, w, d, h);
  if (kind === 'apt' && srand() < 0.5) waterTower(x + R(-0.2, 0.2) * w, z + R(-0.2, 0.2) * d, h); else acUnits(x, z, w, d, h);
  if (srand() < 0.22 && faces.length) billboard(x, z, h, faces[0]);
  if (h <= 40 && srand() < 0.25) chestSpots.push([x + w * 0.2, h, z + d * 0.2]);
  bRects.push({ x: x - w / 2, z: z - d / 2, w, d });
}
function house(x, z, lw, ld, f) {
  const w = R(8, Math.min(12, lw - 4)), d = R(8, Math.min(11, ld - 5)), floors = srand() < 0.6 ? 2 : 1, h = floors * 3.4; const mat = pick(FACADES.house); const rot = f < 2;
  const [W, D] = rot ? [d, w] : [w, d];
  addBox(lw - 0.4, 0.06, ld - 0.4, x, 0.25, z, M.grass, { col: false, cast: false, tile: 8 });
  addBoxMM(W, h, D, x, 0.25, z, mat, M.roof, { tu: Math.max(W, D) > 10.5 ? Math.max(W, D) / 2 : Math.max(W, D), tv: 6.8 });
  const rh = R(2.2, 3.4); addStatic(gableGeo(rot ? D : W, rh, rot ? W : D), M.tiles, x, 0.25 + h, z, { ry: rot ? Math.PI / 2 : 0 });
  addStatic(gableEndGeo(rot ? D : W, rh, rot ? W : D), mat.userData.plain || mat, x, 0.25 + h, z, { ry: rot ? Math.PI / 2 : 0, cast: false });
  addCol(x - W / 2 + 1, h, z - D / 2 + 1, x + W / 2 - 1, h + rh * 0.6, z + D / 2 - 1);
  // cerca
  const fh = 0.9, hw = lw / 2 - 0.3, hd = ld / 2 - 0.3;
  for (const [a, b, c, e] of [[0, -hd, lw - 0.6, 0.12], [0, hd, lw - 0.6, 0.12], [-hw, 0, 0.12, ld - 0.6], [hw, 0, 0.12, ld - 0.6]]) {
    const isFront = (f === 2 && b > 0) || (f === 3 && b < 0) || (f === 0 && a > 0) || (f === 1 && a < 0);
    if (isFront) { // dejar entrada
      if (c > 1) { addBox(c / 2 - 2, fh, e, x + a - c / 4 - 1, 0.25, z + b, M.fence); addBox(c / 2 - 2, fh, e, x + a + c / 4 + 1, 0.25, z + b, M.fence); }
      else { addBox(c, fh, e / 2 - 2, x + a, 0.25, z + b - e / 4 - 1, M.fence); addBox(c, fh, e / 2 - 2, x + a, 0.25, z + b + e / 4 + 1, M.fence); }
    } else addBox(c, fh, e, x + a, 0.25, z + b, M.fence);
  }
  if (srand() < 0.7) tree(x + (srand() < 0.5 ? -1 : 1) * (lw / 2 - 2.5), 0.25, z + (srand() < 0.5 ? -1 : 1) * (ld / 2 - 2.5), R(1.6, 2.4));
  bRects.push({ x: x - W / 2, z: z - D / 2, w: W, d: D });
}
function warehouse(x, z, w, d, faces) {
  const h = Math.round(R(8, 14)); addBoxMM(w, h, d, x, 0.25, z, pick(M.whs), M.roof, { tu: 4, tv: 4 });
  for (const f of faces) { const len = f < 2 ? d : w; const n = Math.max(1, Math.floor(len / 9)); for (let k = 0; k < n; k++) { const t = (k + 0.5) / n - 0.5; const [ox, oz] = faceOff(f, w, d, 0.06);
    const px = x + ox + (f < 2 ? 0 : t * len), pz = z + oz + (f < 2 ? t * len : 0); addStatic(BOX, M.dark, px, 2.75, pz, { ry: faceRot(f), sx: 4.5, sy: 5, sz: 0.1, cast: false }); } }
  if (srand() < 0.4) { const sx = x + R(-0.3, 0.3) * w, sz = z + R(-0.3, 0.3) * d; addStatic(CYL, M.metal, sx, h + 4, sz, { sx: 0.7, sy: 8, sz: 0.7 }); }
  acUnits(x, z, w, d, h + 0.25); bRects.push({ x: x - w / 2, z: z - d / 2, w, d });
}
function silo(x, z) { const h = R(14, 22); addStatic(CYL, M.metal, x, h / 2 + 0.25, z, { sx: 4, sy: h, sz: 4 }); addStatic(CONE, M.metal, x, h + 1.25, z, { sx: 4.1, sy: 2, sz: 4.1 }); addCol(x - 3.4, 0, z - 3.4, x + 3.4, h + 2, z + 3.4); bRects.push({ x: x - 4, z: z - 4, w: 8, d: 8 }); }

// ---------- lots
function lotsFor(cx, cz, inner, r) {
  if (r < 0.25) return [[cx, cz, inner, inner]];
  if (r < 0.6) { const g = 4, s = (inner - g) / 2; return srand() < 0.5 ? [[cx - (s + g) / 2, cz, s, inner], [cx + (s + g) / 2, cz, s, inner]] : [[cx, cz - (s + g) / 2, inner, s], [cx, cz + (s + g) / 2, inner, s]]; }
  const g = 4, s = (inner - g) / 2, o = (s + g) / 2; return [[cx - o, cz - o, s, s], [cx + o, cz - o, s, s], [cx - o, cz + o, s, s], [cx + o, cz + o, s, s]];
}
function facesFor(x, z, cx, cz, single) {
  if (single) return [Math.floor(srand() * 4)]; const f = []; const dx = x - cx, dz = z - cz;
  if (Math.abs(dx) > 3) f.push(dx > 0 ? 0 : 1); if (Math.abs(dz) > 3) f.push(dz > 0 ? 2 : 3); return f;
}

// ---------- districts
function genDowntown(cx, cz, W, dt) { const inner = W - 6; const lots = lotsFor(cx, cz, inner, srand()); if (lots.length === 2) chestSpots.push([cx, 0.25, cz]);
  for (const [x, z, w, d] of lots) { const ww = w - R(0, 3), dd = d - R(0, 3); const h = Math.round(45 + dt * R(40, 150) + R(0, 20)); if (Math.min(ww, dd) >= 20 && srand() < 0.3) roundTower(x, z, Math.min(ww, dd) / 2 - 1, h); else tower(x, z, ww, dd, h, facesFor(x, z, cx, cz, lots.length === 1)); }
  if (lots.length === 2 && srand() < 0.35) { const [a, b] = lots, y = R(25, 40); const vx = Math.abs(a[0] - b[0]) > 1; addStatic(BOX, FACADES.glass[0], (a[0] + b[0]) / 2, y, (a[1] + b[1]) / 2, { sx: vx ? 8 : 5, sy: 4, sz: vx ? 5 : 8 }); } }
function genMidtown(cx, cz, W, dt) { const inner = W - 6; const lots = lotsFor(cx, cz, inner, 0.3 + srand() * 0.7); if (lots.length === 2) chestSpots.push([cx, 0.25, cz]);
  for (const [x, z, w, d] of lots) { const ww = w - R(0, 2.5), dd = d - R(0, 2.5); const floors = RI(3, 6 + Math.floor(dt * 10)); const h = 4.5 + floors * 4; midrise(x, z, ww, dd, h, facesFor(x, z, cx, cz, false), srand() < 0.55 ? 'apt' : 'office'); } }
function genResidential(cx, cz, W) {
  const inner = W - 4; const n = 3, s = inner / n;
  for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) { const x = cx - inner / 2 + s * (a + 0.5), z = cz - inner / 2 + s * (b + 0.5);
    if (a === 1 && b === 1) { if (srand() < 0.5) { midrise(x, z, s - 3, s - 3, 4.5 + RI(2, 4) * 4, [], 'apt'); } else { addBox(s - 1, 0.06, s - 1, x, 0.25, z, M.grass, { col: false, cast: false, tile: 8 }); tree(x - 3, 0.25, z); tree(x + 3, 0.25, z + 2); chestSpots.push([x, 0.25, z - 3]); } continue; }
    const f = a === 0 ? 1 : a === 2 ? 0 : b === 0 ? 3 : 2; house(x, z, s, s, f); }
}
function genIndustrial(cx, cz, W) { const inner = W - 6; const lots = lotsFor(cx, cz, inner, 0.3 + srand() * 0.7);
  for (const [x, z, w, d] of lots) { if (srand() < 0.18) { silo(x - w / 5, z); silo(x + w / 5, z); continue; } warehouse(x, z, w - R(1, 4), d - R(1, 4), facesFor(x, z, cx, cz, lots.length === 1)); }
  chestSpots.push([cx + R(-20, 20), 0.25, cz + R(-20, 20)]); }
function genYard(cx, cz, W) {
  addBox(W - 2, 0.04, W - 2, cx, 0.25, cz, M.concrete, { col: false, cast: false, tile: 6 });
  for (let r = -2; r <= 2; r++) for (let c = -1; c <= 1; c++) { if (srand() < 0.3) continue; const x = cx + c * 15, z = cz + r * 9.5; const st = 1 + Math.floor(srand() * 3); for (let k = 0; k < st; k++) container(x, 0.25 + k * 2.6, z, true); }
  crane(cx, cz, srand() < 0.5, 30); warZones.push({ x: cx, z: cz, active: false, cool: 0, kind: 'yard' }); chestSpots.push([cx + 22, 0.25, cz + 22]); chestSpots.push([cx - 22, 0.25, cz - 22]);
}
function genPark(cx, cz, W) {
  addBox(W - 2, 0.1, W - 2, cx, 0.22, cz, M.grass, { col: false, cast: false, tile: 8 });
  addBox(3, 0.04, W - 2, cx, 0.32, cz, M.concrete, { col: false, cast: false }); addBox(W - 2, 0.04, 3, cx, 0.32, cz, M.concrete, { col: false, cast: false });
  if (srand() < 0.5) { const px = cx + 14, pz = cz - 14; addStatic(CYL, M.concrete, px, 0.35, pz, { sx: 8, sy: 0.4, sz: 8, cast: false }); addStatic(CYL, M.pond, px, 0.56, pz, { sx: 7.6, sy: 0.05, sz: 7.6, cast: false }); }
  else { addBox(4, 1.5, 4, cx + 14, 0.25, cz - 14, M.concrete); addBox(1.4, 6, 1.4, cx + 14, 1.75, cz - 14, M.metal); }
  const n = 12 + Math.floor(srand() * 8); for (let k = 0; k < n; k++) { const x = cx + R(-25, 25), z = cz + R(-25, 25); if (Math.abs(x - cx) < 3.5 || Math.abs(z - cz) < 3.5) continue; if (Math.hypot(x - cx - 14, z - cz + 14) < 9) continue; if (Math.abs(x - cx + 15) < 8.5 && Math.abs(z - cz - 15) < 14) continue; tree(x, 0.25, z); }
  for (let k = 0; k < 4; k++) bench(cx + R(-20, 20), cz + (k % 2 ? 2.5 : -2.5), k % 2 ? Math.PI : 0);
  if (srand() < 0.4) court(cx - 15, cz + 15);
  chestSpots.push([cx + R(-15, 15), 0.25, cz + R(-15, 15)]);
}
function genPlaza(cx, cz, W, war = true) {
  addBox(W - 2, 0.04, W - 2, cx, 0.25, cz, M.concrete, { col: false, cast: false, tile: 6 });
  if (war) warZones.push({ x: cx, z: cz, active: false, cool: 0, kind: 'plaza' });
  chestSpots.push([cx + R(-6, 6), 0.25, cz + R(-6, 6)]); chestSpots.push([cx + R(-22, 22), 0.25, cz + R(-22, 22)]);
  const n = 12 + Math.floor(srand() * 6); for (let k = 0; k < n; k++) { const x = cx + Math.round(R(-23, 23)), z = cz + Math.round(R(-23, 23)), rot = srand() < 0.5, r = srand();
    if (r < 0.28) { const w = rot ? 3.2 : 0.6, d = rot ? 0.6 : 3.2; addBox(w, 1.05, d, x, 0.25, z, M.concrete, { tile: 2 }); }
    else if (r < 0.48) { const w = rot ? 3 : 0.9, d = rot ? 0.9 : 3; addBox(w, 1.15, d, x, 0.25, z, M.sandbag, { tile: 2 }); }
    else if (r < 0.68) { const m = 1 + Math.floor(srand() * 3); for (let q = 0; q < m; q++) addBox(1.5, 1.5, 1.5, x + (q === 1 ? 1.6 : 0), 0.25 + (q === 2 ? 1.5 : 0), z, M.crate, { tile: 1.5 }); }
    else if (r < 0.86) { container(x, 0.25, z, rot); if (srand() < 0.35) container(x, 2.85, z, rot); }
    else carWreck(x, z, rot); }
}
function genCentral(cx, cz, W) {
  addBox(W - 2, 0.04, W - 2, cx, 0.25, cz, M.concrete, { col: false, cast: false, tile: 6 });
  addStatic(CYL, M.concrete, cx, 0.7, cz, { sx: 9, sy: 0.9, sz: 9 }); addStatic(CYL, M.pond, cx, 1.1, cz, { sx: 8.4, sy: 0.1, sz: 8.4, cast: false });
  addStatic(CYL, M.white, cx, 2.6, cz, { sx: 0.9, sy: 4, sz: 0.9 }); addStatic(CYL, M.white, cx, 4.6, cz, { sx: 2.6, sy: 0.4, sz: 2.6 });
  addCol(cx - 6.5, 0, cz - 6.5, cx + 6.5, 1.15, cz + 6.5); fountains.push([cx, 4.9, cz]);
  for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2; tree(cx + Math.cos(a) * 20, 0.25, cz + Math.sin(a) * 20); bench(cx + Math.cos(a) * 13, cz + Math.sin(a) * 13, -a + Math.PI / 2); }
  chestSpots.push([cx + 24, 0.25, cz - 24]);
}
function genGas(cx, cz, W) {
  addBox(W - 2, 0.04, W - 2, cx, 0.25, cz, M.concrete, { col: false, cast: false, tile: 6 });
  const gx = cx - 8, gz = cz + 6; addBox(18, 0.7, 12, gx, 5.2, gz, M.canopy, { col: false }); for (const [a, b] of [[-7, -4], [7, -4], [-7, 4], [7, 4]]) addBox(0.6, 5.2, 0.6, gx + a, 0, gz + b, M.white);
  for (const a of [-4, 0, 4]) addBox(0.8, 1.6, 1.2, gx + a, 0.25, gz, M.dark);
  const sx = cx + 14, sz = cz - 14; addBoxMM(14, 4.5, 10, sx, 0.25, sz, pick(FACADES.shop), M.roof, { tu: 16, tv: 4 }); sign(sx, sz, 14, 10, 2, 5.4, M.gasSign);
  addStatic(BOX, M.dark, cx + 26, 5, cz + 26, { sx: 0.4, sy: 10, sz: 0.4 }); addStatic(PLANE, M.gasSign, cx + 26, 10.5, cz + 26, { sx: 5, sy: 1.6, ry: Math.PI / 4, cast: false });
  parkedSpots.push([cx + 10, cz + 18, Math.PI / 2]); parkedSpots.push([cx + 10, cz + 23, Math.PI / 2]);
}

// =====================================================================
// NUEVOS DISTRITOS Y EDIFICIOS ESPECIALES
// =====================================================================
const SPH = new THREE.SphereGeometry(1, 10, 8);
function glow(mat, day, night) { mat.userData.day = day; mat.userData.night = night; ALL_EMISSIVE.extra.push(mat); return mat; }
function signMat(txt, bg, fg, w = 512, h = 128) {
  const t = canvasTex(w, h, g => { g.fillStyle = bg; g.fillRect(0, 0, w, h); g.strokeStyle = fg; g.lineWidth = 5; g.strokeRect(6, 6, w - 12, h - 12); g.fillStyle = fg; g.font = `bold ${Math.round(h * 0.5)}px Segoe UI`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.shadowColor = fg; g.shadowBlur = 14; g.fillText(txt, w / 2, h / 2 + 3); });
  return glow(new THREE.MeshStandardMaterial({ map: t, emissiveMap: t, emissive: 0xffffff, emissiveIntensity: 0.6, roughness: 0.4 }), 0.5, 2.4);
}
function bigSign(mat, x, y, z, f, w, h) { const [ox, oz] = [[0.15, 0], [-0.15, 0], [0, 0.15], [0, -0.15]][f]; addStatic(PLANE, mat, x + ox, y, z + oz, { ry: faceRot(f), sx: w, sy: h, cast: false }); }
const OLD = ['#f0c9a0', '#f2dc8c', '#c9e3d2', '#eab8ae', '#b9cfe8', '#f4ead6', '#dcc6ea', '#f7c58f', '#acd9c9', '#e9a98f'].map(c => { const m = FACADES.apt[2].clone(); m.color.set(c); ALL_EMISSIVE.facades.push(m); NMAP.set(m, NMAP.get(FACADES.apt[2])); return m; });
const STONE = std({ map: TEX.concrete, color: 0xdccfb2, roughness: 0.9 });
const DIRT = std({ map: TEX.sand, color: 0x9a7650, roughness: 1 });
const FIELD = std({ map: canvasTex(256, 256, g => { for (let k = 0; k < 8; k++) { g.fillStyle = k % 2 ? '#4f8f3a' : '#5c9c44'; g.fillRect(0, k * 32, 256, 32); } g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 3; g.strokeRect(14, 14, 228, 228); g.beginPath(); g.moveTo(14, 128); g.lineTo(242, 128); g.stroke(); g.beginPath(); g.arc(128, 128, 30, 0, Math.PI * 2); g.stroke(); g.strokeRect(80, 14, 96, 36); g.strokeRect(80, 206, 96, 36); }), roughness: 1 });
const COURT = std({ map: canvasTex(128, 256, g => { g.fillStyle = '#2f6aa0'; g.fillRect(0, 0, 128, 256); g.fillStyle = '#c0622c'; g.fillRect(10, 10, 108, 236); g.strokeStyle = '#fff'; g.lineWidth = 2; g.strokeRect(10, 10, 108, 236); g.beginPath(); g.moveTo(10, 128); g.lineTo(118, 128); g.stroke(); g.beginPath(); g.arc(64, 128, 16, 0, 7); g.stroke(); g.beginPath(); g.arc(64, 10, 34, 0, Math.PI); g.stroke(); g.beginPath(); g.arc(64, 246, 34, Math.PI, 0); g.stroke(); }), roughness: 0.8 });
const SEATS = ['#c0392b', '#2c5aa0', '#e0e0e0', '#f1c40f'].map(c => std({ color: c, roughness: 0.7 }));
const LANTERN = glow(std({ color: 0xaa2010, emissive: 0xff4a20, emissiveIntensity: 1 }), 0.6, 4);
const FLOOD = glow(std({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 0.2 }), 0.1, 6);
const NEONS = [['#ff2bd6', '#200018'], ['#2bf3ff', '#00141a'], ['#fff12b', '#1a1600'], ['#ff4d2b', '#1a0600'], ['#7d5bff', '#0a0420']].map(([fg, bg]) => glow(std({ color: bg, emissive: fg, emissiveIntensity: 1 }), 0.4, 5));
const CROSS = glow(std({ color: 0xcc1010, emissive: 0xff2020, emissiveIntensity: 0.8 }), 0.6, 3);
const S_POL = signMat('POLICÍA', '#0a1a3a', '#6ab0ff'), S_HOS = signMat('HOSPITAL', '#f4f4f4', '#d01818'), S_MALL = signMat('CENTRO COMERCIAL', '#141018', '#ffd23a', 768, 128);
const S_UNI = signMat('UNIVERSIDAD', '#2a1408', '#ffe2a0'), S_PARK = signMat('P  PARKING', '#0a2a5a', '#ffffff'), S_STAD = signMat('ESTADIO', '#101820', '#7fe0ff'), S_MKT = signMat('MERCADO', '#3a0a06', '#ffcc55');
const NIGHT = ['BAR', 'MOTEL', 'ARCADE', 'CINE', 'CLUB', 'CASINO', 'KARAOKE', 'DISCO'].map((t, k) => signMat(t, '#08060c', ['#ff40c0', '#40e0ff', '#b070ff', '#ff3030', '#ffe040', '#40ff90', '#ff9040', '#8ab4ff'][k]));
const plot = (cx, cz, W, mat = M.concrete) => addBox(W - 2, 0.04, W - 2, cx, 0.25, cz, mat, { col: false, cast: false, tile: 6 });
function roof2(x, z, w, d, h, mat) { const rh = Math.min(w, d) * 0.28; const along = w > d; addStatic(gableGeo(along ? d : w, rh, along ? w : d, 0.4), M.tiles, x, h, z, { ry: along ? Math.PI / 2 : 0 }); addStatic(gableEndGeo(along ? d : w, rh, along ? w : d), mat.userData.plain || STONE, x, h, z, { ry: along ? Math.PI / 2 : 0, cast: false }); }

// ---------- Casco Viejo: manzanas cerradas de edificios bajos de colores con patio interior
function genOldtown(cx, cz, W) {
  const inner = W - 4, dep = 12, x0 = cx - inner / 2, z0 = cz - inner / 2;
  const seg = (side, a, b) => { let t = a; while (t < b - 3) { let w = Math.min(R(8, 13), b - t); if (b - t - w < 6) w = b - t; const c = t + w / 2; t += w;
    let x, z, bw, bd, f; if (side === 0) { x = x0 + c; z = z0 + dep / 2; bw = w; bd = dep; f = 3; } else if (side === 1) { x = x0 + c; z = z0 + inner - dep / 2; bw = w; bd = dep; f = 2; }
    else if (side === 2) { x = x0 + dep / 2; z = z0 + c; bw = dep; bd = w; f = 1; } else { x = x0 + inner - dep / 2; z = z0 + c; bw = dep; bd = w; f = 0; }
    const h = Math.round(R(7, 16)), mat = pick(OLD); let y = 0.25;
    if (srand() < 0.55) { storefront(x, z, bw, bd, [f]); y = 4.5; }
    addBoxMM(bw, h - y + 0.25, bd, x, y, z, mat, M.roof, { tu: 12 }); addBox(bw + 0.5, 0.45, bd + 0.5, x, h, z, M.white, { col: false });
    if (srand() < 0.5) roof2(x, z, bw, bd, h + 0.45, mat); else if (srand() < 0.4) acUnits(x, z, bw, bd, h + 0.45);
    bRects.push({ x: x - bw / 2, z: z - bd / 2, w: bw, d: bd }); } };
  seg(0, 0, inner); seg(1, 0, inner / 2 - 3); seg(1, inner / 2 + 3, inner); seg(2, dep, inner - dep); seg(3, dep, inner - dep);
  const ci = inner - 2 * dep; addBox(ci, 0.06, ci, cx, 0.25, cz, M.grass, { col: false, cast: false, tile: 8 });
  addBox(4, 0.05, dep + 2, cx, 0.26, cz + ci / 2 + dep / 2, M.concrete, { col: false, cast: false });
  for (let k = 0; k < 4; k++) tree(cx + R(-ci / 3, ci / 3), 0.25, cz + R(-ci / 3, ci / 3));
  bench(cx - 5, cz, Math.PI / 2); bench(cx + 5, cz, -Math.PI / 2); chestSpots.push([cx + R(-6, 6), 0.25, cz + R(-6, 6)]);
}
function genChurch(cx, cz, W) {
  plot(cx, cz, W); const nz = cz + 6;
  addBoxMM(16, 12, 30, cx, 0.25, nz, STONE, M.roof, { tu: 8 }); roof2(cx, nz, 16, 30, 12.25, STONE);
  const tz = nz - 18.5; addBoxMM(7, 26, 7, cx, 0.25, tz, STONE, M.roof, { tu: 8 }); addStatic(new THREE.ConeGeometry(5.3, 11, 4), M.tiles, cx, 31.75, tz, { ry: Math.PI / 4 });
  for (let f = 0; f < 4; f++) { const [ox, oz] = faceOff(f, 7, 7, 0.06); addStatic(BOX, M.dark, cx + ox, 22, tz + oz, { ry: faceRot(f), sx: 2.2, sy: 3.6, sz: 0.1, cast: false }); }
  addStatic(BOX, M.dark, cx, 2.5, tz - 3.56, { sx: 2.6, sy: 4.4, sz: 0.1, cast: false }); addStatic(CYL, M.crown[2], cx, 9, nz - 15.06, { sx: 2.4, sy: 0.1, sz: 2.4, rx: Math.PI / 2, cast: false });
  for (let k = 0; k < 6; k++) { tree(cx - 22, 0.25, cz - 22 + k * 9); tree(cx + 22, 0.25, cz - 22 + k * 9); }
  for (let k = 0; k < 4; k++) bench(cx + (k < 2 ? -9 : 9), cz - 20 + (k % 2) * 6, k < 2 ? Math.PI / 2 : -Math.PI / 2);
  bRects.push({ x: cx - 8, z: nz - 22, w: 16, d: 37 }); chestSpots.push([cx + 14, 0.25, cz + 20]);
}

// ---------- Suburbios: chalets con piscina y entrada para el coche
function genSuburb(cx, cz, W) {
  const inner = W - 4, s = inner / 2;
  for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) { const x = cx - inner / 2 + s * (a + 0.5), z = cz - inner / 2 + s * (b + 0.5); const f = b === 0 ? 3 : 2, back = b === 0 ? 1 : -1;
    house(x, z, s, s, f);
    if (srand() < 0.6) { const px = x + R(-4, 4), pz = z + back * 9.6; addBox(7.4, 0.18, 4.6, px, 0.25, pz, M.concrete, { col: false, cast: false }); addStatic(BOX, M.pond, px, 0.45, pz, { sx: 6.4, sy: 0.04, sz: 3.6, cast: false }); }
    if (srand() < 0.55) parkedSpots.push([x + 4.5, z - back * 9.8, 0]); }
}

// ---------- Paseo Sur: hoteles frente al mar y zona de ocio nocturno
function hotel(x, z, w, d, h, f) {
  const fac = pick([FACADES.apt[1], FACADES.apt[2], FACADES.glass[3], FACADES.office[0]]); addBoxMM(w, h, d, x, 0.25, z, fac, M.roof);
  const [ox, oz] = faceOff(f, w, d, 0.6), len = f < 2 ? d : w; for (let y = 7; y < h - 2; y += 3.4) addStatic(BOX, M.white, x + ox, y, z + oz, { ry: faceRot(f), sx: len * 0.94, sy: 0.18, sz: 1.2 });
  bigSign(M.signs[5], x + faceOff(f, w, d, 0)[0], h - 3, z + faceOff(f, w, d, 0)[1], f, Math.min(len * 0.6, 14), 3.4); parapet(x, z, w, d, h + 0.25);
  if (srand() < 0.5) helipad(x, z, h + 0.25, Math.min(w, d) * 0.35); bRects.push({ x: x - w / 2, z: z - d / 2, w, d });
}
function poolDeck(x, z, w, d) {
  addBox(w, 0.12, d, x, 0.25, z, M.walk, { col: false, cast: false, tile: 4 }); addStatic(BOX, M.pond, x, 0.42, z, { sx: w * 0.55, sy: 0.04, sz: d * 0.35, cast: false });
  for (let k = 0; k < 6; k++) { const lx = x - w * 0.3 + k * w * 0.12, lz = z + d * 0.32; addStatic(BOX, M.white, lx, 0.55, lz, { sx: 0.8, sy: 0.12, sz: 2, rx: -0.15, cast: false }); }
  for (let k = 0; k < 3; k++) { const ux = x - w * 0.3 + k * w * 0.3, uz = z - d * 0.32, um = pick(M.umbrella); addStatic(CYL, M.white, ux, 1.3, uz, { sx: 0.05, sy: 2.6, sz: 0.05 }); addStatic(CONE, um, ux, 2.7, uz, { sx: 1.8, sy: 0.6, sz: 1.8 }); }
  palm(x - w / 2 + 1.5, z - d / 2 + 1.5); palm(x + w / 2 - 1.5, z + d / 2 - 1.5);
}
function genResort(cx, cz, W) {
  plot(cx, cz, W, M.walk); const inner = W - 6, s = (inner - 4) / 2;
  const hz = cz - s / 2 - 1, pz = cz + s / 2 + 1; hotel(cx, hz, inner - R(0, 8), s - R(0, 3), Math.round(R(28, 72)), 2); poolDeck(cx, pz, inner, s);
  chestSpots.push([cx + inner / 2 - 3, 0.25, pz]);
}
function genNeon(cx, cz, W) {
  plot(cx, cz, W, M.walk); const lots = lotsFor(cx, cz, W - 6, 1);
  for (const [x, z, w, d] of lots) { const ww = w - R(1, 4), dd = d - R(1, 4), h = Math.round(R(7, 15)); const faces = facesFor(x, z, cx, cz, false);
    addBoxMM(ww, h, dd, x, 0.25, z, pick([FACADES.shop[0], FACADES.shop[2], FACADES.office[1]]), M.roof, { tu: 12 });
    for (const f of faces) { const len = f < 2 ? dd : ww; bigSign(pick(NIGHT), x + faceOff(f, ww, dd, 0)[0], h * 0.62, z + faceOff(f, ww, dd, 0)[1], f, Math.min(len * 0.8, 12), 3);
      const [ox, oz] = faceOff(f, ww, dd, 0.3); addStatic(BOX, pick(NEONS), x + ox, 4.2, z + oz, { ry: faceRot(f), sx: len * 0.9, sy: 0.15, sz: 0.15, cast: false }); addStatic(BOX, pick(NEONS), x + ox, h - 0.4, z + oz, { ry: faceRot(f), sx: len * 0.9, sy: 0.15, sz: 0.15, cast: false }); }
    if (srand() < 0.5) billboard(x, z, h, faces[0] ?? 2); bRects.push({ x: x - ww / 2, z: z - dd / 2, w: ww, d: dd }); }
  for (let k = 0; k < 6; k++) parkedSpots.push([cx - 14 + k * 5.6, cz, Math.PI / 2]);
  chestSpots.push([cx + R(-4, 4), 0.25, cz + R(-4, 4)]);
}

// ---------- Barrio del Mercado: casitas con tejado, puestos y farolillos
function genMarket(cx, cz, W) {
  plot(cx, cz, W); const inner = W - 4, s = 15;
  for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const x = cx + a * (inner / 2 - s / 2), z = cz + b * (inner / 2 - s / 2); const h = Math.round(R(7, 10)), mat = pick(OLD);
    storefront(x, z, s, s, [a > 0 ? 0 : 1, b > 0 ? 2 : 3]); addBoxMM(s, h - 4.25, s, x, 4.5, z, mat, M.roof, { tu: 12 }); roof2(x, z, s, s, h + 0.25, mat); bRects.push({ x: x - s / 2, z: z - s / 2, w: s, d: s }); }
  for (let r = -1; r <= 1; r++) for (let c = -2; c <= 1; c++) { const x = cx + c * 6 + 3, z = cz + r * 7; const aw = pick(M.awning);
    addBox(3, 0.9, 1.6, x, 0.25, z, M.wood, { tile: 2 }); for (const [px, pz] of [[-1.4, -0.9], [1.4, -0.9], [-1.4, 0.9], [1.4, 0.9]]) addStatic(BOX, M.dark, x + px, 1.5, z + pz, { sx: 0.08, sy: 2.5, sz: 0.08 });
    addStatic(BOX, aw, x, 2.8, z, { sx: 3.4, sy: 0.1, sz: 2.3, rx: 0.1 });
    for (let q = 0; q < 4; q++) addStatic(SPH, pick([M.hullRed, M.crane, M.leaf[1], M.umbrella[3]]), x - 1.1 + q * 0.75, 1.32, z + R(-0.4, 0.4), { sx: 0.32, sy: 0.22, sz: 0.32, cast: false }); }
  for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2; const x1 = cx + Math.cos(a) * 20, z1 = cz + Math.sin(a) * 20, x2 = cx + Math.cos(a + Math.PI / 2) * 20, z2 = cz + Math.sin(a + Math.PI / 2) * 20;
    for (let t = 0; t <= 1; t += 0.1) addStatic(SPH, LANTERN, x1 + (x2 - x1) * t, 5.6 - Math.sin(t * Math.PI) * 0.8, z1 + (z2 - z1) * t, { sx: 0.32, sy: 0.4, sz: 0.32, cast: false }); }
  for (const [px, pz] of [[cx - 20, cz], [cx + 20, cz], [cx, cz - 20], [cx, cz + 20]]) addStatic(CYL, M.dark, px, 3, pz, { sx: 0.1, sy: 6, sz: 0.1 });
  bigSign(S_MKT, cx - inner / 2 + s / 2, 6.2, cz - inner / 2 - 0.2, 3, 10, 2.4); chestSpots.push([cx, 0.25, cz + 3]);
}

// ---------- Estadio
function genStadium(cx, cz, W) {
  plot(cx, cz, W); const a = 27, b = 24;
  addStatic(PLANE, FIELD, cx, 0.31, cz, { rx: -Math.PI / 2, sx: 30, sy: 26, cast: false });
  const n = 36; for (let k = 0; k < n; k++) { const th = (k + 0.5) / n * Math.PI * 2; if (Math.abs(wrapA(th - Math.PI / 2)) < 0.28) continue;
    const tx = -a * Math.sin(th), tz = b * Math.cos(th), tl = Math.hypot(tx, tz), ry = Math.atan2(-tz / tl, tx / tl), seg = (2 * Math.PI * Math.sqrt((a * a + b * b) / 2)) / n * 1.08;
    for (let t = 0; t < 3; t++) { const k2 = 0.7 + t * 0.1, x = cx + Math.cos(th) * a * k2, z = cz + Math.sin(th) * b * k2, h = 1.5 + t * 2.4;
      addStatic(BOX, t === 2 ? M.concrete : SEATS[(k + t) % 4], x, h / 2 + 0.25, z, { ry, sx: seg * k2, sy: h, sz: 2.8 }); }
    const x = cx + Math.cos(th) * a, z = cz + Math.sin(th) * b; addStatic(BOX, M.concrete, x, 5, z, { ry, sx: seg, sy: 10, sz: 0.8 }); addCol(x - 1.6, 0, z - 1.6, x + 1.6, 10, z + 1.6); }
  for (const [px, pz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const x = cx + px * 27, z = cz + pz * 25; addStatic(CYL, M.pole, x, 14, z, { sx: 0.35, sy: 28, sz: 0.35 }); addStatic(BOX, FLOOD, x - px * 0.6, 28, z - pz * 0.6, { sx: 4, sy: 2.4, sz: 0.4, ry: Math.atan2(px, pz), cast: false }); addCol(x - 0.5, 0, z - 0.5, x + 0.5, 28, z + 0.5); }
  bigSign(S_STAD, cx, 11.5, cz + b + 0.9, 2, 12, 2.6); bRects.push({ x: cx - a, z: cz - b, w: 2 * a, d: 2 * b }); chestSpots.push([cx, 0.25, cz]); warZones.push({ x: cx, z: cz, active: false, cool: 0, kind: 'stadium' });
}

// ---------- Hospital, comisaria, centro comercial, universidad
function genHospital(cx, cz, W) {
  plot(cx, cz, W); const fac = FACADES.glass[3];
  addBoxMM(40, 22, 16, cx, 0.25, cz - 10, fac, M.roof); addBoxMM(16, 14, 20, cx - 12, 0.25, cz + 8, fac, M.roof); helipad(cx + 9, cz - 10, 22.25, 6);
  addStatic(BOX, CROSS, cx - 6, 17, cz - 18.15, { sx: 4, sy: 1.3, sz: 0.2, cast: false }); addStatic(BOX, CROSS, cx - 6, 17, cz - 18.15, { sx: 1.3, sy: 4, sz: 0.2, cast: false });
  bigSign(S_HOS, cx + 6, 6.5, cz - 18, 3, 12, 2.6); addBox(10, 0.5, 4, cx + 6, 4.2, cz - 20, M.canopy, { col: false });
  bRects.push({ x: cx - 20, z: cz - 18, w: 40, d: 16 }, { x: cx - 20, z: cz - 2, w: 16, d: 20 });
  parkedSpots.push([cx + 10, cz + 12, Math.PI / 2, 'ambulance'], [cx + 10, cz + 19, Math.PI / 2, 'ambulance']); tree(cx + 22, 0.25, cz + 22); tree(cx + 2, 0.25, cz + 24);
}
function genPolice(cx, cz, W) {
  plot(cx, cz, W); addBoxMM(34, 12, 20, cx, 0.25, cz - 8, FACADES.office[1], M.roof); parapet(cx, cz - 8, 34, 20, 12.25);
  const band = glow(std({ color: 0x0a2a6a, emissive: 0x2a6aff, emissiveIntensity: 0.5 }), 0.3, 2.5); addStatic(BOX, band, cx, 8, cz - 18.12, { sx: 34, sy: 0.6, sz: 0.1, cast: false });
  bigSign(S_POL, cx, 10, cz - 18.1, 3, 11, 2.4); addStatic(CYL, M.metal, cx + 14, 6, cz - 21, { sx: 0.1, sy: 12, sz: 0.1 }); addStatic(BOX, M.awning[1], cx + 15.2, 11, cz - 21, { sx: 2.2, sy: 1.4, sz: 0.04 });
  for (let k = 0; k < 4; k++) parkedSpots.push([cx - 15 + k * 6, cz + 14, 0, 'police']); for (let k = 0; k < 6; k++) addBox(1.6, 0.9, 0.5, cx - 20 + k * 3, 0.25, cz - 25, M.concrete);
  bRects.push({ x: cx - 17, z: cz - 18, w: 34, d: 20 }); chestSpots.push([cx + 20, 0.25, cz + 22]);
}
function genMall(cx, cz, W) {
  plot(cx, cz, W, M.ground); addBoxMM(52, 13, 26, cx, 0.25, cz - 15, FACADES.glass[0], M.roof); parapet(cx, cz - 15, 52, 26, 13.25);
  addBoxMM(16, 9, 4, cx, 0.25, cz - 0.5, FACADES.glass[1], M.roof, { col: false }); bigSign(S_MALL, cx, 11, cz - 1.9, 2, 20, 2.6); acUnits(cx, cz - 15, 52, 26, 13.25);
  for (let r = 0; r < 2; r++) for (let k = 0; k < 8; k++) { const x = cx - 24 + k * 6.6, z = cz + 10 + r * 11; addStatic(BOX, M.line, x - 3.3, 0.27, z, { sx: 0.15, sy: 0.02, sz: 5, cast: false }); if (srand() < 0.6) parkedSpots.push([x, z, r ? Math.PI : 0]); }
  bRects.push({ x: cx - 26, z: cz - 28, w: 52, d: 26 }); chestSpots.push([cx - 24, 0.25, cz - 0]);
}
function genCampus(cx, cz, W) {
  plot(cx, cz, W); addBox(30, 0.06, 26, cx, 0.25, cz + 4, M.grass, { col: false, cast: false, tile: 8 }); const fac = FACADES.apt[0];
  addBoxMM(50, 14, 12, cx, 0.25, cz - 21, fac, M.roof, { tu: 12 }); roof2(cx, cz - 21, 50, 12, 14.25, fac);
  addBoxMM(12, 11, 34, cx - 23, 0.25, cz + 6, fac, M.roof, { tu: 12 }); addBoxMM(12, 11, 34, cx + 23, 0.25, cz + 6, fac, M.roof, { tu: 12 });
  addBoxMM(6, 30, 6, cx, 0.25, cz - 21, STONE, M.roof, { tu: 8 }); addStatic(new THREE.ConeGeometry(4.6, 7, 4), M.tiles, cx, 33.75, cz - 21, { ry: Math.PI / 4 });
  addStatic(CYL, M.white, cx, 24, cz - 24.06, { sx: 1.8, sy: 0.1, sz: 1.8, rx: Math.PI / 2, cast: false }); bigSign(S_UNI, cx, 4.2, cz - 27.1, 3, 12, 2.4);
  for (let k = 0; k < 8; k++) tree(cx + R(-13, 13), 0.25, cz + 4 + R(-11, 11)); for (let k = 0; k < 4; k++) bench(cx - 9 + k * 6, cz - 8, 0);
  bRects.push({ x: cx - 25, z: cz - 27, w: 50, d: 12 }, { x: cx - 29, z: cz - 11, w: 12, d: 34 }, { x: cx + 17, z: cz - 11, w: 12, d: 34 }); chestSpots.push([cx, 0.25, cz + 6]);
}

// ---------- Obra en construccion y parking de varios pisos
function genConstruction(cx, cz, W) {
  plot(cx, cz, W, DIRT); const inner = W - 4, hw = inner / 2;
  for (const [x, z, w, d] of [[cx, cz - hw, inner, 0.2], [cx - hw, cz, 0.2, inner], [cx + hw, cz, 0.2, inner]]) addBox(w, 2.4, d, x, 0.25, z, M.wood, { tile: 3 });
  addBox(inner / 2 - 4, 2.4, 0.2, cx - inner / 4 - 2, 0.25, cz + hw, M.wood, { tile: 3 }); addBox(inner / 2 - 4, 2.4, 0.2, cx + inner / 4 + 2, 0.25, cz + hw, M.wood, { tile: 3 });
  const fw = 30, fd = 22, fl = RI(3, 7), fx = cx - 4, fz = cz - 4;
  for (let l = 1; l <= fl; l++) { const y = l * 4; const part = l === fl ? 0.6 : 1; addBox(fw * part, 0.35, fd, fx + fw * (1 - part) / 2, y, fz, M.concrete, { tile: 4 });
    for (let a = 0; a <= 4; a++) for (let b = 0; b <= 3; b++) { if (l === fl && a < 2) continue; addBox(0.6, 4, 0.6, fx - fw / 2 + a * fw / 4, y - 4 + 0.35, fz - fd / 2 + b * fd / 3, M.concrete, { tile: 1 }); } }
  for (let k = 1; k <= fl * 4; k++) addBox(1.4, 0.25, 1.6, fx + fw / 2 + 0.75, k, fz + fd / 2 - 1 - (k % 2) * 1.5, M.wood, { tile: 1 });
  crane(cx + 18, cz + 14, srand() < 0.5, 18 + fl * 4 + 10);
  for (let k = 0; k < 6; k++) addStatic(CYL, M.metal, cx - 18 + k * 0.8, 0.65, cz + 18, { sx: 0.4, sy: 8, sz: 0.4, rx: Math.PI / 2 }); addCol(cx - 18.5, 0, cz + 14, cx - 13.5, 1.2, cz + 22);
  for (let k = 0; k < 5; k++) addBox(1.5, 1.5, 1.5, cx + 6 + (k % 3) * 1.6, 0.25 + Math.floor(k / 3) * 1.5, cz + 18, M.crate, { tile: 1.5 });
  addBox(1.4, 2.4, 1.4, cx - 20, 0.25, cz - 20, M.awning[2]); bRects.push({ x: fx - fw / 2, z: fz - fd / 2, w: fw, d: fd });
  chestSpots.push([fx, fl * 4 + 0.35, fz]); chestSpots.push([cx + 14, 0.25, cz - 16]);
}
function genGarage(cx, cz, W) {
  plot(cx, cz, W, M.ground); const w = 46, d = 38, lv = RI(3, 5);
  for (let l = 1; l <= lv; l++) { const y = l * 3.4; addBox(w, 0.4, d, cx, y, cz, M.concrete, { tile: 6 }); for (const [x, z, ww, dd] of [[cx, cz - d / 2 + 0.15, w, 0.3], [cx, cz + d / 2 - 0.15, w, 0.3], [cx - w / 2 + 0.15, cz, 0.3, d], [cx + w / 2 - 0.15, cz, 0.3, d]]) addBox(ww, 1, dd, x, y + 0.4, z, M.concrete, { tile: 2 }); }
  for (let a = 0; a <= 4; a++) for (let b = 0; b <= 3; b++) { if ((a === 0 || a === 4) && b === 2) continue; addBox(0.7, lv * 3.4, 0.7, cx - w / 2 + 1 + a * (w - 2) / 4, 0.25, cz - d / 2 + 1 + b * (d - 2) / 3, M.concrete, { tile: 1 }); }
  addBoxMM(6, lv * 3.4 + 3, 6, cx + w / 2 + 3, 0.25, cz - d / 2 + 3, FACADES.office[3], M.roof);
  bigSign(S_PARK, cx, lv * 3.4 + 2.4, cz - d / 2 - 0.05, 3, 10, 2.2); for (let k = 0; k < 6; k++) if (srand() < 0.7) parkedSpots.push([cx - 18 + k * 7, cz - 10, 0]);
  bRects.push({ x: cx - w / 2, z: cz - d / 2, w, d }); chestSpots.push([cx, lv * 3.4 + 0.4, cz]);
}
function court(x, z) { addStatic(PLANE, COURT, x, 0.34, z, { rx: -Math.PI / 2, sx: 14, sy: 26, cast: false });
  for (const s of [-1, 1]) { addStatic(CYL, M.pole, x, 1.7, z + s * 12.4, { sx: 0.1, sy: 3.4, sz: 0.1 }); addStatic(BOX, M.white, x, 3.4, z + s * 12.2, { sx: 1.8, sy: 1.1, sz: 0.06 }); addStatic(new THREE.TorusGeometry(0.25, 0.03, 6, 14), M.crane, x, 3.05, z + s * 11.85, { rx: Math.PI / 2, cast: false }); } }

// ---------- rascacielos cilindrico
function roundTower(x, z, r, h) {
  const fac = pick(FACADES.glass); const g = new THREE.CylinderGeometry(r, r, h, 32, 1, true); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 2 * Math.PI * r / 16, uv.getY(i) * h / 16);
  addStatic(g, fac, x, h / 2, z); addStatic(new THREE.CircleGeometry(r, 32), M.roof, x, h, z, { rx: -Math.PI / 2 });
  addStatic(new THREE.CylinderGeometry(r * 0.7, r, 6, 32, 1, true), fac, x, h + 3, z); addStatic(new THREE.CircleGeometry(r * 0.7, 32), M.roof, x, h + 6, z, { rx: -Math.PI / 2 });
  addStatic(new THREE.TorusGeometry(r + 0.05, 0.25, 6, 40), pick(M.crown), x, h - 0.6, z, { rx: Math.PI / 2, cast: false }); antenna(x, z, h + 6);
  const k = r * 0.72; addCol(x - k, 0, z - r * 0.98, x + k, h + 6, z + r * 0.98); addCol(x - r * 0.98, 0, z - k, x + r * 0.98, h + 6, z + k); bRects.push({ x: x - r, z: z - r, w: 2 * r, d: 2 * r });
}

// =====================================================================
// HISTORIA: banco, prestamista, joyerias, cajeros, metro y aeropuerto
// =====================================================================
const S_JEW = signMat('JOYERÍA', '#14100a', '#ffe08a'), S_BANK = signMat('BANCO CENTRAL', '#0c1626', '#d8e8ff', 768, 128), S_PAWN = signMat('EMPEÑOS VARGAS', '#1a0606', '#ff5a3a', 768, 128);
const S_METRO = signMat('M  METRO', '#0a2a7a', '#ffffff'), S_AIR = signMat('AEROPUERTO INTERNACIONAL', '#101820', '#9fd8ff', 1024, 128), S_GATE = signMat('LLEGADAS', '#101820', '#ffd23a');
const ATM_SCR = glow(std({ color: 0x0a2a3a, emissive: 0x3ab0ff, emissiveIntensity: 0.6 }), 0.6, 2);
const MARBLE = std({ map: TEX.concrete, color: 0xf0ece2, roughness: 0.55 });
const RUNWAY = std({ map: TEX.asphalt, color: 0x9a9a9a, roughness: 0.9 });
function genBank(cx, cz, W) {
  plot(cx, cz, W, M.walk); const bz = cz - 4, front = bz + 11;
  addBoxMM(42, 20, 22, cx, 0.25, bz, MARBLE, M.roof, { tu: 10 }); addBox(46, 1.6, 26, cx, 20.25, bz, MARBLE, { col: false });
  addStatic(gableGeo(24, 5, 46, 0.3), MARBLE, cx, 21.85, bz, { ry: Math.PI / 2 });
  for (let k = 0; k < 8; k++) { const x = cx - 17.5 + k * 5; addStatic(CYL, M.white, x, 9.6, front + 2.4, { sx: 0.8, sy: 17.5, sz: 0.8 }); addCol(x - 0.8, 0, front + 1.6, x + 0.8, 18, front + 3.2); }
  addBox(44, 1.2, 4.5, cx, 18.6, front + 2.4, MARBLE, { col: false }); for (let s = 0; s < 3; s++) addBox(30 - s * 2, 0.3, 1.2, cx, 0.25 + s * 0.3, front + 6 - s * 1.1, MARBLE);
  addStatic(BOX, M.dark, cx, 3.2, front + 0.06, { sx: 5, sy: 6, sz: 0.1, cast: false }); addStatic(CYL, M.gold, cx, 3.2, front + 0.12, { sx: 1.6, sy: 0.1, sz: 1.6, rx: Math.PI / 2, cast: false });
  bigSign(S_BANK, cx, 16.6, front + 4.7, 2, 16, 2.4); bRects.push({ x: cx - 21, z: bz - 11, w: 42, d: 22 });
  for (let k = 0; k < 3; k++) parkedSpots.push([cx - 20 + k * 6, cz + 24, Math.PI / 2, 'van']);
  POI.bank = { x: cx, z: front + 1.6, cool: 0 };
}
function genPawn(cx, cz, W) {
  genOldtown(cx, cz, W);
  const z = cz + W / 2 - 2 - 6, x = cx + 12; bigSign(S_PAWN, x, 6.2, z + 6.2, 2, 11, 2); addStatic(BOX, M.awning[3], x, 3.5, z + 6.9, { sx: 9, sy: 0.12, sz: 1.6 });
  for (let k = 0; k < 2; k++) parkedSpots.push([x - 4 + k * 6, z + 13, Math.PI / 2, 'suv']);
  POI.pawn = { x, z: z + 7.4 };
}
function metroEntrance(x, z, main) {
  addBox(5.2, 0.12, 2.6, x, 0.25, z, M.dark, { col: false, cast: false });
  for (let s = 0; s < 6; s++) addStatic(BOX, M.concrete, x - 2 + s * 0.6, 0.2 - s * 0.32, z, { sx: 0.62, sy: 0.3, sz: 2.2, cast: false });
  for (const s of [-1, 1]) addBox(5.2, 1.0, 0.08, x, 0.25, z + s * 1.3, M.pole);
  addBox(0.08, 1.0, 2.6, x + 2.6, 0.25, z, M.pole);
  addStatic(CYL, M.pole, x + 3.2, 1.75, z, { sx: 0.08, sy: 3.5, sz: 0.08 }); addStatic(BOX, S_METRO, x + 3.2, 3.6, z, { sx: 1.8, sy: 0.6, sz: 0.12, cast: false });
  POI.metro.push({ x: x + 3, z, main, ry: Math.PI / 2 });
}
export function makeAirliner(s = 1) {
  const g = new THREE.Group(); const W = M.white;
  const body = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.1, 36, 18), W); body.rotation.x = Math.PI / 2; g.add(body);
  const nose = new THREE.Mesh(new THREE.SphereGeometry(2.1, 18, 12, 0, Math.PI * 2, 0, Math.PI / 2), W); nose.rotation.x = -Math.PI / 2; nose.position.z = -18; nose.scale.set(1, 1.6, 1); g.add(nose);
  const tail = new THREE.Mesh(new THREE.ConeGeometry(2.1, 7, 18), W); tail.rotation.x = Math.PI / 2; tail.position.set(0, 0.6, 21.4); g.add(tail);
  const wing = new THREE.Mesh(new THREE.BoxGeometry(38, 0.4, 5.5), W); wing.position.set(0, -0.8, 1); g.add(wing);
  const fin = new THREE.Mesh(new THREE.BoxGeometry(0.4, 7, 5), M.hullRed); fin.position.set(0, 4.2, 21); fin.rotation.x = -0.35; g.add(fin);
  const stab = new THREE.Mesh(new THREE.BoxGeometry(12, 0.3, 3), W); stab.position.set(0, 1, 22); g.add(stab);
  for (const sx of [-1, 1]) { const e = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 3.6, 14), M.metal); e.rotation.x = Math.PI / 2; e.position.set(sx * 7, -1.8, -0.5); g.add(e); }
  const stripe = new THREE.Mesh(new THREE.CylinderGeometry(2.12, 2.12, 30, 18, 1, true, -0.5, 1), M.hullRed); stripe.rotation.x = Math.PI / 2; g.add(stripe);
  for (let k = 0; k < 16; k++) for (const sx of [-1, 1]) { const w = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.35, 0.35), M.glass); w.position.set(sx * 2.08, 0.6, -13 + k * 1.8); g.add(w); }
  for (const [x, z] of [[0, -14], [-3, 2], [3, 2]]) { const gear = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 0.5, 12), M.tire); gear.rotation.z = Math.PI / 2; gear.position.set(x, -3.1, z); g.add(gear); const leg = new THREE.Mesh(new THREE.BoxGeometry(0.2, 1.4, 0.2), M.metal); leg.position.set(x, -2.3, z); g.add(leg); }
  g.traverse(o => { if (o.isMesh) o.castShadow = true; }); g.scale.setScalar(s); return g;
}
function genAirport() {
  const x0 = -ISLAND - 380, x1 = -ISLAND + 2, cx = (x0 + x1) / 2, Z = 280;
  addBox(x1 - x0, 3.5, 2 * Z, cx, -3.25, 0, M.concrete, { tile: 12, cast: false }); piers.push({ x0, x1, z0: -Z, z1: Z });
  const rx = x0 + 110; addBox(48, 0.05, 2 * Z - 30, rx, 0.25, 0, RUNWAY, { col: false, cast: false, tile: 10 });
  for (let z = -Z + 30; z < Z - 30; z += 24) addBox(0.8, 0.02, 12, rx, 0.31, z, M.white, { col: false, cast: false });
  for (const s of [-1, 1]) { addBox(0.6, 0.02, 2 * Z - 40, rx + s * 22, 0.31, 0, M.white, { col: false, cast: false }); for (let k = -4; k <= 4; k++) addBox(1.2, 0.02, 20, rx + k * 4.5, 0.31, s * (Z - 40), M.white, { col: false, cast: false }); }
  addBox(30, 0.05, 2 * Z - 60, rx + 60, 0.26, 0, RUNWAY, { col: false, cast: false, tile: 10 }); addBox(36, 0.05, 30, rx + 33, 0.26, -Z + 60, RUNWAY, { col: false, cast: false });
  for (let z = -Z + 40; z < Z - 20; z += 16) for (const s of [-1, 1]) addStatic(SPH, LANTERN, rx + s * 25, 0.5, z, { sx: 0.3, sy: 0.3, sz: 0.3, cast: false });
  // terminal
  const tx = x1 - 55; addBoxMM(34, 16, 150, tx, 0.25, 0, FACADES.glass[1], M.roof); parapet(tx, 0, 34, 150, 16.25); acUnits(tx, 0, 34, 150, 16.25);
  addBox(40, 0.6, 156, tx, 16.25, 0, M.white, { col: false }); bigSign(S_AIR, tx + 17.1, 12.5, 0, 0, 30, 2.6); bigSign(S_GATE, tx + 17.1, 5, 30, 0, 10, 1.6);
  for (let k = -3; k <= 3; k++) { const z = k * 20; addBox(18, 3.2, 3.5, tx - 26, 4.2, z, M.metal); addBox(3, 4.2, 3, tx - 35, 0.25, z, M.dark); }
  // aviones estacionados en las puertas
  for (let k = -2; k <= 2; k += 2) { const p = makeAirliner(1); p.position.set(tx - 58, 3.95, k * 20); p.rotation.y = Math.PI / 2; scene.add(p); addCol(tx - 78, 0, k * 20 - 3, tx - 38, 6, k * 20 + 3); addCol(tx - 61, 0, k * 20 - 19, tx - 55, 3, k * 20 + 19); }
  // torre de control y hangares
  const cxT = x1 - 120, czT = -Z + 50; addStatic(CYL, M.concrete, cxT, 18, czT, { sx: 3, sy: 36, sz: 3 }); addCol(cxT - 3, 0, czT - 3, cxT + 3, 36, czT + 3);
  addStatic(new THREE.CylinderGeometry(6, 4.5, 6, 16), M.glass, cxT, 39, czT); addStatic(CYL, M.white, cxT, 42.5, czT, { sx: 6.5, sy: 1, sz: 6.5 }); antenna(cxT, czT, 43);
  for (let k = 0; k < 3; k++) { const hz = Z - 50 - k * 52; addBoxMM(44, 16, 46, x1 - 150, 0.25, hz, M.whs[k % 4], M.roof, { tu: 6 }); addStatic(BOX, M.dark, x1 - 127.9, 7, hz, { sx: 0.2, sy: 13, sz: 38, cast: false }); }
  // estacionamiento y acceso
  for (let k = 0; k < 10; k++) parkedSpots.push([x1 - 20, -60 + k * 9, Math.PI / 2]);
  for (let k = 0; k < 6; k++) lampData.push([x1 - 12, -100 + k * 40, 1, 0]);
  POI.airport = { x: tx + 20, z: 30, rx, Z };
  chestSpots.push([x1 - 140, 0.25, Z - 50]); warZones.push({ x: x1 - 150, z: Z - 102, active: false, cool: 0, kind: 'hangar' });
}

// ---------- coast
function genCoast() {
  const E = HALF + RW / 2; // borde de la ciudad
  const T = ISLAND - E;
  // playa (arena): 4 franjas
  addBox(2 * ISLAND, 3, T, 0, -3, -E - T / 2, M.sand, { col: false, cast: false, tile: 10 }); addBox(2 * ISLAND, 3, T, 0, -3, E + T / 2, M.sand, { col: false, cast: false, tile: 10 });
  addBox(T, 3, 2 * E, -E - T / 2, -3, 0, M.sand, { col: false, cast: false, tile: 10 }); addBox(T, 3, 2 * E, E + T / 2, -3, 0, M.sand, { col: false, cast: false, tile: 10 });
  // espuma / arena mojada en la orilla
  for (const [x, z, ry, len] of [[0, -ISLAND - 2, Math.PI, 2 * ISLAND + 8], [0, ISLAND + 2, 0, 2 * ISLAND + 8], [-ISLAND - 2, 0, -Math.PI / 2, 2 * ISLAND + 8], [ISLAND + 2, 0, Math.PI / 2, 2 * ISLAND + 8]]) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(len, 10), M.wetSand); m.rotation.set(-Math.PI / 2, 0, ry); m.position.set(x, -0.3, z); scene.add(m); }
  // paseo maritimo (malecon)
  for (const [x, z, w, d] of [[0, -E - 3, 2 * E + 6, 6], [0, E + 3, 2 * E + 6, 6], [-E - 3, 0, 6, 2 * E], [E + 3, 0, 6, 2 * E]]) addBox(w, 0.25, d, x, 0, z, M.walk, { cast: false, tile: 8 });
  // palmeras, sombrillas, torres de salvavidas
  for (let t = -E + 10; t < E; t += 18) { for (const [x, z] of [[t + R(-3, 3), -E - 12 - R(0, 6)], [t + R(-3, 3), E + 12 + R(0, 6)], [-E - 12 - R(0, 6), t + R(-3, 3)]]) palm(x, z); }
  for (let k = 0; k < 40; k++) { const side = k % 3, t = R(-E, E), off = R(20, T - 12); const [x, z] = side === 0 ? [t, -E - off] : side === 1 ? [t, E + off] : [-E - off, t]; const um = pick(M.umbrella);
    addStatic(CYL, M.white, x, 1.3, z, { sx: 0.05, sy: 2.6, sz: 0.05 }); addStatic(CONE, um, x, 2.7, z, { sx: 1.8, sy: 0.6, sz: 1.8 });
    addStatic(BOX, um, x + 1.3, 0.12, z, { sx: 0.8, sy: 0.08, sz: 1.9, cast: false }); }
  for (const [x, z] of [[-200, -E - 40], [200, -E - 40], [-200, E + 40], [180, E + 40], [-E - 40, -150], [-E - 40, 180]]) { addBox(2.5, 3, 2.5, x, 0, z, M.white); addBox(3.5, 0.3, 3.5, x, 3, z, M.wood); addBox(3, 2, 0.1, x, 3.3, z - 1.7, M.wood, { col: false }); chestSpots.push([x + 3, 0, z]); }
  // puerto al este: muelles, gruas y barco carguero
  for (const pz of [-260, -60, 160]) { piers.push({ x0: ISLAND - 20, x1: ISLAND + 70, z0: pz - 17, z1: pz + 17 }); addBox(90, 3.5, 34, ISLAND + 25, -3, pz, M.concrete, { tile: 8 });
    for (let k = 0; k < 10; k++) { const st = 1 + Math.floor(srand() * 3); for (let q = 0; q < st; q++) container(ISLAND + R(-5, 50), 0.5 + q * 2.6, pz + R(-12, 12), true); }
    crane(ISLAND + 55, pz, false, 38); chestSpots.push([ISLAND + 10, 0.5, pz + 14]); }
  warZones.push({ x: ISLAND + 25, z: -60, active: false, cool: 0, kind: 'port' });
  { const sx = ISLAND + 98, sz = -160; addBox(26, 12, 140, sx, -6, sz, M.hullRed, { tile: 8 }); addBox(26.2, 2, 140.2, sx, 5, sz, M.hullDark, { tile: 8, col: false });
    addBoxMM(20, 14, 18, sx, 6, sz + 55, FACADES.apt[2], M.roof, { tu: 8, tv: 8 }); addStatic(CYL, M.hullRed, sx, 24, sz + 58, { sx: 2.5, sy: 8, sz: 2.5 });
    for (let k = 0; k < 14; k++) container(sx + R(-8, 8), 6, sz + R(-60, 35), false); }
  // faro al noroeste
  { const lx = -ISLAND + 8, lz = -ISLAND + 8; addStatic(new THREE.DodecahedronGeometry(1, 0), M.concrete, lx, 0, lz, { sx: 12, sy: 4, sz: 12 }); addCol(lx - 8, -3, lz - 8, lx + 8, 2.5, lz + 8);
    addStatic(new THREE.CylinderGeometry(2.4, 3.4, 30, 16), M.lighthouse, lx, 17, lz); addCol(lx - 2.8, 2, lz - 2.8, lx + 2.8, 32, lz + 2.8);
    addStatic(CYL, M.dark, lx, 33, lz, { sx: 2.8, sy: 3, sz: 2.8 }); addStatic(CONE, M.hullRed, lx, 35.6, lz, { sx: 3, sy: 2.4, sz: 3 });
    lighthouse = new THREE.Group(); lighthouse.position.set(lx, 33, lz); scene.add(lighthouse);
    const beamG = new THREE.ConeGeometry(6, 70, 16, 1, true); beamG.translate(0, -35, 0); beamG.rotateZ(Math.PI / 2);
    beamMat = new THREE.MeshBasicMaterial({ color: 0xfff2c0, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
    const b1 = new THREE.Mesh(beamG, beamMat); const b2 = b1.clone(); b2.rotation.y = Math.PI; lighthouse.add(b1, b2);
    lhBulb = new THREE.Mesh(new THREE.SphereGeometry(1.4, 12, 8), M.lamp); lighthouse.add(lhBulb); }
}
let lighthouse = null, beamMat = null, lhBulb = null;

// ---------- ambient moving things
const boats = [], planes = [];
function makeBoat(big) { const g = new THREE.Group(); const L = big ? 16 : 7, W = big ? 5 : 2.6;
  const hull = new THREE.Mesh(boxGeo(W, 1.4, L), big ? M.hullDark : M.white); hull.position.y = 0.4; hull.castShadow = true; g.add(hull);
  const bow = new THREE.Mesh(new THREE.ConeGeometry(W / 2, 3, 4), hull.material); bow.rotation.x = -Math.PI / 2; bow.rotation.y = Math.PI / 4; bow.position.set(0, 0.4, -L / 2 - 1.4); bow.scale.set(1, 1, 0.5); g.add(bow);
  const cab = new THREE.Mesh(boxGeo(W * 0.7, big ? 3 : 1.4, L * 0.35), big ? M.white : M.glass); cab.position.set(0, big ? 2.6 : 1.7, L * 0.1); cab.castShadow = true; g.add(cab);
  scene.add(g); return g; }
function makePlane() { const g = new THREE.Group(); const body = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.2, 30, 10), M.white); body.rotation.x = Math.PI / 2; g.add(body);
  const wing = new THREE.Mesh(new THREE.BoxGeometry(34, 0.4, 5), M.white); g.add(wing); const tail = new THREE.Mesh(new THREE.BoxGeometry(0.4, 6, 4), M.white); tail.position.set(0, 3, 13); g.add(tail);
  const bl = new THREE.Mesh(new THREE.SphereGeometry(0.5, 6, 6), M.red); bl.position.set(17, 0, 0); g.add(bl); const bl2 = bl.clone(); bl2.position.x = -17; g.add(bl2); g.visible = false; scene.add(g); return g; }

// ---------- road markings, lamps, trees (instanced)
function genInstanced() {
  const dm = new THREE.Object3D(); const n = lampData.length;
  const poleG = new THREE.CylinderGeometry(0.08, 0.12, 7, 8); poleG.translate(0, 3.5, 0); const armG = new THREE.BoxGeometry(0.08, 0.08, 1.6); armG.translate(0, 0, 0.8); const headG = new THREE.BoxGeometry(0.4, 0.14, 0.75);
  const poles = new THREE.InstancedMesh(poleG, M.pole, n), arms = new THREE.InstancedMesh(armG, M.pole, n), heads = new THREE.InstancedMesh(headG, M.lamp, n);
  const poolG = new THREE.PlaneGeometry(13, 13); poolG.rotateX(-Math.PI / 2);
  M.pool = new THREE.MeshBasicMaterial({ map: TEX.radial, color: 0xffb768, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
  const pools = new THREE.InstancedMesh(poolG, M.pool, n);
  lampData.forEach(([x, z, ox, oz], i) => { const ry = Math.atan2(ox, oz); dm.position.set(x, 0.25, z); dm.rotation.set(0, ry, 0); dm.updateMatrix(); poles.setMatrixAt(i, dm.matrix);
    dm.position.set(x, 7.1, z); dm.updateMatrix(); arms.setMatrixAt(i, dm.matrix); dm.position.set(x + ox * 1.5, 7.05, z + oz * 1.5); dm.updateMatrix(); heads.setMatrixAt(i, dm.matrix);
    dm.position.set(x + ox * 2.5, 0.3, z + oz * 2.5); dm.rotation.set(0, 0, 0); dm.updateMatrix(); pools.setMatrixAt(i, dm.matrix); });
  poles.castShadow = true; scene.add(poles, arms, heads, pools);
  // arboles
  const trunkG = new THREE.CylinderGeometry(0.18, 0.28, 3.2, 7); trunkG.translate(0, 1.6, 0); const leafG = new THREE.IcosahedronGeometry(1, 1);
  const trunks = new THREE.InstancedMesh(trunkG, M.trunk, treeData.length); trunks.castShadow = true; scene.add(trunks);
  const leaves = [0, 1, 2].map(v => { const cnt = treeData.filter(t => t[4] === v).length; const im = new THREE.InstancedMesh(leafG, M.leaf[v], Math.max(1, cnt)); im.count = cnt; im.castShadow = true; im.receiveShadow = true; scene.add(im); return im; });
  const li = [0, 0, 0];
  treeData.forEach(([x, y, z, s, v], i) => { dm.position.set(x, y, z); dm.rotation.set(0, 0, 0); dm.scale.set(1, 1, 1); dm.updateMatrix(); trunks.setMatrixAt(i, dm.matrix);
    dm.position.set(x, y + 3.0 + s * 0.6, z); dm.rotation.set(0, x * 7.1 % 6, 0); dm.scale.set(s, s * (1 + (z * 3.3 % 0.35)), s); dm.updateMatrix(); leaves[v].setMatrixAt(li[v]++, dm.matrix); });
  // marcas viales
  const dashes = [], cross = [];
  for (let k = 0; k <= N; k++) { const L = roadLine(k); for (let m = 0; m < N; m++) { const a = roadLine(m) + RW / 2 + 3, b = roadLine(m + 1) - RW / 2 - 3; for (let t = a; t < b - 2; t += 6) { dashes.push([L, t + 1.5, 0]); dashes.push([t + 1.5, L, 1]); } } }
  for (let i = 0; i <= N; i++) for (let j = 0; j <= N; j++) { const X = roadLine(i), Z = roadLine(j); for (let s = -6; s <= 6; s += 1.5) {
    if (j > 0) cross.push([X + s, Z - RW / 2 - 1.6, 0]); if (j < N) cross.push([X + s, Z + RW / 2 + 1.6, 0]); if (i > 0) cross.push([X - RW / 2 - 1.6, Z + s, 1]); if (i < N) cross.push([X + RW / 2 + 1.6, Z + s, 1]); } }
  const dG = new THREE.PlaneGeometry(0.22, 3); dG.rotateX(-Math.PI / 2); const cG = new THREE.PlaneGeometry(0.75, 3); cG.rotateX(-Math.PI / 2);
  const dI = new THREE.InstancedMesh(dG, M.yline, dashes.length), cI = new THREE.InstancedMesh(cG, M.line, cross.length);
  dm.scale.set(1, 1, 1);
  dashes.forEach(([x, z, r], i) => { dm.position.set(x, 0.02, z); dm.rotation.set(0, r ? Math.PI / 2 : 0, 0); dm.updateMatrix(); dI.setMatrixAt(i, dm.matrix); });
  cross.forEach(([x, z, r], i) => { dm.position.set(x, 0.021, z); dm.rotation.set(0, r ? Math.PI / 2 : 0, 0); dm.updateMatrix(); cI.setMatrixAt(i, dm.matrix); });
  dI.receiveShadow = cI.receiveShadow = true; scene.add(dI, cI);
}

// ---------- main generator
export function genWorld() {
  const E = HALF + RW / 2;
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(2 * E, 2 * E), M.ground); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
  TEX.asphalt.repeat.set(2 * E / 20, 2 * E / 20); TEX.asphaltR.repeat.set(2 * E / 20, 2 * E / 20);
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(9000, 9000), M.water); sea.rotation.x = -Math.PI / 2; sea.position.y = -0.35; sea.receiveShadow = true; scene.add(sea);
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
    const x0 = roadLine(i) + RW / 2, x1 = roadLine(i + 1) - RW / 2, z0 = roadLine(j) + RW / 2, z1 = roadLine(j + 1) - RW / 2, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, W = x1 - x0;
    const C0 = (N - 1) / 2, di = Math.max(Math.abs(i - C0), Math.abs(j - C0)); const dt = clamp(1 - Math.hypot(cx, cz) / 360, 0, 1);
    const zone = i >= N - 3 ? 'industrial' : j <= 2 ? 'oldtown' : i <= 2 ? 'suburb' : j >= N - 3 ? 'resort' : di <= 1.5 ? 'downtown' : (i >= 3 && i <= 5 && j >= 9 && j <= 12) ? 'market' : di <= 3.5 ? 'midtown' : 'residential';
    let type = zone; const r = srand();
    const SPECIAL = { '7,7': 'central', '11,4': 'stadium', '5,6': 'hospital', '9,10': 'police', '6,1': 'church', '3,7': 'mall', '8,12': 'campus', '8,6': 'bank', '3,1': 'pawn' };
    if (SPECIAL[i + ',' + j]) type = SPECIAL[i + ',' + j];
    else if (zone === 'industrial') type = r < 0.35 ? 'yard' : 'industrial';
    else if (zone === 'oldtown') type = r < 0.12 ? 'plaza' : r < 0.2 ? 'park' : 'oldtown';
    else if (zone === 'suburb') type = r < 0.12 ? 'park' : r < 0.17 ? 'gas' : 'suburb';
    else if (zone === 'resort') type = r < 0.55 ? 'resort' : r < 0.85 ? 'neon' : 'park';
    else if (zone === 'downtown') type = r < 0.06 ? 'plaza' : r < 0.12 ? 'construction' : 'downtown';
    else if (zone === 'market') type = r < 0.15 ? 'plaza' : 'market';
    else if (zone === 'midtown') type = r < 0.07 ? 'park' : r < 0.13 ? 'plaza' : r < 0.18 ? 'gas' : r < 0.24 ? 'construction' : r < 0.3 ? 'garage' : 'midtown';
    else type = r < 0.1 ? 'park' : r < 0.15 ? 'plaza' : r < 0.2 ? 'gas' : 'residential';
    blocks.push({ x0, x1, z0, z1, cx, cz, type, zone, i, j });
    addBox(W, 0.75, W, cx, -0.5, cz, M.walk, { tile: 8, cast: false });
    for (let t = x0 + 8; t < x1 - 4; t += 22) { lampData.push([t, z0 + 1, 0, -1]); lampData.push([t, z1 - 1, 0, 1]); }
    for (let t = z0 + 8; t < z1 - 4; t += 22) { lampData.push([x0 + 1, t, -1, 0]); lampData.push([x1 - 1, t, 1, 0]); }
    if (['residential', 'midtown', 'suburb', 'market'].includes(zone)) for (let t = x0 + 19; t < x1 - 4; t += 22) { tree(t, 0.25, z0 + 1.6, R(1.3, 1.9)); tree(t, 0.25, z1 - 1.6, R(1.3, 1.9)); }
    if (zone === 'resort') for (let t = x0 + 19; t < x1 - 4; t += 22) { palm(t, z0 + 1.6, 0.25); palm(t, z1 - 1.6, 0.25); }
    // coches aparcados junto a la acera
    for (const [px, pz, h] of [[cx + R(-20, 20), z0 - 6.3, Math.PI / 2], [cx + R(-20, 20), z1 + 6.3, -Math.PI / 2], [x0 - 6.3, cz + R(-20, 20), 0], [x1 + 6.3, cz + R(-20, 20), Math.PI]]) if (srand() < 0.3) parkedSpots.push([px, pz, h]);
    if (zone === 'downtown' && srand() < 0.5) vents.push([roadLine(i) + R(-4, 4), roadLine(j) + R(20, 50)]);
    switch (type) { case 'central': genCentral(cx, cz, W); break; case 'downtown': genDowntown(cx, cz, W, dt); break; case 'midtown': genMidtown(cx, cz, W, dt); break;
      case 'residential': genResidential(cx, cz, W); break; case 'industrial': genIndustrial(cx, cz, W); break; case 'yard': genYard(cx, cz, W); break;
      case 'park': genPark(cx, cz, W); break; case 'plaza': genPlaza(cx, cz, W, zone !== 'downtown' || srand() < 0.5); break; case 'gas': genGas(cx, cz, W); break;
      case 'oldtown': genOldtown(cx, cz, W); break; case 'church': genChurch(cx, cz, W); break; case 'suburb': genSuburb(cx, cz, W); break; case 'resort': genResort(cx, cz, W); break;
      case 'neon': genNeon(cx, cz, W); break; case 'market': genMarket(cx, cz, W); break; case 'stadium': genStadium(cx, cz, W); break; case 'hospital': genHospital(cx, cz, W); break;
      case 'police': genPolice(cx, cz, W); break; case 'mall': genMall(cx, cz, W); break; case 'campus': genCampus(cx, cz, W); break; case 'construction': genConstruction(cx, cz, W); break; case 'garage': genGarage(cx, cz, W); break;
      case 'bank': genBank(cx, cz, W); break; case 'pawn': genPawn(cx, cz, W); break; }
    if ((i === 7 && j === 7) || (i === 4 && j === 4) || (i === 10 && j === 9) || (i === 6 && j === 11)) metroEntrance(x1 - 9, z1 - 1.7, i === 7 && j === 7);
  }
  genCoast(); genAirport(); POI.port = { x: ISLAND + 30, z: -60 };
  // islas lejanas (horizonte)
  for (let k = 0; k < 9; k++) { const a = k / 9 * Math.PI * 2 + R(-0.2, 0.2), d = R(1500, 2300), s = R(120, 320); const m = new THREE.Mesh(new THREE.ConeGeometry(s, R(60, 160), 7), M.leaf[2]); m.position.set(Math.cos(a) * d, 10, Math.sin(a) * d); scene.add(m); }
  const nBatches = finalizeStatic(); genInstanced();
  for (let k = 0; k < 7; k++) boats.push({ g: makeBoat(k < 2), a: Math.random() * 6, r: ISLAND + R(70, 260), spd: R(0.01, 0.03) * (k % 2 ? 1 : -1), ph: Math.random() * 6 });
  planes.push({ g: makePlane(), t: 0, next: 30 });
  return nBatches;
}

// ---------- per-frame ambient update
export function updWorld(dt, focus) {
  const t = S.time;
  TEX.waterN.offset.x = t * 0.004; TEX.waterN.offset.y = t * 0.0025;
  for (const b of boats) { b.a += b.spd * dt; const x = Math.cos(b.a) * b.r, z = Math.sin(b.a) * b.r; b.g.visible = !(x < -ISLAND + 10 && x > -ISLAND - 400 && Math.abs(z) < 300); b.g.position.set(x, -0.3 + Math.sin(t * 1.3 + b.ph) * 0.15, z); b.g.rotation.set(Math.sin(t + b.ph) * 0.04, -b.a + (b.spd > 0 ? 0 : Math.PI), Math.sin(t * 0.8 + b.ph) * 0.05); }
  for (const p of planes) { if (!p.g.visible) { p.next -= dt; if (p.next <= 0) { p.g.visible = true; p.t = 0; p.a = Math.random() * Math.PI * 2; } continue; }
    p.t += dt; const L = 3000, s = -L / 2 + p.t * 70; const dx = Math.cos(p.a), dz = Math.sin(p.a); p.g.position.set(dx * s - dz * 300, 380, dz * s + dx * 300); p.g.rotation.y = Math.atan2(dx, dz); if (s > L / 2) { p.g.visible = false; p.next = MR(60, 140); } }
  M.red.emissiveIntensity = (t % 1.6) < 0.25 ? 6 : 0.3;
  if (lighthouse) { lighthouse.rotation.y = t * 0.6; beamMat.opacity = S.night * 0.18; }
  const flash = Math.floor(t * 6) % 2; M.polR.emissiveIntensity = flash ? 6 : 0.2; M.polB.emissiveIntensity = flash ? 0.2 : 6;
  // vapor de alcantarillas y fuentes
  for (const v of vents) if (Math.abs(v[0] - focus.x) < 120 && Math.abs(v[1] - focus.z) < 120 && Math.random() < dt * 4) G.smoke({ x: v[0], y: 0.3, z: v[1] }, MR(1, 1.8), MR(2, 3.5), 0xdddddd, 1.6);
  for (const f of fountains) if (Math.abs(f[0] - focus.x) < 120 && Math.abs(f[2] - focus.z) < 120) G.emit({ x: f[0], y: f[1], z: f[2] }, 3, 0.35, 0.55, 0.7, 3, 1.2, 0.6, { x: 0, y: 1.2, z: 0 });
}