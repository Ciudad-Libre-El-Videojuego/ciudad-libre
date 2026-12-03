// =====================================================================
// WEAPONS: modelos 3D de armas (en el suelo, en manos del jugador y enemigos)
// El arma apunta hacia -z; el origen esta en la empunadura.
// =====================================================================
import { THREE, std } from './core.js';

const GUN = std({ color: 0x23262b, metalness: 0.75, roughness: 0.38 });
const GUN2 = std({ color: 0x3a3e44, metalness: 0.6, roughness: 0.5 });
const WOOD = std({ color: 0x6a4224, roughness: 0.7 });
const GLASS = std({ color: 0x103040, metalness: 0.9, roughness: 0.1, emissive: 0x0a3050, emissiveIntensity: 0.6 });
const accCache = new Map();
export function accent(col) { if (!accCache.has(col)) { const c = new THREE.Color(col); accCache.set(col, std({ color: c, emissive: c.clone().multiplyScalar(0.35), metalness: 0.4, roughness: 0.35 })); } return accCache.get(col); }
const BOX = new THREE.BoxGeometry(1, 1, 1), CYL = new THREE.CylinderGeometry(1, 1, 1, 12), CONE = new THREE.ConeGeometry(1, 1, 12);
for (const g of [BOX, CYL, CONE]) g.userData.shared = true;

function P(g, geo, mat, x, y, z, sx, sy, sz, rx = 0) { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.rotation.x = rx; m.castShadow = true; g.add(m); return m; }
const barrel = (g, mat, z0, z1, r, y = 0) => P(g, CYL, mat, 0, y, (z0 + z1) / 2, r, Math.abs(z1 - z0), r, Math.PI / 2);

export function makeGunModel(id, rar = '#9aa3ad') {
  const g = new THREE.Group(), A = accent(rar);
  switch (id) {
    case 'pistol':
      P(g, BOX, GUN, 0, 0.035, -0.12, 0.045, 0.06, 0.25); P(g, BOX, GUN2, 0, -0.005, -0.1, 0.042, 0.03, 0.2); P(g, BOX, A, 0, -0.07, 0.0, 0.042, 0.12, 0.06, -0.25);
      barrel(g, GUN, -0.245, -0.27, 0.011, 0.04); P(g, BOX, GUN, 0, 0.07, -0.23, 0.01, 0.015, 0.01); break;
    case 'smg':
      P(g, BOX, GUN, 0, 0.02, -0.17, 0.065, 0.085, 0.32); barrel(g, GUN2, -0.33, -0.5, 0.016, 0.03); P(g, BOX, A, 0, 0.075, -0.17, 0.03, 0.018, 0.26);
      P(g, BOX, GUN2, 0, -0.13, -0.15, 0.035, 0.17, 0.045); P(g, BOX, GUN, 0, -0.07, 0.0, 0.04, 0.11, 0.05, -0.25); P(g, BOX, A, 0, 0.0, 0.1, 0.03, 0.05, 0.18); break;
    case 'rifle':
      P(g, BOX, GUN, 0, 0.02, -0.2, 0.07, 0.1, 0.42); P(g, BOX, A, 0, 0.02, -0.55, 0.068, 0.08, 0.28); barrel(g, GUN2, -0.69, -0.88, 0.014, 0.03);
      P(g, BOX, GUN2, 0, -0.14, -0.2, 0.04, 0.17, 0.07, 0.22); P(g, BOX, GUN, 0, -0.08, -0.02, 0.04, 0.11, 0.05, -0.3);
      P(g, BOX, A, 0, 0.0, 0.16, 0.05, 0.11, 0.26); P(g, BOX, GUN, 0, 0.09, -0.25, 0.03, 0.04, 0.12); P(g, BOX, GLASS, 0, 0.1, -0.25, 0.02, 0.025, 0.02); break;
    case 'shotgun':
      P(g, BOX, GUN, 0, 0.02, -0.15, 0.07, 0.09, 0.3); barrel(g, GUN2, -0.3, -0.82, 0.022, 0.04); barrel(g, GUN, -0.35, -0.75, 0.016, -0.005);
      P(g, CYL, A, 0, 0.0, -0.52, 0.034, 0.2, 0.034, Math.PI / 2); P(g, BOX, WOOD, 0, -0.03, 0.15, 0.05, 0.1, 0.3, 0.08); P(g, BOX, GUN, 0, -0.08, -0.02, 0.04, 0.1, 0.05, -0.3); break;
    case 'sniper':
      P(g, BOX, GUN, 0, 0.02, -0.2, 0.065, 0.09, 0.42); barrel(g, GUN2, -0.4, -1.15, 0.015, 0.03); barrel(g, GUN, -1.08, -1.17, 0.022, 0.03);
      barrel(g, GUN, -0.08, -0.4, 0.028, 0.11); barrel(g, GLASS, -0.4, -0.41, 0.03, 0.11); P(g, BOX, GUN, 0, 0.07, -0.24, 0.02, 0.04, 0.03);
      P(g, BOX, A, 0, -0.01, 0.2, 0.05, 0.12, 0.34); P(g, BOX, GUN2, 0, -0.11, -0.18, 0.035, 0.1, 0.06); P(g, BOX, GUN, 0, -0.08, 0.0, 0.04, 0.1, 0.05, -0.3); break;
    case 'rocket':
      barrel(g, A, 0.2, -0.95, 0.085, 0.02); barrel(g, GUN, 0.22, 0.12, 0.095, 0.02); barrel(g, GUN, -0.85, -0.97, 0.095, 0.02);
      P(g, CONE, GUN2, 0, 0.02, -1.03, 0.07, 0.14, 0.07, -Math.PI / 2); P(g, BOX, GUN, 0, -0.11, -0.1, 0.04, 0.12, 0.05, -0.2); P(g, BOX, GUN, 0, -0.11, -0.35, 0.04, 0.1, 0.05);
      P(g, BOX, GUN, 0, 0.13, -0.3, 0.04, 0.06, 0.08); P(g, BOX, GLASS, -0.03, 0.13, -0.3, 0.01, 0.03, 0.05); break;
    case 'pickaxe': default:
      P(g, CYL, WOOD, 0, 0, -0.3, 0.025, 0.9, 0.025, Math.PI / 2); P(g, BOX, accent('#a050ff'), 0, 0, -0.72, 0.6, 0.08, 0.1); P(g, CONE, GUN2, 0.33, 0, -0.72, 0.05, 0.12, 0.05, 0); break;
  }
  return g;
}
