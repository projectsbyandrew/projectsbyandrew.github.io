// Boss fights: dodge the attack, then bite the glowing crystals on its back.
import * as T from 'three';
import { TAU, clamp, lerp, smooth, angDiff } from './noise.js';
import { P, D, ORB } from './fx.js';
import { BOSS_SKINS } from './data.js';
export const RING = 20;
const SET = {
  volcano: { col: 0xff5a18, gem: 0xffb030, atk: ['charge', 'spit', 'wave'] },
  jungle: { col: 0xa0e030, gem: 0xff60a0, atk: ['burrow', 'spit', 'charge'] },
  reef: { col: 0x40e8ff, gem: 0xc070ff, atk: ['beam', 'bubbles', 'wave', 'charge'] },
};
const o1 = {}, wc = new T.Color(), C = h => new T.Color(h), RED = C(0xff4030);

export class Boss {
  constructor(g, arena, crown, snake) {
    this.g = g; this.kind = arena.id; this.set = SET[arena.id]; this.m = crown.boss * arena.tough; this.tier = g.crownIdx; this.s = snake;
    const n = Math.min(7, 5 + this.tier + arena.crystals); snake.reset({ boss: true, name: arena.boss, lvl: 999, dir: 0, x: 0, z: -RING * .55, fixed: { rad: 2.05, len: 30 + n * 2.2 }, headUp: .5 }); snake.rad = 2.05; snake.len = snake.fixed.len; snake.emerge = 0; snake.evo = 2; snake.evoT = [1, 1, 0]; snake.speed = 7;
    this.total = n; this.spots = [...Array(n)].map((_, i) => ({ f: lerp(.2, .8, i / (n - 1)), hp: g.player.lvl >= crown.target ? 1 : 2, on: true, x: 0, z: 0, hit: 0 })); this.max = this.spots.reduce((a, s) => a + s.hp, 0) + 1;
    this.state = 'enter'; this.t = 0; this.last = ''; this.shots = []; this.waves = []; this.mines = []; this.beam = null; this.turn = 1; this.stagger = 0; this.angry = 0; this.guard = 0; this.gem = C(this.set.gem); this.col = C(this.set.col); this.crystalsOn = false;
  }
  get hp() { return this.spots.reduce((a, s) => a + (s.on ? s.hp : 0), 0) + 1; }
  go(st) { this.state = st; this.t = 0; }
  zap() { this.stagger = Math.max(this.stagger, 1.6); this.s.tint = .6; this.s.tintC = [1, .95, .6]; }
  chill(g, p, R) { if (this.stagger <= 0 && Math.hypot(p.x - this.s.x, p.z - this.s.z) < R + 4) { this.stagger = 2; this.s.tint = .8; this.s.tintC = [.6, .9, 1]; } }
  update(dt) {
    const g = this.g, s = this.s, p = g.player, sp = this.m * (1 + this.angry * .08); this.t += dt; if (this.guard > 0 && this.state !== 'dizzy') this.guard -= dt; if (this.stagger > 0) { this.stagger -= dt; dt *= .35; }
    const toP = Math.atan2(p.x - s.x, p.z - s.z); s.face = null; s.jawT = 0; let v = 7.6 * sp, tr = 1.5;
    if (this.state === 'enter') { s.want = Math.atan2(-s.x + Math.sin(this.t) * 6, -s.z + 6); v = 9; if (this.t > .5 && !this.roared) { this.roared = 1; g.sfx('roar'); g.shake(1); } if (this.t > .3 && this.t < 1.6) s.jawT = 1; if (this.t > 2.4) this.go('roam'); }
    else if (this.state === 'roam') {
      const a = Math.atan2(s.x, s.z), r = Math.hypot(s.x, s.z), tx = Math.sin(a + this.turn * .7) * 12, tz = Math.cos(a + this.turn * .7) * 12; s.want = Math.atan2(tx - s.x, tz - s.z) + Math.sin(this.t * 2.1) * .5; if (r > RING - 3) tr = 3;
      if (this.t > (this.tier ? 1.9 : 2.5) / sp && p.alive) { const L = this.set.atk.filter(x => x !== this.last); this.last = L[(Math.random() * L.length) | 0]; this.go('tele_' + this.last); this.init(); }
    } else if (this.state === 'tele_charge') { v = 2.2; tr = 4; if (this.t < .75 / sp) s.want = toP; s.jawT = .7; const L = 34, dir = this.t < .75 / sp ? s.dir : this.lock ?? (this.lock = s.dir), k = this.t / (1.25 / sp); g.lane(s.x, s.z, dir, L, s.rad * 1.15, RED, .85, k); if (k >= 1) { s.dir = s.want = dir; this.go('charge'); g.sfx('dash'); } }
    else if (this.state === 'charge') { v = 27; tr = 0; s.jawT = 1; g.fx.trail(s, this.set.col, 3); if (Math.hypot(s.x, s.z) > RING - .5 && this.t > .25 || this.t > 1.5) { g.shake(.8); g.sfx('slam'); g.fx.ring(s.x, s.z, 7, this.set.col); this.lock = undefined; this.go('tired'); } }
    else if (this.state === 'tired') { v = 2.4; s.want = Math.atan2(-s.x, -s.z); tr = 2; if (this.t > 1.7 / sp) this.next(); }
    else if (this.state === 'tele_spit') { v = 3; s.want = toP; tr = 2.4; s.jawT = clamp(this.t * 2.5); if (this.t > .55) { this.spit(); this.go('spit'); } }
    else if (this.state === 'spit') { v = 4; s.want = toP + 1.2; s.jawT = this.t < .3 ? 1 : 0; if (this.t > .75 / sp && this.volley-- > 0) { this.spit(); this.t = 0; } else if (this.t > 1.5) this.next(); }
    else if (this.state === 'tele_wave') { v = 1.5; s.want = toP; s.jawT = clamp(this.t * 1.6); if (Math.random() < dt * 40) { const a = Math.random() * TAU; g.parts.add({ x: s.x + Math.cos(a) * 6, z: s.z + Math.sin(a) * 6, y: 1, vx: -Math.cos(a) * 9, vz: -Math.sin(a) * 9, s: .4, life: .6, c: this.set.col }); } if (this.t > 1 / sp) { this.wave(toP); this.go('wave'); } }
    else if (this.state === 'wave') { v = 3; if (this.t > 1.25 / sp && this.volley-- > 0) { this.wave(toP); this.t = 0; } else if (this.t > 1.9) this.next(); }
    else if (this.state === 'tele_burrow') { v = 9; if (!s.under) { s.sink(); g.fx.dirt(s.x, s.z, 2.2, 40); g.shake(.5); g.sfx('dig'); this.bx = s.x; this.bz = s.z; } if (this.t > 1.5) this.go('hunt'); s.want = Math.atan2(-s.x, -s.z); }
    else if (this.state === 'hunt') { v = 0; const lock = this.t > 2.0 / sp; if (!lock) { const d = Math.hypot(p.x - this.bx, p.z - this.bz) || 1, q = Math.min(d, 13 * dt * sp); this.bx += (p.x - this.bx) / d * q; this.bz += (p.z - this.bz) / d * q; } if (Math.random() < dt * 24) g.fx.dirt(this.bx + (Math.random() - .5) * 3, this.bz + (Math.random() - .5) * 3, 1.2, 1); g.shake(.12); const k = clamp((this.t - 2.0 / sp) / .75); g.decal(D.CIRCLE, this.bx, this.bz, 4.4, 4.4, 0, RED, .9, k); if (k >= 1) this.erupt(); }
    else if (this.state === 'erupt') { v = 11; s.jawT = 1; s.want = s.dir + .02; if (this.t > 1.1) { if (this.volley-- > 0) this.go('tele_burrow'); else this.go('tired'); } }
    else if (this.state === 'tele_beam') { v = 1; tr = 0; const k = this.t / (1.05 / sp); if (k < .65) this.aim = toP - this.sweep * .85; s.face = this.aim; s.jawT = clamp(k * 1.4); g.lane(s.x, s.z, this.aim, 38, .7, RED, .8, k); const a = .5 + .5 * Math.sin(this.t * 30); g.orbs3.push([s.x + Math.sin(this.aim) * 2.4, 1.6, s.z + Math.cos(this.aim) * 2.4, .5 + k * .7 + a * .15, this.col, ORB.FIRE, 0]); if (k >= 1) { this.go('beam'); g.sfx('beam'); } }
    else if (this.state === 'beam') { v = 0; tr = 0; const k = this.t / (1.9 / Math.sqrt(sp)); this.aim += this.sweep * dt * (1.9 / (1.9 / Math.sqrt(sp))) * 1.05; s.face = this.aim; s.jawT = 1; const sx = Math.sin(this.aim), cz = Math.cos(this.aim), x = s.x + sx * 2, z = s.z + cz * 2, a = clamp(Math.min(k * 10, (1 - k) * 8)); g.decal(D.BEAM, x + sx * 19, z + cz * 19, 1.5, 19, this.aim, this.col, 1, a, 0, 0, 1.3); g.decal(D.SPOT, x + sx * 19, z + cz * 19, 3.4, 20, this.aim, this.col, .5, a, 1); if (Math.random() < dt * 50) { const q = Math.random() * 36; g.parts.add({ x: x + sx * q, z: z + cz * q, y: 1, vx: (Math.random() - .5) * 6, vz: (Math.random() - .5) * 6, vy: 4, g: 9, s: .25, life: .5, c: 0xc0ffff }); } g.shake(.18); const px = p.x - x, pz = p.z - z, al = px * sx + pz * cz, off = Math.abs(px * cz - pz * sx); if (a > .6 && al > 0 && off < 1.05 + p.rad * .5) g.hurt(this.aim + Math.PI / 2 * Math.sign(this.sweep)); if (k >= 1) this.next(); }
    else if (this.state === 'tele_bubbles') { v = 4; s.want = toP; s.jawT = 1; if (this.t > .5) { const n = 4 + this.tier * 2; for (let i = 0; i < n; i++) { const a = s.dir + (i - (n - 1) / 2) * .42; this.mines.push({ x: s.x + Math.sin(a) * 3, z: s.z + Math.cos(a) * 3, vx: Math.sin(a) * 11, vz: Math.cos(a) * 11, r: 1.15, t: 7 + Math.random() * 2, k: Math.random() }); } g.sfx('bubble'); this.go('bubbles'); } }
    else if (this.state === 'bubbles') { v = 7 * sp; s.want = s.dir + this.turn * .5; if (this.t > 2.2) this.next(); }
    else if (this.state === 'dizzy') { v = .4; tr = .4; s.jawT = .45 + .25 * Math.sin(this.t * 5); s.headUp = lerp(s.headUp, .1, .05); if (Math.random() < dt * 9) g.parts.add({ x: s.x + Math.cos(this.t * 4) * 2.4, z: s.z + Math.sin(this.t * 4) * 2.4, y: 3.4, t: P.SPARK, s: .6, life: .7, c: 0xffe880 }); g.decal(D.WAVE, s.x, s.z, 4 - (this.t * 3 % 2), 4 - (this.t * 3 % 2), 0, C(0xffe060), .9, 1, 9, -1); if (this.t > 8) { s.headUp = .5; const q = this.spots[(Math.random() * this.spots.length) | 0]; q.on = true; q.hp = 1; g.toast(this.s.name + ' woke up', 'Break one more crystal'); g.sfx('roar'); g.shake(.8); this.go('roam'); } }
    else if (this.state === 'dead') { v = 0; tr = 0; s.jawT = 1; }
    if (this.state !== 'hunt') { // move
      const d = angDiff(s.dir, s.want); s.dir += clamp(d, -tr * dt, tr * dt); if (this.stagger > 0) v *= .5; const nx = s.x + Math.sin(s.dir) * v * dt, nz = s.z + Math.cos(s.dir) * v * dt, r = Math.hypot(nx, nz), q = r > RING ? RING / r : 1; s.speed = v; s.trail.move(nx * q, nz * q);
    }
    s.jaw += (s.jawT - s.jaw) * Math.min(1, dt * 9); s.grow(dt); if (s.tint > 0) s.tint -= dt * 1.6; s.emerge === 0 && this.t < 1.8 && this.state === 'enter' && Math.random() < dt * 30 && g.fx.dirt(0, -RING * .55, 2, 2);
    this.hazards(dt); this.contact();
  }
  next() { this.lock = undefined; this.turn = Math.random() < .5 ? -1 : 1; this.go('roam'); }
  init() { this.volley = this.angry > 2 ? 1 + this.tier : this.tier; this.sweep = Math.random() < .5 ? -1 : 1; this.lock = undefined; if (this.last === 'spit') this.volley = 1 + this.tier; }
  spit() { const g = this.g, s = this.s, p = g.player, n = 3 + this.tier + (this.angry > 2 ? 1 : 0); g.sfx('spit'); for (let i = 0; i < n; i++) { let x, z; if (!i) { x = p.x + Math.sin(p.dir) * p.speed * .75; z = p.z + Math.cos(p.dir) * p.speed * .75; } else { const a = Math.random() * TAU, r = 3 + Math.random() * 7; x = p.x + Math.cos(a) * r; z = p.z + Math.sin(a) * r; } const q = Math.hypot(x, z); if (q > RING - 1) { x *= (RING - 1) / q; z *= (RING - 1) / q; } this.shots.push({ sx: s.x + Math.sin(s.dir) * 2, sz: s.z + Math.cos(s.dir) * 2, x, z, t: 0, d: 1.15 + i * .1, r: 2.3, k: Math.random() }); } }
  wave(a) { this.waves.push({ x: this.s.x, z: this.s.z, r: 1, gap: a + (Math.random() - .5) * 1.8, w: .5 - this.tier * .06, hit: false }); this.g.sfx('slam'); this.g.shake(.7); }
  erupt() { const g = this.g, s = this.s, p = g.player, a = Math.random() * TAU; s.dir = s.want = a; s.trail.init(this.bx, this.bz, a); s.surface(); s.dive = 1e6; g.fx.dirt(this.bx, this.bz, 3, 70); g.shake(1.1); g.sfx('slam'); g.sfx('roar'); if (Math.hypot(p.x - this.bx, p.z - this.bz) < 4.2 + p.rad * .4) g.hurt(Math.atan2(p.x - this.bx, p.z - this.bz)); this.go('erupt'); }
  hazards(dt) {
    const g = this.g, p = g.player;
    this.shots = this.shots.filter(b => { b.t += dt; const k = b.t / b.d; g.decal(D.CIRCLE, b.x, b.z, b.r, b.r, 0, RED, .85, clamp(k)); if (k < 1) { const x = lerp(b.sx, b.x, k), z = lerp(b.sz, b.z, k), y = 1.6 + Math.sin(k * Math.PI) * 6 - k * 1.2; g.orbs3.push([x, y, z, .62, this.col, ORB.FIRE, b.k]); if (Math.random() < dt * 40) g.parts.add({ x, y, z, s: .7, life: .45, c: this.set.col, a: .8 }); return true; } if (Math.hypot(p.x - b.x, p.z - b.z) < b.r + p.rad * .4) g.hurt(Math.atan2(p.x - b.x, p.z - b.z)); g.fx.boom(b.x, b.z, b.r, this.set.col); g.sfx('boom'); if (this.kind !== 'reef') g.patches.push({ x: b.x, z: b.z, r: b.r * .8, t: this.kind === 'jungle' ? 4 : 2, max: 4, own: this.s, kind: this.kind === 'jungle' ? 'goo' : 'fire', k: b.k }); return false; });
    this.waves = this.waves.filter(w => { const r0 = w.r; w.r += dt * 10.5 * Math.sqrt(this.m); g.decal(D.WAVE, w.x, w.z, w.r, w.r, 0, this.col, 1, 1, w.gap, w.w); const dx = p.x - w.x, dz = p.z - w.z, d = Math.hypot(dx, dz); if (!w.hit && d > r0 - 1.1 && d < w.r + .2) { const a = Math.atan2(dx, dz), q = Math.min(Math.abs(angDiff(a, w.gap)), Math.abs(angDiff(a, w.gap + Math.PI))); if (q > w.w + .06 && p.inv <= 0) { w.hit = true; g.hurt(a); } } return w.r < 34; });
    this.mines = this.mines.filter(b => { b.t -= dt; const dx = p.x - b.x, dz = p.z - b.z, d = Math.hypot(dx, dz) || 1, f = Math.exp(-dt * 1.6); b.vx = b.vx * f + dx / d * dt * 6.4 * this.m; b.vz = b.vz * f + dz / d * dt * 6.4 * this.m; b.x += b.vx * dt; b.z += b.vz * dt; g.orbs3.push([b.x, 1.1 + Math.sin(b.t * 3) * .15, b.z, b.r, this.col, ORB.BUBBLE, b.k]); g.decal(D.SPOT, b.x, b.z, 1.6, 1.6, 0, RED, .5, 1, .5); const hit = d < b.r + p.rad * .5; if (hit && p.inv <= 0) g.hurt(Math.atan2(dx, dz)); if (hit || b.t <= 0) { g.parts.burst(10, { x: b.x, z: b.z, y: 1, t: P.BUBBLE, s: .3, c: 0xc0ffff, life: .6 }, 5, .5); g.sfx('pop'); return false; } return true; });
  }
  contact() {
    const g = this.g, s = this.s, p = g.player; let i = 0; for (const c of this.spots) { const f = c.f * (NSM), d = c.f * s.len; s.trail.at(d, o1); const dep = s.dug ? s.depth(d) : 0; c.x = o1.x; c.z = o1.z; c.up = dep < .4; c.d = d; if (c.hit > 0) c.hit -= .03; i++; }
    if (!p.alive || p.under || this.state === 'dead') return;
    if (this.state === 'dizzy') { if (Math.hypot(p.x - s.x, p.z - s.z) < s.rad * 1.5 + p.rad + .6) { this.go('dead'); g.bossDown(); } return; }
    if (this.state === 'enter' && this.t < 1.5) return;
    if (this.guard <= 0) for (const c of this.spots) if (c.on && c.up && Math.hypot(p.x - c.x, p.z - c.z) < s.rad * 1.15 + p.rad * 1.05 + .25 && g.biteT <= 0) return this.bite(c);
    if (s.under) return; const t = s.touch(p.x, p.z, p.rad * .55); if (t < 0) return; const head = t < s.rad * 2.6, a = Math.atan2(p.x - s.hitX, p.z - s.hitZ);
    if ((head && this.state !== 'tired' && this.stagger <= 0 && (this.tier || this.state !== 'roam')) || this.state === 'charge') g.hurt(a); else g.bounce(p, a);
  }
  bite(c) {
    const g = this.g, s = this.s, p = g.player; c.hp -= 1; c.hit = 1; g.biteT = .55; p.jaw = 1; p.chomp = .2; s.tint = .85; s.tintC = [1, 1, 1]; const a = Math.atan2(p.x - c.x, p.z - c.z); g.knock(p, Math.sin(a), Math.cos(a), 15, 0); p.inv = Math.max(p.inv, .9); this.guard = c.hp > 0 ? .5 : 3.2; g.stop(.09); g.shake(.8); g.sfx('crystal'); g.parts.burst(c.hp > 0 ? 14 : 34, { x: c.x, z: c.z, y: 2.6, t: P.SHARD, c: this.set.gem, s: .36, life: 1, g: 13, k: 1.5 }, 9, 1); g.fx.ring(c.x, c.z, 5, this.set.gem);
    if (c.hp > 0) { g.pop(c.x, c.z, 'Crack!', '#ffffff'); return; }
    c.on = false; this.angry++; g.pop(c.x, c.z, 'Smash!', '#ffe070', 1); s.fixed.len = Math.max(20, s.fixed.len - 2); g.sfx('roar'); this.stagger = 0; for (let i = 0; i < 6; i++) g.dropOrb(c.x + (Math.random() - .5) * 4, c.z + (Math.random() - .5) * 4, 1);
    const left = this.spots.filter(q => q.on).length; if (!left) { this.go('dizzy'); this.shots = []; this.waves = []; this.mines = []; g.toast('Bite its head!', 'Quick, before it wakes up', 1); g.sfx('dizzy'); } else if (!['hunt', 'tele_burrow', 'erupt'].includes(this.state)) { this.next(); this.t = 1.2; }
  }
  draw(dt, time) { // crystals ride on the back of the boss
    const g = this.g, s = this.s, L = g.crystals.list; const v = s.view; this.spots.forEach((c, i) => { const m = L[i]; m.visible = c.on && c.up && s.alive; if (!m.visible || !v) return; const f = c.f * 127; v.frame(f, s.len, s.rad, _p, _x, _u, _f); const tp = Math.pow(clamp((s.len - c.f * s.len) / s.rad / Math.max(3, .42 * s.len / s.rad)), .72), k = (c.hp > 1 ? 1.25 : 1) * (1 + .08 * Math.sin(time * 5 + i) + c.hit * .4); _m.makeBasis(_x, _u, _f).setPosition(_p.addScaledVector(_u, s.rad * tp * 1.5)); m.matrixAutoUpdate = false; m.matrix.copy(_m).scale(_x.set(k, k, k)); m.matrixWorldNeedsUpdate = true; const lit = this.guard <= 0; this.glow = (this.glow ?? 1) + ((lit ? 1 : .06) - (this.glow ?? 1)) * Math.min(1, dt * 2); m.material.color.copy(this.gem).multiplyScalar(.25 + .75 * this.glow); m.material.emissive.copy(this.gem); m.material.emissiveIntensity = (.7 + .5 * Math.sin(time * 5 + i)) * this.glow + c.hit * 3; if (lit) g.decal(D.SPOT, c.x, c.z, 4.2, 4.2, 0, this.gem, .65, 1, .8); if (lit && Math.random() < dt * 5) g.parts.add({ x: c.x + (Math.random() - .5) * 2, y: 2.4 + Math.random() * 1.6, z: c.z + (Math.random() - .5) * 2, vy: 1.6, t: P.SPARK, s: .32, life: .8, c: this.set.gem, k: 1.6 }); }); for (let i = this.spots.length; i < L.length; i++) L[i].visible = false; }
}
const NSM = 1, _p = new T.Vector3(), _x = new T.Vector3(), _u = new T.Vector3(), _f = new T.Vector3(), _m = new T.Matrix4();
