// Start-up, the picture, the controls and moving between screens.
import * as T from 'three';
import { TAU, clamp, lerp, smooth, angDiff } from './noise.js';
import { PathStore, Serpent, shared, merge, NS } from './serpent.js';
import { World } from './world.js';
import { Orbs, Particles, Decals, Crystals } from './fx.js';
import { Game } from './game.js';
import { Audio2 } from './audio.js';
import { UI } from './ui.js';
import { SNAKES, ARENAS, CROWNS, BOSS_SKINS, JEWEL_SKIN, POWERS, nextEvo } from './data.js';
import { POWER_FX } from './powers.js';
import { Loot } from './loot.js';
import { save, store, newSnakes, hasSnake, arenaOpen } from './save.js';

const $ = s => document.querySelector(s), wait = ms => new Promise(r => setTimeout(r, ms)), tick = () => new Promise(r => { let d = 0; const f = () => d++ || r(); requestAnimationFrame(f); setTimeout(f, 60); });
const stage = $('#stage'), canvas = $('#view'), veil = $('#load'), track = $('#load .track i'), msg = $('#loadmsg');
const load = (k, m) => { track.style.transform = `scaleX(${clamp(k)})`; if (m) msg.textContent = m; };
const fail = e => { console.error(e); veil.classList.remove('off'); msg.textContent = 'Something went wrong while loading. Close the page and open it again.'; };

