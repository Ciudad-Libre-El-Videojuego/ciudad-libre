// =====================================================================
// POST: efectos de imagen propios (ShaderPass) y armado del composer
// =====================================================================
import { THREE } from './core.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { SMAAPass } from 'three/addons/postprocessing/SMAAPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';

const VS = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;

// rayos de sol: dispersion radial de las zonas muy brillantes hacia la posicion del sol (sobre la imagen HDR)
const GodRays = {
  uniforms: { tDiffuse: { value: null }, uSun: { value: new THREE.Vector2(0.5, 0.5) }, uStr: { value: 0 } },
  vertexShader: VS,
  fragmentShader: `uniform sampler2D tDiffuse; uniform vec2 uSun; uniform float uStr; varying vec2 vUv;
  void main(){ vec3 base = texture2D(tDiffuse, vUv).rgb; if (uStr <= 0.001) { gl_FragColor = vec4(base, 1.0); return; }
    vec2 d = (vUv - uSun) / 48.0; vec2 uv = vUv; float decay = 1.0; vec3 acc = vec3(0.0);
    for (int i = 0; i < 48; i++) { uv -= d; vec3 s = min(texture2D(tDiffuse, clamp(uv, 0.001, 0.999)).rgb, vec3(6.0)); float l = max(dot(s, vec3(0.2126, 0.7152, 0.0722)) - 2.2, 0.0); acc += s * min(l, 3.0) * decay; decay *= 0.955; }
    float fall = exp(-length((vUv - uSun) * vec2(1.6, 1.0)) * 3.2); gl_FragColor = vec4(base + acc / 48.0 * uStr * 0.55 * fall, 1.0); }`,
};

// correccion de color + vineta + grano + aberracion + nitidez + desenfoque radial de velocidad (sobre la imagen final)
const Grade = {
  uniforms: { tDiffuse: { value: null }, uRes: { value: new THREE.Vector2(1, 1) }, uTime: { value: 0 }, uContrast: { value: 1 }, uSat: { value: 1 }, uLift: { value: new THREE.Vector3() }, uGain: { value: new THREE.Vector3(1, 1, 1) },
    uVig: { value: 0 }, uGrain: { value: 0 }, uChroma: { value: 0 }, uSharp: { value: 0 }, uBlur: { value: 0 }, uFlash: { value: 0 } },
  vertexShader: VS,
  fragmentShader: `uniform sampler2D tDiffuse; uniform vec2 uRes; uniform float uTime, uContrast, uSat, uVig, uGrain, uChroma, uSharp, uBlur, uFlash; uniform vec3 uLift, uGain; varying vec2 vUv;
  float rnd(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
  void main(){
    vec2 uv = vUv, c = uv - 0.5; float r2 = dot(c, c); vec3 col;
    if (uChroma > 0.0) { vec2 o = c * uChroma * 0.03 * r2; col = vec3(texture2D(tDiffuse, uv + o).r, texture2D(tDiffuse, uv).g, texture2D(tDiffuse, uv - o).b); }
    else col = texture2D(tDiffuse, uv).rgb;
    if (uSharp > 0.0) { vec2 px = 1.0 / uRes; vec3 n = texture2D(tDiffuse, uv + vec2(px.x, 0.0)).rgb + texture2D(tDiffuse, uv - vec2(px.x, 0.0)).rgb + texture2D(tDiffuse, uv + vec2(0.0, px.y)).rgb + texture2D(tDiffuse, uv - vec2(0.0, px.y)).rgb;
      col += (col * 4.0 - n) * 0.16 * uSharp; }
    if (uBlur > 0.002) { vec3 acc = col; float w = 1.0; for (int i = 1; i < 10; i++) { float k = float(i) / 10.0 * uBlur * 0.05 * smoothstep(0.02, 0.25, r2); acc += texture2D(tDiffuse, uv - c * k).rgb; w += 1.0; } col = acc / w; }
    col = max(col * uGain + uLift, 0.0); col = (col - 0.5) * uContrast + 0.5;
    float l = dot(col, vec3(0.2126, 0.7152, 0.0722)); col = mix(vec3(l), col, uSat);
    col *= 1.0 - uVig * smoothstep(0.12, 0.62, r2 * 1.5);
    col += (rnd(uv * uRes + fract(uTime) * 91.7) - 0.5) * uGrain * 0.055;
    col += uFlash;
    gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0); }`,
};

