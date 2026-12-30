// The three lands: ground, lava, water, scenery and light.
import * as T from 'three';
import { TAU, clamp, lerp, smooth, fbm, vnoise, voronoi, hash, rng, mix3 } from './noise.js';
import { merge, shared } from './serpent.js';

export const R_ARENA = 88;               // play area radius
const FIELD = 560, SPAN = 212;           // the map of lava, water and ground types
const LOOK = {
  volcano: { sky: [0x5c3a34, 0x140c10], sun: 0xffb48a, si: 2.5, sp: [-7, 12, 3], fog: [0x1d0c0a, .0125], env: .75, exp: 1.2, rim: 0xff6a30, ra: .16, a: 'volcano_a', b: 'volcano_b', tile: 13, tint: [1.02, 1.02, 1.06], bg: 0x1d0c0a },
  jungle: { sky: [0xc8dcb8, 0x33492c], sun: 0xfff0c8, si: 3.3, sp: [-6, 12, 4], fog: [0x3c573a, .0135], env: .7, exp: 1, rim: 0xe0ffb0, ra: .28, a: 'jungle_a', b: 'jungle_b', tile: 14, tint: [1.05, 1.05, 1], bg: 0x3c573a },
  reef: { sky: [0xa8f0ff, 0x1a6a90], sun: 0xf0ffff, si: 3, sp: [-4, 13, 3], fog: [0x0c5678, .015], env: .6, exp: 1, rim: 0x90f4ff, ra: .4, a: 'reef_a', b: 'reef_b', tile: 14, tint: [.17, .38, .52], bg: 0x0c5678 },
};
const TX = new T.TextureLoader(), texCache = {};
const loadTex = (f, srgb) => texCache[f] || (texCache[f] = new Promise((ok, no) => TX.load('tex/' + f, t => { t.wrapS = t.wrapT = T.RepeatWrapping; if (srgb) t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; ok(t); }, undefined, () => { delete texCache[f]; no(new Error('Could not load ' + f)); })));

const col = h => { const c = new T.Color(h); return [c.r, c.g, c.b]; };
const paintBy = (g, f) => { const P = g.attributes.position, a = new Float32Array(P.count * 3); for (let i = 0; i < P.count; i++) a.set(f(P.getX(i), P.getY(i), P.getZ(i), i), i * 3); g.setAttribute('color', new T.BufferAttribute(a, 3)); return g; };
const paint = (g, h) => { const c = col(h); return paintBy(g, () => c); };
const place = (g, x, y, z, s = 1, ry = 0, rx = 0, rz = 0) => { g.applyMatrix4(new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)), Array.isArray(s) ? new T.Vector3(...s) : new T.Vector3(s, s, s))); return g; };

