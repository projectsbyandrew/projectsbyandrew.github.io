// Drawing the snakes. Every snake is one body mesh and one head mesh that are bent in the
// vertex shader along a path stored in a small texture, so sixteen snakes stay cheap on a phone.
import * as T from 'three';
import { TAU, clamp, lerp, smooth, fbm, vnoise, voronoi, hash, rgb, mix3 } from './noise.js';
import { Builder, col } from './build.js';
import { DPROF, dragonHead, plateGeometry, legGeometry, wingGeometry, tailGeometry } from './dragon.js';

export const NS = 128;            // path samples per snake
const ROWS = 44;                  // snakes (and bitten-off tails) that can be on screen
export const HEAD = 3.5;          // head length, in body radii
const PATLEN = 30;                // body length covered by a skin's pattern, in body radii

/* ---------- the path texture ---------- */
export class PathStore {
  constructor() {
    this.data = new Float32Array(NS * ROWS * 4);
    this.tex = new T.DataTexture(this.data, NS, ROWS, T.RGBAFormat, T.FloatType);
    this.tex.minFilter = this.tex.magFilter = T.NearestFilter; this.tex.generateMipmaps = false; this.tex.needsUpdate = true;
    this.free = [...Array(ROWS).keys()].reverse();
  }
  take() { return this.free.length ? this.free.pop() : -1; }
  give(r) { if (r >= 0) this.free.push(r); }
}

/* ---------- skin patterns ---------- */
// Returns colour and glow for a spot on a snake: d is the distance from the snout (in radii), v goes round the body (0 belly, .5 back).
function patternAt(s, d, v) {
  const A = s._a, B = s._b, C = s._c, Be = s._belly, top = Math.abs(v - .5) * 2, n = fbm(d * 1.1 + s.seed, v * 9, 4);
  let k = 0, h = 0, g = 0, c;
  switch (s.pat) {
    case 'python': { const r = voronoi(d * .62 + s.seed, v * 5)[0]; k = r > .2 ? 1 : 0; h = r > .12 && r <= .2 ? .9 : 0; break; }
    case 'diamond': { const z = Math.abs(((d / 2.6) % 1) - .5) * 2, r = z * .5 + top * .95; k = (r < .4 ? .75 : r < .52 ? 1 : 0) + (n - .5) * .3; h = r >= .52 && r < .62 ? 1 : 0; break; }
    case 'bands': { const z = ((d + n * .5) / 2.1) % 1; k = z < .5 ? 1 : 0; h = (z > .5 && z < .57) || z > .94 ? 1 : 0; g = h * (s.bandGlow || 0) * (top < .62 ? 1 : 0); break; }
    case 'ember': { k = smooth(.5, .7, n); g = smooth(.42, .66, fbm(d * .8 + 3, v * 7)) * (top < .74 ? 1 : 0); break; }
    case 'frost': { const r = voronoi(d * .5 + s.seed, v * 4)[0]; k = smooth(.06, .5, r); h = r < .09 ? 1 : 0; g = r < .07 ? .5 : 0; break; }
    case 'gem': { const [r, id] = voronoi(d * .95 + s.seed, v * 7); k = id; h = r < .1 ? .8 : id > .82 ? .6 : 0; g = id > .7 && r > .12 ? .55 : 0; break; }
    case 'storm': { const z = Math.abs(((d / 3.1 + (n - .5) * .5) % 1) - .5) * 2, r = Math.abs(top - .28 - z * .42 + (fbm(d * 4, v * 20) - .5) * .25); k = n; h = r < .06 ? 1 : 0; g = r < .1 ? 1 : 0; break; }
    case 'royal': { const z = (d / 1.7) % 1; k = z < .3 ? 1 : (n - .5) * .5; h = d < 8 && d > 4.4 && top < .5 && Math.abs(Math.hypot((d - 6) * .5, (top - .2) * 3.2) - .5) < .16 ? 1 : 0; break; }
    case 'steel': { const z = (d / 1.5) % 1; k = z < .16 ? 1 : (n - .5) * .4; h = top < .1 ? .85 : 0; break; }
    case 'turtle': { const [r, id] = voronoi(d * .55 + s.seed, v * 4); k = id * .6; h = r < .1 ? .8 : 0; break; }
    case 'spider': { const z = (d / 1.9) % 1; k = z < .34 ? 1 : 0; h = z > .34 && z < .4 ? .8 : 0; g = k * .35; break; }
    case 'magma': { const [r] = voronoi(d * .45 + n, v * 4 + n); k = smooth(.1, .5, r); g = 1 - smooth(.02, .16, r); break; }
    case 'vine': { const [r, id] = voronoi(d * .5 + n * .8, v * 5); k = id; h = fbm(d * 1.6, v * 14) > .6 ? 1 : 0; g = r < .05 ? .25 : 0; break; }
    case 'deep': { const z = (d * .5 + top * 1.5 + n) % 1; k = z; const q = voronoi(d * .9, v * 8); h = q[2] < .2 ? 1 : 0; g = h * (top < .7 ? 1 : .3); break; }
    case 'jewel': { const [r, id] = voronoi(d * .8 + s.seed, v * 6), q = id * 6, f = x => { const t = (x + q) % 6; return 255 * clamp(t < 1 ? t : t < 3 ? 1 : t < 4 ? 4 - t : 0, .12, 1); }; c = r < .09 ? [255, 255, 255] : [f(0), f(4), f(2)]; return [c[0], c[1], c[2], r < .09 ? 150 : id * 110]; }
    default: k = n;
  }
  c = mix3(mix3(A, B, clamp(k)), C, clamp(h));
  if (s.dr) { const e = (n - .5) * .16; c = c.map(x => x * lerp(.66, 1, smooth(.12, .42, top + e))); c = mix3(c, s._acc, smooth(.44, .52, top + e) * (1 - smooth(.6, .7, top + e)) * s.dr.stripe); }
  c = mix3(c, Be, smooth(.62, .8, top));
  return [c[0], c[1], c[2], g * 255];
}
const patCache = new Map();
function patternTexture(s) {
  if (patCache.has(s.id)) return patCache.get(s.id);
  s._a = rgb(s.a); s._b = rgb(s.b); s._c = rgb(s.c); s._belly = rgb(s.belly); if (s.dr) s._acc = rgb(s.dr.acc); s.seed = s.seed || 0;
  const W = 640, H = 128, D = new Uint8Array(W * H * 4);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const p = patternAt(s, (i + .5) / W * PATLEN, (j + .5) / H), n = (j * W + i) * 4;
    D[n] = p[0]; D[n + 1] = p[1]; D[n + 2] = p[2]; D[n + 3] = p[3];
  }
  const t = new T.DataTexture(D, W, H, T.RGBAFormat); t.colorSpace = T.SRGBColorSpace; t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; t.generateMipmaps = true; t.wrapS = T.MirroredRepeatWrapping; t.wrapT = T.RepeatWrapping; t.anisotropy = 4; t.needsUpdate = true;
  patCache.set(s.id, t); return t;
}

