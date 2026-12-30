// The dragon each snake turns into: a longer head with horns, armour plates, wings, front claws and a tail tip.
// It keeps the snake's own face, colours and pattern, so you can still tell who he is.
import * as T from 'three';
import { TAU, clamp, lerp, smooth } from './noise.js';
import { Builder, col, shade } from './build.js';

// head outline: [distance from the old snout in head lengths, half width, height]
export const DPROF = [[-.165, .015, .02], [-.152, .22, .2], [-.12, .38, .33], [-.06, .48, .43], [0, .52, .44], [.1, .56, .43], [.2, .67, .5], [.3, .84, .68], [.4, 1.02, .86], [.52, 1.15, .9], [.66, 1.17, .84], [.84, .97, .74], [1, .79, .73]];
const memo = new Map(), once = (k, f) => { if (!memo.has(k)) memo.set(k, f()); return memo.get(k); };
let seed = 1; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;

// Horn shapes. Each line is one pair of horns: points (x is mirrored), thickness, and how ringed it is.
const HORNS = {
  swept: [[[[.5, .62, -2.1], [.74, 1.12, -2.75], [1.02, 1.36, -3.65], [1.16, 1.86, -4.55]], .22, .05], [[[.86, .3, -2.75], [1.2, .44, -3.25], [1.46, .66, -3.95]], .13, .03]],
  ram: [[[[.5, .62, -2.1], [.95, 1.3, -2.5], [1.55, 1.35, -3.2], [1.85, .85, -3.5], [1.9, .7, -2.95]], .27, .09]],
  coral: [[[[.48, .62, -2.1], [.66, 1.2, -2.7], [.95, 1.6, -3.4], [1.1, 2.1, -3.9]], .18, .02], [[[.68, 1.22, -2.75], [1.05, 1.5, -2.65], [1.25, 1.9, -2.8]], .11, 0], [[[.94, 1.6, -3.4], [1.35, 1.75, -3.6], [1.62, 2.05, -3.75]], .1, 0]],
  crystal: [[[[.44, .6, -2.05], [.62, 1.25, -2.65], [.8, 1.95, -3.3]], .24, 0], [[[.7, .5, -2.5], [1.02, .95, -3.15], [1.3, 1.45, -3.85]], .19, 0], [[[.9, .2, -2.8], [1.3, .35, -3.35], [1.62, .55, -3.95]], .14, 0]],
  flame: [[[[.42, .64, -2.0], [.62, 1.2, -2.5], [.74, 1.4, -3.3], [.7, 2.05, -4.1]], .2, .03], [[[.68, .5, -2.4], [1.0, .9, -2.95], [1.22, 1.0, -3.7], [1.3, 1.5, -4.4]], .16, .03], [[[.88, .2, -2.8], [1.25, .3, -3.3], [1.5, .55, -4.0]], .12, .03]],
  moon: [[[[.5, .62, -2.1], [.95, 1.05, -2.6], [1.3, 1.7, -2.75], [1.25, 2.4, -2.4]], .2, .02]],
};
const EXTRA = [[[[.24, .74, -1.95], [.34, 1.25, -2.55], [.48, 1.7, -3.3], [.52, 2.3, -3.95]], .16, .03]];