/* ---------- scenery shapes ---------- */
function rockG(seed, detail, c1, c2, moss, k = .5) {
  const g = new T.IcosahedronGeometry(1, detail), P = g.attributes.position, v = new T.Vector3(), C = [], a = col(c1), b = col(c2), m = moss && col(moss);
  for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i); const e = voronoi(v.x * 1.25 + seed + v.y, v.z * 1.25 + v.y * 1.4 + seed)[0], n = fbm(v.x * 2.6 + seed + v.y * 2, v.z * 2.6 + v.y * 3, 4), r = .66 + e * k * .6 + n * .42; const u = v.y; v.multiplyScalar(r); v.y = v.y * .82 + .12; P.setXYZ(i, v.x, v.y, v.z); let c = mix3(a, b, clamp(n * 1.5 - .25 + e * .3)); if (m) c = mix3(c, m, smooth(.35, .75, u * .8 + n * .5 - .08)); C.push(...c); }
  g.setAttribute('color', new T.Float32BufferAttribute(C, 3)); g.computeVertexNormals(); return g;
}
function basaltG(seed, n = 9) {
  const r = rng(seed * 97 + 5), L = [], pts = [];
  for (let i = 0; i < n; i++) { const a = i * 2.4, d = i ? .62 * Math.sqrt(i) : 0; pts.push([Math.cos(a) * d, Math.sin(a) * d, d]); }
  for (const [x, z, d] of pts) { const h = lerp(2.9, .7, d / 2) * (.75 + r() * .5), w = .47 + r() * .07, g = new T.CylinderGeometry(w, w * 1.03, h, 6, 1).toNonIndexed(); g.computeVertexNormals(); const t = .7 + r() * .5; paintBy(g, (X, Y) => { const top = Y > h / 2 - .01, k = clamp((Y + h / 2) / h); return mix3(mix3(col(0x1a1416), col(0x5a5054), k * k * t), col(0x8a7e7c), top ? .35 : 0); }); L.push(place(g, x, h / 2 - .1, z, 1, r() * .3, (r() - .5) * .12, (r() - .5) * .12)); }
  return merge(L);
}
function stumpG(seed, lo) {
  const r = rng(seed * 31 + 9), g = new T.CylinderGeometry(1, 1, 1, lo ? 20 : 40, lo ? 7 : 16, true), P = g.attributes.position, C = [], h = 2.3 + r() * 1.2;
  for (let i = 0; i < P.count; i++) { const a = Math.atan2(P.getZ(i), P.getX(i)), t = P.getY(i) + .5, root = Math.pow(1 - t, 4) * (1 + .9 * Math.pow(Math.max(0, Math.cos(a * 5 + seed)), 2)), bark = Math.abs(Math.sin(a * 13 + fbm(t * 6, a * 3 + 9) * 5)) * .07, R = .95 + root * 1.15 + bark, y = t * h * (1 + (t > .95 ? (vnoise(a * 4 + 9, seed) - .5) * .35 : 0)); P.setXYZ(i, Math.cos(a) * R, y, Math.sin(a) * R); C.push(...mix3(mix3(col(0x2a1a10), col(0x6a4a2e), bark * 11 * (.5 + t * .5)), col(0x4f7a24), smooth(.5, .75, fbm(a * 2 + seed, t * 4)) * .85)); }
  g.setAttribute('color', new T.Float32BufferAttribute(C, 3)); g.computeVertexNormals();
  const top = new T.CircleGeometry(.98, 32).rotateX(-Math.PI / 2); paintBy(top, () => col(0xb08a54)); const L = [g, place(top, 0, h * .97, 0)];
  for (let i = 1; i < (lo ? 1 : 5); i++) { const ring = new T.RingGeometry(i * .2 - .03, i * .2, 28).rotateX(-Math.PI / 2); L.push(place(paint(ring, 0x7a5228), 0, h * .97 + .01, 0)); }
  for (let i = 0; i < 4; i++) { const a = r() * TAU, s = .22 + r() * .2, m = new T.SphereGeometry(1, 14, 8, 0, TAU, 0, 1.6); paintBy(m, (x, y, z) => mix3(col(0xd8622a), col(0xffd890), smooth(.55, .75, vnoise(x * 5 + 9, z * 5 + i * 7)))); L.push(place(m, Math.cos(a) * 1.35, .6 + r() * 1.1, Math.sin(a) * 1.35, [s, s * .6, s])); }
  return merge(L);
}
function plantG(n, wd, len, c1, c2, droop = 1, seg = 7) { // broad leaves or grass around a centre
  const L = []; for (let b = 0; b < n; b++) { const g = new T.PlaneGeometry(1, 1, 2, seg), P = g.attributes.position, a = b / n * TAU + hash(b, 7) * .7, l = len * (.7 + hash(b, 3) * .5), cu = (.45 + hash(b, 5) * .5) * droop, C = [], A = col(c1), B = col(c2); for (let q = 0; q < P.count; q++) { const X = P.getX(q), t = P.getY(q) + .5, w = wd * Math.sin(Math.PI * Math.pow(t, .72) * .96 + .06), r = t * l * .85, y = (t * 1.15 - t * t * cu) * l, sx = X * w; P.setXYZ(q, Math.cos(a) * r - Math.sin(a) * sx, y + Math.abs(X) * w * .3, Math.sin(a) * r + Math.cos(a) * sx); C.push(...mix3(A, B, clamp(t * .8 + (Math.abs(X) < .1 ? .35 : 0)))); } g.setAttribute('color', new T.Float32BufferAttribute(C, 3)); g.computeVertexNormals(); L.push(g); } return merge(L);
}
function branchCoralG(seed, c1, c2) {
  const r = rng(seed * 53 + 3), L = [], up = new T.Vector3(0, 1, 0); const br = (p, d, l, w, n, k) => { const e = p.clone().addScaledVector(d, l), g = new T.CylinderGeometry(w * .72, w, l * 1.06, 5, 1, true); g.applyQuaternion(new T.Quaternion().setFromUnitVectors(up, d)); g.translate((p.x + e.x) / 2, (p.y + e.y) / 2, (p.z + e.z) / 2); L.push(paint(g, new T.Color(c1).lerp(new T.Color(c2), k).getHex())); if (!n) { L.push(paint(new T.OctahedronGeometry(w * .95).translate(e.x, e.y, e.z), c2)); return; } for (let i = 0; i < 3; i++) br(e, d.clone().add(new T.Vector3(r() - .5, r() * .5, r() - .5).multiplyScalar(1.7)).normalize(), l * .74, w * .74, n - 1, k + .35); };
  for (let i = 0; i < 3; i++) br(new T.Vector3(0, -.05, 0), new T.Vector3((r() - .5) * 1.4, 1, (r() - .5) * 1.4).normalize(), .5, .12, 2, 0); return merge(L);
}
function brainG(seed, c1, c2) { const g = new T.SphereGeometry(1, 56, 22, 0, TAU, 0, 1.75), P = g.attributes.position, C = [], A = col(c1), B = col(c2); for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), w = fbm(x * 2 + seed, z * 2 + y * 2, 3) * 7, k = Math.pow(Math.abs(Math.sin((x * 3 + y * 2 + z * 2.4 + w) * 2.1)), .7), s = 1 + k * .055 + fbm(x + seed, z, 2) * .18; P.setXYZ(i, x * s, y * s * .8, z * s); C.push(...mix3(A, B, k)); } g.setAttribute('color', new T.Float32BufferAttribute(C, 3)); g.computeVertexNormals(); return g; }
function fanG(c1, c2) { const L = [], s = 13; for (let i = 0; i < s; i++) { const a = lerp(-1.05, 1.05, i / (s - 1)), l = 1.6 * (1 - .25 * a * a); const cv = new T.CatmullRomCurve3([[0, 0, 0], [Math.sin(a) * l * .45, Math.cos(a) * l * .5, .08], [Math.sin(a) * l, Math.cos(a) * l, .22]].map(q => new T.Vector3(...q))); L.push(paint(new T.TubeGeometry(cv, 5, .045, 3), i % 2 ? c1 : c2)); } for (let k = 1; k < 6; k++) { const r = k * .27, cv = new T.CatmullRomCurve3([-1, -.5, 0, .5, 1].map(a => new T.Vector3(Math.sin(a) * r, Math.cos(a) * r, .05 + k * .03))); L.push(paint(new T.TubeGeometry(cv, 8, .025, 3), c1)); } return merge(L); }
function tubesG(c1, c2) { const L = []; for (let i = 0; i < 6; i++) { const a = i * 2.4, d = i ? .3 : 0, h = .7 + hash(i, 4) * .9, g = new T.CylinderGeometry(.2, .15, h, 12, 1, true); paintBy(g, (x, y) => mix3(col(c1), col(c2), clamp(y / h + .5))); L.push(place(g, Math.cos(a) * d, h / 2, Math.sin(a) * d, 1, 0, Math.sin(a) * .2, -Math.cos(a) * .2)); L.push(place(paint(new T.CircleGeometry(.17, 10).rotateX(-Math.PI / 2), 0x14060e), Math.cos(a) * (d + h * .19), h * .93, Math.sin(a) * (d + h * .19))); } return merge(L); }
function starG(c) { const sh = new T.Shape(); for (let i = 0; i < 10; i++) { const a = i / 10 * TAU, r = i % 2 ? .19 : .5; i ? sh.lineTo(Math.cos(a) * r, Math.sin(a) * r) : sh.moveTo(r, 0); } const g = new T.ExtrudeGeometry(sh, { depth: .04, bevelEnabled: true, bevelSize: .06, bevelThickness: .06, bevelSegments: 2 }); g.rotateX(-Math.PI / 2); return paint(g, c); }
function flowerG(c, c2) { const L = []; for (let i = 0; i < 6; i++) { const g = new T.SphereGeometry(.2, 8, 6); g.scale(1, .22, .6); g.translate(.2, .5, 0); g.rotateY(i / 6 * TAU); L.push(paint(g, c)); } L.push(paint(new T.SphereGeometry(.12, 8, 6).translate(0, .54, 0), c2)); L.push(paint(new T.CylinderGeometry(.02, .03, .5, 5).translate(0, .25, 0), 0x3a6a20)); return merge(L); }
function shroomG() { const L = []; for (const [x, z, s] of [[0, 0, 1], [.35, .15, .6], [-.2, .32, .5]]) { L.push(place(paint(new T.CylinderGeometry(.07, .1, .5, 8).translate(0, .25, 0), 0xf0e4c8), x, 0, z, s)); const m = new T.SphereGeometry(.32, 16, 8, 0, TAU, 0, 1.6); m.scale(1, .75, 1); paintBy(m, (a, b, c) => voronoi(a * 5 + 3, c * 5 + 9)[2] < .3 ? col(0xfff4e0) : col(0xc83028)); L.push(place(m, x, .46 * s, z, s)); } return merge(L); }
function charG() { const L = [], r = rng(77); const br = (p, d, l, w, n) => { const e = p.clone().addScaledVector(d, l), g = new T.CylinderGeometry(w * .65, w, l * 1.04, 6); g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d)); g.translate((p.x + e.x) / 2, (p.y + e.y) / 2, (p.z + e.z) / 2); L.push(paint(g, 0x1c1614)); if (n) for (let i = 0; i < 2 + (n > 1); i++) br(e, d.clone().add(new T.Vector3(r() - .5, r() * .3, r() - .5).multiplyScalar(1.5)).normalize(), l * .68, w * .6, n - 1); }; br(new T.Vector3(), new T.Vector3(.12, 1, .05).normalize(), 1.1, .17, 3); return merge(L); }