let renderer; try { renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', stencil: false }); } catch (e) { msg.textContent = 'This phone or browser can’t show 3D graphics, so the game can’t start here.'; throw e; }
renderer.toneMapping = T.ACESFilmicToneMapping; renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFShadowMap; renderer.info.autoReset = true;
const scene = new T.Scene(), camera = new T.PerspectiveCamera(56, 1, .5, 420), paths = new PathStore(); shared.uPath.value = paths.tex;
const world = new World(renderer, scene, save.light), audio = new Audio2(), ui = new UI(); ui.audio = audio; audio.volumes(save.music, save.sfx);
const game = new Game({ loot: new Loot(scene), scene, camera, world, ui, audio, orbR: new Orbs(scene), parts: new Particles(scene), decals: new Decals(scene), crystals: new Crystals(scene), makeView: lod => new Serpent(paths, scene, lod) });
const lamp = new T.DirectionalLight(0xfff2e0, 0); scene.add(lamp, lamp.target); // lights the snake from the front in the menus
game.daveMesh = makeDave(); scene.add(game.daveMesh); game.daveMesh.visible = false;

/* ---------- size and picture quality ---------- */
let W = 1, H = 1, dpr = 1, slow = 0, mode = 'load', shown = '', clock = 0, last = 0;
function quality() { dpr = Math.min(devicePixelRatio || 1, save.light ? 1.25 : 2); size(); }
function size() { W = stage.clientWidth || innerWidth; H = stage.clientHeight || innerHeight; renderer.setPixelRatio(dpr); renderer.setSize(W, H, false); camera.aspect = W / H; camera.fov = W < H ? 56 : 42; camera.updateProjectionMatrix(); }
addEventListener('resize', size); if (window.ResizeObserver) new ResizeObserver(size).observe(stage);
function pace(ms) { slow = slow * .96 + ms * .04; if (slow > 23 && dpr > 1.01 && performance.now() - (pace.t || 0) > 2500) { pace.t = performance.now(); dpr = Math.max(1, dpr - .25); slow = 16; size(); } }

/* ---------- controls ---------- */
const keys = {}, touch = { id: null, x: 0, y: 0 }, I = game.input;
const stick = ui.el.stick, nub = ui.el.nub;
const playing = () => mode === 'play';
stage.addEventListener('pointerdown', e => { if (!playing() || e.target.closest('#pause')) return; if (e.target.closest('#power')) { I.power = true; return; } if (e.pointerType === 'mouse') { if (e.button === 2) I.power = true; aim(e); return; } if (touch.id !== null) return; touch.id = e.pointerId; touch.x = e.clientX; touch.y = e.clientY; stick.style.left = e.clientX + 'px'; stick.style.top = e.clientY + 'px'; nub.style.transform = ''; stick.classList.add('on'); });
const aim = e => { const v = new T.Vector3(game.player.x, 0, game.player.z).project(camera), dx = e.clientX - (v.x * .5 + .5) * W, dy = (e.clientY - (-v.y * .5 + .5) * H) * 1.2; if (Math.hypot(dx, dy) > 12) { I.dir = Math.atan2(dx, dy); I.on = true; I.mouse = [e.clientX, e.clientY]; } };
addEventListener('pointermove', e => { if (!playing()) return; if (e.pointerType === 'mouse') return aim(e); if (e.pointerId !== touch.id) return; let dx = e.clientX - touch.x, dy = e.clientY - touch.y, d = Math.hypot(dx, dy); if (d > 46) { const k = (d - 46) / d; touch.x += dx * k; touch.y += dy * k; dx -= dx * k; dy -= dy * k; stick.style.left = touch.x + 'px'; stick.style.top = touch.y + 'px'; d = 46; } nub.style.transform = `translate(${dx}px,${dy}px)`; if (d > 7) { I.dir = Math.atan2(dx, dy); I.on = true; } }, { passive: true });
const up = e => { if (e.pointerId === touch.id) { touch.id = null; stick.classList.remove('on'); } }; addEventListener('pointerup', up); addEventListener('pointercancel', up);
const letGo = () => { touch.id = null; I.power = I.on = false; I.mouse = null; stick.classList.remove('on'); for (const k in keys) keys[k] = false; };
addEventListener('keydown', e => { if (e.target.matches && e.target.matches('input')) return; const k = e.key.toLowerCase(); if (k === 'escape') { if (playing()) pause(); else if (mode === 'pause') app.resume(); return; } if (!playing()) return; if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) e.preventDefault(); if (e.repeat) return; keys[k] = true; if (k === 'e' || k === 'enter' || k === ' ') I.power = true; });
addEventListener('keyup', e => { const k = e.key.toLowerCase(); keys[k] = false; });
function keySteer() { const x = (keys.d || keys.arrowright ? 1 : 0) - (keys.a || keys.arrowleft ? 1 : 0), y = (keys.s || keys.arrowdown ? 1 : 0) - (keys.w || keys.arrowup ? 1 : 0); if (x || y) { I.dir = Math.atan2(x, y); I.on = true; I.mouse = null; } else if (I.mouse) aim({ clientX: I.mouse[0], clientY: I.mouse[1] }); }
addEventListener('pagehide', () => keep()); setInterval(() => { if (playing()) keep(); }, 10000); addEventListener('blur', () => { if (playing()) pause(); }); document.addEventListener('visibilitychange', () => { if (document.hidden && playing()) pause(); }); stage.addEventListener('contextmenu', e => e.preventDefault()); document.addEventListener('gesturestart', e => e.preventDefault()); document.addEventListener('touchmove', e => { if (!e.target.closest('.strip,.set,.sheet,input')) e.preventDefault(); }, { passive: false }); document.addEventListener('dblclick', e => e.preventDefault());
$('#pause').addEventListener('click', () => pause());
function pause() { if (!playing() || ['over', 'lost', 'won', 'done'].includes(game.phase)) return; keep(); mode = 'pause'; letGo(); audio.hush(.25); ui.paused(app); }