/* ---------- geometry ---------- */

const bodyCache = {};
function bodyGeometry(nb, ns, spikes) {
  const key = nb + '_' + ns; if (bodyCache[key]) return bodyCache[key];
  const P = [], N = [], S = [], I = [];
  for (let i = 0; i <= nb; i++) for (let j = 0; j <= ns; j++) {
    const a = j / ns * TAU, x = Math.sin(a), y = -Math.cos(a), hh = y > 0 ? .96 : .64;
    P.push(Math.sign(x) * Math.pow(Math.abs(x), .95) * 1.02, y * hh, i / nb); const l = Math.hypot(x, y / hh); N.push(x / l, y / hh / l, j / ns); S.push(0, 0);
  }
  for (let i = 0; i < nb; i++) for (let j = 0; j < ns; j++) { const a = i * (ns + 1) + j, b = a + ns + 1; I.push(a, b, a + 1, b, b + 1, a + 1); }
  for (let k = 0; k < spikes; k++) {
    const t = .015 + .72 * k / spikes, dt = .3 / spikes, h = (.75 + .35 * Math.sin(k * 2.4)) * (1 - .45 * k / spikes), o = P.length / 3;
    for (const [x, tt, sp, nx] of [[-.13, t, 0, -1], [0, t + dt, 0, 0], [.13, t, 0, 1], [0, t - dt, 0, 0], [0, t + dt * 1.5, h, 0]]) { P.push(x, .88, tt); N.push(nx * .8, .6, .5); S.push(sp, 1); }
    I.push(o, o + 1, o + 4, o + 1, o + 2, o + 4, o + 2, o + 3, o + 4, o + 3, o, o + 4, o, o + 4, o + 1, o + 1, o + 4, o + 2, o + 2, o + 4, o + 3, o + 3, o + 4, o);
  }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setAttribute('aSp', new T.Float32BufferAttribute(S, 2)); g.setIndex(I);
  g.boundingSphere = new T.Sphere(new T.Vector3(), 1e6); return bodyCache[key] = g;
}

