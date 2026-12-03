// =====================================================================
// CORE: utilidades, renderer, texturas, materiales, batching y colisiones
// =====================================================================
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
export { THREE };

// ---------- utils
export const $ = id => document.getElementById(id);
export const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const lerp = (a, b, t) => a + (b - a) * t;
export const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
export const wrapA = a => { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; };
let _seed = 90210;
export const srand = () => { _seed |= 0; _seed = _seed + 0x6D2B79F5 | 0; let t = Math.imul(_seed ^ _seed >>> 15, 1 | _seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
export const R = (a, b) => a + srand() * (b - a);
export const RI = (a, b) => Math.floor(R(a, b + 1));
export const MR = (a, b) => a + Math.random() * (b - a);
export const pick = arr => arr[Math.floor(srand() * arr.length)];
export const mpick = arr => arr[Math.floor(Math.random() * arr.length)];

// ---------- shared runtime state
export const G = {};            // funciones compartidas entre modulos
export const S = { state: 'loading', started: false, kills: 0, civKills: 0, heat: 0, stars: 0, lastCombat: -99, time: 0, tod: 15.5, shake: 0, menuT: 0,
  quality: 'alta', prompt: null, night: 0, rain: 0, cloud: 0.2, weather: 'despejado', weatherT: 200, sens: 1, vol: 0.8, bigMap: false, wet: 0 };
export const enemies = [], cars = [], peds = [], chests = [], loots = [], rockets = [], ramps = [];
export const pieces = new Map();

// ---------- world constants (isla)
export const N = 16, P = 76, RW = 16, HALF = N * P / 2;   // 16x16 manzanas, ~1.2 km de ciudad
export const roadLine = k => -HALF + k * P;
export const LIM = HALF + RW / 2 - 1;                  // borde exterior de la carretera perimetral
export const ISLAND = HALF + RW / 2 + 70;              // fin de la playa
export const WLIM = ISLAND + 14;                       // limite para caminar (agua poco profunda)
export const STEP = 0.6, GRAV = -24, PH = 1.8, PR = 0.4;

// ---------- renderer / scene / camera
export const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance', stencil: false });
renderer.setPixelRatio(1); renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.6;
document.body.prepend(renderer.domElement);
export const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0xb4c4d4, 0.0011);
export const camera = new THREE.PerspectiveCamera(72, innerWidth / innerHeight, 0.1, 5000);
camera.rotation.order = 'YXZ';
export const MAXANI = renderer.capabilities.getMaxAnisotropy(); export const ANI = Math.min(8, MAXANI);
export const ALL_TEX = new Set();

// ---------- canvas textures
export function canvasTex(w, h, draw, color = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); draw(g, w, h);
  const t = new THREE.CanvasTexture(c); if (color) t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = ANI; ALL_TEX.add(t); return t;
}
export function speckle(g, w, h, n, a) { for (let i = 0; i < n; i++) { const l = Math.random() < 0.5 ? 0 : 255; g.fillStyle = `rgba(${l},${l},${l},${Math.random() * a})`; const s = Math.random() * 2 + 0.5; g.fillRect(Math.random() * w, Math.random() * h, s, s); } }
export function blotch(g, w, h, n, rgb, a, r0, r1, wrap = false) {
  for (let i = 0; i < n; i++) { const x = Math.random() * w, y = Math.random() * h, r = MR(r0, r1);
    const offs = wrap ? [[0, 0], [w, 0], [-w, 0], [0, h], [0, -h], [w, h], [-w, -h], [w, -h], [-w, h]] : [[0, 0]];
    for (const [ox, oy] of offs) { const gr = g.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, r); gr.addColorStop(0, `rgba(${rgb},${a})`); gr.addColorStop(1, `rgba(${rgb},0)`); g.fillStyle = gr; g.fillRect(x + ox - r, y + oy - r, r * 2, r * 2); } }
}
export const TEX = {};
TEX.asphalt = canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#3a3c40'; g.fillRect(0, 0, w, h); speckle(g, w, h, 45000, 0.22); blotch(g, w, h, 14, '18,18,20', 0.3, 30, 90);
  g.strokeStyle = 'rgba(12,12,12,.55)'; g.lineWidth = 1.2; for (let k = 0; k < 7; k++) { let x = Math.random() * w, y = Math.random() * h; g.beginPath(); g.moveTo(x, y); for (let s = 0; s < 14; s++) { x += MR(-14, 14); y += MR(-14, 14); g.lineTo(x, y); } g.stroke(); } });