/* ---------- screens ---------- */
const demo = { cam: 0, spin: 0, near: 0, cheer: 0, look: 'green' };
const app = {
  quality,
  async go(s, fresh) { if (s === 'home' && (fresh || shown !== ARENAS[save.arena].id)) { if (shown !== ARENAS[save.arena].id) await enter(save.arena); } mode = 'menu'; demo.sheet = s !== 'home'; if (s !== 'snakes' && (demo.look !== save.skin || game.player.form)) app.preview(save.skin, 1); if (s !== 'snakes') stopShow(); ui[s](app); audio.music('title'); },
  preview(id, quiet) { stopShow(); demo.look = id; const p = game.player; p.skin = SNAKES.find(s => s.id === id); p.form = p.dragonT = 0; p.view.setSkin(p.skin); demo.spin = 1; if (!quiet && p.skin.power) demo.show = { id: p.skin.power, t: -.75 }; },
  showPower() { stopShow(); const p = game.player; if (p.skin.power) demo.show = { id: p.skin.power, t: -.05 }; },
  dragon() { stopShow(); const p = game.player; p.form = p.form ? 0 : 1; p.dragonT = p.form; demo.spin = 1; if (p.form) audio.play('roar', { vol: .7 }); game.parts.burst(40, { x: p.x, z: p.z, y: p.rad, t: 1, c: p.skin.dragon.acc, s: .4, life: .9, k: 1.5, drag: 1 }, 7, 1); return p.form; },
  isDragon() { return !!game.player.form; },
  cheer() { demo.cheer = 1; },
  async play(again) { letGo(); audio.wake(); veil.classList.remove('off'); load(.1, ARENAS[save.arena].name); ui.show(''); mode = 'load'; await tick(); if (shown !== ARENAS[save.arena].id) await enter(save.arena, true); await warm(); start(); veil.classList.add('off'); },
  resume() { ui.show(''); audio.hush(1); mode = 'play'; last = 0; },
  leave() { audio.hush(1); game.phase = 'done'; game.onEnd('left', game.stats); },
  restart() { audio.hush(1); settle(record(), 'left'); app.play(); },
  choice(k) { if (k === 'more') { ui.show(''); mode = 'play'; last = 0; ui.startRound(game); game.carryOn(); audio.music(ARENAS[save.arena].id); return; } if (k === 'rematch') { ui.show(''); mode = 'play'; game.setSkin(SNAKES.find(s => s.id === save.skin)); ui.startRound(game); game.rematch(); return; } if (k === 'next') { save.arena = Math.min(2, save.arena + 1); save.tier = Math.min(2, save.won[ARENAS[save.arena].id]); store(); return app.play(); } if (k === 'tier') { save.tier = Math.min(2, save.tier + 1); store(); return app.play(); } if (k === 'play') return app.play(); game.phase = 'idle'; demoStart(); app.go(k); },
};
async function enter(i, quiet) { mode = 'load'; if (!quiet) { ui.show(''); veil.classList.remove('off'); load(.05, 'Travelling to the ' + ARENAS[i].name.toLowerCase()); await tick(); } await world.load(ARENAS[i], k => load(.1 + k * .6)); shown = ARENAS[i].id; await tick(); renderer.compile(scene, camera); load(1); demoStart(); if (!quiet) veil.classList.add('off'); }
async function warm() { // build what the round needs while the loading screen is up
  const L = [...game.prepareSkins(save.skin), JEWEL_SKIN], v = game.takeView(0); for (let i = 0; i < L.length; i++) { v.setSkin(L[i]); load(.7 + .25 * i / L.length); if (i % 3 === 2) await tick(); } game.freeView(v);
  const p = game.player, sk = SNAKES.find(s => s.id === save.skin); p.view = p.view || game.makeView(1); if (warm.done !== sk.id) { warm.done = sk.id; p.form = p.dragonT = p.elderT = 0; p.view.setSkin(sk); p.view.show(true); for (const f of [2, 1]) { p.view.setForm(f); for (const o of p.view.kit.all) o.visible = true; paths.tex.needsUpdate = true; renderer.render(scene, camera); await tick(); } p.view.setForm(0); } // draw the dragon once while nobody can see, so changing into him never stutters
  if (!game.bossSnake.view) { game.bossSnake.view = game.makeView(1); } game.bossSnake.view.setSkin(BOSS_SKINS[ARENAS[save.arena].id]); game.bossSnake.view.show(false); audio.load('win'); load(1); await tick(); }
function start() {
  const u = save.up; game.noShake = !save.shake; game.noBuzz = !save.buzz; game.begin(save.arena, save.tier, { skin: SNAKES.find(s => s.id === save.skin), start: 3 + u.start * 2, speed: 1 + u.speed * .02, food: 1 + u.food * .08, name: save.name || 'You', friends: save.friends, first: save.st.rounds < 2 }); game.banked = {}; game.killer = null; game.openWas = save.arena > 1 || arenaOpen(save.arena + 1); mode = 'play'; last = 0; lamp.intensity = 0; camera.clearViewOffset(); ui.startRound(game); audio.drop(['title', 'boss', 'win', 'lose', ARENAS[save.arena].id, ARENAS[save.arena].id + '_hot']); audio.music(ARENAS[save.arena].id); }