export function dragonHead(B, s, form, o) {
  const { surf, jw, J, q0, hi, HEAD } = o, d = s.dragon, h = s.head || {}, h0 = d.hc[0], h1 = d.hc[1], ice = d.horns === 'crystal', glow = s.gap || ice ? .35 : 0;
  for (const [pts, r, rip] of [...HORNS[d.horns], ...(form > 1 ? EXTRA : [])]) for (const sd of [-1, 1]) {
    const P = pts.map(p => [p[0] * sd, p[1] - .03, p[2]]), q = -P[0][2] / HEAD;
    B.tube(P, hi ? 26 : 12, ice ? 5 : 9, u => r * Math.pow(1 - u, ice ? .9 : .72) * (1 + rip * Math.sin(u * 60)) + .006, u => ({ c: shade(h0, h1, u * 1.25), k: [0, s.metal ? .5 : 0, ice ? .1 : .32, glow * u + (form > 1 ? .25 * u : 0)], j: J * jw(q) }));
  }
  if (!h.helm) for (const sd of [-1, 1]) { // a brow that frames the eye, ending in a short spike
    const P = [[0, .5], [.12, .68], [.24, .84], [.36, .96], [.47, 1.04], [.6, 1.1]].map(([q, f], i) => { const p = surf(q, f * .74); return [sd * p[0] * (i > 4 ? 1.16 : 1), p[1] + [-.05, -.02, .0, .02, .06, .34][i], p[2]]; });
    B.tube(P, hi ? 20 : 9, 8, u => .17 * Math.sin(Math.PI * clamp(.14 + u * .86)) * (1 - u * .35) + .005, u => { const t = u > .84; return t ? { c: shade(h0, h1, u), k: [0, 0, .35, 0], j: J * jw(.45) } : { c: [.5, .5, .5], uv: [1.2, .5], k: [3, s.metal || 0, .4, form > 1 ? .12 : .06], j: J * jw(.4) }; }, .8);
    // raised scales over the top of the head
    if (hi) for (let r = 0, q = -.08; q < .95; r++) { const st = lerp(.085, .115, q), n = Math.round(lerp(4, 8, clamp(q * 1.6))); for (let i = 0; i < n; i++) { const f = ((i + (r % 2) * .5) / n) * 1.25; if (sd < 0 && f < .01) continue; const p = surf(q, f * sd), n0 = surf(q, (f + .02) * sd), m0 = surf(q + .02, f * sd); if (q > .22 && q < .5 && f > .72) continue; const A = new T.Vector3(n0[0] - p[0], n0[1] - p[1], 0).normalize(), Z = new T.Vector3(m0[0] - p[0], m0[1] - p[1], m0[2] - p[2]).normalize(), N = new T.Vector3().crossVectors(A, Z); if (N.y < 0) N.negate(); const L = st * HEAD * 1.5, wd = .2 + .1 * clamp(q * 1.5), jit = .9 + .2 * rnd(); B.grid(3, 3, (t, u) => { const x = u * 2 - 1, w = t < .4 ? 1 : Math.max(0, 1 - Math.pow((t - .4) / .6, 1.8)), X = x * w * wd * .62, up = .012 + .055 * (1 - x * x) + .04 * t - (Math.abs(x) > .9 ? .03 : 0), k = jit * (.62 + .5 * (1 - Math.abs(x)) + .12 * t); return { p: [p[0] + A.x * X + Z.x * t * L + N.x * up, p[1] + A.y * X + Z.y * t * L + N.y * up, p[2] + Z.z * t * L + N.z * up], uv: [Math.max(0, q) * HEAD + .3, .5 + f * sd / TAU], c: [k, k, k], k: [3, s.metal || 0, s.rough ?? .36, form > 1 ? .22 * t : .05 * t], j: J * jw(q) }; }); } q += st; }
  }
  for (const sd of [-1, 1]) { // small cheek spikes, nostril ridges and side teeth that only show when he opens wide
    for (const [q, y, l, r] of [[.6, -.12, .75, .12], [.5, -.3, .5, .09]]) { const x = surf(q, 1.45)[0] * sd * .95, z = -q * HEAD; B.tube([[x, y, z], [x + sd * l * .45, y - .02, z - l * .5], [x + sd * l * .62, y + .1, z - l]], hi ? 10 : 6, 7, u => r * (1 - u) + .005, u => ({ c: shade(h0, h1, u * 1.2), k: [0, 0, .35, 0], j: .3 * jw(q) })); }
    if (!h.beak && !h.noNose) { const n = surf(q0 + .06, .6); B.tube([[sd * n[0] * .7, n[1] + .01, n[2] + .1], [sd * n[0] * 1.12, n[1] + .05, n[2] + .01], [sd * n[0] * 1.02, n[1] + .06, n[2] - .25]], 8, 7, u => .075 * Math.sin(Math.PI * clamp(.2 + u * .8)), () => ({ c: [.8, .8, .8], uv: [.4, .5], k: [3, s.metal || 0, .4, 0], j: J })); }
    if (!h.beak) for (let i = 0; i < 6; i++) for (const up of [1, 0]) { const q = q0 + .06 + i * .085 + (up ? .05 : 0), e = surf(q, up ? 1.4 : 1.9), len = (up ? .2 : .22) * (1 - i * .07), g = new T.ConeGeometry(.055, len, 6, 1); if (up) g.rotateX(Math.PI); g.translate(sd * e[0] * .84, e[1] + (up ? -len / 2 + .02 : len / 2 - .02), e[2]); B.add(g, () => ({ c: [.95, .9, .78], k: [0, 0, .25, 0], j: (up ? J : .8) * jw(q), b: [sd * e[0] * .82, e[1] + (up ? .06 : -.06), e[2], 3] })); }
    if (d.fins) for (let f = 0; f < 1; f++) { const ax = sd * .92, C = col(d.w[0]), E = col(d.w[1]); B.grid(8, 14, (a, b) => { const an = lerp(-.55, 1.15, b), spike = .8 + .2 * Math.pow(Math.abs(Math.cos(b * Math.PI * 3)), .7), r = a * 1.35 * spike, t = a * a; return { p: [ax + sd * Math.cos(an) * r * .72, .12 + Math.sin(an) * r, -2.75 - r * .72], c: [0, 1, 2].map(i => lerp(C[i], E[i], t) * (Math.abs(Math.cos(b * Math.PI * 3)) > .97 ? 1.35 : 1)), k: [0, 0, .5, form > 1 ? .2 * t : 0], j: J * .2 }; }); }
  }
  if (d.mane || form > 1) { // a mane down the neck: full for elders, short for those who have one early
    seed = 77; const n = form > 1 ? (hi ? 70 : 30) : 40, L = form > 1 ? 1.45 : .95, M = d.mane || [d.acc, 0xf8ffd8];
    for (let i = 0; i < n; i++) { const a = (rnd() - .5) * 2.1, z = -2.5 - rnd() * 2.1, l = L * (.65 + .6 * rnd()), x = Math.sin(a) * .86, y = Math.cos(a) * .76, w = (rnd() - .5) * .35, t0 = rnd(); B.tube([[x * .9, y * .92, z], [x * 1.2, y * 1.12 + .22 * l, z - .32 * l], [x * 1.32 + w * .5, y * 1.15 + .24 * l, z - .72 * l], [x * 1.25 + w, y * 1.05 + .3 * l, z - 1.15 * l]], 8, 5, u => .125 * Math.sin(Math.PI * clamp(.2 + u * .8)) + .004, u => ({ c: shade(M[0], M[1], .25 * t0 + u * u * .9), k: [0, 0, .55, form > 1 ? .22 : .04] }), .4); }
  }
}