TEX.asphaltR = canvasTex(512, 512, (g, w, h) => { g.fillStyle = 'rgb(212,212,212)'; g.fillRect(0, 0, w, h); speckle(g, w, h, 20000, 0.2); blotch(g, w, h, 9, '40,40,40', 0.95, 25, 85); }, false);
TEX.asphalt.repeat.set(70, 70); TEX.asphaltR.repeat.set(70, 70);
TEX.walk = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#93918b'; g.fillRect(0, 0, w, h); speckle(g, w, h, 9000, 0.2); blotch(g, w, h, 6, '70,68,64', 0.2, 10, 40); g.strokeStyle = 'rgba(40,40,40,.45)'; g.lineWidth = 2; for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(i * 64, 0); g.lineTo(i * 64, h); g.stroke(); g.beginPath(); g.moveTo(0, i * 64); g.lineTo(w, i * 64); g.stroke(); } });
TEX.concrete = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#7a7975'; g.fillRect(0, 0, w, h); speckle(g, w, h, 9000, 0.18); blotch(g, w, h, 10, '60,60,58', 0.25, 15, 60); });
TEX.roof = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#55575a'; g.fillRect(0, 0, w, h); speckle(g, w, h, 16000, 0.3); blotch(g, w, h, 8, '30,30,30', 0.3, 20, 60); g.strokeStyle = 'rgba(0,0,0,.25)'; for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(i * 64, 0); g.lineTo(i * 64, h); g.stroke(); } });
TEX.grass = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#3e6b2a'; g.fillRect(0, 0, w, h); for (let i = 0; i < 16000; i++) { g.fillStyle = `hsl(${85 + Math.random() * 35},${35 + Math.random() * 30}%,${16 + Math.random() * 24}%)`; g.fillRect(Math.random() * w, Math.random() * h, 1, 2 + Math.random() * 3); } });
TEX.sand = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#d8c597'; g.fillRect(0, 0, w, h); speckle(g, w, h, 30000, 0.15); blotch(g, w, h, 10, '170,150,110', 0.25, 20, 60, true); });
TEX.wetSand = canvasTex(256, 64, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(150,130,95,0)'); gr.addColorStop(0.55, 'rgba(120,105,80,.85)'); gr.addColorStop(0.8, 'rgba(235,240,240,.9)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); speckle(g, w, h, 1500, 0.3); });
TEX.wood = canvasTex(256, 256, (g, w, h) => { for (let y = 0; y < h; y += 32) { g.fillStyle = `hsl(${26 + Math.random() * 6},${45 + Math.random() * 15}%,${36 + Math.random() * 10}%)`; g.fillRect(0, y, w, 32); g.strokeStyle = 'rgba(70,35,10,.25)'; for (let k = 0; k < 5; k++) { g.beginPath(); let yy = y + MR(3, 29); g.moveTo(0, yy); for (let x = 0; x < w; x += 16) { yy += MR(-1, 1); g.lineTo(x, yy); } g.stroke(); } g.fillStyle = 'rgba(0,0,0,.45)'; g.fillRect(0, y + 30, w, 2); g.fillStyle = 'rgba(30,30,30,.8)'; g.fillRect(8, y + 14, 3, 3); g.fillRect(w - 12, y + 14, 3, 3); } });
TEX.crate = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#9a6a3a'; g.fillRect(0, 0, w, h); speckle(g, w, h, 5000, 0.2); g.strokeStyle = '#5a3a1c'; g.lineWidth = 18; g.strokeRect(9, 9, w - 18, h - 18); g.beginPath(); g.moveTo(9, 9); g.lineTo(w - 9, h - 9); g.stroke(); });
TEX.corr = canvasTex(128, 128, (g, w, h) => { for (let x = 0; x < w; x++) { const v = 190 + Math.sin(x / w * Math.PI * 16) * 45 | 0; g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(x, 0, 1, h); } speckle(g, w, h, 2500, 0.2); blotch(g, w, h, 4, '90,50,20', 0.3, 8, 30); });
TEX.tiles = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#7a3428'; g.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 16) for (let x = (y / 16 % 2) * 16; x < w; x += 32) { g.fillStyle = `hsl(${8 + Math.random() * 8},${45 + Math.random() * 15}%,${25 + Math.random() * 12}%)`; g.fillRect(x + 1, y + 1, 30, 14); } g.fillStyle = 'rgba(0,0,0,.3)'; for (let y = 0; y < h; y += 16) g.fillRect(0, y + 14, w, 2); });
TEX.radial = canvasTex(128, 128, (g) => { const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.35, 'rgba(255,255,255,.4)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); });
TEX.smoke = canvasTex(128, 128, (g) => { for (let i = 0; i < 22; i++) { const x = 64 + MR(-22, 22), y = 64 + MR(-22, 22), r = MR(18, 40); const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(255,255,255,.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); } });
TEX.flash = canvasTex(128, 128, (g) => { g.translate(64, 64); for (let k = 0; k < 6; k++) { g.rotate(Math.PI / 3); const gr = g.createLinearGradient(0, 0, 60, 0); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.beginPath(); g.moveTo(0, -7); g.lineTo(60, 0); g.lineTo(0, 7); g.fill(); } const gr = g.createRadialGradient(0, 0, 0, 0, 0, 30); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(-64, -64, 128, 128); });
TEX.cloud = canvasTex(512, 512, (g, w, h) => { g.clearRect(0, 0, w, h); blotch(g, w, h, 60, '255,255,255', 0.22, 30, 110, true); blotch(g, w, h, 120, '255,255,255', 0.15, 10, 40, true); });
TEX.cloud.repeat.set(4, 4);
// normal map del agua (olas periodicas)
TEX.waterN = (() => { const S = 256, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d'); const img = g.createImageData(S, S);
  const waves = []; for (let k = 0; k < 9; k++) waves.push([1 + Math.floor(Math.random() * 6), Math.floor(Math.random() * 7) - 3, Math.random() * 6, MR(0.3, 1) / (1 + k * 0.3)]);
  const H = (x, y) => { let v = 0; for (const [fx, fy, ph, a] of waves) v += Math.sin((x * fx + y * fy) / S * Math.PI * 2 + ph) * a; return v; };
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const dx = H(x + 1, y) - H(x - 1, y), dy = H(x, y + 1) - H(x, y - 1); const n = new THREE.Vector3(-dx * 2.5, -dy * 2.5, 1).normalize(); const i = (y * S + x) * 4; img.data[i] = (n.x * 0.5 + 0.5) * 255; img.data[i + 1] = (n.y * 0.5 + 0.5) * 255; img.data[i + 2] = (n.z * 0.5 + 0.5) * 255; img.data[i + 3] = 255; }
  g.putImageData(img, 0, 0); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(220, 220); return t; })();

function textTex(txt, bg, fg, w = 256, h = 64, font = 'bold 40px Segoe UI') {
  return canvasTex(w, h, (g) => { g.fillStyle = bg; g.fillRect(0, 0, w, h); g.strokeStyle = fg; g.lineWidth = 3; g.strokeRect(4, 4, w - 8, h - 8); g.fillStyle = fg; g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle'; g.shadowColor = fg; g.shadowBlur = 10; g.fillText(txt, w / 2, h / 2 + 2); });
}

// ---------- facades
function makeFacade(o) {
  const S = 512, cw = S / o.cols, ch = S / o.rows, wins = [];
  for (let r = 0; r < o.rows; r++) for (let c = 0; c < o.cols; c++) { const w = cw * o.ww, h = ch * o.wh; wins.push([c * cw + (cw - w) / 2, r * ch + (ch - h) / 2, w, h]); }
  const map = canvasTex(S, S, g => { g.fillStyle = o.wall; g.fillRect(0, 0, S, S); speckle(g, S, S, 9000, 0.12); blotch(g, S, S, 8, '0,0,0', 0.08, 30, 120);
    if (o.brick) { g.strokeStyle = 'rgba(30,10,5,.28)'; g.lineWidth = 1; for (let y = 0; y < S; y += 8) { g.beginPath(); g.moveTo(0, y); g.lineTo(S, y); g.stroke(); for (let x = (y / 8 % 2) * 8; x < S; x += 16) { g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 8); g.stroke(); } } }
    g.fillStyle = 'rgba(0,0,0,.22)'; for (let r = 0; r < o.rows; r++) g.fillRect(0, r * ch + ch - 5, S, 5);
    for (const [x, y, w, h] of wins) { if (o.frame) { g.fillStyle = o.frame; g.fillRect(x - 4, y - 4, w + 8, h + 8); } const gr = g.createLinearGradient(x, y, x + w * 0.6, y + h); gr.addColorStop(0, o.glass); gr.addColorStop(1, '#141c26'); g.fillStyle = gr; g.fillRect(x, y, w, h);
      if (o.mull) { g.fillStyle = 'rgba(10,10,10,.55)'; const segs = Math.max(1, Math.round(w / (S / 4))); for (let s = 1; s < segs; s++) g.fillRect(x + s * w / segs - 1.5, y, 3, h); g.fillRect(x + w / 2 - 1.5, y, 3, h); g.fillRect(x, y + h * 0.6, w, 3); }
      if (o.balcony) { g.fillStyle = 'rgba(30,30,30,.7)'; g.fillRect(x - 6, y + h - 10, w + 12, 4); for (let k = x - 6; k < x + w + 6; k += 6) g.fillRect(k, y + h - 24, 1.5, 14); } }
  });
  const emis = canvasTex(S, S, g => { g.fillStyle = '#000'; g.fillRect(0, 0, S, S); for (const [x, y, w, h] of wins) { const segs = Math.max(1, Math.round(w / (S / 4))), sw = w / segs; for (let s = 0; s < segs; s++) { if (Math.random() < o.lit) { const k = MR(0.45, 1), warm = Math.random() < 0.8; g.fillStyle = warm ? `rgb(${255 * k | 0},${196 * k | 0},${118 * k | 0})` : `rgb(${160 * k | 0},${205 * k | 0},${255 * k | 0})`; g.fillRect(x + s * sw + 2, y + 2, sw - 4, h - 4); } } } });
  const rm = canvasTex(S, S, g => { g.fillStyle = 'rgb(0,232,0)'; g.fillRect(0, 0, S, S); g.fillStyle = 'rgb(0,20,150)'; for (const [x, y, w, h] of wins) g.fillRect(x, y, w, h); }, false);
  return new THREE.MeshStandardMaterial({ map, emissiveMap: emis, emissive: 0xffffff, emissiveIntensity: 0.1, roughnessMap: rm, metalnessMap: rm, roughness: 1, metalness: 1 });
}
export const FACADES = {
  glass: [makeFacade({ wall: '#2b3644', glass: '#5a7894', cols: 4, rows: 4, ww: 0.94, wh: 0.88, lit: 0.35, mull: true }),
    makeFacade({ wall: '#1d2a2a', glass: '#4f8a86', cols: 4, rows: 4, ww: 0.95, wh: 0.9, lit: 0.3, mull: true }),
    makeFacade({ wall: '#3a3328', glass: '#8a7a5a', cols: 4, rows: 4, ww: 0.9, wh: 0.85, lit: 0.35, mull: true }),
    makeFacade({ wall: '#d9dadc', glass: '#4d6a84', cols: 1, rows: 4, ww: 0.97, wh: 0.46, lit: 0.3, mull: true })],
  office: [makeFacade({ wall: '#bcae96', glass: '#4b5a68', cols: 4, rows: 4, ww: 0.52, wh: 0.6, frame: '#e8e2d4', lit: 0.3 }),
    makeFacade({ wall: '#5d6166', glass: '#55718a', cols: 4, rows: 4, ww: 0.62, wh: 0.72, lit: 0.3, mull: true }),
    makeFacade({ wall: '#c7b28a', glass: '#4a5560', cols: 3, rows: 4, ww: 0.5, wh: 0.66, frame: '#4a4036', lit: 0.35 }),
    makeFacade({ wall: '#8d9aa3', glass: '#3c4c5c', cols: 4, rows: 4, ww: 0.7, wh: 0.55, lit: 0.3 })],
  apt: [makeFacade({ wall: '#8a4a36', glass: '#45525e', cols: 5, rows: 4, ww: 0.45, wh: 0.62, frame: '#d8d0c0', brick: true, lit: 0.4 }),
    makeFacade({ wall: '#a8634a', glass: '#45525e', cols: 4, rows: 4, ww: 0.45, wh: 0.6, frame: '#efe6d6', brick: true, lit: 0.45, balcony: true }),
    makeFacade({ wall: '#e2d6bf', glass: '#4b5560', cols: 4, rows: 4, ww: 0.42, wh: 0.58, frame: '#6a5a48', lit: 0.4, balcony: true }),
    makeFacade({ wall: '#cf9f7a', glass: '#47545e', cols: 4, rows: 4, ww: 0.44, wh: 0.6, frame: '#ffffff', lit: 0.4 })],
};
function makeHouse(wall, trim) {
  const map = canvasTex(256, 256, g => { g.fillStyle = wall; g.fillRect(0, 0, 256, 256); speckle(g, 256, 256, 4000, 0.1); g.fillStyle = trim; g.fillRect(0, 124, 256, 6);
    for (const [x, y] of [[40, 30], [170, 30], [40, 160]]) { g.fillStyle = trim; g.fillRect(x - 5, y - 5, 56, 66); g.fillStyle = '#3d4a56'; g.fillRect(x, y, 46, 56); g.fillStyle = trim; g.fillRect(x + 21, y, 4, 56); g.fillRect(x, y + 26, 46, 4); }
    g.fillStyle = trim; g.fillRect(160, 150, 60, 106); g.fillStyle = '#5a3a24'; g.fillRect(166, 156, 48, 100); g.fillStyle = '#d4b060'; g.fillRect(204, 205, 5, 5); });
  const em = canvasTex(256, 256, g => { g.fillStyle = '#000'; g.fillRect(0, 0, 256, 256); g.fillStyle = '#ffc888'; for (const [x, y] of [[40, 30], [170, 30], [40, 160]]) if (Math.random() < 0.6) g.fillRect(x, y, 46, 56); });
  const m = new THREE.MeshStandardMaterial({ map, emissiveMap: em, emissive: 0xffffff, emissiveIntensity: 0.05, roughness: 0.85 });
  m.userData.plain = new THREE.MeshStandardMaterial({ map: canvasTex(128, 128, g => { g.fillStyle = wall; g.fillRect(0, 0, 128, 128); speckle(g, 128, 128, 1500, 0.1); }), roughness: 0.9 });
  return m;
}
FACADES.house = [['#e8d9b5', '#ffffff'], ['#c9dfe8', '#ffffff'], ['#f0c9b0', '#7a4a30'], ['#d6e6c3', '#ffffff'], ['#e6e6e6', '#3a4a5a'], ['#d9b8c9', '#ffffff'], ['#a7c4d9', '#f2f2f2']].map(([a, b]) => makeHouse(a, b));
function makeShop(frame) {
  const map = canvasTex(512, 128, g => { g.fillStyle = frame; g.fillRect(0, 0, 512, 128); speckle(g, 512, 128, 2000, 0.12);
    for (let k = 0; k < 4; k++) { const x = k * 128 + 10; if (k === 2) { g.fillStyle = '#1a1a1a'; g.fillRect(x + 30, 30, 56, 98); g.fillStyle = '#3a4a56'; g.fillRect(x + 36, 36, 44, 86); continue; } const gr = g.createLinearGradient(0, 30, 0, 118); gr.addColorStop(0, '#5a6a74'); gr.addColorStop(1, '#1d242a'); g.fillStyle = gr; g.fillRect(x, 30, 108, 88); g.fillStyle = 'rgba(255,255,255,.15)'; g.fillRect(x, 30, 108, 4); } });
  const em = canvasTex(512, 128, g => { g.fillStyle = '#000'; g.fillRect(0, 0, 512, 128); for (let k = 0; k < 4; k++) { const x = k * 128 + 10; const gr = g.createLinearGradient(0, 30, 0, 118); gr.addColorStop(0, '#ffd9a0'); gr.addColorStop(1, '#a06a30'); g.fillStyle = gr; if (k === 2) g.fillRect(x + 36, 36, 44, 86); else g.fillRect(x, 30, 108, 88); } });
  return new THREE.MeshStandardMaterial({ map, emissiveMap: em, emissive: 0xffffff, emissiveIntensity: 0.25, roughness: 0.5, metalness: 0.2 });
}
FACADES.shop = ['#2a2a2e', '#3b2a22', '#1f2d3a', '#4a1f1f', '#e9e4da'].map(makeShop);

// ---------- materials
export const std = o => new THREE.MeshStandardMaterial(o);
export const M = {
  ground: std({ map: TEX.asphalt, roughnessMap: TEX.asphaltR, roughness: 1 }),
  walk: std({ map: TEX.walk, roughness: 0.9 }),
  concrete: std({ map: TEX.concrete, roughness: 0.92 }),
  roof: std({ map: TEX.roof, roughness: 0.95 }),
  grass: std({ map: TEX.grass, roughness: 1 }),
  sand: std({ map: TEX.sand, roughness: 1 }),
  wetSand: new THREE.MeshStandardMaterial({ map: TEX.wetSand, transparent: true, roughness: 0.4, depthWrite: false }),
  wood: std({ map: TEX.wood, roughness: 0.75 }),
  crate: std({ map: TEX.crate, roughness: 0.85 }),
  tiles: new THREE.MeshStandardMaterial({ map: TEX.tiles, roughness: 0.8, side: THREE.DoubleSide }),
  sandbag: std({ color: 0x9b8a63, roughness: 1 }),
  trunk: std({ color: 0x4a3526, roughness: 1 }),
  palm: std({ color: 0x7a6248, roughness: 1 }),
  leaf: [std({ color: 0x3f6e2e, roughness: 0.9, flatShading: true }), std({ color: 0x587a2a, roughness: 0.9, flatShading: true }), std({ color: 0x2f5a30, roughness: 0.9, flatShading: true })],
  palmLeaf: new THREE.MeshStandardMaterial({ color: 0x4f8a2a, roughness: 0.8, side: THREE.DoubleSide }),
  pole: std({ color: 0x2b2e32, metalness: 0.7, roughness: 0.4 }),
  lamp: std({ color: 0x222222, emissive: 0xffcf8a, emissiveIntensity: 0.2 }),
  line: std({ color: 0xa9a79e, roughness: 0.85 }),
  yline: std({ color: 0xb08a14, roughness: 0.85 }),
  burnt: std({ color: 0x1d1a18, roughness: 0.95, metalness: 0.3 }),
  glass: new THREE.MeshPhysicalMaterial({ color: 0x0c1218, metalness: 0.3, roughness: 0.05, clearcoat: 1 }),
  tire: std({ color: 0x141414, roughness: 0.9 }),
  rim: std({ color: 0xb8bcc2, metalness: 1, roughness: 0.25 }),
  headl: std({ color: 0xffffff, emissive: 0xfff4dd, emissiveIntensity: 1 }),
  taill: std({ color: 0x550000, emissive: 0xff1a1a, emissiveIntensity: 1 }),
  polR: std({ color: 0x550000, emissive: 0xff1010, emissiveIntensity: 3 }),
  polB: std({ color: 0x000055, emissive: 0x1040ff, emissiveIntensity: 3 }),
  taxiSign: std({ color: 0xffe066, emissive: 0xffc400, emissiveIntensity: 1 }),
  gold: std({ color: 0xd8a531, metalness: 0.9, roughness: 0.3, emissive: 0xffb020, emissiveIntensity: 0.8 }),
  chest: std({ map: TEX.wood, color: 0x8a5a30, roughness: 0.7 }),
  dark: std({ color: 0x1b1d20, metalness: 0.6, roughness: 0.45 }),
  metal: std({ color: 0x8a9096, metalness: 0.8, roughness: 0.35 }),
  white: std({ color: 0xeeeeee, roughness: 0.6 }),
  red: std({ color: 0xcc2020, emissive: 0xff0000, emissiveIntensity: 4 }),
  crane: std({ color: 0xd9a21b, metalness: 0.5, roughness: 0.5 }),
  hullRed: std({ color: 0x8a1f1a, metalness: 0.4, roughness: 0.6 }),
  hullDark: std({ color: 0x20262c, metalness: 0.4, roughness: 0.6 }),
  canopy: std({ color: 0xeeeeee, emissive: 0xffffff, emissiveIntensity: 0.2 }),
  crown: [std({ color: 0x223344, emissive: 0x66ddff, emissiveIntensity: 0 }), std({ color: 0x332222, emissive: 0xff5577, emissiveIntensity: 0 }), std({ color: 0x333322, emissive: 0xffeeaa, emissiveIntensity: 0 })],
  water: new THREE.MeshStandardMaterial({ color: 0x1a4a5e, roughness: 0.06, metalness: 0.15, normalMap: TEX.waterN, normalScale: new THREE.Vector2(0.35, 0.35) }),
  pond: new THREE.MeshStandardMaterial({ color: 0x2a5560, roughness: 0.05, metalness: 0.1, normalMap: TEX.waterN, normalScale: new THREE.Vector2(0.2, 0.2) }),
  fence: std({ color: 0xf2f2f2, roughness: 0.7 }),
  bench: std({ color: 0x6b4a2a, roughness: 0.8 }),
  umbrella: ['#e63946', '#f1c40f', '#2a9df4', '#2ecc71'].map(c => new THREE.MeshStandardMaterial({ color: c, roughness: 0.7, side: THREE.DoubleSide })),
};
M.cont = ['#a2342b', '#2a5f9e', '#3d7a45', '#c98a1d', '#6d6f73', '#1f6f78'].map(c => std({ map: TEX.corr, color: c, roughness: 0.55, metalness: 0.45 }));
M.whs = ['#8f969c', '#a89c84', '#6f7f8c', '#9c7b6a'].map(c => std({ map: TEX.corr, color: c, roughness: 0.6, metalness: 0.4 }));
M.awning = ['#c0392b', '#27ae60', '#2c3e50', '#d35400', '#8e44ad', '#16a085'].map(c => std({ color: c, roughness: 0.8 }));
const SIGNS = [['CAFÉ', '#2b1a10', '#ffcf7a'], ['PIZZA', '#300', '#ff6040'], ['BAR', '#101030', '#ff4fd8'], ['24H', '#002a10', '#40ff90'], ['FARMACIA', '#002a14', '#3dff7a'], ['HOTEL', '#1a1a2a', '#8ab4ff'], ['SUSHI', '#2a0010', '#ff6a9a'], ['GYM', '#111', '#ffe040'],
  ['TACOS', '#2a1400', '#ffb030'], ['BANCO', '#0a1a2a', '#a0d8ff'], ['CINE', '#200', '#ff3030'], ['BURGER', '#2a1000', '#ffa000'], ['MODA', '#1a0a1a', '#ffffff'], ['LIBROS', '#10141a', '#ffd890'], ['GAS 24H', '#002040', '#40c0ff'], ['MOTEL', '#200018', '#ff40a0'], ['RADIO', '#101010', '#ff8040'], ['ARCADE', '#100020', '#b070ff']];
M.signs = SIGNS.map(([t, bg, fg]) => { const tx = textTex(t, bg, fg); return new THREE.MeshStandardMaterial({ map: tx, emissiveMap: tx, emissive: 0xffffff, emissiveIntensity: 0.6, roughness: 0.4 }); });
M.gasSign = M.signs[14];
const ADS = [['NEON FIZZ', 'Refresca la noche', '#ff2f6d', '#1b0030'], ['ZETA MOTORS', 'El nuevo Z-8 ya llegó', '#ffd23a', '#101820'], ['RADIO 99.7', 'La voz de la isla', '#40e0ff', '#081a2a'], ['CIUDAD LIBRE FC', 'Campeones otra vez', '#ffffff', '#0a3a1a'], ['SOL BEACH', 'Hotel & Resort', '#ff9a2a', '#2a8acb']];
M.ads = ADS.map(([a, b, fg, bg]) => { const tx = canvasTex(512, 256, g => { const gr = g.createLinearGradient(0, 0, 512, 256); gr.addColorStop(0, bg); gr.addColorStop(1, '#000'); g.fillStyle = gr; g.fillRect(0, 0, 512, 256); g.fillStyle = fg; g.font = 'italic 900 64px Segoe UI'; g.textAlign = 'center'; g.shadowColor = fg; g.shadowBlur = 18; g.fillText(a, 256, 120); g.shadowBlur = 0; g.font = '600 30px Segoe UI'; g.fillStyle = '#fff'; g.fillText(b, 256, 180); });
  return new THREE.MeshStandardMaterial({ map: tx, emissiveMap: tx, emissive: 0xffffff, emissiveIntensity: 0.3, roughness: 0.5 }); });
M.helipad = (() => { const tx = canvasTex(256, 256, g => { g.fillStyle = '#3a3d42'; g.fillRect(0, 0, 256, 256); g.strokeStyle = '#ffd23a'; g.lineWidth = 10; g.beginPath(); g.arc(128, 128, 110, 0, 7); g.stroke(); g.fillStyle = '#fff'; g.font = '900 150px Segoe UI'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('H', 128, 136); }); return std({ map: tx, roughness: 0.8 }); })();
M.lighthouse = (() => { const tx = canvasTex(64, 256, g => { for (let k = 0; k < 8; k++) { g.fillStyle = k % 2 ? '#c62828' : '#f4f4f4'; g.fillRect(0, k * 32, 64, 32); } }); return std({ map: tx, roughness: 0.6 }); })();
// ---------- relieve: mapas de normales generados a partir del brillo de cada textura
function normalTex(src, strength = 2, invert = false) {
  const c0 = src.image, w = c0.width, h = c0.height; const d = c0.getContext('2d').getImageData(0, 0, w, h).data; const H = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) H[i] = (d[i * 4] * 0.299 + d[i * 4 + 1] * 0.587 + d[i * 4 + 2] * 0.114) / 255 * (invert ? -1 : 1);
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); const img = g.createImageData(w, h); const o = img.data;
  const at = (x, y) => H[((y + h) % h) * w + ((x + w) % w)];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const dx = (at(x + 1, y - 1) + 2 * at(x + 1, y) + at(x + 1, y + 1)) - (at(x - 1, y - 1) + 2 * at(x - 1, y) + at(x - 1, y + 1));
    const dy = (at(x - 1, y + 1) + 2 * at(x, y + 1) + at(x + 1, y + 1)) - (at(x - 1, y - 1) + 2 * at(x, y - 1) + at(x + 1, y - 1));
    let nx = -dx * strength, ny = dy * strength, nz = 1; const l = Math.hypot(nx, ny, nz); nx /= l; ny /= l; nz /= l; const i = (y * w + x) * 4;
    o[i] = (nx * 0.5 + 0.5) * 255; o[i + 1] = (ny * 0.5 + 0.5) * 255; o[i + 2] = (nz * 0.5 + 0.5) * 255; o[i + 3] = 255; }
  g.putImageData(img, 0, 0); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = ANI; t.repeat.copy(src.repeat); ALL_TEX.add(t); return t;
}
export const NMAP = new Map();   // material -> { nm, s }
function addNM(mat, src, strength, scale = 1, invert = false) { NMAP.set(mat, { nm: normalTex(src, strength, invert), s: scale, src }); }
addNM(M.ground, TEX.asphalt, 3, 0.9); addNM(M.walk, TEX.walk, 2.5, 1); addNM(M.concrete, TEX.concrete, 2.5, 0.8); addNM(M.roof, TEX.roof, 2, 0.8);
addNM(M.grass, TEX.grass, 2.5, 1); addNM(M.sand, TEX.sand, 2, 0.7); addNM(M.wood, TEX.wood, 2.5, 1); addNM(M.tiles, TEX.tiles, 3, 1.2); addNM(M.crate, TEX.crate, 2.5, 1);
for (const m of M.cont) addNM(m, TEX.corr, 3, 1.2); for (const m of M.whs) addNM(m, TEX.corr, 3, 1.2);
for (const m of [...FACADES.glass, ...FACADES.office, ...FACADES.apt, ...FACADES.house, ...FACADES.shop]) addNM(m, m.map, 1.1, 0.55);
// activar/desactivar relieve y filtrado de texturas desde el menu
export function applySurface(on, aniso) {
  for (const [m, e] of NMAP) { e.nm.repeat.copy(e.src.repeat); const want = on ? e.nm : null; if (m.normalMap !== want) { m.normalMap = want; m.normalScale.set(e.s, e.s); m.needsUpdate = true; } }
  const a = Math.min(aniso, MAXANI); for (const t of ALL_TEX) if (t.anisotropy !== a) { t.anisotropy = a; t.needsUpdate = true; }
}
export const ALL_EMISSIVE = { facades: [...FACADES.glass, ...FACADES.office, ...FACADES.apt], houses: FACADES.house, shops: FACADES.shop, extra: [] };