const PROF = [[0, .015, .012], [.01, .17, .13], [.035, .38, .25], [.12, .6, .38], [.3, .82, .56], [.48, 1.03, .7], [.66, 1.14, .73], [.84, .97, .71], [1, .79, .73]];
const headCache = new Map();
export function headGeometry(s, lod, form = 0) { // form 1 is the dragon, 2 the elder dragon
  const key = s.id + lod + '_' + form; if (headCache.has(key)) return headCache.get(key);
  const h = s.head || {}, PR = form ? DPROF : PROF, q0 = PR[0][0], W = h.w || 1, SN = h.snout || 1, HI = h.h || 1, B = new Builder(), hi = lod > 0, qm = .62;
  const prof = q => { let i = 0; while (i < PR.length - 2 && PR[i + 1][0] < q) i++; const a = PR[i], b = PR[i + 1]; let t = (q - a[0]) / (b[0] - a[0]); t = (t + t * t * (3 - 2 * t)) / 2; const fw = lerp(SN, 1, smooth(.05, .4, q)) * lerp(1, W, smooth(.2, .55, q) * (1 - smooth(.8, 1, q))), fh = lerp(HI, 1, smooth(.7, 1, q)); const u = lerp(a[2], b[2], t) * fh; return [lerp(a[1], b[1], t) * fw, u, lerp(u * .7, .49, smooth(.6, 1, q))]; };
  const surf = (q, f) => { const [w, u, l] = prof(q), x = Math.sin(f), y = Math.cos(f); const X = Math.sign(x) * Math.pow(Math.abs(x), form ? .76 : .84) * w; let Y = y * (y > 0 ? u : l); if (y > 0) Y += Math.exp(-(((Math.abs(x) - .72) / .22) ** 2) - ((q - .41) / .13) ** 2) * .15 * (form ? 1.15 : h.brow || 1); return [X, Y, -q * HEAD]; };
  const mouth = q => 1.66 + .1 * Math.sin(q * 9 + .4) - .25 * smooth(.45, qm, q), jw = q => 1 - smooth(.48, .72, q);
  const nq = hi ? 26 : 13, nf = hi ? 26 : 14, dark = (q, e) => { const m = lerp(.28, 1, smooth(0, .12, e)); return [m, m, m]; };
  const sk = (q, f, e) => ({ p: surf(q, f), uv: [Math.abs(q) * HEAD, .5 + f / TAU], c: dark(q, e), k: [1, s.metal || 0, s.rough ?? .36, 0] });
  B.grid(nq, nf, (a, b) => { const q = lerp(q0, qm, a), m = mouth(q), f = (b * 2 - 1) * m, o = sk(q, f, Math.min(b, 1 - b) * 2.2 + (q < .02 ? 0 : 0)); o.j = -.46 * jw(q); return o; });
  B.grid(nq, hi ? 14 : 8, (a, b) => { const q = lerp(q0, qm, a), m = mouth(q), f = lerp(m, TAU - m, b), o = sk(q, f, Math.min(b, 1 - b) * 3); o.j = .8 * jw(q); return o; });
  B.grid(hi ? 14 : 7, nf + 8, (a, b) => sk(lerp(qm, 1, a), (b * 2 - 1) * Math.PI, 1));
  // inside of the mouth
  const inner = (up) => (a, b) => { const q = lerp(q0 + .01, qm, a), m = mouth(q), e = surf(q, m), s1 = b * 2 - 1, [, u, l] = prof(q), bow = (1 - s1 * s1) * (up ? u * .55 : -l * .55); const d = lerp(1, .12, smooth(.3, 1, a)); return { p: [e[0] * s1 * .97, e[1] + bow, e[2]], c: form ? [.4 * d, .05 * d, .07 * d] : [.62 * d, .1 * d, .13 * d], k: [0, 0, .32, 0], j: (up ? -.46 : .8) * jw(q) }; };
  B.grid(hi ? 10 : 5, hi ? 10 : 6, inner(true), true); B.grid(hi ? 10 : 5, hi ? 10 : 6, inner(false));
  B.add(new T.CircleGeometry(.75, 14).scale(1, .5, 1).translate(0, .02, -qm * HEAD * .93), () => ({ c: [.02, .004, .006], k: [0, 0, 1, 0] }));
  // eyes
  const eq = form ? .37 : h.eyeQ || .36, er = (h.eye || .22) * (form ? 1.2 : 1), ep = surf(eq, .95), J = -.46;
  const eyes = h.eyes && form ? h.eyes.map(([q, x, y, r]) => [q, x * 1.32, y * 1.12, r * 1.25]) : h.eyes || [[eq, ep[0] * .8, ep[1] - (form ? .1 : .03), er]];
  for (const [q, x, y, r] of eyes) for (const sd of [-1, 1]) {
    const o = new T.Vector3(sd * .86, .3, .55).normalize(), g = new T.SphereGeometry(r, hi ? 18 : 10, hi ? 14 : 8), up = new T.Vector3(0, 1, 0), rt = new T.Vector3().crossVectors(up, o).normalize(), u2 = new T.Vector3().crossVectors(o, rt), t = new T.Vector3();
    g.translate(sd * x, y, -q * HEAD);
    B.add(g, (a, b, c) => { t.set(a - sd * x, b - y, c + q * HEAD).divideScalar(r); return { uv: [t.dot(rt), t.dot(u2)], c: t.dot(o) > 0 ? [1, 1, 1] : [.1, .1, .1], k: [2, 0, .08, 1], j: J * jw(q) }; });
  }
  if (!h.noNose) for (const sd of [-1, 1]) { const n = surf(q0 + .06, .55); B.add(new T.SphereGeometry(.05, 8, 6).translate(sd * n[0] * 1.05, n[1] * .98, n[2]), () => ({ c: [.01, .006, .006], k: [0, 0, .7, 0], j: J })); }
  // fangs grow as the mouth opens
  for (const sd of [-1, 1]) { const q = q0 + .11, e = surf(q, 1.25), len = h.fang || .62, g = new T.ConeGeometry(.085, len, hi ? 10 : 6, 4); g.rotateX(Math.PI); const P = g.attributes.position; for (let m = 0; m < P.count; m++) { const y = P.getY(m), t = .5 - y / len; P.setZ(m, P.getZ(m) - t * t * .16); } g.computeVertexNormals(); g.translate(sd * e[0] * .78, e[1] - len / 2 + .05, e[2] - .05); B.add(g, () => ({ c: [.95, .9, .78], k: [0, 0, .25, 0], j: J, b: [sd * e[0] * .7, e[1] + .12, e[2], 3] })); }
  // tongue
  const tz = -q0 * HEAD;
  if (!h.noTongue) for (const sd of [-1, 1]) { const cv = new T.CatmullRomCurve3([[0, -.12, -.5], [0, -.09, .3 + tz], [sd * .05, -.06, .62 + tz], [sd * .22, -.13, .95 + tz]].map(a => new T.Vector3(...a))); const g = new T.TubeGeometry(cv, hi ? 14 : 7, .035, 5); B.add(g, (x, y, z) => ({ c: [.55, .02, .08], k: [0, 0, .25, 0], b: [0, -.12, -.35, 2] })); }
  // horns, frills and helmets
  const horn = (q, x, y, len, r, c, o = {}) => { for (const sd of o.single ? [1] : [-1, 1]) { const b = new T.Vector3(sd * x, y, -q * HEAD), up = o.up ?? .75, out = o.out ?? .3, cv = new T.CatmullRomCurve3([b.clone(), b.clone().add(new T.Vector3(sd * len * out * .95, len * up * .42, -len * .5 * (o.back ?? 1))), b.clone().add(new T.Vector3(sd * len * out, len * up, -len * (o.back ?? 1)))]); const n = hi ? 16 : 8, m = hi ? 9 : 6, g = new T.TubeGeometry(cv, n, r, m), P = g.attributes.position; for (let i = 0; i <= n; i++) { const ce = cv.getPointAt(i / n), z = (1 - i / n * .97) * (1 + (hi ? .07 : 0) * Math.sin(i * 2.6)); for (let j = 0; j <= m; j++) { const k = i * (m + 1) + j; P.setXYZ(k, ce.x + (P.getX(k) - ce.x) * z, ce.y + (P.getY(k) - ce.y) * z, ce.z + (P.getZ(k) - ce.z) * z); } } g.computeVertexNormals(); const C = col(c); B.add(g, (X, Y, Z) => { const t = clamp(b.distanceTo(new T.Vector3(X, Y, Z)) / len), k = lerp(.5, 1.25, t); return { c: C.map(v => v * k), k: [0, o.metal || 0, o.rough ?? .35, (o.glow || 0) * t], j: J * jw(q), b: [b.x * .8, b.y - .1, b.z, o.always ? 0 : 1] }; }); } };
  const hc = s.horn || 0x3a3230, hs = h.horn ?? 1;
  if (form) dragonHead(B, s, form, { surf, jw, J, q0, qm, hi, mouth, HEAD });
  else if (hs) { horn(.63, .56, .56, 1.35 * hs, .17, hc); horn(.8, .68, .36, .85 * hs, .12, hc); horn(.47, .74, .4, .42 * hs, .09, hc); }
  if (h.boss) { horn(.6, .5, .6, 2.1, .24, hc, { always: 1, up: .9 }); horn(.72, .86, .3, 1.5, .18, hc, { always: 1, up: .35, out: .55 }); horn(.5, .92, .02, .8, .13, hc, { always: 1, up: -.1, out: .6 }); horn(.16, 0, .4, .55, .13, hc, { always: 1, single: 1, out: 0, up: 1, back: .5 }); }
  if (h.frill) for (const sd of [-1, 1]) { const C = col(s.c), D = col(s.b); B.grid(hi ? 10 : 6, hi ? 10 : 6, (a, b) => { const an = lerp(-.7, 1.05, b), r = a * 1.25 * (.82 + .18 * Math.cos(b * TAU * 2.5)), x = sd * (.85 + Math.cos(an) * r * .75), y = .05 + Math.sin(an) * r, z = -2.35 - r * .75; const t = a * a; return { p: [x, y, z], c: mix3(D, C, t), k: [0, 0, .5, t * .5 * (s.bandGlow || 0)], j: J * .3, b: [sd * .85, 0, -2.35, 1] }; }, sd > 0); }
  if (h.helm) { // the knight's steel helmet and plume
    const steel = col(0xc8d2de), gold = col(0xf0c050);
    B.grid(hi ? 18 : 9, hi ? 20 : 10, (a, b) => { const q = lerp(.2, .9, a), f = (b * 2 - 1) * (form ? lerp(.62, 1.4, smooth(.3, .62, a)) : lerp(.95, 1.5, smooth(0, .5, a))), p = surf(q, f), n = 1.07 + .05 * Math.sin(a * Math.PI), edge = Math.min(a, 1 - a, b, 1 - b) < .055, ridge = Math.abs(f) < .1 ? .07 : 0; return { p: [p[0] * n, p[1] * n + .05 + ridge, p[2]], c: edge || ridge ? gold : steel, k: [0, 1, edge ? .25 : .2, 0], j: J * jw(q) }; });
    for (let i = 0; i < 9; i++) { const q = lerp(.42, .92, i / 8), y = surf(q, 0)[1] * 1.08, g = new T.ConeGeometry(.12, .75 + .35 * Math.sin(i / 8 * 3), 5); g.rotateX(-.75 - i * .04); g.translate(0, y + .38, -q * HEAD - .18); B.add(g, () => ({ c: col(i % 2 ? 0xe02030 : 0xb01020), k: [0, 0, .8, 0], j: J * jw(q) })); }
  }
  if (h.gems) for (const [q, f, r] of [[.42, 0, .2], [.6, .55, .17], [.6, -.55, .17], [.75, 0, .19], [.28, 0, .13]]) { const p = surf(q, f), g = new T.OctahedronGeometry(r); g.scale(1, .8, 1.2); g.translate(p[0], p[1] + .04, p[2]); B.add(g, () => ({ c: col(0xff2040), k: [0, .1, .05, .55], j: J * jw(q) })); }
  if (h.beak) { const C = col(0xe8c46a); B.grid(8, hi ? 16 : 8, (a, b) => { const q = q0 + a * .15, f = (b * 2 - 1) * mouth(q), p = surf(q, f); return { p: [p[0] * 1.12, p[1] * 1.12 - (1 - a) * .08, p[2] + .06 * (1 - a)], c: C, k: [0, 0, .35, 0], j: J }; }); }
  const g = B.done(); g.boundingSphere = new T.Sphere(new T.Vector3(), 1e6); headCache.set(key, g); return g;
}

