// =====================================================================
// SETTINGS: opciones graficas (cada una por separado), presets, controles
// =====================================================================
const KEY = 'ciudadlibre_settings_v2';

export const DEF_SET = {
  preset: 'alta', scale: 1, shadows: 'alta', ao: 'off', aa: 'smaa', bloom: 'medio', textures: 'alta', normals: true,
  grade: 'cine', vignette: true, grain: true, chroma: false, sharpen: true, mblur: true, godrays: true, carLights: true,
  draw: 1200, peds: 36, cars: 26, fov: 72, fps: 0, showFps: true,
  sens: 1, invertY: false, vol: 0.8,
  name: 'Jugador', shirt: '#e2602a', pants: '#2b3d5c', skin: '#e0b08a', hair: '#2a1a10', server: 'ciudad-libre-server.onrender.com',
};
export const PRESETS = {
  baja: { scale: 0.75, shadows: 'baja', ao: 'off', aa: 'fxaa', bloom: 'off', textures: 'baja', normals: false, grade: 'natural', vignette: false, grain: false, chroma: false, sharpen: false, mblur: false, godrays: false, carLights: false, draw: 650, peds: 16, cars: 12 },
  media: { scale: 1, shadows: 'media', ao: 'off', aa: 'fxaa', bloom: 'bajo', textures: 'media', normals: true, grade: 'natural', vignette: true, grain: false, chroma: false, sharpen: true, mblur: false, godrays: false, carLights: true, draw: 900, peds: 26, cars: 18 },
  alta: { scale: 1, shadows: 'alta', ao: 'off', aa: 'smaa', bloom: 'medio', textures: 'alta', normals: true, grade: 'cine', vignette: true, grain: true, chroma: false, sharpen: true, mblur: true, godrays: true, carLights: true, draw: 1200, peds: 36, cars: 26 },
  ultra: { scale: 1.25, shadows: 'ultra', ao: 'alta', aa: 'smaa', bloom: 'alto', textures: 'ultra', normals: true, grade: 'cine', vignette: true, grain: true, chroma: true, sharpen: true, mblur: true, godrays: true, carLights: true, draw: 1600, peds: 56, cars: 36 },
};
export const SET = { ...DEF_SET };

// opciones que muestra el menu de graficos
export const GFX_OPTIONS = [
  ['preset', 'Preajuste general', [['baja', 'Baja'], ['media', 'Media'], ['alta', 'Alta'], ['ultra', 'Ultra'], ['custom', 'Personalizada']]],
  ['scale', 'Escala de resolución', [[0.5, '50%'], [0.75, '75%'], [1, '100%'], [1.25, '125%'], [1.5, '150%'], [2, '200% (supermuestreo)']]],
  ['shadows', 'Sombras', [['off', 'Desactivadas'], ['baja', 'Bajas'], ['media', 'Medias'], ['alta', 'Altas'], ['ultra', 'Ultra']]],
  ['ao', 'Oclusión ambiental (AO)', [['off', 'Desactivada'], ['media', 'Media'], ['alta', 'Alta']]],
  ['aa', 'Antialiasing', [['off', 'Desactivado'], ['fxaa', 'FXAA (rápido)'], ['smaa', 'SMAA (calidad)']]],
  ['textures', 'Calidad de texturas (filtrado)', [['baja', 'Baja'], ['media', 'Media'], ['alta', 'Alta'], ['ultra', 'Ultra (x16)']]],
  ['normals', 'Relieve de superficies', [[true, 'Activado'], [false, 'Desactivado']]],
  ['bloom', 'Resplandor (bloom)', [['off', 'Desactivado'], ['bajo', 'Bajo'], ['medio', 'Medio'], ['alto', 'Alto']]],
  ['godrays', 'Rayos de sol', [[true, 'Activados'], [false, 'Desactivados']]],
  ['grade', 'Corrección de color', [['natural', 'Natural'], ['cine', 'Cinematográfica'], ['vivo', 'Vívida'], ['off', 'Sin corrección']]],
  ['vignette', 'Viñeta', [[true, 'Activada'], [false, 'Desactivada']]],
  ['grain', 'Grano de película', [[true, 'Activado'], [false, 'Desactivado']]],
  ['chroma', 'Aberración cromática', [[true, 'Activada'], [false, 'Desactivada']]],
  ['sharpen', 'Nitidez', [[true, 'Activada'], [false, 'Desactivada']]],
  ['mblur', 'Desenfoque de velocidad', [[true, 'Activado'], [false, 'Desactivado']]],
  ['carLights', 'Haces de luz de los faros', [[true, 'Activados'], [false, 'Desactivados']]],
  ['draw', 'Distancia de dibujado', [[650, 'Corta (650 m)'], [900, 'Media (900 m)'], [1200, 'Larga (1200 m)'], [1600, 'Máxima (1600 m)']]],
  ['peds', 'Densidad de peatones', [[0, 'Ninguno'], [16, 'Baja'], [26, 'Media'], [36, 'Alta'], [56, 'Muy alta']]],
  ['cars', 'Densidad de tráfico', [[0, 'Ninguno'], [12, 'Bajo'], [18, 'Medio'], [26, 'Alto'], [36, 'Muy alto']]],
  ['fov', 'Campo de visión', [[60, '60°'], [66, '66°'], [72, '72°'], [80, '80°'], [90, '90°'], [100, '100°']]],
  ['fps', 'Límite de FPS', [[0, 'Sin límite'], [144, '144'], [120, '120'], [60, '60'], [30, '30']]],
  ['showFps', 'Mostrar FPS', [[true, 'Sí'], [false, 'No']]],
];