const FXAA = {
  uniforms: { tDiffuse: { value: null }, uRes: { value: new THREE.Vector2(1, 1) } },
  vertexShader: VS,
  fragmentShader: `uniform sampler2D tDiffuse; uniform vec2 uRes; varying vec2 vUv;
  void main(){ vec2 px = 1.0 / uRes; vec3 L = vec3(0.299, 0.587, 0.114);
    vec3 nw = texture2D(tDiffuse, vUv + vec2(-1.0, -1.0) * px).rgb, ne = texture2D(tDiffuse, vUv + vec2(1.0, -1.0) * px).rgb, sw = texture2D(tDiffuse, vUv + vec2(-1.0, 1.0) * px).rgb, se = texture2D(tDiffuse, vUv + vec2(1.0, 1.0) * px).rgb, m = texture2D(tDiffuse, vUv).rgb;
    float lnw = dot(nw, L), lne = dot(ne, L), lsw = dot(sw, L), lse = dot(se, L), lm = dot(m, L);
    float lmin = min(lm, min(min(lnw, lne), min(lsw, lse))), lmax = max(lm, max(max(lnw, lne), max(lsw, lse)));
    vec2 dir = vec2(-((lnw + lne) - (lsw + lse)), ((lnw + lsw) - (lne + lse)));
    float red = max((lnw + lne + lsw + lse) * 0.03125, 1.0 / 128.0); float rcp = 1.0 / (min(abs(dir.x), abs(dir.y)) + red);
    dir = clamp(dir * rcp, vec2(-8.0), vec2(8.0)) * px;
    vec3 a = 0.5 * (texture2D(tDiffuse, vUv + dir * (1.0 / 3.0 - 0.5)).rgb + texture2D(tDiffuse, vUv + dir * (2.0 / 3.0 - 0.5)).rgb);
    vec3 b = a * 0.5 + 0.25 * (texture2D(tDiffuse, vUv - dir * 0.5).rgb + texture2D(tDiffuse, vUv + dir * 0.5).rgb);
    float lb = dot(b, L); gl_FragColor = vec4((lb < lmin || lb > lmax) ? a : b, 1.0); }`,
};

const GRADES = {
  natural: { contrast: 1.04, sat: 1.05, lift: [0, 0, 0], gain: [1, 1, 1] },
  cine: { contrast: 1.12, sat: 0.95, lift: [0.004, 0.012, 0.024], gain: [1.04, 1.0, 0.95] },
  vivo: { contrast: 1.1, sat: 1.28, lift: [0, 0, 0.01], gain: [1.02, 1.01, 1.0] },
  off: { contrast: 1, sat: 1, lift: [0, 0, 0], gain: [1, 1, 1] },
};

export const POST = { composer: null, god: null, grade: null, fxaa: null, ao: null };
export function buildComposer(renderer, scene, camera, SET, pr) {
  if (POST.composer) POST.composer.dispose();
  const w = innerWidth, h = innerHeight; const c = new EffectComposer(renderer); c.setPixelRatio(pr); c.setSize(w, h); c.addPass(new RenderPass(scene, camera));
  POST.ao = null;
  if (SET.ao !== 'off') { try { const ao = new GTAOPass(scene, camera, w, h); ao.blendIntensity = 1;
    ao.updateGtaoMaterial({ radius: SET.ao === 'alta' ? 1.4 : 1.0, distanceExponent: 1.5, thickness: 2, scale: 1.2, samples: SET.ao === 'alta' ? 16 : 8 });
    // el AO dibuja la escena con su propio material: ocultar humo, chispas y transparencias para que no salgan cuadrados negros
    const aoRender = ao.render.bind(ao), hid = [];
    ao.render = (...a) => { hid.length = 0; scene.traverseVisible(o => { const m = o.material; if (o.isSprite || o.isPoints || o.isLine || o.isLineSegments || o.userData.noAO || (m && !Array.isArray(m) && (m.transparent || m.blending === THREE.AdditiveBlending))) hid.push(o); });
      for (const o of hid) o.visible = false; aoRender(...a); for (const o of hid) o.visible = true; };
    c.addPass(ao); POST.ao = ao; } catch (e) { console.warn('GTAO', e); } }
  POST.god = null; if (SET.godrays) { POST.god = new ShaderPass(GodRays); c.addPass(POST.god); }
  if (SET.bloom !== 'off') c.addPass(new UnrealBloomPass(new THREE.Vector2(w, h), { bajo: 0.3, medio: 0.5, alto: 0.8 }[SET.bloom], 0.55, 1.15));
  c.addPass(new OutputPass());
  POST.grade = new ShaderPass(Grade); const g = GRADES[SET.grade] || GRADES.off, u = POST.grade.uniforms;
  u.uContrast.value = g.contrast; u.uSat.value = g.sat; u.uLift.value.set(...g.lift); u.uGain.value.set(...g.gain);
  u.uVig.value = SET.vignette ? 0.55 : 0; u.uGrain.value = SET.grain ? 1 : 0; u.uChroma.value = SET.chroma ? 1 : 0; u.uSharp.value = SET.sharpen ? 1 : 0; u.uRes.value.set(w * pr, h * pr);
  c.addPass(POST.grade);
  POST.fxaa = null; if (SET.aa === 'fxaa') { POST.fxaa = new ShaderPass(FXAA); POST.fxaa.uniforms.uRes.value.set(w * pr, h * pr); c.addPass(POST.fxaa); }
  else if (SET.aa === 'smaa') c.addPass(new SMAAPass(w * pr, h * pr));
  POST.composer = c; return c;
}
const _s = new THREE.Vector3();
// actualizar uniforms dependientes del frame
export function updPost(camera, sunDir, dayK, speedBlur, t, flash) {
  if (POST.grade) { const u = POST.grade.uniforms; u.uTime.value = t; u.uBlur.value = speedBlur; u.uFlash.value = flash; }
  if (POST.god) { _s.copy(sunDir).multiplyScalar(1000).add(camera.position).project(camera); const vis = _s.z < 1 && sunDir.dot(camera.getWorldDirection(new THREE.Vector3())) > 0;
    const edge = Math.min(1, Math.max(0, 1.4 - Math.max(Math.abs(_s.x), Math.abs(_s.y)))); POST.god.uniforms.uSun.value.set(_s.x * 0.5 + 0.5, _s.y * 0.5 + 0.5); POST.god.uniforms.uStr.value = vis ? edge * dayK : 0; }
}