// Big raised plates down the back, smaller ones beside them, and a row of curved spines.
export function plateGeometry(s) {
  return once('plate' + s.id, () => {
    const B = new Builder(), d = s.dragon, metal = s.metal || 0, hs = d.horns === 'crystal', LEN = 62; seed = 5; const shell = (s.extras || []).some(e => e === 'shell');
    const plate = (z, a, L, W, up, tip, seg = 4, dark = 1) => { // z is the distance from the snout, a the angle round the back
      const sx = Math.sin(a), cy = Math.cos(a), px = Math.sign(sx) * Math.pow(Math.abs(sx), .95) * 1.02, py = cy * .96, jit = dark * (.88 + rnd() * .22), v = .5 + a / TAU;
      B.grid(seg, seg, (t, u) => { const x = u * 2 - 1, w = t < .4 ? lerp(.8, 1, t / .4) : Math.max(0, 1 - Math.pow((t - .4) / .6, 1.8)), X = x * w * W * .5, lift = .02 + (1 - Math.pow(Math.abs(x), 1.5)) * .085 * (1 - t * .3) * up + t * .1 * up - (Math.abs(x) > .9 ? .05 : 0), k = jit * (.7 + .5 * (1 - Math.abs(x)) * (1 - .25 * t) + .18 * t); return { p: [px + cy * X + sx * lift, py - sx * X * .96 + cy * lift, -(z + t * L)], uv: [z + L * .5, v], c: [k, k, k], k: [3, metal, s.rough ?? .38, tip * smooth(.45, 1, t)], b: [px * .9, py * .9, -z, 1] }; });
    };
    let z = 3.05, row = 0; while (z < LEN - .5) { const far = z > 15, k = far ? 1.35 : lerp(1, 1.05, clamp((z - 5) / 10)), st = .29 * k, n = far ? 3 : 5, w = far ? .4 : .29, hid = shell && z > 4.9 && z < 8.4; if (!hid) for (let i = -n; i <= n; i++) { const a = (i + (row % 2) * .5) * w; if (a > 1.6 || (Math.abs(a) < .2 && row % 2 === 0)) continue; plate(z, a, .5 * k, .33 * k, .62, .04 + (Math.abs(a) > 1.2 ? .2 * d.stripe : 0), far ? 2 : 3); } if (!hid && row % 2 === 0) plate(z - .05, 0, .82 * k, .62 * k, 1.25, .1, far ? 3 : 4, .62); z += st; row++; }
    for (z = 2.9, row = 0; z < LEN - .4; row++) { const far = z > 15, k = Math.sin(Math.PI * Math.min(.62, .16 + (z - 2.9) / 21 * .8)), h = (.42 + .5 * k) * (row % 2 ? .82 : 1) * (hs ? 1.15 : 1), w = .19 + .1 * k; if (!(shell && z > 4.8 && z < 8.6)) { const z0 = z; B.grid(hs || far ? 3 : 6, hs || far ? 5 : 8, (t, u) => { const a = u * TAU, r = Math.pow(1 - t, .85); return { p: [Math.sin(a) * w * .3 * r, .9 + t * h, -(z0 + Math.pow(t, 1.5) * h * .75 - Math.cos(a) * w * r)], uv: [z0, .5], c: shade(d.sp[0], d.sp[1], t * 1.15), k: [0, metal * .6, hs ? .1 : .34, (hs || s.gap ? .3 : 0) * t], b: [0, .85, -z0, 1] }; }); } z += far ? 1 : .5 + .22 * k; }
    const g = B.done(); g.boundingSphere = new T.Sphere(new T.Vector3(), 1e6); return g;
  });
}

