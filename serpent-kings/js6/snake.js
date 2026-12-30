// One snake in the game: where it is, how big it is, and the trail its body follows.
import { TAU, clamp, lerp, smooth, angDiff } from './noise.js';
import { NS, HEAD } from './serpent.js';
import { evoAt } from './data.js';

const DS = .22, N = 1000;
export class Trail {
  constructor() { this.b = new Float32Array(N * 2); this.h = 0; this.acc = 0; this.travel = 0; this.x = this.z = 0; this.ver = 0; }
  init(x, z, dir) { const s = Math.sin(dir), c = Math.cos(dir); for (let i = 0; i < N; i++) { const k = ((this.h - i) % N + N) % N; this.b[k * 2] = x - s * i * DS; this.b[k * 2 + 1] = z - c * i * DS; } this.acc = 0; this.x = x; this.z = z; this.ver++; }
  move(x, z) { const dx = x - this.x, dz = z - this.z, s = Math.hypot(dx, dz); if (s < 1e-6) return; this.travel += s; let left = this.acc + s; while (left >= DS) { left -= DS; const t = 1 - left / s; this.h = (this.h + 1) % N; this.b[this.h * 2] = this.x + dx * t; this.b[this.h * 2 + 1] = this.z + dz * t; } this.acc = left; this.x = x; this.z = z; }
  at(d, o) { let ax, az, bx, bz, t; const b = this.b; if (d <= this.acc) { ax = this.x; az = this.z; bx = b[this.h * 2]; bz = b[this.h * 2 + 1]; t = this.acc > 1e-5 ? Math.max(d, 0) / this.acc : 0; } else { const k = Math.min((d - this.acc) / DS, N - 3), i = k | 0, p = (this.h - i + N) % N, q = (this.h - i - 1 + N) % N; t = k - i; ax = b[p * 2]; az = b[p * 2 + 1]; bx = b[q * 2]; bz = b[q * 2 + 1]; } o.x = ax + (bx - ax) * t; o.z = az + (bz - az) * t; return o; }
}
export const radOf = l => Math.min(2.3, .42 + .082 * Math.sqrt(l));
export const lenOf = l => radOf(l) * Math.min(62, 12 + 1.5 * Math.pow(l, .55)); // in body radii: 20 at level 20, 31 at 100, 40 at 200, 58 at 500