// ---------- geometry helpers
export function boxGeo(w, h, d, tu = 4, tv = tu) {
  const g = new THREE.BoxGeometry(w, h, d); const uv = g.attributes.uv; const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) for (let i = 0; i < 4; i++) { const k = f * 4 + i; uv.setXY(k, uv.getX(k) * dims[f][0] / tu, uv.getY(k) * dims[f][1] / (f === 2 || f === 3 ? tu : tv)); }
  return g;
}
export function gableGeo(w, h, d, over = 0.5) {
  const x0 = -w / 2 - over, x1 = w / 2 + over, z0 = -d / 2 - over, z1 = d / 2 + over;
  const pos = [], uv = []; const tri = (...pts) => { for (const p of pts) { pos.push(...p); uv.push(p[2] / 3, (p[1] + Math.abs(p[0])) / 3); } };
  tri([x0, 0, z0], [0, h, z0], [0, h, z1]); tri([x0, 0, z0], [0, h, z1], [x0, 0, z1]);
  tri([x1, 0, z0], [x1, 0, z1], [0, h, z1]); tri([x1, 0, z0], [0, h, z1], [0, h, z0]);
  const gpos = [], guv = []; // gables
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals(); return g;
}
export function gableEndGeo(w, h, d) { // triangulos de los extremos (pared)
  const x0 = -w / 2, x1 = w / 2, pos = [x0, 0, d / 2, x1, 0, d / 2, 0, h, d / 2, x1, 0, -d / 2, x0, 0, -d / 2, 0, h, -d / 2];
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, w / 8, 0, w / 16, h / 8, 0, 0, w / 8, 0, w / 16, h / 8], 2)); g.computeVertexNormals(); return g;
}