// Everything earned since the last time it was banked. Kept on the phone as the round goes, so an interruption never loses it.
const record = () => ({ s: { ...game.stats }, b: { ...game.banked }, a: save.arena, c: save.tier, t: game.t, boss: !!game.boss });
const keep = () => { if (game.banked && ['play', 'pause'].includes(mode)) { save.pending = record(); store(); } };
function settle(r, how) {
  const { s, b } = r, A = ARENAS[r.a], C = CROWNS[r.c], won = how === 'won', d = k => Math.max(0, (s[k] || 0) - (b[k] || 0)), pay = [], T = save.st; T.kills += d('kills'); T.orbs += d('orbs'); T.gems += d('gems'); T.best = Math.max(T.best, s.best);
  if (!b.done && (how !== 'left' || r.t > 60)) { T.rounds++; save.played[A.id]++; save.taught++; } if (s.dave && !save.daves.includes(A.id)) save.daves.push(A.id); if (s.dragon && !save.dragons.includes(save.skin)) save.dragons.push(save.skin);
  const lv = Math.min(150, Math.round(s.best * .5)) - (b.lv || 0); if (lv > 0) pay.push(['Level ' + s.best, lv]); if (d('kills')) pay.push(['Snakes eaten', d('kills') * 2]); if (d('coins')) pay.push(['Treasure found', d('coins')]); const k = Math.min(40, Math.round((s.king || 0) * .6)) - (b.kc || 0); if (k > 2) pay.push(['Time as king', k]);
  if (won) { pay.push([A.boss + ' eaten', 100]); save.won[A.id] = Math.max(save.won[A.id], r.c + 1); } const m = won ? C.coin : r.boss ? [1, 1.2, 1.4][r.c] : 1, total = Math.round(pay.reduce((x, [, n]) => x + n, 0) * m); if (m > 1) pay.push([won ? C.name + ' crown bonus' : 'Reached the boss on ' + C.name, '×' + m]); save.coins += total; game.banked = { ...s, done: true, lv: Math.max(b.lv || 0, (b.lv || 0) + Math.max(0, lv)), kc: Math.max(b.kc || 0, (b.kc || 0) + (k > 2 ? k : 0)) }; save.pending = null; store(); return { pay, total };
}
game.onEnd = (how, s) => {
  ui.endRound(); mode = 'end'; letGo(); const A = ARENAS[save.arena], C = CROWNS[save.tier], won = how === 'won', openWas = game.openWas;
  const { pay, total } = settle(record(), how); if (!won && how !== 'left') audio.music('lose');
  const B = won ? [save.tier < 2 ? ['Play for ' + CROWNS[save.tier + 1].name, 'tier'] : save.arena < 2 && arenaOpen(save.arena + 1) ? ['Next: ' + ARENAS[save.arena + 1].name, 'next'] : ['Play again', 'play']] : how === 'lost' ? [['Fight ' + A.boss + ' again', 'rematch'], ['Start a new round', 'play']] : [['Play again', 'play']]; if (won && save.arena < 2 && save.tier === 0 && arenaOpen(save.arena + 1)) B.unshift(['Next: ' + ARENAS[save.arena + 1].name, 'next']); if (won) { const n = nextEvo(game.player.evo); B.unshift([n ? n.next : 'Keep growing', 'more']); } B.push(['Home', 'home']); const cls = B.map((b, i) => [b[0], b[1], i ? 'alt' : 'go']);
  const show = () => ui.end(app, { title: won ? 'You ate ' + A.boss + '!' : how === 'left' ? 'Round over' : how === 'lost' ? 'So close!' : game.killer && game.killer.lvl ? 'Eaten by ' + game.killer.name : 'Round over', sub: won ? 'You won the ' + C.name.toLowerCase() + ' crown' : how === 'lost' ? A.boss + ' had ' + (game.boss ? game.boss.spots.filter(c => c.on).length : 0) + ' crystals left' : how === 'left' ? 'Everything you earned is saved' : !game.giant ? 'You reached level ' + s.best : s.best > C.target ? 'You were big enough to eat ' + A.boss + '!' : s.best < 12 ? 'Start small: orbs first, then green numbers' : A.boss + ' is level ' + C.target + '. You got to ' + s.best, facts: [[s.best, 'Top level'], [s.kills, 'Snakes eaten'], [s.gems, 'Gems found']], pay, total, buttons: cls });
  const N = newSnakes(); const step = () => { const n = N.shift(); if (!n) { const i = save.arena + 1; if (i < 3 && !openWas && arenaOpen(i)) { game.openWas = true; if (!cls.some(c => c[1] === 'next')) { if (how === 'lost') cls.splice(1, 0, ['Next: ' + ARENAS[i].name, 'next', 'alt']); else { if (won) cls.splice(1, 0, ['Next: ' + ARENAS[i].name, 'next', 'alt']); else { cls.forEach(c => c[2] = 'alt'); cls.unshift(['Next: ' + ARENAS[i].name, 'next', 'go']); } } } return ui.opened(ARENAS[i], show); } return show(); } save.snakes.push(n.id); store(); ui.unlocked(n, step); }; step();
};