/* ---------- shaders ---------- */
const NOISE_U = { uNoise: { value: null }, uFocus: { value: new T.Vector3() }, uReef: { value: 0 } };
function propMaterial(o = {}) {
  const m = new T.MeshStandardMaterial({ vertexColors: true, roughness: o.rough ?? .85, side: o.double ? T.DoubleSide : T.FrontSide, metalness: 0 });
  const add = (mat, shadow) => { mat.customProgramCacheKey = () => 'prop' + (o.sway ? 'w' : '') + (shadow ? 's' : ''); mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, shared, NOISE_U, { uSway: { value: o.sway || 0 } });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime, uSway; uniform vec3 uFocus; varying vec3 vWp; varying vec3 vWn;')
      .replace('#include <project_vertex>', `vec4 wp = vec4(transformed, 1.);
#ifdef USE_INSTANCING
 wp = instanceMatrix * wp;
#endif
 wp = modelMatrix * wp;
 ${o.sway ? `{ float h = max(wp.y, 0.); vec2 d = wp.xz - uFocus.xz; float l = length(d); wp.xz += uSway * h * vec2(sin(uTime * 1.3 + wp.x * .35 + wp.z * .2), cos(uTime * 1.05 + wp.z * .4)) * .16; wp.xz += d / max(l, .1) * smoothstep(uFocus.y * 2.2, uFocus.y * .5, l) * min(h, 1.) * .9; wp.y *= 1. - .5 * smoothstep(uFocus.y * 1.7, uFocus.y * .5, l); }` : ''}
 vWp = wp.xyz; vec4 mvPosition = viewMatrix * wp; gl_Position = projectionMatrix * mvPosition;`)
      .replace('#include <worldpos_vertex>', '#if defined( USE_SHADOWMAP ) || defined ( USE_ENVMAP )\n vec4 worldPosition = wp;\n#endif');
    if (!shadow) sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uNoise, uCaus; uniform float uCausAmt, uTime; varying vec3 vWp;')
      .replace('#include <color_fragment>', '#include <color_fragment>\n { vec3 q = texture2D(uNoise, vWp.xz * .31 + vWp.y * vec2(.17, .23)).rgb; diffuseColor.rgb *= (.62 + q.b * .8) * mix(.4, 1., smoothstep(-.05, .75, vWp.y)); }')
      .replace('#include <emissivemap_fragment>', `if (uCausAmt > 0.) { vec2 w = vWp.xz * .085; float ca = min(texture2D(uCaus, w + vec2(uTime * .012, uTime * .009)).b, texture2D(uCaus, w * 1.21 - vec2(uTime * .011, -uTime * .008)).b); totalEmissiveRadiance += diffuseColor.rgb * ca * ca * uCausAmt * 3.2 * clamp(normal.y * .5 + .6, 0., 1.); }`);
  }; };
  add(m); if (o.sway) { m.userData.depth = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, side: T.DoubleSide }); }
  return m;
}
const GROUND_F = /* glsl */`
uniform sampler2D uA, uAn, uB, uBn, uField, uLava, uCaus, uNoise; uniform float uTile, uLevel, uTime, uCausAmt, uWhirl, uRing, uKind, uGlowL; uniform vec3 uTintA, uRingCol; varying vec3 vWp;
vec3 gN; float gR; vec3 gE;
vec3 lavaCol(float h){ return mix(mix(vec3(.035, .008, .004), vec3(.75, .06, .004), smoothstep(.18, .5, h)), mix(vec3(1.15, .2, .012), vec3(1.9, .8, .1), smoothstep(.72, 1., h)), smoothstep(.45, .78, h)); }
`;
const GROUND_MAP = /* glsl */`
{ vec2 w = vWp.xz; float rr = length(w); vec2 sw = w; float inW = 0.;
  if (uWhirl > .1) { inW = smoothstep(uWhirl, uWhirl * .25, rr); float a = inW * inW * 5. + uTime * inW * 1.4; float cs = cos(a), sn = sin(a); sw = mat2(cs, sn, -sn, cs) * w; }
  vec2 ua = sw / uTile, ub = mat2(.8, .6, -.6, .8) * sw / (uTile * .92); vec4 F = texture2D(uField, w / ${SPAN}. + .5); vec3 no = texture2D(uNoise, w * .021).rgb, n2 = texture2D(uNoise, w * .11).rgb;
  vec3 An = texture2D(uAn, ua).rgb, Bn = texture2D(uBn, ub).rgb; float bl = smoothstep(.36, .64, F.r + (Bn.b - An.b) * .4 + (n2.r - .5) * .25);
  vec3 c = mix(texture2D(uA, ua).rgb, texture2D(uB, ub).rgb, bl); vec2 nn = mix(An.rg, Bn.rg, bl) * 2. - 1.; c *= uTintA * (.62 + no.r * .8) * mix(.35, 1., F.b);
  gR = .92; gE = vec3(0.); float f = F.g + (n2.g - .5) * .05, d = uLevel - f;
  if (uKind < .5) { // lava
    float ins = smoothstep(0., .012, d); vec2 q = w * .075; vec2 fl = (texture2D(uLava, q * .35 + uTime * .004).gb - .5) * .22; float h1 = texture2D(uLava, q + fl + vec2(uTime * .012, -uTime * .008)).r, h2 = texture2D(uLava, q * 1.7 - fl - vec2(uTime * .009, uTime * .011)).r;
    float h = clamp(h1 * .72 + h2 * .38 - .06 + smoothstep(.06, .0, d) * .3 * ins + .05 * sin(uTime * 2. + w.x * .3), 0., 1.); c = mix(c * mix(.45, 1., smoothstep(-.03, -.0, -d - .03 + .03)), vec3(.03, .015, .012), ins); nn = mix(nn, (vec2(h1, h2) - .5) * .8, ins); gR = mix(gR, .6, ins);
    float gl = exp(-max(-d, 0.) * 20.) * (1. - ins), cr = smoothstep(.34, .08, mix(An.b, 1., bl)); gE = lavaCol(h) * ins * 1.25 + vec3(1., .2, .03) * gl * (c * 5. + .05) * uGlowL + vec3(1., .22, .03) * cr * (.35 + .4 * no.g) * (1. - ins) * (.6 + gl * 2.);
  } else if (uKind < 1.5) { // river
    float ins = smoothstep(-.004, .01, d), dep = smoothstep(0., .2, d), wet = smoothstep(-.07, .0, d); c *= mix(1., .55, wet); gR = mix(gR, .35, wet * .8);
    vec2 q = w * .1; vec2 r1 = texture2D(uCaus, q + vec2(uTime * .02, uTime * .05)).rg * 2. - 1., r2 = texture2D(uCaus, q * 1.9 + vec2(-uTime * .03, uTime * .07)).rg * 2. - 1.; vec2 rn = (r1 + r2) * .5; vec3 deep = vec3(.03, .085, .06); c = mix(c, mix(c * vec3(.5, .62, .45), deep, dep * .92), ins); nn = mix(nn, rn * .55, ins); gR = mix(gR, .06, ins);
    float foam = smoothstep(.028, .0, abs(d - .012 - .012 * sin(uTime * 1.6 + n2.r * 14.))) * smoothstep(.4, .7, n2.b + .2) * ins; foam += smoothstep(.68, .8, texture2D(uNoise, q * .8 + vec2(uTime * .01, uTime * .09)).g) * ins * dep * .25; c = mix(c, vec3(.72, .78, .66), clamp(foam, 0., 1.) * .7);
  } else { // reef
    vec2 k = w * .085; float ca = min(texture2D(uCaus, k + vec2(uTime * .012, uTime * .009)).b, texture2D(uCaus, k * 1.21 - vec2(uTime * .011, -uTime * .008)).b); gE = c * ca * ca * uCausAmt * 3.2 * (1. - inW * .7);
    if (inW > 0.) { float an = atan(w.y, w.x), sp = sin(an * 3. + log(rr + .4) * 6. + uTime * 4.2), arm = smoothstep(.55, 1., sp) * smoothstep(.3, .75, n2.g + .25); c = mix(c, vec3(.004, .05, .1), inW * .86); c = mix(c, vec3(.0, .012, .03), smoothstep(3.2, 1.2, rr) * inW); float ff = arm * smoothstep(0., .35, inW) * smoothstep(1.4, 4., rr); c = mix(c, vec3(.75, .95, 1.), ff * .7); gE += vec3(.1, .5, .6) * ff * .5; gR = mix(gR, .25, inW); }
  }
  float edge = smoothstep(${R_ARENA - 1}., ${R_ARENA + 6}., rr); c *= 1. - edge * .55;
  if (uRing > 0.) { float b = abs(rr - uRing) + (n2.g - .5) * .6; gE += uRingCol * (smoothstep(.55, .0, b) * 2.2 + smoothstep(2.4, .0, b) * .35) * (.8 + .3 * sin(uTime * 5. + atan(w.y, w.x) * 18.)); c *= 1. - smoothstep(uRing, uRing + 5., rr) * .6; }
  diffuseColor.rgb = c; gN = normalize(vec3(nn.x * 1.15, 1., nn.y * 1.15)); }
`;