const rigid = B => { const g = B.done(); for (const n of ['uv', 'aK', 'aJaw', 'aBase']) g.deleteAttribute(n); return g; };
const soft = c => ({ c });
export function legGeometry(s) { // one front leg with three claws, 1 unit = body radius
  return once('leg' + s.id, () => {
    const B = new Builder(), d = s.dragon, a = d.leg?.[0] ?? s.a, b = d.leg?.[1] ?? s.b, sh = [.62, .78, .1], el = [1.55, 1.08, -.55], wr = [1.82, .42, .2], pw = [1.86, .2, .62];
    B.tube([sh, [1.1, 1.1, -.28], el], 12, 10, u => .46 - .22 * u + .09 * Math.sin(u * 3.1), (u, w) => soft(shade(a, b, .25 + .4 * Math.cos(w) + u * .2))); B.tube([el, [1.72, .8, -.3], wr, pw], 12, 9, u => .27 - .09 * u + .05 * Math.sin(u * 3.1), u => soft(shade(a, b, .2 + u * .3)));
    for (let i = -1; i <= 1; i++) { const q = i * .45, dx = Math.sin(q), dz = Math.cos(q), at = (l, y) => [pw[0] + dx * l, y, pw[2] + dz * l]; B.tube([pw, at(.32, .27), at(.62, .13)], 8, 7, u => .16 - .04 * u, () => soft(shade(a, b, .5))); B.tube([at(.55, .16), at(.8, .22), at(1.02, .13), at(1.14, .0)], 9, 7, u => .105 * (1 - Math.pow(u, 1.6)) + .004, u => soft(shade(d.hc[0], 0xfff4d8, .35 + u))); }
    for (let i = 0; i < 4; i++) { const t = .12 + i * .23, x = lerp(sh[0], el[0], t), y = lerp(sh[1], el[1], t) + .42 - t * .17, z = lerp(sh[2], el[2], t); B.grid(3, 4, (v, u) => { const w = (u * 2 - 1), W = v < .5 ? 1 : 1 - Math.pow((v - .5) * 2, 2); return { p: [x + v * .42, y + .08 * (1 - w * w) + v * .05, z + w * W * .26], c: shade(d.sp[0], d.sp[1], .2 + v * .5) }; }); }
    B.tube([el, [1.62, 1.28, -.8], [1.66, 1.5, -1.12]], 7, 6, u => .1 * (1 - u) + .004, u => soft(shade(d.hc[0], d.hc[1], u))); return rigid(B);
  });
}
export function wingGeometry(s) { // open, with a second shape for folded that the game blends towards
  return once('wing' + s.id, () => {
    const d = s.dragon, [m0, m1, bone] = d.w, arm = d.leg?.[0] ?? s.a, make = (el, wr, tips, root, bowH) => {
      const B = new Builder(), V = p => new T.Vector3(...p), E = V(el), W = V(wr), R0 = V(root), Tp = tips.map(V), bow = (a, b, v, h) => a.clone().lerp(b, v).add(new T.Vector3(0, Math.sin(v * Math.PI) * h, 0)), F = Tp.map((t, i) => v => bow(W, t, v, bowH - .07 * i));
      B.tube([[0, 0, 0], V([0, 0, 0]).lerp(E, .5).add(V([0, .16, 0])), E], 8, 8, u => .3 - .13 * u, u => soft(shade(arm, bone, u))); B.tube([E, E.clone().lerp(W, .5).add(V([0, .1, 0])), W], 8, 8, u => .19 - .05 * u, u => soft(shade(arm, bone, .5 + u))); F.forEach(f => B.tube([0, .25, .5, .75, 1].map(f), 12, 6, u => .1 * (1 - u) + .022, () => soft(col(bone))));
      B.tube([W, W.clone().add(V([.12, .4, .35])), W.clone().add(V([.3, .5, .8]))], 7, 6, u => .13 * (1 - u) + .004, u => soft(shade(d.hc[0], d.hc[1], u)));
      const ed = [...F, v => v < .5 ? bow(W, E, v * 2, 0) : E.clone().lerp(R0, v * 2 - 1)]; for (let i = 0; i < ed.length - 1; i++) B.grid(9, 8, (v, z) => { const vv = v * (1 - .22 * Math.sin(z * Math.PI) * v * v), p = ed[i](vv).lerp(ed[i + 1](vv), z); p.y -= Math.sin(z * Math.PI) * .2 * v; const vein = Math.pow(Math.abs(Math.sin(z * Math.PI * 3 + v * 2)), 14) * .3; return { p: p.toArray(), c: shade(m0, m1, Math.pow(v, 1.2) - vein * .5) }; }); return rigid(B);
    };
    const g = make([1.35, 1.25, -.7], [2.75, 1.75, .75], [[5.4, 1.5, .5], [5.5, .9, -1.7], [4.4, .5, -3.2], [2.8, .2, -3.7]], [.1, -.15, -2.6], .5), f = make([1.05, 1.0, -1.05], [1.2, 1.55, .35], [[1.75, 1.35, -3.5], [1.6, .95, -3.75], [1.35, .55, -3.6], [1.0, .2, -3.2]], [.1, -.15, -2.5], .3);
    g.morphAttributes.position = [f.attributes.position]; g.morphAttributes.normal = [f.attributes.normal]; return g;
  });
}
export function tailGeometry(s) { // sits on the end of the body, pointing back along -z
  return once('tail' + s.id, () => {
    const B = new Builder(), d = s.dragon, c0 = d.sp[0], c1 = d.sp[1], Y = .16, flat = (L, W, prof, x0 = 0, sk = 0, th = .2) => B.grid(12, 8, (v, u) => { const a = u * TAU, w = prof(v) * W; return { p: [x0 + sk * v * L + Math.cos(a) * w, Y + Math.sin(a) * w * th, .35 - v * L], c: shade(c0, c1, .25 + Math.abs(Math.cos(a)) * .5 + v * .3) }; }), leaf = v => Math.pow(Math.sin(Math.PI * clamp(.1 + v * .9)), .8);
    if (d.tail === 'leaf') { flat(2.5, .5, leaf); for (const k of [-1, 1]) flat(1.35, .22, leaf, k * .1, k * .38); }
    else if (d.tail === 'spade') flat(2.5, .8, v => v < .32 ? Math.pow(v / .32, .7) : Math.pow(Math.max(0, 1 - (v - .32) / .68), .85));
    else if (d.tail === 'club') { const g = new T.SphereGeometry(.56, 18, 12); g.scale(1, .75, 1.15); g.translate(0, .34, -.6); B.add(g, (x, y) => soft(shade(c0, c1, y * .8))); for (let i = 0; i < 9; i++) { const a = i / 9 * TAU, y = i % 2 ? .25 : .5, q = [Math.sin(a), Math.cos(a)]; B.tube([[q[0] * .42, y, -.6 + q[1] * .45], [q[0] * .8, y + .12, -.6 + q[1] * .85], [q[0] * 1.02, y + .24, -.6 + q[1] * 1.08]], 5, 6, u => .14 * (1 - u) + .004, u => soft(shade(d.hc[0], d.hc[1], u + .2))); } }
    else if (d.tail === 'fluke') for (const k of [-1, 1]) B.grid(10, 8, (v, u) => { const w = lerp(.5, .1, v) * (1 - .15 * Math.sin(u * 9)), x = k * v * 1.5, z = .2 - v * 1.5 - (u - .5) * w * 1.7; return { p: [x, Y + .08 * Math.sin(v * 3), z - .3], c: shade(d.w[0], d.w[1], v + .2) }; });
    else if (d.tail === 'crystal') for (const [x, y, l, r] of [[0, .25, 2.1, .3], [.5, .2, 1.35, .2], [-.5, .2, 1.35, .2], [.2, .7, 1.2, .18], [-.2, .7, 1.1, .17]]) B.tube([[x * .2, .16, .2], [x * .8, .16 + y * .5, -l * .55], [x * 1.3, .16 + y, -l]], 3, 5, u => r * (u < .4 ? .8 + u * .5 : (1 - u) / .6) + .004, u => soft(shade(c0, c1, u * 1.2)));
    else { seed = 9; for (let i = 0; i < 26; i++) { const x = (rnd() - .5) * 1.5, y = rnd() * .8, l = 1.5 + rnd() * 1.2, w = (rnd() - .5) * .5; B.tube([[x * .15, .15, .3], [x * .6, .15 + y * .5, -l * .3], [x + w * .4, .15 + y * .9, -l * .65], [x * .8 + w, .15 + y * 1.1, -l]], 8, 5, u => .14 * Math.sin(Math.PI * clamp(.15 + u * .85)) + .004, u => soft(shade(c0, c1, u * u + .15 * rnd())), .5); } } // flame
    return rigid(B);
  });
}
