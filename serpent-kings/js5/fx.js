// Glowing orbs, particles and the shapes drawn on the ground (warnings, fire, webs, waves).
import * as T from 'three';
import { TAU, clamp, lerp } from './noise.js';

function quads(max, attrs) {
  const g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  const A = {}; for (const [n, s] of attrs) { const a = new T.InstancedBufferAttribute(new Float32Array(max * s), s); a.setUsage(T.DynamicDrawUsage); g.setAttribute(n, a); A[n] = a; } g.instanceCount = 0; return [g, A];
}
const flush = (g, A, n) => { g.instanceCount = n; for (const k in A) { A[k].clearUpdateRanges(); A[k].addUpdateRange(0, n * A[k].itemSize); A[k].needsUpdate = true; } };
const END = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n';
const mat = (vs, fs, o = {}) => new T.ShaderMaterial({ vertexShader: vs, fragmentShader: fs, uniforms: { uTime: { value: 0 } }, transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, blendEquation: T.AddEquation, side: T.DoubleSide, ...o });

export const ORB = { DOT: 0, BIG: 1, GEM: 2, COIN: 3, FIRE: 4, BUBBLE: 5, CHUNK: 6 };
export class Orbs { // billboards shaded as little glass balls
  constructor(scene, max = 760) {
    this.max = max; [this.g, this.A] = quads(max, [['iP', 4], ['iC', 4]]); this.m = mat(/* glsl */`attribute vec4 iP, iC; varying vec2 vU; varying vec4 vC; void main(){ vU = position.xy; vC = iC; vec4 p = viewMatrix * vec4(iP.xyz, 1.); p.xy += position.xy * iP.w * 1.9; p.z += iP.w * .6; gl_Position = projectionMatrix * p; }`, /* glsl */`
uniform float uTime; varying vec2 vU; varying vec4 vC;
void main(){ vec2 u = vU * 1.9; float t = vC.w, k = fract(t) * 6.2832, ty = floor(t); vec3 c = vC.rgb, o = vec3(0.); float a = 0., r = length(u), hal = pow(max(0., 1. - r / 1.9), 2.6);
 if (ty < 1.5) { float z = sqrt(max(0., 1. - r * r)); vec3 n = vec3(u, z); float d = clamp(dot(n, vec3(-.45, .72, .53)), 0., 1.), in_ = smoothstep(1., .94, r); a = in_; float sp = pow(clamp(dot(n, normalize(vec3(-.4, .65, .75))), 0., 1.), 40.); o = in_ * (c * (.28 + d * .75) + c * pow(1. - z, 2.) * .9 + c * smoothstep(.9, .0, length(u + vec2(.12, .25))) * .55 + sp * .9); o += c * hal * (ty > .5 ? .75 : .38) * (1. - in_) * (.85 + .15 * sin(uTime * 4. + k)); }
 else if (ty < 2.5) { float w = cos(uTime * 2.2 + k), ax = abs(w); vec2 q = vec2(u.x, u.y); float hgt = 1. - smoothstep(.0, .02, abs(q.x) / .72 + (q.y > .18 ? (q.y - .18) / .55 : (.18 - q.y) / 1.12) - 1.); float f = floor((q.x + w * .6) * 3.2) , sh = .45 + .55 * fract(sin(f * 12.9 + step(.18, q.y) * 7.) * 43.7); float gl = smoothstep(.10, .0, abs(q.x + q.y * .5 - fract(uTime * .45 + k) * 5. + 2.)); a = hgt; o = hgt * (c * sh * 1.15 + gl * .9 + .06) + c * hal * .8 * (1. - hgt); }
 else if (ty < 3.5) { float w = cos(uTime * 3.4 + k); vec2 q = vec2(u.x / max(.14, abs(w)), u.y); float l = length(q), in_ = smoothstep(1., .95, l), rim = smoothstep(.74, .8, l); a = in_; o = in_ * mix(vec3(1., .62, .08), vec3(1., .85, .3), rim + smoothstep(.2, .1, abs(q.x + q.y * .3)) * .5) * (.7 + .4 * u.y) + vec3(1., .6, .1) * hal * .4 * (1. - in_); }
 else if (ty < 4.5) { float in_ = smoothstep(1., .5, r + .16 * sin(atan(u.y, u.x) * 5. + uTime * 13. + k)); a = in_ * .9; o = mix(c, vec3(1.6, 1.3, .7), smoothstep(.75, .1, r)) * in_ * 1.5 + c * hal * 1.3; }
 else { float z = sqrt(max(0., 1. - r * r)), in_ = smoothstep(1., .95, r), e = pow(1. - z, 1.7); a = in_ * (.18 + e * .55); o = in_ * (c * e * 1.2 + vec3(1.) * smoothstep(.22, .12, length(u - vec2(-.42, .48))) * .9 + vec3(1.) * smoothstep(.12, .05, length(u - vec2(.4, -.45))) * .5) + c * hal * .35; }
 gl_FragColor = vec4(o, a);${END}}`);
    this.mesh = new T.Mesh(this.g, this.m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 3; scene.add(this.mesh); this.n = 0;
  }
  begin() { this.n = 0; }
  put(x, y, z, s, c, type, k) { if (this.n >= this.max) return; const i = this.n++ * 4, P = this.A.iP.array, C = this.A.iC.array; P[i] = x; P[i + 1] = y; P[i + 2] = z; P[i + 3] = s; C[i] = c.r; C[i + 1] = c.g; C[i + 2] = c.b; C[i + 3] = type + (k % 1) * .99; }
  end(t) { this.m.uniforms.uTime.value = t; flush(this.g, this.A, this.n); }
}

export const P = { GLOW: 0, SPARK: 1, SMOKE: 2, RING: 3, SHARD: 4, BUBBLE: 5, LEAF: 6, RAIN: 7, FLAME: 8 };
export class Particles {
  constructor(scene, max = 700) {
    this.max = max; this.list = []; this.pool = []; [this.g, this.A] = quads(max, [['iP', 4], ['iC', 4], ['iM', 4]]);
    this.m = mat(/* glsl */`attribute vec4 iP, iC, iM; varying vec2 vU; varying vec4 vC; varying vec3 vM; void main(){ vU = position.xy; vC = iC; vM = iM.xyw; float c = cos(iM.z), s = sin(iM.z); vec4 p = viewMatrix * vec4(iP.xyz, 1.); vec2 q = position.xy; if (iM.y > 6.5 && iM.y < 7.5) q.x *= .035; p.xy += mat2(c, s, -s, c) * q * iP.w; gl_Position = projectionMatrix * p; }`, /* glsl */`
varying vec2 vU; varying vec4 vC; varying vec3 vM; void main(){ float r = length(vU), s = vM.y, a;
 if (s < .5) a = pow(max(0., 1. - r), 2.); else if (s < 1.5) { a = max(0., 1. - abs(vU.x) * 9.) * max(0., 1. - abs(vU.y)) + max(0., 1. - abs(vU.y) * 9.) * max(0., 1. - abs(vU.x)); a += pow(max(0., 1. - r * 2.), 2.) * 2.; } else if (s < 2.5) { float n = sin(vU.x * 5. + vM.z * 9.) * sin(vU.y * 6. + vM.z * 5.); a = smoothstep(1., .2, r + n * .22) * .75; } else if (s < 3.5) a = smoothstep(.12, .0, abs(r - .84)); else if (s < 4.5) a = step(abs(vU.x) * 1.5 + abs(vU.y), .9); else if (s < 5.5) a = smoothstep(1., .92, r) * (.12 + pow(r, 4.) * .7 + step(length(vU - vec2(-.35, .4)), .17)); else if (s < 6.5) a = step(abs(vU.x), .5 * (1. - vU.y * vU.y)) * (.75 + .25 * step(.06, abs(vU.x))); else if (s < 7.5) a = (1. - abs(vU.y)) * .8; else { float n = sin(vU.x * 4.3 + vM.z * 17.) * sin(vU.y * 3.7 + vM.z * 11.) + .5 * sin(vU.x * 9. - vM.z * 23.) * sin(vU.y * 8.3 + vM.z * 5.); a = smoothstep(.95, .25, r + n * .3) * (.55 + .45 * smoothstep(.8, .0, r)); }
 a *= vC.a; if (a < .004) discard; gl_FragColor = vec4(vC.rgb * a, a * (1. - vM.x));${END}}`);
    this.mesh = new T.Mesh(this.g, this.m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 5; scene.add(this.mesh); this.c = new T.Color(); this.cache = {};
  }
  color(h) { return this.cache[h] || (this.cache[h] = new T.Color(h)); }
  // o: x,y,z, vx,vy,vz, s(size) s2(end size), life, c(colour), a, add(0..1), t(type), g(gravity), drag, rot, spin
  add(o) { if (this.list.length >= this.max) return; const p = this.pool.pop() || {}; p.x = o.x; p.y = o.y ?? .5; p.z = o.z; p.vx = o.vx || 0; p.vy = o.vy || 0; p.vz = o.vz || 0; p.s = o.s ?? .3; p.s2 = o.s2 ?? 0; p.life = p.max = o.life || .6; p.col = this.color(o.c ?? 0xffffff); p.col2 = o.c2 !== undefined ? this.color(o.c2) : null; p.k = o.k || 1; p.a = o.a ?? 1; p.ad = o.add ?? 1; p.t = o.t || 0; p.gr = o.g || 0; p.dr = o.drag || 0; p.rot = o.rot ?? Math.random() * TAU; p.sp = o.spin || 0; p.seed = Math.random(); this.list.push(p); }
  burst(n, o, sp, up = .5) { for (let i = 0; i < n; i++) { const a = Math.random() * TAU, v = sp * (.35 + Math.random() * .65); this.add({ ...o, vx: Math.cos(a) * v + (o.vx || 0), vz: Math.sin(a) * v + (o.vz || 0), vy: (o.vy || 0) + sp * up * Math.random(), s: (o.s || .3) * (.6 + Math.random() * .8), life: (o.life || .6) * (.6 + Math.random() * .7), rot: o.rot, spin: o.t === P.SHARD || o.t === P.LEAF ? (Math.random() - .5) * 14 : 0 }); } }
  update(dt) {
    const L = this.list, A = this.A; let n = 0; const Q = A.iP.array, C = A.iC.array, M = A.iM.array;
    for (let i = 0; i < L.length;) { const p = L[i]; p.life -= dt; if (p.life <= 0) { this.pool.push(p); L[i] = L[L.length - 1]; L.pop(); continue; }
      const dr = Math.exp(-p.dr * dt); p.vx *= dr; p.vz *= dr; p.vy = p.vy * dr - p.gr * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.y < .05 && p.gr > 0) { p.y = .05; p.vy *= -.35; p.vx *= .7; p.vz *= .7; } p.rot += p.sp * dt;
      const t = 1 - p.life / p.max, o = n * 4; Q[o] = p.x; Q[o + 1] = p.y; Q[o + 2] = p.z; Q[o + 3] = lerp(p.s, p.s2, p.t === P.SMOKE || p.t === P.RING ? 1 - (1 - t) * (1 - t) : t); const e = p.col, f = p.col2, q = f ? Math.min(1, t * 1.7) : 0; C[o] = (f ? lerp(e.r, f.r, q) : e.r) * p.k; C[o + 1] = (f ? lerp(e.g, f.g, q) : e.g) * p.k; C[o + 2] = (f ? lerp(e.b, f.b, q) : e.b) * p.k; C[o + 3] = p.a * Math.min(1, (1 - t) * (p.t === P.SMOKE ? 1.4 : 3)) * Math.min(1, t * 12 + .3); M[o] = p.ad; M[o + 1] = p.t; M[o + 2] = p.rot; M[o + 3] = p.seed; n++; i++; }
    flush(this.g, A, n);
  }
  clear() { this.pool.push(...this.list); this.list.length = 0; }
}

export const D = { CIRCLE: 0, LANE: 1, WAVE: 2, FIRE: 3, WEB: 4, PUDDLE: 5, SPOT: 6, BEAM: 7, BOLT: 8, CRACK: 9, TEETH: 10, SPLAT: 11 };
export class Decals { // immediate mode: put() what should be on the ground this frame
  constructor(scene, max = 170) {
    this.max = max; [this.g, this.A] = quads(max, [['iP', 4], ['iS', 4], ['iC', 4], ['iK', 4]]);
    this.m = mat(/* glsl */`attribute vec4 iP, iS, iC, iK; varying vec2 vU; varying vec4 vC, vK; varying vec2 vS; void main(){ vU = position.xy; vC = iC; vK = iK; vS = iS.xy; float c = cos(iP.w), s = sin(iP.w); vec2 q = position.xy * iS.xy; vec3 w = vec3(iP.x + q.x * c + q.y * s, iP.y, iP.z - q.x * s + q.y * c); gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); }`, /* glsl */`
uniform float uTime; varying vec2 vU, vS; varying vec4 vC, vK;
float h2(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); } float ns(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + 1.), f.x), f.y); }
void main(){ float r = length(vU), an = atan(vU.x, vU.y), t = vK.x, p = vK.y, a = 0., ad = .5; vec3 c = vC.rgb;
 if (t < .5) { float w = .35 / vS.x; a = smoothstep(1., 1. - w * .3, r) * (smoothstep(1. - w, 1. - w * .7, r) * .95 + .16 + .42 * smoothstep(p, p - .04, r)); ad = .35; }
 else if (t < 1.5) { float e = smoothstep(1., .9, abs(vU.x)), y = (vU.y * .5 + .5), ch = smoothstep(.35, .5, abs(fract(y * vS.y * .35 - abs(vU.x) * .5 - uTime * 2.2) - .5) * 1.2); a = e * (smoothstep(.8, .92, abs(vU.x)) * .9 + .16 + ch * .22 + .35 * step(y, p)) * smoothstep(1., .93, y); ad = .35; }
 else if (t < 2.5) { float w = 1.1 / vS.x, b = smoothstep(w, 0., abs(r - (1. - w))); float g1 = abs(mod(an - vK.z + 3.14159, 6.28318) - 3.14159), g2 = abs(mod(an - vK.z + 6.28318, 6.28318) - 3.14159); float gp = smoothstep(vK.w, vK.w + .07, min(g1, g2)); float n = ns(vec2(an * 9., r * 6. - uTime * 5.)); a = b * gp * (.65 + .6 * n); a += smoothstep(w * 3., 0., 1. - w - r) * step(r, 1. - w) * gp * .22; ad = .6; c *= 1.3; }
 else if (t < 3.5) { float n = ns(vU * 3. + vec2(vK.z * 9., -uTime * 2.4)) * .6 + ns(vU * 6. - vec2(0., uTime * 4.)) * .4; float f = smoothstep(.95, .1, r + (n - .5) * .7) * p; a = f; c = mix(vec3(.9, .1, .01), vec3(1.6, 1.0, .25), smoothstep(.35, .9, f * n * 1.8)); ad = .85; }
 else if (t < 4.5) { float sp = abs(sin(an * 5.)), ln = smoothstep(.05 / max(r, .12), 0., sp * .5) , rg = smoothstep(.05, .015, abs(fract(r * 4.6 + .09 * cos(an * 10.)) - .5)); a = max(ln, rg) * smoothstep(1., .93, r + .06 * cos(an * 10.)) * p * .85; ad = .1; }
 else if (t < 5.5) { float n = ns(vU * 3. + vK.z * 7.); float e = r + (n - .5) * .5; a = smoothstep(.95, .82, e) * p * .85; float bb = smoothstep(.62, .7, ns(vU * 7. + vec2(0., uTime * .7) + vK.z)); c = c * (.55 + .6 * bb + smoothstep(.7, .9, e) * .7); ad = .15; }
 else if (t < 6.5) { a = pow(max(0., 1. - r), 1.5) * p; ad = vK.z; }
 else if (t < 7.5) { float x = abs(vU.x), y = vU.y * .5 + .5, n = ns(vec2(vU.x * 3., y * vS.y * .8 - uTime * 16.)); a = smoothstep(1., .55, x + n * .3) * smoothstep(0., .02, y) * p; c = mix(c, vec3(1.3), smoothstep(.55, .0, x) * .85); ad = .55; }
 else if (t < 8.5) { float y = vU.y * .5 + .5, f = floor(uTime * 24. + vK.z * 9.), w = (ns(vec2(y * 7., f)) - .5) * 1.3 * sin(y * 3.14159) + (ns(vec2(y * 20., f + 3.)) - .5) * .5 * sin(y * 3.14159), d = abs(vU.x - w); a = (smoothstep(.12, .02, d) + smoothstep(.55, 0., d) * .35) * p; c = mix(c, vec3(1.5), smoothstep(.1, .02, d)); ad = .9; }
 else if (t > 10.5) { vec2 dr = vec2(cos(an), sin(an)); float n = ns(dr * 2.4 + vK.z * 40. + 9.), n2 = ns(dr * 5.5 + vK.z * 70. + 20.), e = (.36 + .34 * n + .34 * n2 * n2) * (.45 + .55 * p); a = smoothstep(e, e - .035, r); for (int i = 0; i < 6; i++) { float q = float(i) * 1.047 + vK.z * 9., l = (.72 + .24 * h2(vec2(float(i), vK.z))) * p; a = max(a, smoothstep(.0, .025, (.045 + .05 * h2(vec2(vK.z, float(i) + 3.))) - length(vU - vec2(sin(q), cos(q)) * l))); } float hi = smoothstep(.5, .75, ns(vU * 5. + vK.z * 30.)); c *= .8 + .25 * smoothstep(e - .16, e - .02, r) + .3 * hi; ad = 0.; }
 else if (t > 9.5) { float sp = abs(fract(an * 9. / 6.28318) - .5) * 2., e = .7 + .28 * (1. - sp); a = smoothstep(e, e - .05, r) * smoothstep(.6, .66, r); ad = .25; }
 else { float cr = 9.; for (int i = 0; i < 6; i++) { float q = float(i) * 1.047 + vK.z * 6.; float d = abs(mod(an - q + (ns(vec2(r * 5., float(i) * 3. + vK.z * 20.)) - .5) * 1.1 + 3.14159, 6.28318) - 3.14159) * r; cr = min(cr, d); } a = smoothstep(.075 * (1. - r) + .012, .0, cr) * step(r, p) * vC.a; ad = 0.; }
 a = clamp(a, 0., 1.) * vC.a; if (a < .004) discard; gl_FragColor = vec4(c * a, a * (1. - ad));${END}}`, { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    this.mesh = new T.Mesh(this.g, this.m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 2; scene.add(this.mesh); this.n = 0;
  }
  begin() { this.n = 0; }
  put(type, x, z, rx, rz, rot, c, a, p = 1, k = 0, w = 0, y = .05) { if (this.n >= this.max) return; const i = this.n++ * 4, { iP, iS, iC, iK } = this.A; iP.array.set([x, y + this.n * .0006, z, rot], i); iS.array.set([rx, rz, 0, 0], i); iC.array.set([c.r, c.g, c.b, a], i); iK.array.set([type, p, k, w], i); }
  end(t) { this.m.uniforms.uTime.value = t; flush(this.g, this.A, this.n); }
}

// The crystals on a boss's back. Bite them.
export class Crystals {
  constructor(scene, max = 7) { const gs = []; for (const [x, z, h, r, t] of [[0, 0, 1.7, .36, 0], [.42, .15, 1.05, .25, -.45], [-.4, -.1, 1.15, .25, .42], [.05, .42, .9, .22, .1], [-.05, -.42, .95, .22, -.1]]) { const g = new T.ConeGeometry(r, h, 5); g.translate(0, h / 2 - .15, 0); g.rotateZ(t); g.rotateX(z * .9); g.translate(x, 0, z); gs.push(g.toNonIndexed()); }
    const n = gs.reduce((s, g) => s + g.attributes.position.count, 0), p = new Float32Array(n * 3); let o = 0; for (const g of gs) { p.set(g.attributes.position.array, o); o += g.attributes.position.array.length; } const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(p, 3)); g.computeVertexNormals();
    this.list = [...Array(max)].map(() => { const m = new T.Mesh(g, new T.MeshStandardMaterial({ color: 0xffffff, roughness: .1, metalness: .1, emissive: 0xffffff, emissiveIntensity: 1 })); m.visible = false; m.castShadow = true; scene.add(m); return m; }); }
  hide() { for (const m of this.list) m.visible = false; }
}