// ---------- controles reasignables
export const ACTIONS = [
  ['forward', 'Avanzar / acelerar', 'KeyW'], ['back', 'Retroceder / frenar', 'KeyS'], ['left', 'Izquierda', 'KeyA'], ['right', 'Derecha', 'KeyD'],
  ['sprint', 'Correr', 'ShiftLeft'], ['jump', 'Saltar / freno de mano', 'Space'], ['crouch', 'Agacharse', 'ControlLeft'],
  ['reload', 'Recargar', 'KeyR'], ['interact', 'Abrir cofre / recoger', 'KeyE'], ['vehicle', 'Subir / bajar del vehículo', 'KeyF'], ['horn', 'Claxon', 'KeyH'],
  ['build', 'Modo construcción', 'KeyQ'], ['wall', 'Construir pared', 'KeyZ'], ['ramp', 'Construir rampa', 'KeyX'], ['floor', 'Construir suelo', 'KeyC'],
  ['shoulder', 'Cambiar hombro de cámara', 'KeyV'], ['map', 'Mapa', 'KeyM'], ['dance', 'Gesto: bailar', 'KeyG'], ['wave', 'Gesto: saludar', 'KeyB'],
  ['chat', 'Chat (online)', 'Enter'], ['scores', 'Tabla de jugadores (online)', 'Tab'], ['timefast', 'Acelerar el tiempo (solo offline)', 'KeyT'],
];
export const BINDS = {}; for (const [a, , k] of ACTIONS) BINDS[a] = k;
export const A = {};   // estado de cada accion (true mientras la tecla esta pulsada)
export function syncActions(keys) { for (const a in BINDS) A[a] = !!keys[BINDS[a]]; }
export function actionOf(code) { for (const a in BINDS) if (BINDS[a] === code) return a; return null; }
const KN = { Space: 'Espacio', ShiftLeft: 'Shift izq.', ShiftRight: 'Shift der.', ControlLeft: 'Ctrl izq.', ControlRight: 'Ctrl der.', AltLeft: 'Alt izq.', AltRight: 'Alt der.', Enter: 'Enter', Tab: 'Tab', Backspace: 'Retroceso', CapsLock: 'Bloq Mayús',
  ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', Escape: 'Esc', Backquote: 'º', Minus: '-', Equal: '=', BracketLeft: '[', BracketRight: ']', Semicolon: 'Ñ', Quote: '´', Comma: ',', Period: '.', Slash: '-', Backslash: 'ç', IntlBackslash: '<' };
export function keyName(code) { if (!code) return '—'; if (KN[code]) return KN[code]; if (code.startsWith('Key')) return code.slice(3); if (code.startsWith('Digit')) return code.slice(5); if (code.startsWith('Numpad')) return 'Num ' + code.slice(6); return code; }

export function loadSettings() {
  try { const d = JSON.parse(localStorage.getItem(KEY) || 'null'); if (d) { Object.assign(SET, d.set || {}); Object.assign(BINDS, d.binds || {}); if (!SET.server || SET.server === 'localhost:7777') SET.server = DEF_SET.server; } else {
    // migrar ajustes de la version anterior
    const old = JSON.parse(localStorage.getItem('ciudadlibre_save_v1') || 'null'); if (old && old.settings) { SET.sens = old.settings.sens ?? 1; SET.vol = old.settings.vol ?? 0.8; if (PRESETS[old.settings.q === 'media' ? 'media' : old.settings.q]) applyPreset(old.settings.q); } } } catch (e) { }
}
export function saveSettings() { try { localStorage.setItem(KEY, JSON.stringify({ set: SET, binds: BINDS })); } catch (e) { } }
export function applyPreset(p) { if (PRESETS[p]) { Object.assign(SET, PRESETS[p]); SET.preset = p; } }
export function resetBinds() { for (const [a, , k] of ACTIONS) BINDS[a] = k; }
