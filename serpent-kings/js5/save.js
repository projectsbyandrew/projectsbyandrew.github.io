// Progress, kept on this phone.
import { SNAKES, ARENAS, UPGRADES } from './data.js';
const LIVE = 'serpent-kings-1', TEST = typeof location !== 'undefined' && /-test\//.test(location.pathname), KEY = TEST ? LIVE + '-test' : LIVE; // the test copy starts from the real progress but never changes it
const fresh = () => ({ v: 1, coins: 0, up: { start: 0, speed: 0, food: 0 }, snakes: ['green'], skin: 'green', arena: 0, tier: 0, won: { volcano: 0, jungle: 0, reef: 0 }, st: { kills: 0, best: 0, orbs: 0, rounds: 0, gems: 0 }, daves: [], played: { volcano: 0, jungle: 0, reef: 0 }, name: '', friends: [], music: .8, sfx: 1, shake: true, buzz: true, light: false, taught: 0, seen: 0, pending: null, order: 3, open: [], dragons: [] });
export const save = fresh();
// Saves from when the Volcano came first: keep every land that was already open, and point at the same land.
function reorder(o) { const w = o.won || {}, p = o.played || {}, open = ['volcano']; if (w.volcano || p.volcano >= 4) open.push('jungle'); if (w.jungle || p.jungle >= 4) open.push('reef'); const at = i => ({ volcano: 2, jungle: 0, reef: 1 })[['volcano', 'jungle', 'reef'][i]] ?? 0; o.open = p.volcano || p.jungle || p.reef ? open : []; o.arena = o.open.length ? at(o.arena) : 0; if (o.pending) o.pending.a = at(o.pending.a); o.order = 2; }
try { const o = JSON.parse(localStorage.getItem(KEY) || (TEST && localStorage.getItem(LIVE)) || 'null'); if (o && o.v === 1) { if (!o.order) reorder(o); if (o.order === 2) { o.open = o.open || []; ARENAS.forEach((a, i) => { const q = i && ARENAS[i - 1].id; if (q && ((o.won || {})[q] || (o.played || {})[q] >= 4) && !o.open.includes(a.id)) o.open.push(a.id); }); o.order = 3; } for (const k in save) if (o[k] !== undefined) save[k] = save[k] && typeof save[k] === 'object' && !Array.isArray(save[k]) ? { ...save[k], ...o[k] } : o[k]; } } catch {}
export function store() { try { localStorage.setItem(KEY, JSON.stringify(save)); return true; } catch { return false; } }
export function wipe() { const keep = { name: save.name, friends: save.friends, music: save.music, sfx: save.sfx, light: save.light }; Object.assign(save, fresh(), keep); store(); }
export const progress = s => { const g = s.goal; if (!g) return [1, 1]; const v = g.k === 'daves' ? save.daves.length : g.k.startsWith('boss_') ? Math.min(1, save.won[g.k.slice(5)]) : save.st[g.k] || 0; return [Math.min(v, g.n), g.n]; };
// Adding #test to the address opens every snake, land and crown for that visit. Nothing is saved as earned.
export const testing = typeof location !== 'undefined' && location.hash === '#test';
export const hasSnake = id => testing || save.snakes.includes(id);
export const newSnakes = () => SNAKES.filter(s => !save.snakes.includes(s.id) && progress(s)[0] >= progress(s)[1]);
export const arenaOpen = i => testing || !i || save.open.includes(ARENAS[i].id) || save.st.kills >= ARENAS[i].need;
export const tierOpen = (i, t) => testing || t <= save.won[ARENAS[i].id];
export const cost = u => u.cost(save.up[u.id]);
export const canBuy = () => UPGRADES.some(u => save.up[u.id] < u.max && save.coins >= cost(u));