export class World {
  constructor(renderer, scene, low) { this.r = renderer; this.scene = scene; this.low = low; this.group = null; this.level = 0; this.whirl = 0; this.obstacles = []; this.field = new Uint8Array(FIELD * FIELD * 4); this.pm = new T.PMREMGenerator(renderer);
    this.sun = new T.DirectionalLight(0xffffff, 3); this.sun.castShadow = true; const s = this.sun.shadow; s.mapSize.set(low ? 1024 : 2048, low ? 1024 : 2048); s.camera.near = 1; s.camera.far = 90; s.bias = -.0006; s.normalBias = .04; s.radius = 2.5; scene.add(this.sun, this.sun.target);
    this.fill = new T.HemisphereLight(0xffffff, 0x404040, .5); scene.add(this.fill); }

  // Height-map style value: lava or water covers a spot when the flood level is above it.
  fieldAt(x, z) { const u = clamp((x / SPAN + .5) * FIELD - .5, 0, FIELD - 1.01), v = clamp((z / SPAN + .5) * FIELD - .5, 0, FIELD - 1.01), i = u | 0, j = v | 0, a = u - i, b = v - j, F = this.field, o = (j * FIELD + i) * 4 + 1, w = FIELD * 4; return lerp(lerp(F[o], F[o + 4], a), lerp(F[o + w], F[o + w + 4], a), b) / 255; }
  depthAt(x, z) { return this.def.id === 'reef' ? 0 : this.level - this.fieldAt(x, z); }
  flowAt(x, z) { const p = this.river(x + .0), q = this.river(x + 1); const l = Math.hypot(1, q - p); return [1 / l, (q - p) / l]; }
  river(x) { return Math.sin(x * .047 + 1.2) * 27 + Math.sin(x * .13) * 4.5; }