// ---------- static batching (fusiona geometria estatica por zona y material => menos draw calls)
const batches = new Map();
const _m4 = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new THREE.Vector3(), _p = new THREE.Vector3();
const chunkKey = (x, z) => Math.floor((x + 3000) / 152) * 1000 + Math.floor((z + 3000) / 152);
export function addStatic(geo, mat, x, y, z, o = {}) {
  const g = geo.index ? geo.toNonIndexed() : geo.clone();
  for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'uv') g.deleteAttribute(k);
  if (!g.attributes.normal) g.computeVertexNormals();
  _m4.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(o.rx || 0, o.ry || 0, o.rz || 0)), _s.set(o.sx || 1, o.sy || 1, o.sz || 1)); g.applyMatrix4(_m4);
  const cast = o.cast !== false; const key = chunkKey(x, z) + '|' + mat.uuid + '|' + (cast ? 1 : 0);
  let b = batches.get(key); if (!b) { b = { mat, cast, geos: [] }; batches.set(key, b); } b.geos.push(g);
}
function sliceFaces(g, faces) {
  const out = new THREE.BufferGeometry();
  for (const name of ['position', 'normal', 'uv']) { const a = g.attributes[name], is = a.itemSize; const arr = new Float32Array(faces.length * 6 * is); faces.forEach((f, k) => arr.set(a.array.subarray(f * 6 * is, (f + 1) * 6 * is), k * 6 * is)); out.setAttribute(name, new THREE.BufferAttribute(arr, is)); }
  return out;
}
export function addBoxMM(w, h, d, x, y, z, side, cap, o = {}) {
  const g = boxGeo(w, h, d, o.tu || 16, o.tv || o.tu || 16).toNonIndexed();
  addStatic(sliceFaces(g, [0, 1, 4, 5]), side, x, y + h / 2, z, o); addStatic(sliceFaces(g, [2, 3]), cap, x, y + h / 2, z, o);
  if (o.col !== false) addCol(x - w / 2, y, z - d / 2, x + w / 2, y + h, z + d / 2);
}
export function addBox(w, h, d, x, y, z, mat, o = {}) {
  addStatic(boxGeo(w, h, d, o.tile || 4, o.tileV || o.tile || 4), mat, x, y + h / 2, z, o);
  if (o.col !== false) addCol(x - w / 2, y, z - d / 2, x + w / 2, y + h, z + d / 2);
}
export function finalizeStatic() {
  let n = 0;
  for (const b of batches.values()) { const merged = mergeGeometries(b.geos, false); for (const g of b.geos) g.dispose(); if (!merged) continue;
    const m = new THREE.Mesh(merged, b.mat); m.castShadow = b.cast; m.receiveShadow = true; m.matrixAutoUpdate = false; m.updateMatrix(); scene.add(m); n++; }
  batches.clear(); return n;
}