/* ---------- shader ---------- */
const V_COMMON = /* glsl */`
uniform highp sampler2D uPath; uniform int uRow; uniform float uRad, uLen, uHood; uniform float uStart;
vec4 pathAt(float f){ f = clamp(f, 0., ${NS - 1}. - .001); int i = int(f); return mix(texelFetch(uPath, ivec2(i, uRow), 0), texelFetch(uPath, ivec2(i + 1, uRow), 0), fract(f)); }
void frameAt(float f, out vec4 c, out vec3 S, out vec3 U, out vec3 F){ c = pathAt(f); vec3 a = pathAt(f - 1.5).xyz, b = pathAt(f + 1.5).xyz; F = normalize(a - b + vec3(0., 0., 1e-5)); S = normalize(cross(vec3(0., 1., 0.), F)); U = cross(F, S); }
uniform float uDrag, uScalyV;
float girth(float d){ return 1. + uDrag * (.2 * exp(-pow((d - 5.4) / 1.9, 2.)) - .1 * exp(-pow((d - 9.6) / 2.2, 2.)) + .05 * exp(-pow((d - 13.) / 2., 2.))); }
float hoodAt(float d){ return uHood * smoothstep(2.6, 4.9, d) * (1. - smoothstep(5.6, 9.5, d)); }
varying vec3 vT3, vB3; varying vec2 vS; varying vec4 vK; varying vec3 vCol; varying float vCell; varying vec3 vWp;
`;
const V_BODY = /* glsl */`
attribute vec2 aSp; uniform float uSpike; uniform vec3 uSpikeCol; uniform float uCut;
void bend(out vec3 pos, out vec3 nor, out vec3 tan_){
  float t = position.z, d0 = uStart, d = mix(d0, uLen, t); vec4 c; vec3 S, U, F; frameAt(d / uLen * ${NS - 1}., c, S, U, F);
  float dr = d / uRad, back = (uLen - d) / uRad, tail = pow(clamp(back / max(3., min(11., .42 * uLen / uRad)), 0., 1.), .72);
  float R = uRad * mix(1., mix(.775, 1., smoothstep(3.5, 9., dr)), uCut) * tail * c.w * girth(dr), hd = hoodAt(dr);
  float y = position.y + aSp.x * uSpike * 1.15;
  pos = c.xyz + S * position.x * R * (1. + hd) + U * (y * R * (1. - hd * .3) + R * .64);
  nor = normalize(S * normal.x + U * normal.y); tan_ = -F;
  vS = vec2(dr, normal.z); vK = vec4(1. - aSp.y, 0., .36, 0.); vCol = mix(vec3(1.), uSpikeCol * (.45 + aSp.x), aSp.y); vCell = 1.;
}`;
// armour plates and back spines: x and y are across the body, z is the distance from the snout, all in body radii
const V_PLATE = /* glsl */`
attribute vec4 aK, aBase;
void bend(out vec3 pos, out vec3 nor, out vec3 tan_){
  vec3 p = mix(aBase.xyz, position, uDrag); float dr = -p.z, d = min(dr * uRad, uLen); vec4 c; vec3 S, U, F; frameAt(d / uLen * ${NS - 1}., c, S, U, F);
  float back = max(0., uLen - dr * uRad) / uRad, tail = pow(clamp(back / max(3., min(11., .42 * uLen / uRad)), 0., 1.), .72), R = uRad * tail * c.w * girth(dr), hd = hoodAt(dr);
  pos = c.xyz + S * p.x * R * (1. + hd) + U * (p.y * R * (1. - hd * .3) + R * .64); nor = normalize(S * normal.x + U * normal.y + F * normal.z); tan_ = -F;
  vS = uv; vK = aK; vCol = color; vCell = 1.;
}`;
const V_HEAD = /* glsl */`
attribute vec4 aK, aBase; attribute float aJaw; uniform mat4 uHead; uniform float uJaw; uniform vec3 uGrow;
void bend(out vec3 pos, out vec3 nor, out vec3 tan_){
  float g = aBase.w < .5 ? 1. : aBase.w < 1.5 ? uGrow.x : aBase.w < 2.5 ? uGrow.y : uGrow.z;
  vec3 p = mix(aBase.xyz, position, g), n = normal; float d = -position.z, dp = max(-p.z, 0.);
  float an = uJaw * aJaw, cs = cos(an), sn = sin(an); vec2 q = vec2(p.y + .1, p.z + 2.05); p.y = q.x * cs - q.y * sn - .1; p.z = q.x * sn + q.y * cs - 2.05; n.yz = vec2(n.y * cs - n.z * sn, n.y * sn + n.z * cs);
  vec3 r = (uHead * vec4(p.x * uRad, (p.y + .64) * uRad, (p.z + 1.4) * uRad, 1.)).xyz, rn = mat3(uHead) * n;
  float w = smoothstep(1.7, 3.3, d); vec4 c; vec3 S, U, F; frameAt(dp * uRad / uLen * ${NS - 1}., c, S, U, F); float hd = hoodAt(d);
  vec3 b = c.xyz + S * p.x * uRad * (1. + hd) * c.w + U * (p.y * (1. - hd * .3) + .64) * uRad * c.w, bn = S * n.x + U * n.y + F * n.z;
  pos = mix(r, b, w); nor = normalize(mix(rn, bn, w)); tan_ = normalize(mix(-(mat3(uHead) * vec3(0., 0., 1.)), -F, w));
  vS = uv; vK = aK; vCol = color; vCell = mix(mix(.62, .86, step(1.2, uScalyV)), 1., smoothstep(2.6, 3.5, d));
}`;
const F_COMMON = /* glsl */`
uniform sampler2D uPat, uCaus; uniform vec3 uAccent; uniform float uElder, uScaly; uniform vec2 uCell; uniform vec4 uTint; uniform vec3 uGlowCol, uEye; uniform float uGlow, uGap, uAlpha, uTime, uCausAmt, uMetal, uRough, uRim; uniform vec3 uRimCol;
varying vec3 vT3, vB3; varying vec2 vS; varying vec4 vK; varying vec3 vCol; varying float vCell; varying vec3 vWp;
vec3 gBump; float gGlow, gDome;
`;
const F_MAP = /* glsl */`
#ifndef SHADOWP
{ if (uAlpha < .99) { float dz = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))); if (dz > uAlpha) discard; } }
#endif
gBump = vec3(0.); gGlow = 0.; gDome = 1.; vec3 gEm = vec3(0.);
if (vK.x > 2.5) {
  vec4 pc = texture2D(uPat, vec2(vS.x / ${PATLEN}., vS.y), 1.); diffuseColor.rgb = mix(pc.rgb * vCol * (1. - .5 * uElder), uAccent * (.35 + .65 * vCol), vK.w); gEm = uGlowCol * pc.a * uGlow * .3 + uAccent * uElder * (.04 + vK.w * .6 + 1.1 * (1. - smoothstep(.62, .82, vCol.r))) * (.75 + .25 * sin(uTime * 3. - vS.x * .8));
} else if (vK.x > 1.5) {
  vec2 e = vS; float r = length(e), slit = smoothstep(.06, .0, abs(e.x) - .17 * (1. - e.y * e.y * 2.6)) * step(abs(e.y), .64), an = atan(e.y, e.x), ir = smoothstep(.78, .7, r);
  vec3 ic = uEye * (.55 + .5 * abs(sin(an * 13.)) * smoothstep(.1, .6, r)) * (1.25 - r * .7);
  diffuseColor.rgb = mix(vec3(.015), ic, ir) * (1. - slit) * vCol; gEm = diffuseColor.rgb * (.55 + uElder * 1.1);
} else if (vK.x > .5) {
  vec2 cell = uCell * vec2(vCell, floor(uCell.y * vCell + .5) / uCell.y), g = vS * cell; float p = g.x + g.y, m = g.x - g.y, ip = floor(p), im = floor(m); vec2 f = vec2(p - ip, m - im) - .5;
  float fw = max(fwidth(p), fwidth(m)), fade = 1. - smoothstep(.3, .95, fw); vec2 a = abs(f); float e = max(a.x, a.y) * 2.; gDome = 1. - e * e * e;
  vec2 ctr = vec2((ip + im + 1.) * .5 / cell.x / ${PATLEN}., (ip - im) * .5 / cell.y), sm = vec2(vS.x / ${PATLEN}., vS.y);
  vec4 pc = mix(texture2D(uPat, sm, 1.), textureLod(uPat, ctr, 0.), fade); float jit = fract(sin(dot(vec2(ip, mod(im, 97.)), vec2(12.99, 78.23))) * 43758.5);
  float sh = mix(.78, (.34 + .66 * clamp(gDome * 1.7, 0., 1.)) * (.82 + .34 * jit), fade); diffuseColor.rgb = pc.rgb * sh * vCol * (1. - .45 * uElder);
  float dh = -6. * e * e; vec2 dg = a.x > a.y ? vec2(sign(f.x) * dh, 0.) : vec2(0., sign(f.y) * dh); gBump = vec3(dg.x + dg.y - .5, dg.x - dg.y, 0.) * .13 * uScaly * fade * (1. - .75 * smoothstep(.72, .96, e));
  float gg = mix(clamp(gDome * 1.6, 0., 1.), 1. - smoothstep(.0, .5, gDome), uGap); gGlow = pc.a * mix(mix(.6, .25, uGap), gg, fade);
  gEm = uGlowCol * gGlow * uGlow * .75 + uAccent * uElder * mix(.14, 1.5 * (1. - smoothstep(.02, .55, gDome)), fade) * (.65 + .35 * sin(uTime * 3. - vS.x * .8)) * smoothstep(.86, .7, abs(vS.y - .5) * 2.);
} else { diffuseColor.rgb = vCol; gEm = vCol * vK.w; }
diffuseColor.rgb = mix(diffuseColor.rgb, uTint.rgb, uTint.a);
`;
function patch(mat, u, kind, shadow) {
  mat.customProgramCacheKey = () => 'serpent-' + kind + (shadow ? 's' : '');
  mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, u);
    const head = kind === 'head', cols = kind !== 'body';
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + (shadow && cols ? 'attribute vec3 color;' : '') + V_COMMON + (head ? V_HEAD : cols ? V_PLATE : V_BODY));
    if (shadow) sh.vertexShader = sh.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed, sN, sT; bend(transformed, sN, sT); vT3 = sT; vB3 = sN; vWp = transformed;');
    else {
      sh.vertexShader = sh.vertexShader.replace('#include <beginnormal_vertex>', 'vec3 sPos, objectNormal, sT; bend(sPos, objectNormal, sT);').replace('#include <begin_vertex>', 'vec3 transformed = sPos; vWp = sPos; vT3 = normalMatrix * sT; vB3 = normalMatrix * cross(objectNormal, sT);').replace('#include <color_vertex>', '');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + F_COMMON).replace('#include <map_fragment>', F_MAP).replace('#include <color_fragment>', '')
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vK.x > .5 && vK.x < 1.5 ? uRough + (1. - clamp(gDome * 1.4, 0., 1.)) * .55 : vK.z;')
        .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vK.x > .5 && vK.x < 1.5 ? uMetal : vK.y;')
        .replace('#include <normal_fragment_maps>', 'normal = normalize(normal + normalize(vT3) * gBump.x * -1. + normalize(vB3) * gBump.y);')
        .replace('#include <emissivemap_fragment>', `totalEmissiveRadiance = gEm; { float fr = pow(1. - clamp(dot(normal, normalize(vViewPosition)), 0., 1.), 3.); totalEmissiveRadiance += uRimCol * fr * uRim; }
          if (uCausAmt > 0.) { vec2 w = vWp.xz * .085; float ca = min(texture2D(uCaus, w + vec2(uTime * .012, uTime * .009)).b, texture2D(uCaus, w * 1.21 - vec2(uTime * .011, -uTime * .008)).b); totalEmissiveRadiance += diffuseColor.rgb * ca * ca * uCausAmt * 3.2 * clamp(normal.y * .5 + .6, 0., 1.); }`);
    }
  };
}