/* ---------- the snake behind the menus ---------- */
function demoStart() { const p = game.player; for (const s of game.snakes) if (s !== p && s.view && !s.boss) game.freeView(s.view); for (const q of game.pieces) game.freeView(q.view); game.pieces.length = 0; if (game.bossSnake.view) game.bossSnake.view.show(false); game.crystals.hide(); game.loot.hide(); game.splats = []; game.boss = null; game.arena = ARENAS[save.arena]; game.setColors(); game.orbs.length = game.patches.length = game.bolts.length = game.waves2.length = game.orbs3.length = 0; game.daveMesh.visible = false; world.level = world.baseLevel; world.whirl = 0; world.setRing(0); p.view = p.view || game.makeView(1); const sk = SNAKES.find(s => s.id === (demo.look = save.skin)); p.reset({ player: true, skin: sk, lvl: 70, x: 9, z: 0, dir: 0 }); p.trail.init(9, 0, 0); for (let i = 0; i < 260; i++) wander(p, .05); p.view.setSkin(sk); p.view.show(true); }
// A quick look at what a snake's power does, on the snakes screen.
function stopShow() { const s = demo.show, p = game.player; demo.show = null; if (s && s.w) { try { s.w.fx.end && s.w.fx.end(game, p, s.w); } catch {} } if (p.under) p.surface(); p.hidden = p.spin = p.armour = 0; game.patches.length = game.bolts.length = game.waves2.length = 0; }
function showStep(dt, t) {
  const s = demo.show, p = game.player; if (!s) return; s.t += dt; if (s.t < 0) return; if (!s.w) { const P = POWERS[s.id]; s.w = { ...P, id: s.id, fx: POWER_FX[s.id], dur: Math.min(P.dur, 2.4), t: 0 }; game.snakes = [p]; s.w.fx.start && s.w.fx.start(game, p, s.w); if (s.id === 'spin') p.spin = s.w.dur; if (s.id === 'shadow') p.hidden = s.w.dur; if (s.id === 'zap') for (let i = 0; i < 4; i++) { const a = i * 1.57 + .5; game.bolts.push({ a: p, b: { x: p.x + Math.sin(a) * 7, z: p.z + Math.cos(a) * 7 }, t: .9 }); } if (s.id === 'ice' || s.id === 'roar') demo.cheer = .9; if (s.id === 'web') { const w = game.patches[0]; w.x = p.x + Math.sin(p.dir) * 1.5; w.z = p.z + Math.cos(p.dir) * 1.5; w.t = w.max = 2.6; } audio.play('pw_' + s.id); }
  if (s.t < s.w.dur) { s.w.fx.tick && s.w.fx.tick(game, p, s.w, dt); } else if (!s.over) { s.over = 1; s.w.fx.end && s.w.fx.end(game, p, s.w); p.hidden = p.spin = p.armour = 0; }
  game.patches = game.patches.filter(f => (f.t -= dt) > 0); game.bolts = game.bolts.filter(b => (b.t -= dt) > 0); game.waves2 = game.waves2.filter(w => (w.t += dt) < w.d); if (s.t > s.w.dur + 3.6) stopShow();
}
function wander(p, dt) { demo.a = (demo.a || 0) + dt * .19; const r = 9 + Math.sin(demo.a * 3) * 1.8, x = Math.cos(demo.a) * r, z = Math.sin(demo.a) * r, d = Math.atan2(x - p.x, z - p.z); p.dir += angDiff(p.dir, d) * Math.min(1, dt * 6); p.trail.move(x, z); }
function menuFrame(dt, t) {
  const p = game.player; wander(p, dt); demo.cheer = Math.max(0, demo.cheer - dt * .9); demo.spin = Math.max(0, demo.spin - dt * 1.4); p.jaw += ((demo.cheer > .2 || demo.spin > .35 ? .9 : (t % 9) > 8.2 ? .7 : 0) - p.jaw) * Math.min(1, dt * 8); if (p.tint > 0) p.tint -= dt; p.inView = true; p.grow(dt); game.time += dt; try { showStep(dt, t); } catch (e) { console.error(e); stopShow(); }
  const port = W < H, near = demo.sheet ? 1 : 0; demo.near += (near - demo.near) * Math.min(1, dt * 3.5); const a = p.dir + lerp(.62, .5, demo.near) + Math.sin(t * .23) * .22, R = p.rad, d = (port ? lerp(8.6, 7.6, demo.near) : 8.4) * R + 1.2, h = R * lerp(2.9, 3.3, demo.near); const tx = p.x - Math.sin(p.dir) * R * 2.4, tz = p.z - Math.cos(p.dir) * R * 2.4; camera.position.set(tx + Math.sin(a) * d, h + .6, tz + Math.cos(a) * d); camera.lookAt(tx, R * .75, tz);
  lamp.intensity = 2.1; lamp.position.copy(camera.position).add(new T.Vector3(0, 3, 0)); lamp.target.position.set(tx, .5, tz); lamp.target.updateMatrixWorld(); if (port) camera.setViewOffset(W, H, 0, H * lerp(.03, .235, demo.near), W, H); else camera.setViewOffset(W, H, W * lerp(-.17, .2, demo.near), 0, W, H); world.followSun(tx, tz, 15); game.cam.x = tx; game.cam.z = tz; game.viewR = 14; game.shown = dt; p.draw(dt, t); game.decals.begin(); if (demo.show) { p.inv = 0; game.drawGround(t); } if (demo.spin > .01) game.decals.put(6, p.x, p.z, 5, 5, 0, game.bigCol, demo.spin, 1, 1); game.ambient(dt, t); game.orbR.begin(); game.orbR.end(t); game.decals.end(t);
}

