// How the rivals think. Four personalities share the same senses but want different things.
import { TAU, clamp, angDiff, hash } from './noise.js';
import { R_ARENA } from './world.js';

export const KINDS = {
  grazer: { flee: 9, hunt: 0, speed: .9, brave: .7 },     // eats orbs, minds its own business
  coward: { flee: 15, hunt: 0, speed: .93, brave: 1 },    // runs early, boosts away
  hunter: { flee: 8, hunt: 17, speed: .95, brave: 1 },    // picks a smaller snake and goes for it
  giant: { flee: -99, hunt: 0, speed: .6, brave: 1 },     // the one to outgrow: slow, calm, everywhere
  ambusher: { flee: 7, hunt: 9, speed: .88, brave: 1, lurk: 1 }, // waits by a rock, then strikes
};
const T = {};
export function think(g, s, dt) {
  const a = s.ai, K = KINDS[a.kind]; a.next -= dt; a.mood -= dt; if (s.panic > 0) { s.boost = true; }
  if (a.next <= 0) { a.next = .14 + Math.random() * .1; decide(g, s, a, K); }
  s.boost = s.panic > 0 || (a.rush && s.stam > .12 && !s.tired);
}
function decide(g, s, a, K) {
  let gx = 0, gz = 0, rush = false, best = 1e9, threat = null; a.look = null;
  for (const o of g.snakes) { // who should I run from?
    if (o === s || !o.alive || o.under || o.hidden > 0 || o.lvl <= s.lvl) continue; const dx = o.x - s.x, dz = o.z - s.z, d = Math.hypot(dx, dz) - o.rad - s.rad; const facing = Math.cos(angDiff(o.dir, Math.atan2(-dx, -dz))), r = K.flee * (facing > .4 ? 1 : .55) * (o.player ? (g.crown.rival > 1.3 ? 1.1 : .92) : .8); if (d < r && d < best) { best = d; threat = o; }
  }
  if (threat) { gx = s.x - threat.x; gz = s.z - threat.z; const l = Math.hypot(gx, gz) || 1; gx /= l; gz /= l; const c = Math.hypot(s.x, s.z); if (c > R_ARENA - 9) { gx -= s.x / c * 1.1; gz -= s.z / c * 1.1; } rush = best < K.flee * .5; a.prey = null; a.state = 'flee'; }
  else {
    if (a.prey && (!a.prey.alive || a.prey.lvl >= s.lvl || a.prey.under || a.prey.hidden > 0 || a.prey.inv > 0 || a.mood <= 0)) { a.prey = null; a.rest = 3 + Math.random() * 4; }
    a.rest = (a.rest || 0) - .18;
    if (!a.prey && K.hunt && a.rest <= 0) { let b = 1e9; for (const o of g.snakes) { if (o === s || !o.alive || o.under || o.hidden > 0 || o.inv > 0 || o.lvl >= s.lvl * .97) continue; if (o.player && !g.mayHunt(s)) continue; const d = Math.hypot(o.x - s.x, o.z - s.z); const w = d * (o.player ? .8 : 1); if (d < K.hunt + s.rad * 2 && w < b) { b = w; a.prey = o; } } if (a.prey) { a.mood = 3.2 + Math.random() * 2.2; if (a.prey.player) g.onHunted(s); } }
    if (a.prey) { const p = a.prey, d = Math.hypot(p.x - s.x, p.z - s.z); const lead = clamp(d / 14, 0, .7); p.trail.at(p.player ? 0 : Math.min(p.len * .3, d * .2), T); gx = T.x + Math.sin(p.dir) * p.speed * lead - s.x; gz = T.z + Math.cos(p.dir) * p.speed * lead - s.z; rush = d < 11 && d > 1; a.state = 'hunt'; }
    else if (K.lurk && a.spot && (a.lurkT -= .18) > 0) { gx = a.spot.x + Math.cos(a.lurkT * .8) * (a.spot.r + 2.2) - s.x; gz = a.spot.z + Math.sin(a.lurkT * .8) * (a.spot.r + 2.2) - s.z; a.state = 'lurk'; }
    else { // food
      if (!a.food || a.food.dead || (a.foodT -= .18) < 0) { let b = -1; a.food = null; a.foodT = 2.4; for (let i = 0; i < 14; i++) { const o = g.orbs[(Math.random() * g.orbs.length) | 0]; if (!o || o.dead) continue; const d = Math.hypot(o.x - s.x, o.z - s.z), v = (o.v + .6) / (d + 3) * (g.isSafe(o.x, o.z) ? 1 : .1); if (v > b) { b = v; a.food = o; } } if (K.lurk && Math.random() < .3 && g.world.obstacles.length) { a.spot = g.world.obstacles.reduce((m, o) => Math.hypot(o.x - s.x, o.z - s.z) < Math.hypot(m.x - s.x, m.z - s.z) ? o : m); a.lurkT = 5; } }
      if (a.food) { gx = a.food.x - s.x; gz = a.food.z - s.z; } else { gx = -s.x; gz = -s.z; } a.state = 'eat';
    }
  }
  // steer: try headings around the goal and take the clearest one
  const goal = Math.atan2(gx, gz), look = 2.6 + s.rad * 2.6, rocks = g.world.obstacles.filter(o => Math.abs(o.x - s.x) < 9 + look * 2.2 && Math.abs(o.z - s.z) < 9 + look * 2.2), near = []; for (const o of g.snakes) { if (o === s || !o.alive || o.under) continue; if ((o.lvl > s.lvl * .98 || a.state === 'eat') && o.boxGap(s.x, s.z) < look * 2.2) near.push(o); }
  const pl = g.player, shy = pl.alive && !pl.under && s.lvl > pl.lvl && a.prey !== pl ? Math.hypot(pl.x - s.x, pl.z - s.z) : 99, pa = Math.atan2(pl.x - s.x, pl.z - s.z); let top = -1e9, pick = goal; for (let i = 0; i < 11; i++) { const off = (i % 2 ? -1 : 1) * Math.ceil(i / 2) * .42, h = goal + off, sx = Math.sin(h), cz = Math.cos(h); let v = Math.cos(off) * 2 - (shy < 8 + s.rad ? Math.max(0, Math.cos(angDiff(h, pa))) * 2.6 : 0) + Math.cos(angDiff(h, s.dir)) * .55; for (const l of [look, look * 2.1]) { const x = s.x + sx * l, z = s.z + cz * l, w = l === look ? 1 : .5; if (Math.hypot(x, z) > g.bound - s.rad - .5) v -= 3 * w; for (const o of rocks) if ((o.x - x) ** 2 + (o.z - z) ** 2 < (o.r + s.rad + .4) ** 2) v -= 3 * w; if (!g.isSafe(x, z)) v -= 3.6 * w; for (const f of g.patches) if (f.own !== s && (f.x - x) ** 2 + (f.z - z) ** 2 < (f.r + s.rad) ** 2) v -= 2.5 * w; for (const o of near) { if (o === a.prey) continue; if (o.touch(x, z, s.rad * 1.1) >= 0) v -= (o.lvl > s.lvl ? 1.7 : .5) * w; } } if (v > top) { top = v; pick = h; } }
  if (s.panic > 0 && a.scare) pick = Math.atan2(s.x - a.scare.x, s.z - a.scare.z) + Math.sin(g.time * 7 + s.id) * .5;
  s.want = pick; a.rush = rush;
}