// ---------- collision grid
export const colliders = [];
const grid = new Map(); const GC = 16; let qStamp = 0; const qOut = [];
const gk = (i, j) => (i + 512) * 1024 + (j + 512);
function gridAdd(c) { c.cells = []; const i0 = Math.floor(c.x0 / GC), i1 = Math.floor(c.x1 / GC), j0 = Math.floor(c.z0 / GC), j1 = Math.floor(c.z1 / GC); for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) { const k = gk(i, j); let a = grid.get(k); if (!a) { a = []; grid.set(k, a); } a.push(c); c.cells.push(k); } }
function gridRemove(c) { for (const k of c.cells) { const a = grid.get(k); const i = a.indexOf(c); if (i >= 0) a.splice(i, 1); } }
export function addCol(x0, y0, z0, x1, y1, z1, o = {}) { const c = { x0, y0, z0, x1, y1, z1, ray: true, block: true, ground: true, _q: 0, ...o }; colliders.push(c); gridAdd(c); return c; }
export function removeCol(c) { const i = colliders.indexOf(c); if (i >= 0) colliders.splice(i, 1); gridRemove(c); }
export function query(x0, z0, x1, z1) {
  qStamp++; qOut.length = 0; const i0 = Math.floor(x0 / GC), i1 = Math.floor(x1 / GC), j0 = Math.floor(z0 / GC), j1 = Math.floor(z1 / GC);
  for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) { const a = grid.get(gk(i, j)); if (!a) continue; for (const c of a) { if (c._q !== qStamp) { c._q = qStamp; qOut.push(c); } } }
  return qOut;
}
function addCell(i, j) { const a = grid.get(gk(i, j)); if (!a) return; for (const c of a) { if (c._q !== qStamp) { c._q = qStamp; qOut.push(c); } } }
// recorre las celdas que atraviesa un rayo (DDA) => solo prueba colisionadores cercanos
export function rayCands(o, d, max) {
  qStamp++; qOut.length = 0; let i = Math.floor(o.x / GC), j = Math.floor(o.z / GC);
  const sx = d.x > 0 ? 1 : -1, sz = d.z > 0 ? 1 : -1, ax = Math.abs(d.x), az = Math.abs(d.z);
  const tdx = ax > 1e-9 ? GC / ax : Infinity, tdz = az > 1e-9 ? GC / az : Infinity;
  let tmx = ax > 1e-9 ? ((sx > 0 ? (i + 1) * GC - o.x : o.x - i * GC) / ax) : Infinity;
  let tmz = az > 1e-9 ? ((sz > 0 ? (j + 1) * GC - o.z : o.z - j * GC) / az) : Infinity;
  for (let n = 0; n < 500; n++) { addCell(i, j); if (tmx < tmz) { if (tmx > max) break; tmx += tdx; i += sx; } else { if (tmz > max) break; tmz += tdz; j += sz; } }
  return qOut;
}
export function baseGround(x, z) { return Math.max(Math.abs(x), Math.abs(z)) > ISLAND ? -1.1 : 0; }
export function collideCircle(p, feetY, h, r) {
  let hit = false; const list = query(p.x - r, p.z - r, p.x + r, p.z + r);
  for (const c of list) { if (!c.block || c.y1 <= feetY + STEP || c.y0 >= feetY + h) continue; const cx = clamp(p.x, c.x0, c.x1), cz = clamp(p.z, c.z0, c.z1); const dx = p.x - cx, dz = p.z - cz, d2 = dx * dx + dz * dz; if (d2 >= r * r) continue; hit = true;
    if (d2 > 1e-9) { const d = Math.sqrt(d2); p.x = cx + dx / d * r; p.z = cz + dz / d * r; } else { const l = p.x - c.x0, rt = c.x1 - p.x, b = p.z - c.z0, f = c.z1 - p.z, m = Math.min(l, rt, b, f); if (m === l) p.x = c.x0 - r; else if (m === rt) p.x = c.x1 + r; else if (m === b) p.z = c.z0 - r; else p.z = c.z1 + r; } }
  return hit;
}
export const groundInfo = { ramp: null };
export function groundAt(x, z, feetY, r) {
  let g = baseGround(x, z); const lim = feetY + STEP; const list = query(x - r, z - r, x + r, z + r);
  for (const c of list) { if (!c.ground || c.y1 > lim || c.y1 <= g) continue; if (x + r > c.x0 && x - r < c.x1 && z + r > c.z0 && z - r < c.z1) g = c.y1; }
  groundInfo.ramp = null;
  for (const rp of ramps) { if (x >= rp.x0 && x <= rp.x1 && z >= rp.z0 && z <= rp.z1) { let t; switch (rp.dir) { case 0: t = (x - rp.x0) / 4; break; case 1: t = (rp.x1 - x) / 4; break; case 2: t = (z - rp.z0) / 4; break; default: t = (rp.z1 - z) / 4; }
    const h = rp.y0 + clamp(t, 0, 1) * 4; if (h <= lim && h >= g) { g = h; groundInfo.ramp = rp; } } }
  return g;
}
export function rayBox(ox, oy, oz, dx, dy, dz, c, tmax) {
  let t0 = 0, t1 = tmax, a, b, t;
  if (Math.abs(dx) < 1e-9) { if (ox < c.x0 || ox > c.x1) return -1; } else { a = (c.x0 - ox) / dx; b = (c.x1 - ox) / dx; if (a > b) { t = a; a = b; b = t; } if (a > t0) t0 = a; if (b < t1) t1 = b; if (t0 > t1) return -1; }
  if (Math.abs(dy) < 1e-9) { if (oy < c.y0 || oy > c.y1) return -1; } else { a = (c.y0 - oy) / dy; b = (c.y1 - oy) / dy; if (a > b) { t = a; a = b; b = t; } if (a > t0) t0 = a; if (b < t1) t1 = b; if (t0 > t1) return -1; }
  if (Math.abs(dz) < 1e-9) { if (oz < c.z0 || oz > c.z1) return -1; } else { a = (c.z0 - oz) / dz; b = (c.z1 - oz) / dz; if (a > b) { t = a; a = b; b = t; } if (a > t0) t0 = a; if (b < t1) t1 = b; if (t0 > t1) return -1; }
  return t0;
}
const _tb = { x0: 0, y0: 0, z0: 0, x1: 0, y1: 0, z1: 0 };
const tb = (x0, y0, z0, x1, y1, z1) => { _tb.x0 = x0; _tb.y0 = y0; _tb.z0 = z0; _tb.x1 = x1; _tb.y1 = y1; _tb.z1 = z1; return _tb; };
export const HIT = { t: 0, type: null, ref: null, head: false, col: null, point: new THREE.Vector3() };
function humanHit(o, d, p, bt) { // devuelve [t, head]
  let r = rayBox(o.x, o.y, o.z, d.x, d.y, d.z, tb(p.x - 0.32, p.y, p.z - 0.32, p.x + 0.32, p.y + 1.5, p.z + 0.32), bt), head = false;
  const th = rayBox(o.x, o.y, o.z, d.x, d.y, d.z, tb(p.x - 0.2, p.y + 1.5, p.z - 0.2, p.x + 0.2, p.y + 1.95, p.z + 0.2), bt);
  if (th >= 0 && (r < 0 || th < r)) { r = th; head = true; } return [r, head];
}
export function raycastWorld(o, d, max, opt = {}) {
  let bt = max, type = null, ref = null, head = false, col = null, t;
  for (const c of rayCands(o, d, max)) { if (!c.ray) continue; t = rayBox(o.x, o.y, o.z, d.x, d.y, d.z, c, bt); if (t >= 0 && t < bt) { bt = t; type = c.piece ? 'piece' : 'col'; ref = c.piece || null; col = c; } }
  if (d.y < -1e-6) { t = -o.y / d.y; if (t >= 0 && t < bt) { bt = t; type = 'ground'; ref = null; col = null; } }
  if (opt.enemies) for (const e of enemies) { if (e.dead) continue; const [r, h] = humanHit(o, d, e.pos, bt); if (r >= 0 && r < bt) { bt = r; type = 'enemy'; ref = e; head = h; } }
  if (opt.peds) for (const e of peds) { if (e.dead) continue; const [r, h] = humanHit(o, d, e.pos, bt); if (r >= 0 && r < bt) { bt = r; type = 'ped'; ref = e; head = h; } }
  const pl = G.player;
  if (opt.player && pl && !pl.dead && !pl.inCar) { const p = pl.pos; t = rayBox(o.x, o.y, o.z, d.x, d.y, d.z, tb(p.x - 0.35, p.y, p.z - 0.35, p.x + 0.35, p.y + 1.85, p.z + 0.35), bt); if (t >= 0 && t < bt) { bt = t; type = 'player'; ref = null; } }
  if (opt.cars) for (const c of cars) { if (c === opt.skipCar || !c.m.g.visible) continue; const ch = Math.abs(Math.cos(c.h)), sh = Math.abs(Math.sin(c.h)); const hw = c.T.W / 2, hl = c.T.L / 2; const ex = ch * hw + sh * hl, ez = sh * hw + ch * hl;
    t = rayBox(o.x, o.y, o.z, d.x, d.y, d.z, tb(c.pos.x - ex, c.pos.y + 0.15, c.pos.z - ez, c.pos.x + ex, c.pos.y + c.T.top, c.pos.z + ez), bt); if (t >= 0 && t < bt) { bt = t; type = 'car'; ref = c; } }
  HIT.t = bt; HIT.type = type; HIT.ref = ref; HIT.head = head; HIT.col = col; HIT.point.copy(o).addScaledVector(d, bt); return HIT;
}
const _los = new THREE.Vector3();
export function hasLOS(a, b) {
  _los.subVectors(b, a); const len = _los.length(); _los.divideScalar(len);
  for (const c of rayCands(a, _los, len)) { if (!c.ray) continue; if (rayBox(a.x, a.y, a.z, _los.x, _los.y, _los.z, c, len - 0.3) >= 0) return false; }
  return true;
}