  async load(def, progress = () => {}) {
    const L = LOOK[def.id]; this.def = def; this.look = L; let n = 0; const files = [[L.a + '_c.jpg', 1], [L.a + '_n.jpg'], [L.b + '_c.jpg', 1], [L.b + '_n.jpg'], ['lava.jpg'], ['water.jpg'], ['noise.png']];
    const [A, An, B, Bn, Lv, Wt, No] = await Promise.all(files.map(([f, s]) => loadTex(f, s).then(t => { progress(++n / files.length); return t; })));
    if (this.group) { this.scene.remove(this.group); this.group.traverse(o => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } if (o.isInstancedMesh) o.dispose(); }); }
    const G = this.group = new T.Group(); this.scene.add(G); shared.uCaus.value = Wt; NOISE_U.uNoise.value = No;
    this.kind = def.id === 'volcano' ? 0 : def.id === 'jungle' ? 1 : 2; shared.uCausAmt.value = this.kind === 2 ? .6 : 0; shared.uRimCol.value.set(L.rim); shared.uRim.value = L.ra;
    this.baseLevel = this.level = [.075, .13, 0][this.kind]; this.floodLevel = [.235, .36, 0][this.kind]; this.whirl = 0;
    this.makeObstacles(def); this.makeField(def);
    const ft = this.fieldTex = new T.DataTexture(this.field, FIELD, FIELD, T.RGBAFormat); ft.minFilter = ft.magFilter = T.LinearFilter; ft.needsUpdate = true;
    const U = this.gu = { ...shared, uNoise: NOISE_U.uNoise, uA: { value: A }, uAn: { value: An }, uB: { value: B }, uBn: { value: Bn }, uLava: { value: Lv }, uField: { value: ft }, uTile: { value: L.tile }, uLevel: { value: this.level }, uWhirl: { value: 0 }, uRing: { value: 0 }, uRingCol: { value: new T.Color(def.accent) }, uKind: { value: this.kind }, uGlowL: { value: 1 }, uTintA: { value: new T.Vector3(...L.tint) } };
    const gm = new T.MeshStandardMaterial(); gm.customProgramCacheKey = () => 'ground'; gm.onBeforeCompile = sh => { Object.assign(sh.uniforms, U);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWp = (modelMatrix * vec4(position, 1.)).xyz;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + GROUND_F).replace('#include <map_fragment>', GROUND_MAP).replace('#include <roughnessmap_fragment>', 'float roughnessFactor = gR;').replace('#include <normal_fragment_maps>', 'normal = normalize((viewMatrix * vec4(gN, 0.)).xyz);').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance = gE;'); };
    const pg = new T.PlaneGeometry(420, 420, 1, 1).rotateX(-Math.PI / 2), pm = new T.Mesh(pg, gm); pm.receiveShadow = true; G.add(pm);
    this.makeProps(def, G); this.light(L); this.setRing(0); this.update(0, 0, { x: 0, z: 0, r: 1 }); return this;
  }
  light(L) {
    const sc = this.scene; sc.fog = new T.FogExp2(L.fog[0], L.fog[1]); sc.background = new T.Color(L.bg); this.r.toneMappingExposure = L.exp;
    const es = new T.Scene(), eg = new T.SphereGeometry(20, 24, 16), a = new T.Color(L.sky[0]), b = new T.Color(L.sky[1]), C = []; for (let i = 0; i < eg.attributes.position.count; i++) { const c = b.clone().lerp(a, smooth(-.3, .9, eg.attributes.position.getY(i) / 20)); C.push(c.r, c.g, c.b); } eg.setAttribute('color', new T.Float32BufferAttribute(C, 3));
    es.add(new T.Mesh(eg, new T.MeshBasicMaterial({ vertexColors: true, side: T.BackSide }))); const s = new T.Mesh(new T.SphereGeometry(2.6), new T.MeshBasicMaterial({ color: new T.Color(L.sun).multiplyScalar(14) })); s.position.set(...L.sp).normalize().multiplyScalar(15); es.add(s);
    if (this.env) this.env.dispose(); this.env = this.pm.fromScene(es, .04); sc.environment = this.env.texture; sc.environmentIntensity = L.env; this.sun.color.set(L.sun); this.sun.intensity = L.si; this.fill.color.set(L.sky[0]); this.fill.groundColor.set(L.sky[1]); this.fill.intensity = .55;
  }
  makeObstacles(def) {
    const r = rng(def.seed * 7919), O = this.obstacles = []; let tries = 0; const want = 46;
    while (O.length < want && tries++ < 4000) { const a = r() * TAU, d = 23.5 + Math.sqrt(r()) * (R_ARENA - 28), x = Math.cos(a) * d, z = Math.sin(a) * d, s = .8 + r() * .75, rad = 1.55 * s; if (O.some(o => Math.hypot(o.x - x, o.z - z) < 9.5)) continue; if (this.kind === 1 && Math.abs(z - this.river(x)) < 8) continue; O.push({ x, z, r: rad, s, k: O.length }); }
  }
  makeField(def) {
    const F = this.field, k = this.kind, sd = def.seed;
    for (let j = 0; j < FIELD; j++) for (let i = 0; i < FIELD; i++) {
      const x = ((i + .5) / FIELD - .5) * SPAN, z = ((j + .5) / FIELD - .5) * SPAN, o = (j * FIELD + i) * 4, rr = Math.hypot(x, z); let f = 1, b, ao = 1; if (rr > R_ARENA + 16) { F[o] = 200; F[o + 1] = k === 0 ? 40 : 255; F[o + 2] = F[o + 3] = 255; continue; }
      if (k === 0) { const wx = fbm(x * .05 + sd, z * .05, 3) * 1.6, wz = fbm(x * .05 + 9, z * .05 + sd, 3) * 1.6, e = voronoi(x * .055 + wx, z * .055 + wz)[0]; f = clamp(e * .95 + smooth(9, 3, rr) * .4 + smooth(R_ARENA - 1, R_ARENA + 4, rr) * -.3 + (fbm(x * .3, z * .3, 3) - .5) * .06); b = fbm(x * .07 + sd * 3, z * .07 + 4, 4); }
      else if (k === 1) { const c = Math.abs(z - this.river(x)) / 26; f = clamp(c + (fbm(x * .16, z * .16 + sd, 4) - .5) * .14 + .02); const pond = Math.min(...[[-20, 40, 6], [24, -34, 6], [-62, -30, 6], [58, 44, 7], [-40, 64, 5.5], [10, 70, 6], [-14, -66, 7], [66, -30, 5.5]].map(([a, q, w]) => Math.hypot(x - a, z - q) / (w * 5.2))); f = Math.min(f, clamp(pond + (fbm(x * .2, z * .2, 3) - .5) * .1)); b = clamp(fbm(x * .075 + sd, z * .075, 4) * 1.15 - .1 + smooth(.3, .12, f) * .5); }
      else { b = clamp(fbm(x * .06 + sd, z * .06, 4) * 1.9 - .9 + smooth(R_ARENA - 8, R_ARENA + 2, rr) * .4); }
      for (const q of this.obstacles) { const d = Math.hypot(x - q.x, z - q.z) - q.r; if (d < 3.2) { ao = Math.min(ao, lerp(.25, 1, smooth(-.4, 2.2, d))); if (k === 0) f = Math.max(f, lerp(.5, 0, smooth(0, 3.2, d))); b = lerp(b, 1, smooth(3, 0, d) * .7); } }
      F[o] = clamp(b) * 255; F[o + 1] = f * 255; F[o + 2] = ao * 255; F[o + 3] = 255;
    }
  }
  scatter(G, geo, mat, list, shadow) { // instances, split into quarters of the map so off-screen ones are skipped
    const m = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), n = list.length > 80 ? 8 : list.length > 24 ? 4 : 2, Q = [...Array(n * n)].map(() => []), cell = v => clamp(Math.floor((v / (R_ARENA + 10) * .5 + .5) * n), 0, n - 1); for (const p of list) Q[cell(p.x) + n * cell(p.z)].push(p); geo.computeBoundingSphere();
    for (const L of Q) { if (!L.length) continue; const im = new T.InstancedMesh(geo, mat, L.length), c = new T.Color(); L.forEach((p, i) => { q.setFromEuler(e.set(p.tx || 0, p.a || 0, p.tz || 0)); m.compose(new T.Vector3(p.x, p.y || 0, p.z), q, new T.Vector3(p.s, p.s * (p.h || 1), p.s)); im.setMatrixAt(i, m); const v = p.v || 1; im.setColorAt(i, c.setRGB(v, v, v)); }); im.computeBoundingSphere(); im.boundingSphere.radius += 2; im.castShadow = !!shadow; im.receiveShadow = true; G.add(im); }
  }
  makeProps(def, G) {
    const r = rng(def.seed * 131 + 7), k = this.kind, low = this.low ? .55 : 1, solid = propMaterial({ rough: k === 2 ? .7 : .9 }), leaf = propMaterial({ rough: .5, double: 1, sway: k === 2 ? 1.7 : .6 }), O = this.obstacles;
    const free = (x, z, m = 1) => O.every(o => Math.hypot(o.x - x, o.z - z) > o.r + m);
    const spots = (n, f = {}) => { const L = []; let t = 0; n = Math.round(n * 3.6 * (f.keep ? 1 : low)); while (L.length < n && t++ < n * 12) { const a = r() * TAU, d = Math.sqrt(r()) * (R_ARENA + (f.out ?? 6)), x = Math.cos(a) * d, z = Math.sin(a) * d; if (!free(x, z, f.gap ?? .3) || (f.min && d < f.min)) continue; const q = this.fieldAt(x, z); if (k < 2 && q < (f.dry ?? this.floodLevel * .55)) continue; if (f.clump && fbm(x * .13 + f.clump, z * .13, 3) < .52) continue; L.push({ x, z, a: r() * TAU, s: (f.s || 1) * (.65 + r() * .75), v: .75 + r() * .45, tx: (r() - .5) * (f.tilt || 0), tz: (r() - .5) * (f.tilt || 0) }); } return L; };
    const near = (n, f) => { const L = []; for (const o of O) for (let i = 0; i < n; i++) { const a = r() * TAU, d = o.r * (f.d || 1.05) + r() * (f.w ?? .9); L.push({ x: o.x + Math.cos(a) * d, z: o.z + Math.sin(a) * d, a: r() * TAU, s: f.s * (.6 + r() * .7), v: .75 + r() * .45, y: f.y || 0 }); } return L; };
    const rim = (n, s, off = 3, jit = 5) => [...Array(n *= 2)].map((_, i) => { const a = (i + r() * .6) / n * TAU, d = R_ARENA + off + r() * jit; return { x: Math.cos(a) * d, z: Math.sin(a) * d, a: r() * TAU, s: s * (.75 + r() * .6), v: .7 + r() * .4, h: .8 + r() * .7 }; });
    const ob = (i, n, m = 1) => O.filter(o => o.k % n === i).map(o => ({ x: o.x, z: o.z, a: r() * TAU, s: o.r * m, v: .9 + r() * .3 }));
    if (k === 0) {
      this.scatter(G, basaltG(1, 10), solid, ob(0, 3, .72), 1); this.scatter(G, basaltG(2, 9), solid, ob(1, 3, .74), 1); this.scatter(G, rockG(3, 9, 0x2a2022, 0x6a5a58), solid, ob(2, 3, 1.2), 1);
      this.scatter(G, basaltG(4, 14), solid, rim(38, 1.55, 3.5), 1); this.scatter(G, rockG(6, 5, 0x1e1618, 0x5a4a48), solid, rim(30, 3.4, 6, 8)); this.scatter(G, rockG(8, 3, 0x2a2224, 0x7a6a66), solid, [...spots(220, { s: .2 }), ...near(5, { s: .34 })], 1); this.scatter(G, charG(), solid, spots(26, { s: 1.15, gap: 1.6, min: 21, tilt: .3 }), 1);
    } else if (k === 1) {
      this.scatter(G, stumpG(2), solid, ob(0, 2, .82), 1); this.scatter(G, rockG(5, 9, 0x3a3c34, 0x7a7c6c, 0x5a8a28), solid, ob(1, 2, 1.22), 1);
      this.scatter(G, stumpG(7, 1), solid, rim(34, 1.9, 4).map(p => ({ ...p, h: 2.4 })), 1); this.scatter(G, plantG(9, .95, 2.4, 0x1c4a14, 0x5a9a30), leaf, [...rim(64, 1.7, .5, 7), ...spots(30, { s: .62, gap: 1.2, clump: 3, min: 14 }), ...near(2, { s: .62, d: 1.15 })], 1);
      this.scatter(G, plantG(11, .3, 1.35, 0x2a5a18, 0x8ab83c, 1.2), leaf, [...spots(110, { s: .7, clump: 9 }), ...near(3, { s: .62 })], 1); this.scatter(G, plantG(7, .07, .62, 0x3a6a1c, 0xa8c84a, .8, 2), leaf, spots(700, { s: .85, clump: 20, dry: .18 }));
      this.scatter(G, flowerG(0xff5a8a, 0xffe060), leaf, spots(60, { s: .8, clump: 9 })); this.scatter(G, flowerG(0xf0f0ff, 0xffb020), leaf, spots(60, { s: .7, clump: 31 })); this.scatter(G, shroomG(), solid, [...spots(40, { s: .8 }), ...near(2, { s: .85 })], 1); this.scatter(G, rockG(9, 3, 0x44463c, 0x82846f, 0x5a8a28), solid, spots(90, { s: .24, dry: .05 }), 1);
    } else {
      const pal = [[0xb83a5a, 0xff9ab0], [0xd86a20, 0xffc070], [0x7a3ab0, 0xd8a0ff], [0xc8a020, 0xfff0a0]];
      this.scatter(G, brainG(3, 0x8a6a28, 0xe8c860), solid, ob(0, 3, 1.05), 1); this.scatter(G, rockG(5, 9, 0x5a5448, 0xa89a80, 0xb05a78), solid, ob(1, 3, 1.22), 1); this.scatter(G, brainG(8, 0x2a6a5a, 0x7ad8a8), solid, ob(2, 3, 1.05), 1);
      this.scatter(G, rockG(6, 5, 0x3a4a50, 0x8a8c80, 0x8a5a7a), solid, rim(36, 3.6, 4.5, 6), 1);
      pal.forEach(([a, b], i) => { const g = branchCoralG(i + 2, a, b); this.scatter(G, g, solid, [...spots(20, { s: .6, gap: 1, clump: i * 7 + 2, min: 7 }), ...near(1, { s: .6, d: 1.1, w: .4 }), ...rim(16, 1.7, 0, 5)], 1); });
      this.scatter(G, fanG(0x9a2a80, 0xf080c8), leaf, [...near(1, { s: .9, d: 1.05, w: .3 }), ...rim(26, 2, 0, 5), ...spots(14, { s: .8, clump: 14, min: 14 })], 1); this.scatter(G, tubesG(0x5a30a0, 0xe8a0ff), solid, [...near(1, { s: .75, d: 1.15 }), ...rim(18, 1.6, 0, 4), ...spots(16, { s: .7, min: 15 })], 1);
      this.scatter(G, plantG(8, .13, 1.6, 0x1a5a3a, 0x7ac860, .55, 6), leaf, [...spots(260, { s: .62, clump: 5 }), ...rim(70, 2.4, 0, 7)]); this.scatter(G, starG(0xff6a40), solid, spots(26, { s: .6 })); this.scatter(G, starG(0xb050d0), solid, spots(18, { s: .5 })); this.scatter(G, rockG(9, 3, 0x7a7060, 0xd8ccb0), solid, spots(100, { s: .2 }), 1);
      this.fish = this.makeFish(G);
    }
    if (k !== 2) this.fish = null;
    this.makeBackdrop(def, G);
  }
  makeBackdrop(def, G) { if (this.kind) return; const g = new T.ConeGeometry(46, 44, 60, 24, true), P = g.attributes.position, C = []; for (let i = 0; i < P.count; i++) { const a = Math.atan2(P.getZ(i), P.getX(i)), y = P.getY(i), t = (y + 22) / 44, n = fbm(a * 4 + 9, t * 5, 5); const cut = Math.min(y, 15 + n * 3), k = 1 + (n - .5) * .5; P.setXYZ(i, P.getX(i) * k + Math.cos(a) * 5, cut, P.getZ(i) * k + Math.sin(a) * 5); const lv = smooth(.045, .0, Math.abs(fbm(a * 2.2, t * 1.4 + 3, 4) - .5)) * smooth(.2, .7, t); C.push(...mix3(mix3(col(0x120a0a), col(0x3a2422), n), [3.2, .7, .08], lv)); } g.setAttribute('color', new T.Float32BufferAttribute(C, 3)); g.computeVertexNormals(); const m = new T.Mesh(g, new T.MeshBasicMaterial({ vertexColors: true, fog: false })); m.scale.setScalar(1.5); m.position.set(-14, 18, -190); G.add(m); }
  makeFish(G) { const n = 54, b = new T.SphereGeometry(.2, 10, 7); b.scale(.42, .75, 1.25); const t = new T.ConeGeometry(.15, .24, 4); t.scale(.3, 1, 1); t.rotateX(Math.PI / 2); t.translate(0, 0, -.32); const g = merge([paintBy(b, (x, y, z) => Math.abs(z - .06) < .055 ? [1, 1, 1] : [1, .62, .1]), paint(t, 0xffb040)]), im = new T.InstancedMesh(g, propMaterial({ rough: .35 }), n); im.frustumCulled = false; const c = new T.Color(), pal = [0xffffff, 0x60c0ff, 0xffe060]; const S = [...Array(n)].map((_, i) => { im.setColorAt(i, c.set(pal[(i / 18) | 0])); return { s: (i / 18) | 0, o: hash(i, 3) * TAU, r: 1 + hash(i, 5) * 1.8, h: 1.6 + hash(i, 9) * 1.4 }; }); im.castShadow = true; G.add(im); im.userData.S = S; return im; }
  setRing(r) { if (this.gu) this.gu.uRing.value = r; }
  update(dt, t, focus) {
    if (!this.gu) return; shared.uTime.value = t; this.gu.uLevel.value = this.level; this.gu.uWhirl.value = this.whirl; NOISE_U.uFocus.value.set(focus.x, focus.r, focus.z);
    if (this.fish) { const m = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), p = new T.Vector3(), s = new T.Vector3(1, 1, 1); this.fish.userData.S.forEach((f, i) => { const w = t * (.16 + f.s * .03) + f.s * 2.1, cx = Math.cos(w) * (17 + f.s * 8), cz = Math.sin(w * 1.3) * (15 + f.s * 8), a = f.o + t * .9; p.set(cx + Math.cos(a) * f.r, f.h + Math.sin(t * 1.4 + f.o) * .3, cz + Math.sin(a) * f.r); const dx = -Math.sin(w) * 2.2 - Math.sin(a) * f.r * .5, dz = Math.cos(w * 1.3) * 2.2 + Math.cos(a) * f.r * .5; q.setFromEuler(e.set(0, Math.atan2(dx, dz) + Math.sin(t * 9 + f.o) * .16, 0)); this.fish.setMatrixAt(i, m.compose(p, q, s)); }); this.fish.instanceMatrix.needsUpdate = true; }
  }
  followSun(x, z, view) { const s = this.sun, c = s.shadow.camera, L = this.look.sp, tx = Math.round(x * 4) / 4, tz = Math.round(z * 4) / 4; s.target.position.set(tx, 0, tz); s.position.set(tx + L[0] * 3, L[1] * 3, tz + L[2] * 3); if (c.right !== view) { c.left = c.bottom = -view; c.right = c.top = view; c.updateProjectionMatrix(); } s.target.updateMatrixWorld(); }
}