/* ---------- Spider Dave ---------- */
function makeDave() {
  const c = h => { const k = new T.Color(h); return [k.r, k.g, k.b]; }, P = (g, h) => { const a = new Float32Array(g.attributes.position.count * 3), k = c(h); for (let i = 0; i < a.length; i += 3) a.set(k, i); g.setAttribute('color', new T.BufferAttribute(a, 3)); return g; }, L = [];
  L.push(P(new T.SphereGeometry(.62, 22, 16).scale(1, .92, 1).translate(0, .85, -.45), 0x4a2a78), P(new T.SphereGeometry(.42, 20, 14).translate(0, .9, .3), 0x5c3890)); for (const s of [-1, 1]) { L.push(P(new T.SphereGeometry(.17, 14, 10).translate(s * .17, 1.02, .62), 0xffffff), P(new T.SphereGeometry(.08, 10, 8).translate(s * .16, 1.02, .77), 0x101010)); for (let i = 0; i < (s < 0 ? 4 : 3); i++) { const z = .35 - i * .3, v = new T.CatmullRomCurve3([[s * .3, .85, z], [s * .85, 1.35, z + .1 * (1 - i)], [s * 1.25, .02, z + .3 * (1 - i)]].map(a => new T.Vector3(...a))); L.push(P(new T.TubeGeometry(v, 10, .06, 6), i % 2 ? 0x2c1848 : 0xc8f040)); } }
  L.push(P(new T.CylinderGeometry(.34, .34, .05, 20).translate(0, 1.27, .25), 0x181818), P(new T.SphereGeometry(.24, 18, 10, 0, TAU, 0, 1.57).scale(1, 1.15, 1).translate(0, 1.28, .25), 0x181818), P(new T.CylinderGeometry(.245, .245, .07, 20).translate(0, 1.33, .25), 0xd03040)); const m = new T.MeshStandardMaterial({ vertexColors: true, roughness: .55 }), g = new T.Mesh(merge(L), m), arm = new T.Mesh(P(new T.TubeGeometry(new T.CatmullRomCurve3([[0, 0, 0], [.5, .35, .1], [.75, 1.05, .15]].map(a => new T.Vector3(...a))), 10, .06, 6), 0xc8f040), m); arm.position.set(.3, .9, .35); g.add(arm); g.userData.arm = arm; g.castShadow = arm.castShadow = true; const o = new T.Group(); o.add(g); o.userData.arm = arm; return o;
}