/* ---------- one snake on screen ---------- */
const white = new T.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); white.needsUpdate = true;
export const shared = { uPath: { value: null }, uTime: { value: 0 }, uCaus: { value: white }, uCausAmt: { value: 0 }, uRimCol: { value: new T.Color(0xffffff) }, uRim: { value: .25 } };

const steelM = new T.MeshStandardMaterial({ vertexColors: true, metalness: .95, roughness: .24, side: T.DoubleSide }), softM = new T.MeshStandardMaterial({ vertexColors: true, roughness: .5, side: T.DoubleSide });
const paint = (g, c) => { const C = Array.isArray(c) ? c : col(c), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set(C, i * 3); g.setAttribute('color', new T.BufferAttribute(a, 3)); return g; };
export function merge(list) { const P = [], N = [], C = [], I = []; for (const g of list) { const o = P.length / 3, p = g.attributes; P.push(...p.position.array); N.push(...p.normal.array); C.push(...p.color.array); const ix = g.index ? g.index.array : [...Array(p.position.count).keys()]; for (const i of ix) I.push(i + o); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setAttribute('color', new T.Float32BufferAttribute(C, 3)); g.setIndex(I); return g; }
const once = {}; const memo = (k, f) => once[k] || (once[k] = f());
const EXTRAS = {
  shell: () => ({ d: 6.6, g: memo('shell', () => { const g = new T.SphereGeometry(1, 72, 34, 0, TAU, 0, Math.PI * .56), P = g.attributes.position, C = []; for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), [e, id] = voronoi(x * 1.9 + 7.3, z * 1.9 + 3.1), rim = y < .12, k = smooth(.02, .2, e); const s = 1 + k * .09 + (rim ? .1 : 0); P.setXYZ(i, x * 1.62 * s, y * 1.45 * s + .12, z * 2.25 * s); const c = rim ? col(0xe8824a) : mix3(col(0xf2dc9a), mix3(col(0x14504a), col(0x2f8a6a), id), smooth(.05, .16, e)); C.push(...c); } g.setAttribute('color', new T.Float32BufferAttribute(C, 3)); g.computeVertexNormals(); return g; }), m: softM, y: .15 }),
  shield: () => ({ d: 5.6, g: memo('shield', () => { const sh = new T.Shape(); sh.moveTo(-.95, 1.05); sh.quadraticCurveTo(0, 1.35, .95, 1.05); sh.quadraticCurveTo(1.05, -.35, 0, -1.45); sh.quadraticCurveTo(-1.05, -.35, -.95, 1.05); const mk = (s, dep, c, y) => { const g = new T.ExtrudeGeometry(sh, { depth: dep, bevelEnabled: true, bevelSize: .06, bevelThickness: .06, bevelSegments: 2, curveSegments: 10 }); g.scale(s, s, 1); g.rotateX(-Math.PI / 2); g.translate(0, y, 0); return paint(g, c); }; const a = mk(1.12, .08, 0xe8b840, 1), b = mk(.98, .1, 0x2050b0, 1.06), c1 = paint(new T.BoxGeometry(.24, .08, 2).translate(0, 1.27, 0), 0xf0e8d8), c2 = paint(new T.BoxGeometry(1.5, .08, .24).translate(0, 1.27, -.3), 0xf0e8d8), k = paint(new T.SphereGeometry(.24, 14, 8).translate(0, 1.28, -.3), 0xf0c050); return merge([a, b, c1, c2, k]); }), m: steelM, y: 0 }),
  sword: () => ({ tail: 1, g: memo('sword', () => { const bl = new T.CylinderGeometry(.02, .3, 3.1, 4, 1); bl.scale(1, 1, .28); bl.rotateX(-Math.PI / 2); bl.rotateZ(Math.PI / 4 * 0); bl.translate(0, .3, -2); return merge([paint(bl, 0xdfe8f2), paint(new T.BoxGeometry(1.25, .2, .24).translate(0, .3, -.42), 0xf0c050), paint(new T.SphereGeometry(.17, 10, 8).translate(.62, .3, -.42), 0xe02030), paint(new T.SphereGeometry(.17, 10, 8).translate(-.62, .3, -.42), 0xe02030)]); }), m: steelM, y: 0 }),
  legs: () => ({ d: 4.6, g: memo('legs', () => { const L = []; for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const z = 1.2 - i * .85, cv = new T.CatmullRomCurve3([[s * .7, .5, z], [s * 1.5, 1.35, z + .25 * (1.5 - i)], [s * 2.3, .1, z + .5 * (1.5 - i)]].map(a => new T.Vector3(...a))); L.push(paint(new T.TubeGeometry(cv, 10, .11, 6), i % 2 ? 0x7a35c0 : 0x18141e)); } return merge(L); }), m: softM, y: 0, wiggle: 1 }),
  crystals: () => ({ d: 6.2, g: memo('crys', () => { const L = []; for (let i = 0; i < 7; i++) { const g = new T.CylinderGeometry(0, .28, 1.3 - Math.abs(i - 3) * .17, 5).toNonIndexed(); g.computeVertexNormals(); g.rotateX(-.35); g.rotateZ((i % 2 ? -.35 : .35)); g.translate(i % 2 ? .25 : -.25, 1.2, 1.8 - i * .6); L.push(paint(g, i % 2 ? 0xff3050 : 0xff7088)); } return merge(L); }), m: memo('crysM', () => new T.MeshStandardMaterial({ vertexColors: true, roughness: .08, metalness: .1, emissive: 0xa00020, emissiveIntensity: .8 })), y: 0 }),
};
const crownG = () => memo('crown', () => { const L = [], n = 7; const band = new T.CylinderGeometry(.62, .56, .3, 28, 1, true); L.push(paint(band, 0xffc940)); for (let i = 0; i < n; i++) { const a = i / n * TAU, c = new T.ConeGeometry(.17, .55, 4); c.translate(Math.sin(a) * .6, .4, Math.cos(a) * .6); L.push(paint(c, 0xffd860)); L.push(paint(new T.SphereGeometry(.085, 8, 6).translate(Math.sin(a) * .6, .7, Math.cos(a) * .6), i % 2 ? 0xff3050 : 0x40c0ff)); } return merge(L); });
const wingG = () => memo('wing', () => { const g = new T.PlaneGeometry(1, 1, 30, 8), P = g.attributes.position, C = []; for (let i = 0; i < P.count; i++) { const u = P.getX(i) + .5, v = P.getY(i) + .5, scal = .16 * Math.abs(Math.sin(u * Math.PI * 3)) * (1 - v); const reach = Math.pow(u, .85) * 3.4, x = reach, z = lerp(-(1.9 * (1 - u * .55) - scal * 5) - u * 1.1, .55 - u * 1.25 + Math.sin(u * 3.1) * .9, v), y = Math.sin(u * 2.6) * .7 - (1 - v) * .12; P.setXYZ(i, x, y, z); const bone = v > .9 || Math.abs(Math.cos(u * Math.PI * 3)) > .985 ? 1.25 : lerp(.28, .75, (1 - v) * .5 + u * .5); C.push(bone, bone, bone); } g.setAttribute('color', new T.Float32BufferAttribute(C, 3)); g.computeVertexNormals(); return g; });