const A = {}, B = {}, C = {};
export class Snake {
  constructor(id) { this.id = id; this.trail = new Trail(); this.pos = this.trail; this.bulges = []; this.alive = false; this.view = null; this.st = {}; }
  reset({ x = 0, z = 0, ...o }) {
    Object.assign(this, { player: false, boss: false, king: false, giant: false, name: '', lvl: 3, xp: 0, pend: 0, dir: 0, want: 0, boost: false, stam: 1, tired: false, slow: 0, stun: 0, frozen: 0, web: 0, inv: 0, panic: 0, hidden: 0, armour: 0, spin: 0, spinA: 0, under: false, emerge: -1e6, dive: 1e6, hot: 0, evo: 0, evoT: [0, 0, 0], jaw: 0, jawT: 0, chomp: 0, eaten: null, tint: 0, tintC: [1, 1, 1], push: { x: 0, z: 0 }, alive: true, ai: null, face: null, headUp: .42, mul: 1, fixed: null, alpha: 1, hearts: 0, singe: 0, cut: 0, jewel: false, born: 0, rear: 0, dip: 0, spread: false }, o);
    this.trail.init(x, z, this.dir); this.speed = 0; this.want = this.dir; this.bulges.length = 0; this.rad = this.fixed ? this.fixed.rad : radOf(this.lvl); this.len = this.fixed ? this.fixed.len : lenOf(this.lvl); this.evo = evoAt(this.lvl, this.player ? 7 : 3); this.settle(); return this;
  }
  settle() { this.evoT = [0, 1, 2].map(i => this.evo > i ? 1 : 0); this.form = this.evo > 6 ? 2 : this.evo > 3 ? 1 : 0; this.dragonT = this.form ? 1 : 0; this.elderT = this.form > 1 ? 1 : 0; this.fly = this.evo > 5 ? 1 : 0; } // put every change he has earned straight on
  get airborne() { return this.fly > .5; }
  get x() { return this.trail.x; } get z() { return this.trail.z; }
  surface() { this.under = false; this.emerge = this.trail.travel; }
  sink() { this.under = true; this.dive = this.trail.travel; }
  grow(dt) { const r = this.fixed ? this.fixed.rad : radOf(this.lvl), full = this.fixed ? this.fixed.len : lenOf(this.lvl); let l = full; if (this.cut) { this.cut += dt * this.rad * .3; if (this.cut >= full) this.cut = 0; else l = this.cut; } const k = 1 - Math.exp(-dt * 5); this.rad += (r - this.rad) * k; this.len += (l * (this.spin > 0 ? .42 : 1) - this.len) * (this.spin > 0 ? 1 - Math.exp(-dt * 12) : k); }
  // How far underground the body is at distance d behind the head: 0 on the surface, 1 fully under.
  get dug() { const t = this.trail.travel, l = this.len + this.rad * 4; return t - this.emerge < l || (this.dive < 1e5 && (this.under || t - this.dive < l)); }
  depth(d) { const t = this.trail.travel - d, w = this.rad * 3.2, up = 1 - smooth(0, w, t - this.emerge), dn = smooth(0, w, t - this.dive); return this.dive < this.emerge ? Math.min(up, dn) : Math.max(up, dn); }
  // Distance along the body of the first part within reach of a point, or -1.
  // The box around the whole body, refreshed a few times a second, so far-away snakes are skipped at once.
  box() {
    const T = this.trail, B = this.bb || (this.bb = { x0: 0, x1: 0, z0: 0, z1: 0, n: 0, ver: -1 }); if (B.ver === T.ver && T.travel - B.n < .8 && this.len - B.len < .8) return B; B.ver = T.ver; B.n = T.travel; B.len = this.len; const st = Math.max(1, this.len / 48), m = st + this.rad + 1.2; B.x0 = B.x1 = this.x; B.z0 = B.z1 = this.z;
    for (let d = st; d < this.len + st; d += st) { T.at(d, A); if (A.x < B.x0) B.x0 = A.x; else if (A.x > B.x1) B.x1 = A.x; if (A.z < B.z0) B.z0 = A.z; else if (A.z > B.z1) B.z1 = A.z; } B.x0 -= m; B.x1 += m; B.z0 -= m; B.z1 += m; return B;
  }
  boxGap(x, z) { const B = this.box(); return Math.hypot(Math.max(B.x0 - x, 0, x - B.x1), Math.max(B.z0 - z, 0, z - B.z1)); }
  touch(x, z, reach) {
    if (this.boxGap(x, z) > reach) return -1; const dug = this.dug, step = Math.max(.35, this.rad * .75);
    for (let d = 0; d < this.len;) { this.trail.at(d, A); const back = (this.len - d) / this.rad, w = this.rad * Math.min(1, .35 + back * .16), l = Math.hypot(A.x - x, A.z - z); if (l < reach + w && !(dug && this.depth(d) > .5)) { this.hitX = A.x; this.hitZ = A.z; return d; } d += Math.max(step, l - reach - this.rad); } return -1; // the body cannot come closer faster than its own length, so jump ahead
  }
  sampler(time) {
    const R = this.rad, L = this.len, T = this.trail, up = (this.headUp + this.jaw * .5) * R, trav = T.travel, k = .62 / R, amp = (this.boss ? .25 : .34) * R, dug = this.dug, E = this.eaten, fly = this.fly * R, rear = this.rear * R, dip = this.dip;
    return (i, D, o) => {
      const d = i / (NS - 1) * L; T.at(d, A); T.at(Math.max(0, d - .35), B); T.at(d + .35, C); let dx = B.x - C.x, dz = B.z - C.z; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
      const w = Math.sin((trav - d) * k) * amp * smooth(0, 5 * R, d); let x = A.x + dz * w, z = A.z - dx * w, y = up * Math.exp(-((d / (2.5 * R)) ** 2)), g = 1; if (rear) y += rear * Math.exp(-((d / (3.4 * R)) ** 2)); if (fly) y += fly * (1.75 + .32 * Math.sin(time * 1.7 - d / R * .42)) * (1 - dip * .82 * Math.exp(-((d / (6 * R)) ** 2))); if (dug) y -= this.depth(d) * R * 3.4;
      for (const b of this.bulges) { const e = (d - b.d) / (R * 1.5); if (e * e < 9) g += b.s * Math.exp(-e * e); }
      if (E) { const f = 1 - d / L, e = clamp(E.t / E.dur * 1.75 - (E.rev ? 1 - f : f) * .75); const q = e * e; x = lerp(x, E.by.x, q); z = lerp(z, E.by.z, q); y = lerp(y, E.by.rad * .5, q); g *= 1 - q * .8; }
      D[o] = x; D[o + 1] = y; D[o + 2] = z; D[o + 3] = g;
    };
  }
  draw(dt, time) {
    const v = this.view; if (!v) return; const st = this.st, near = this.inView !== false; if (this.player) v.setForm(this.form); v.show(near && !(this.under && this.trail.travel - this.dive > this.len + this.rad * 3)); if (!v.visible) return;
    for (let i = 0; i < 3; i++) { const t = this.evo > i ? 1 : 0; this.evoT[i] += (t - this.evoT[i]) * (1 - Math.exp(-dt * 5)); }
    st.rad = this.rad; st.len = Math.max(this.len, this.rad * 5); st.jaw = this.jaw; st.horns = this.evoT[0]; st.spikes = this.evoT[1]; st.wings = this.boss ? 0 : this.evoT[2]; st.crown = this.king; st.time = time; st.fast = this.boost; st.extra = this.spin > 0 ? 1.55 : 1; st.spin = this.spin > 0 ? this.spinA : 0;
    const tq = (time * .7 + this.id * 1.7) % 1.9; st.tongue = this.jaw > .2 ? .5 : tq < .5 ? Math.abs(Math.sin(tq * TAU * 3)) : 0; st.dir = this.face ?? undefined; st.pitch = this.jaw * .16 + this.rear * .12 - this.dip * this.fly * .3; st.dragon = this.dragonT; st.elder = this.elderT; st.fly = this.fly; st.walk = this.trail.travel; st.spread = this.spread; st.dt = dt;
    v.update(this.sampler(time), st); const t = v.u.uTint.value; const fz = this.frozen > 0 ? .55 : 0; if (this.tint > 0) t.set(...this.tintC, clamp(this.tint)); else t.set(.62, .88, 1, fz); v.u.uAlpha.value += ((this.hidden > 0 ? .3 : 1) * this.alpha - v.u.uAlpha.value) * Math.min(1, dt * 9);
  }
}