/* ---------- little portraits of every snake ---------- */
async function portraits() {
  const S = 320, sc = new T.Scene(), cam = new T.PerspectiveCamera(30, 1, .1, 60), v = new Serpent(paths, sc, 1); sc.environment = scene.environment; sc.environmentIntensity = 1; const l = new T.DirectionalLight(0xfff4e0, 3.2); l.position.set(-3, 6, 5); sc.add(l); const b = new T.DirectionalLight(0xc2f04c, 2); b.position.set(4, 3, -6); sc.add(b); const rt = renderer.getPixelRatio(); renderer.setPixelRatio(1); renderer.setSize(S, S, false); const ex = renderer.toneMappingExposure, ca = shared.uCausAmt.value; renderer.toneMappingExposure = 1.05; shared.uCausAmt.value = 0; renderer.setClearColor(0, 0);
  for (let i = 0; i < SNAKES.length; i++) { const s = SNAKES[i]; v.setSkin(s); v.update((k, D, o) => { const d = k / (NS - 1) * 16; D[o] = Math.sin(d * .55) * 1.5 * smooth(1, 5, d) - .2; D[o + 1] = .5 * Math.exp(-d * d / 7); D[o + 2] = 2.2 - d * .55; D[o + 3] = 1; }, { rad: 1, len: 16, jaw: .12, horns: 1, spikes: 1, wings: 0, tongue: 0, time: 0, dir: .1 }); paths.tex.needsUpdate = true; cam.position.set(3.1, 4.1, 8.8); cam.lookAt(0, .95, .7); renderer.render(sc, cam); const c = document.createElement('canvas'); c.width = c.height = S; c.getContext('2d').drawImage(canvas, 0, 0); ui.thumbs[s.id] = c; load(.45 + .5 * i / SNAKES.length); if (i % 2) await tick(); }
  v.dispose(); renderer.toneMappingExposure = ex; shared.uCausAmt.value = ca; renderer.setPixelRatio(rt); size();
}

/* ---------- every frame ---------- */
function frame(now) {
  requestAnimationFrame(frame); const ms = last ? now - last : 16; last = now; const dt = Math.min(ms / 1000, .05); if (mode === 'load') return; clock += dt; if (mode === 'pause') return;
  try {
    if (mode === 'menu') menuFrame(dt, clock); else { keySteer(); game.update(dt); game.draw(dt, clock); if (mode === 'play') ui.frame(game, dt, W, H); if (ms < 100) pace(ms); } game.parts.update(mode === 'menu' ? dt : game.shown || dt); const p = game.player; world.update(dt, clock, { x: p.x, z: p.z, r: p.under ? .01 : p.rad }); paths.tex.needsUpdate = true; renderer.render(scene, camera);
  } catch (e) { if (!frame.bad) { frame.bad = 1; console.error(e); } }
}
(async () => {
  try {
    if (save.pending) { try { settle(save.pending, 'left'); } catch { save.pending = null; } } if (!hasSnake(save.skin)) save.skin = 'green'; if (!arenaOpen(save.arena)) save.arena = save.tier = 0; await Promise.race([document.fonts ? Promise.all([document.fonts.load('40px Rakkas'), document.fonts.load('600 17px Barlow')]) : 0, wait(2500)]).catch(() => {}); quality(); load(.08); audio.load('sfx'); audio.load('title'); const i = save.arena; await world.load(ARENAS[i], k => load(.08 + k * .34, 'Waking the snakes')); shown = ARENAS[i].id; await tick(); await portraits(); demoStart(); game.takeView(0); game.views.forEach(v => game.freeView(v)); renderer.compile(scene, camera); load(1); requestAnimationFrame(frame); await app.go('home'); setTimeout(() => veil.classList.add('off'), 250); audio.load(ARENAS[i].id); audio.load(ARENAS[i].id + '_hot');
  } catch (e) { fail(e); }
})();
canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); veil.classList.remove('off'); msg.textContent = 'The picture was lost. Close the page and open it again.'; mode = 'load'; });
if (location.hostname === '127.0.0.1') window.SK = { game, app, save, world, renderer, ui, set mode(m) { mode = m; }, get mode() { return mode; }, frame };