const _m = new T.Matrix4(), _s = new T.Vector3(), _u = new T.Vector3(), _f = new T.Vector3(), _p = new T.Vector3(), _q = new T.Vector3(), _a = new T.Vector3(), _b = new T.Vector3(), _c = new T.Vector3();
const dragonSkin = s => s._dragon || (s._dragon = { ...s, id: s.id + '#', dr: s.dragon });
export class Serpent {
  constructor(store, scene, lod = 0) {
    this.store = store; this.scene = scene; this.lod = lod; this.row = store.take();
    const u = this.u = { ...shared, ...(lod ? { uRim: { value: .36 }, uRimCol: { value: new T.Color(0xf4ffd8) } } : {}), uRow: { value: this.row }, uRad: { value: 1 }, uLen: { value: 10 }, uStart: { value: 3.45 }, uCut: { value: 1 }, uHood: { value: 0 }, uSpike: { value: 0 }, uSpikeCol: { value: new T.Color() }, uHead: { value: new T.Matrix4() }, uJaw: { value: 0 }, uGrow: { value: new T.Vector3(0, 0, 0) }, uPat: { value: null }, uCell: { value: new T.Vector2(4.33, 34) }, uTint: { value: new T.Vector4(1, 1, 1, 0) }, uGlowCol: { value: new T.Color() }, uEye: { value: new T.Color() }, uGlow: { value: 1 }, uGap: { value: 0 }, uAlpha: { value: 1 }, uMetal: { value: 0 }, uRough: { value: .36 }, uDrag: { value: 0 }, uElder: { value: 0 }, uScaly: { value: 1 }, uScalyV: { value: 1 }, uAccent: { value: new T.Color(0xffffff) } };
    const mk = (kind, geo) => { const m = new T.MeshStandardMaterial({ side: kind === 'body' ? T.FrontSide : T.DoubleSide, vertexColors: kind !== 'body' }); patch(m, u, kind); const d = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking }); patch(d, u, kind, true); const o = new T.Mesh(geo, m); o.customDepthMaterial = d; o.frustumCulled = false; o.castShadow = o.receiveShadow = true; o.matrixAutoUpdate = false; scene.add(o); return o; };
    this.mk = mk; this.body = mk('body', lod ? bodyGeometry(210, 22, 44) : bodyGeometry(124, 12, 26)); this.head = mk('head', new T.BufferGeometry());
    this.extras = []; this.wings = null; this.crown = null; this.visible = true; this.form = 0; this.kit = null; this.nx = 0; this.nz = 1;
  }
  setSkin(s) {
    if (this.skin === s) return; this.skin = s; const u = this.u; if (this.kit) { this.scene.remove(...this.kit.all); this.kit = null; } this.form = 0; this.formSkin = null; u.uDrag.value = u.uElder.value = 0; u.uScaly.value = u.uScalyV.value = 1;
    u.uPat.value = patternTexture(s); this.head.geometry = headGeometry(s, this.lod);
    u.uGlowCol.value.set(s.glow || 0xffffff); u.uEye.value.set(s.eye); u.uGap.value = s.gap ? 1 : 0; u.uMetal.value = s.metal || 0; u.uRough.value = s.rough ?? .36; u.uHood.value = s.hood || 0; u.uSpikeCol.value.set(s.spike || s.horn || s.b); u.uGlow.value = s.glowAmt ?? 1.4;
    for (const e of this.extras) this.scene.remove(e.o); this.extras = [];
    for (const k of s.extras || []) { const d = EXTRAS[k](), o = new T.Mesh(d.g, d.m); o.castShadow = true; o.matrixAutoUpdate = false; o.frustumCulled = false; o.visible = this.visible; this.scene.add(o); this.extras.push({ ...d, o }); }
    if (this.wings) { this.scene.remove(...this.wings); this.wings = null; }
  }
  // form 0 is the snake, 1 the dragon, 2 the elder dragon. Only snakes with a dragon entry in data.js can change.
  setForm(n) {
    const s = this.skin; if (!s.dragon) n = 0; if (this.form === n && this.formSkin === s) return; const u = this.u; this.form = n; this.formSkin = s; const d = s.dragon;
    if (this.kit) { this.scene.remove(...this.kit.all); this.kit = null; } u.uDrag.value = 0; u.uElder.value = 0; u.uScaly.value = u.uScalyV.value = n ? 1.45 : 1;
    this.head.geometry = headGeometry(s, this.lod, n); u.uPat.value = patternTexture(n ? dragonSkin(s) : s); if (!n) return;
    u.uAccent.value.set(d.acc); if (this.wings) { this.scene.remove(...this.wings); this.wings = null; }
    const K = this.kit = { all: [] }, m = K.m = new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide, roughness: .42, metalness: s.metal ? .45 : .05, emissive: s.glow || 0x000000, emissiveIntensity: 0 }), add = g => { const o = new T.Mesh(g, m); o.castShadow = true; o.receiveShadow = true; o.matrixAutoUpdate = false; o.frustumCulled = false; o.visible = this.visible; this.scene.add(o); K.all.push(o); return o; };
    K.plates = this.mk('plate', plateGeometry(s)); K.plates.visible = this.visible; K.all.push(K.plates); K.wings = [1, -1].map(() => add(wingGeometry(s))); if (!(s.extras || []).includes('legs')) K.legs = [1, -1].map(() => add(legGeometry(s))); if (!(s.extras || []).includes('sword')) K.tail = add(tailGeometry(s)); K.open = 0; K.flap = 0;
  }
  prepare(s, n) { headGeometry(s, this.lod, n); patternTexture(dragonSkin(s)); plateGeometry(s); wingGeometry(s); legGeometry(s); tailGeometry(s); }
  drawKit(st) {
    const K = this.kit, R = st.rad, g = this.u.uDrag.value = st.dragon ?? 1, D = st.len / R, al = this.u.uAlpha.value, at = d => { this.frame(clamp(d / D, 0, 1) * (NS - 1), st.len, R, _p, _s, _u, _f); }, dt = st.dt || .016, e = this.form > 1 ? st.elder ?? 1 : 0; this.u.uElder.value = e; K.m.transparent = al < .98; K.m.opacity = al; K.m.emissiveIntensity = (this.skin.glow ? .12 : 0) + e * .1;
    const want = st.fly > .3 || st.fast || st.spread ? 1 : .12; K.open += (want - K.open) * Math.min(1, dt * 5); K.flap += dt * lerp(1.6, st.fast ? 11 : 4.6, K.open); const o = K.open, fl = Math.sin(K.flap) * lerp(.05, .34, o) + lerp(.02, .1, o), lag = Math.sin(K.flap - .9) * .16 * o;
    at(4.7); const k = R * g * this.skin.dragon.span * (st.extra ?? 1); K.wings.forEach((w, i) => { const sd = i ? -1 : 1, c = Math.cos(fl), n = Math.sin(fl); _a.copy(_s).multiplyScalar(sd * c).addScaledVector(_u, n); _b.copy(_u).multiplyScalar(c).addScaledVector(_s, -sd * n); _c.copy(_f).addScaledVector(_u, lag).normalize(); w.matrix.makeBasis(_a, _b, sd > 0 ? _c : _c).setPosition(_q.copy(_p).addScaledVector(_u, R * 1.3).addScaledVector(_s, sd * R * .42)).scale(_q.set(k, k, k)); w.morphTargetInfluences[0] = 1 - o; w.matrixWorldNeedsUpdate = true; });
    if (K.legs) { at(5.5); const f = st.fly || 0, ph = (st.walk || 0) / R * 1.15; K.legs.forEach((l, i) => { const sd = i ? -1 : 1, q = ph + i * Math.PI, sw = Math.sin(q) * .42 * (1 - f) - f * .75, up = Math.max(0, Math.cos(q)) * .16 * (1 - f) + f * .1, c = Math.cos(sw), n = Math.sin(sw), z = R * g * (st.extra ?? 1); _a.copy(_s).multiplyScalar(sd * c).addScaledVector(_f, n); _c.copy(_f).multiplyScalar(c).addScaledVector(_s, -sd * n); l.matrix.makeBasis(_a, _u, _c).setPosition(_q.copy(_p).addScaledVector(_u, up * R)).scale(_q.set(z, z, z)); l.matrixWorldNeedsUpdate = true; }); }
    if (K.tail) { at(D - .55); const z = R * g * (st.extra ?? 1); K.tail.matrix.makeBasis(_s, _u, _f).setPosition(_p).scale(_q.set(z, z, z)); K.tail.matrixWorldNeedsUpdate = true; }
  }
  show(v) { if (this.visible === v) return; this.visible = v; if (this.kit) for (const o of this.kit.all) o.visible = v; this.body.visible = v; this.head.visible = v && !this.headless; for (const e of this.extras) e.o.visible = v; if (this.wings) for (const w of this.wings) w.visible = v; if (this.crown) this.crown.visible = v; }
  setHeadless(h) { this.headless = h; this.head.visible = this.visible && !h; this.u.uCut.value = h ? 0 : 1; }
  // sample(i, out) must write x, y, z and a girth multiplier for path sample i.
  // st: {rad, len, jaw, horns, spikes, wings, tongue, crown, pitch, time}
  update(sample, st) {
    const D = this.store.data, o = this.row * NS * 4, u = this.u, R = st.rad;
    for (let i = 0; i < NS; i++) sample(i, D, o + i * 4);
    u.uRad.value = R; u.uLen.value = st.len; u.uStart.value = this.headless ? 0 : HEAD * .985 * R; u.uJaw.value = (st.jaw || 0) * 1.05; u.uGrow.value.set(st.horns || 0, st.tongue || 0, smooth(.12, .5, st.jaw || 0)); u.uSpike.value = st.spikes || 0;
    if (!this.headless) {
      const f = 1.4 * R / st.len * (NS - 1); this.frame(f, st.len, R, _p, _s, _u, _f); if (st.dir !== undefined) { _f.set(Math.sin(st.dir), 0, Math.cos(st.dir)); }
      if (st.pitch) _f.y += st.pitch; _f.normalize(); _s.crossVectors(_u.set(0, 1, 0), _f).normalize(); _u.crossVectors(_f, _s); u.uHead.value.makeBasis(_s, _u, _f).setPosition(_p); this.hp = this.hp || new T.Vector3(); this.hp.copy(_p);
      this.crownWanted(st.crown); if (this.crown && this.crown.visible) { _m.makeBasis(_s, _u, _f).setPosition(_p.addScaledVector(_u, R * 1.42).addScaledVector(_f, -R * .55)); this.crown.matrix.copy(_m).scale(_p.set(R, R, R).multiplyScalar(.95)); this.crown.matrixWorldNeedsUpdate = true; }
    }
    for (const e of this.extras) {
      const d = e.tail ? (st.len / R - .75) : Math.min(e.d, st.len / R * .5), f = clamp(d * R / st.len, 0, .985) * (NS - 1); this.frame(f, st.len, R, _p, _s, _u, _f);
      if (e.wiggle) { const a = Math.sin(st.time * 14) * .12; _f.applyAxisAngle(_u, a); _s.applyAxisAngle(_u, a); }
      _m.makeBasis(_s, _u, _f).setPosition(_p.addScaledVector(_u, R * e.y)); const k = R * (e.tail ? .8 : 1) * (st.extra ?? 1); e.o.matrix.copy(_m).scale(_p.set(k, k, k)); e.o.matrixWorldNeedsUpdate = true;
    }
    if (this.kit) { this.drawKit(st); u.uSpike.value = 0; return; }
    if (st.wings > .01 && !this.wings) { const m = this.wingM = new T.MeshStandardMaterial({ vertexColors: true, color: this.skin.c, side: T.DoubleSide, roughness: .45, emissive: this.skin.glow || 0x000000, emissiveIntensity: this.skin.glow ? .25 : 0 }); this.wings = [1, -1].map(() => { const w = new T.Mesh(wingG(), m); w.castShadow = true; w.matrixAutoUpdate = false; w.frustumCulled = false; this.scene.add(w); return w; }); }
    if (this.wings) { const vis = this.visible && st.wings > .01; const f = 4.9 * R / st.len * (NS - 1); this.frame(f, st.len, R, _p, _s, _u, _f); const fl = Math.sin(st.time * (st.fast ? 15 : 6)) * (st.fast ? .5 : .28) + .3; this.wings.forEach((w, i) => { w.visible = vis; if (!vis) return; const sd = i ? -1 : 1, X = _s.clone().multiplyScalar(sd * Math.cos(fl)).addScaledVector(_u, Math.sin(fl)), Y = _u.clone().multiplyScalar(Math.cos(fl)).addScaledVector(_s, -sd * Math.sin(fl)); w.matrix.makeBasis(X, Y, _f).setPosition(_p.clone().addScaledVector(_u, R * 1.15)); const k = R * st.wings; w.matrix.scale(new T.Vector3(k, k, k)); w.matrixWorldNeedsUpdate = true; }); }
  }
  crownWanted(on) { if (on && !this.crown) { this.crown = new T.Mesh(crownG(), steelM); this.crown.matrixAutoUpdate = false; this.crown.frustumCulled = false; this.crown.castShadow = true; this.scene.add(this.crown); } if (this.crown) this.crown.visible = !!on && this.visible; }
  frame(f, len, R, p, s, u, fw) { // position and axes on the back of the snake at path sample f
    const D = this.store.data, o = this.row * NS * 4, at = (x, v) => { x = clamp(x, 0, NS - 1.001); const i = x | 0, t = x - i, a = o + i * 4; return v.set(lerp(D[a], D[a + 4], t), lerp(D[a + 1], D[a + 5], t), lerp(D[a + 2], D[a + 6], t)); };
    at(f - 1.5, fw); at(f + 1.5, u); fw.sub(u); if (fw.lengthSq() < 1e-8) fw.set(0, 0, 1); fw.normalize(); s.set(0, 1, 0).cross(fw).normalize(); u.crossVectors(fw, s); at(f, p); return p;
  }
  dispose() { if (this.kit) this.scene.remove(...this.kit.all); this.store.give(this.row); this.scene.remove(this.body, this.head); for (const e of this.extras) this.scene.remove(e.o); if (this.wings) this.scene.remove(...this.wings); if (this.crown) this.scene.remove(this.crown); this.body.material.dispose(); this.head.material.dispose(); this.body.customDepthMaterial.dispose(); this.head.customDepthMaterial.dispose(); }
}
