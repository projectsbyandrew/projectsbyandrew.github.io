// Everything that can be tuned: snakes, arenas, bosses, upgrades and names.

export const SNAKES = [
  { id: 'green', name: 'Greenfang', a: 0x2f8a24, b: 0x0f3d12, c: 0xe6d84a, belly: 0xd9dc90, eye: 0xffc820, horn: 0x4a3a20, pat: 'python', head: {}, dragon: { name: 'Jungle dragon', acc: 0x9be43a, stripe: .75, w: [0x1c6a24, 0x8fdc34, 0xd8d490], horns: 'swept', hc: [0x3a2c18, 0xe8dcae], sp: [0x1e5a1e, 0xb8f04a], tail: 'leaf', breath: 'fire', span: .72 }, about: 'A jungle python. Fast learner, big appetite.' },
  { id: 'reef', name: 'Reef Runner', a: 0xf0b428, b: 0x14161e, c: 0xf8e8b0, belly: 0xf8efc8, eye: 0x202428, horn: 0xe8e0c0, pat: 'bands', head: { w: .9, horn: .8 }, perk: 'Can chase for twice as long', slip: 1, dragon: { name: 'Tiger dragon', acc: 0xffd048, stripe: .5, w: [0x2a2010, 0xffc030, 0xfff0c0], horns: 'moon', hc: [0x201c18, 0xf8ecc0], sp: [0x1c1a1c, 0xffcf48], tail: 'fluke', breath: 'fire', fins: 1, span: .72, leg: [0xf0b428, 0x2a2418] }, about: 'A striped sea snake that never seems to get tired.', goal: { k: 'kills', n: 5, t: 'Eat 5 snakes' } },
  { id: 'knight', name: 'Sir Bitesalot', a: 0xaab6c4, b: 0x5c6878, c: 0xe8b840, belly: 0xd8dde4, eye: 0x40a0ff, horn: 0xf0c050, pat: 'steel', metal: .82, rough: .3, head: { helm: 1, horn: .7 }, extras: ['shield', 'sword'], spike: 0xd0dae6, power: 'charge', dragon: { name: 'Armoured dragon', acc: 0x9cc8ff, stripe: .35, w: [0x18408c, 0x6fa8f4, 0xf0c860], horns: 'swept', hc: [0xc08a28, 0xffe08a], sp: [0x7a8898, 0xf4d070], tail: 'leaf', breath: 'blue', span: .72 }, about: 'Steel scales, a trusty shield, and a sword for a tail.', goal: { k: 'best', n: 30, t: 'Reach level 30 in a round' } },
  { id: 'turtle', name: 'Tidewhirl', a: 0x4cc4d8, b: 0x2490b0, c: 0xa8f0f0, belly: 0xf6e6b4, eye: 0x8a5a2a, horn: 0xf0e0b0, pat: 'turtle', head: { w: 1.08, h: 1.18, snout: 1.35, beak: 1, eye: .29, brow: .5, horn: .6, noTongue: 1 }, extras: ['shell'], power: 'spin', dragon: { name: 'Sea dragon', acc: 0x7ff6ea, stripe: .5, w: [0x1c86a8, 0x9cf4ee, 0xf0e4b4], horns: 'coral', hc: [0xe8a878, 0xffeccc], sp: [0x2a9ab4, 0xb8fbf2], tail: 'fluke', breath: 'water', fins: 1, span: .66 }, about: 'Half sea snake, half turtle. Hides in his shell, then spins.', goal: { k: 'orbs', n: 600, t: 'Eat 600 orbs' } },
  { id: 'ember', name: 'Cinderhorn', a: 0x1c1515, b: 0x7d1710, c: 0xff5a14, belly: 0x6e4a38, eye: 0xffb400, horn: 0x2a2020, pat: 'ember', glow: 0xff4208, glowAmt: 1.8, gap: 1, head: { brow: 1.4 }, power: 'fire', dragon: { name: 'Fire dragon', acc: 0xff8a28, stripe: .5, w: [0x5a100a, 0xff7a1c, 0x2c1c18], horns: 'flame', hc: [0x241a18, 0xffa040], sp: [0x3a1410, 0xff9a30], tail: 'flame', breath: 'fire', mane: [0xc82c08, 0xffb040], span: .74 }, about: 'Lava runs between his scales. Do not touch the tail.', goal: { k: 'boss_volcano', n: 1, t: 'Eat Magmaw in the Volcano' } },
  { id: 'dune', name: 'Dune Viper', a: 0xc79a56, b: 0x4a2814, c: 0xf2dfae, belly: 0xf0dcb0, eye: 0xf08010, horn: 0x5a3a20, pat: 'diamond', head: { w: 1.16, snout: .85 }, power: 'burrow', dragon: { name: 'Sand dragon', acc: 0xf4c878, stripe: .5, w: [0x7a4a20, 0xf0c070, 0xf8e4b8], horns: 'ram', hc: [0x5a3a20, 0xf2dfae], sp: [0x7a4a24, 0xf4d49a], tail: 'club', breath: 'sand', span: .7 }, about: 'Dives underground and pops up behind you.', goal: { k: 'rounds', n: 8, t: 'Play 8 rounds' } },
  { id: 'frost', name: 'Frostbite', a: 0xe6f0f8, b: 0x4a86b8, c: 0x9fe4ff, belly: 0xffffff, eye: 0x30c8ff, horn: 0xbfe4ff, pat: 'frost', glow: 0x60d0ff, glowAmt: .8, head: { brow: 1.2 }, power: 'ice', dragon: { name: 'Ice dragon', acc: 0x9fe8ff, stripe: .5, w: [0x5aa8dc, 0xe8faff, 0xffffff], horns: 'crystal', hc: [0x6ab8e8, 0xf4fdff], sp: [0x7cc4ec, 0xffffff], tail: 'crystal', breath: 'ice', mane: [0xa8dcf8, 0xffffff], span: .74 }, about: 'One icy breath and rivals freeze solid.', goal: { k: 'kills', n: 60, t: 'Eat 60 snakes' } },
  { id: 'moon', name: 'Moonshade', a: 0x20242e, b: 0x39507e, c: 0x9fd8ff, belly: 0x8a93a5, eye: 0x60ffd8, horn: 0x8fa8d8, pat: 'bands', bandGlow: 1, glow: 0x58c8ff, glowAmt: 1.3, head: { snout: .9 }, power: 'shadow', dragon: { name: 'Moon dragon', acc: 0x7fd0ff, stripe: .6, w: [0x141c38, 0x5a90e8, 0xa8b8e0], horns: 'moon', hc: [0x3a4870, 0xe0f0ff], sp: [0x283458, 0xa8dcff], tail: 'leaf', breath: 'blue', span: .76 }, about: 'Fades into the night. Rivals lose sight of him.', goal: { k: 'boss_jungle', n: 1, t: 'Eat Old Mossback in the Jungle' } },
  { id: 'ruby', name: 'Ruby Rex', a: 0x8a0a20, b: 0xd81838, c: 0xffa0b0, belly: 0xf0b0a0, eye: 0xffe060, horn: 0xff4060, pat: 'gem', glow: 0xff2040, glowAmt: .9, rough: .2, head: { gems: 1, brow: 1.2 }, extras: ['crystals'], power: 'magnet', dragon: { name: 'Ruby dragon', acc: 0xff6078, stripe: .5, w: [0x6a0418, 0xff3a5a, 0xffc0b0], horns: 'crystal', hc: [0xb01030, 0xff98a8], sp: [0xa01028, 0xff90a4], tail: 'crystal', breath: 'fire', span: .72 }, about: 'Covered in real rubies. Treasure flies to him.', goal: { k: 'gems', n: 150, t: 'Collect 150 gems' } },
  { id: 'storm', name: 'Thunderjaw', a: 0x2c2250, b: 0x4a3a8a, c: 0xfff080, belly: 0xb8a8e0, eye: 0xfff060, horn: 0xe8e0ff, pat: 'storm', glow: 0xffe860, glowAmt: 1.7, head: { frill: 1 }, power: 'zap', dragon: { name: 'Storm dragon', acc: 0xfff080, stripe: .5, w: [0x33257a, 0xb09cff, 0xfff4b0], horns: 'flame', hc: [0x5a48a8, 0xfffbd0], sp: [0x4a3a90, 0xfff080], tail: 'leaf', breath: 'spark', span: .76 }, about: 'Lightning jumps from him to anyone nearby.', goal: { k: 'best', n: 400, t: 'Reach level 400 in a round' } },
  { id: 'royal', name: 'King Goldhood', a: 0xd8a024, b: 0x6a3a08, c: 0x1c1008, belly: 0xfff0b8, eye: 0xe02020, horn: 0xffe090, pat: 'royal', metal: .5, rough: .3, hood: .95, head: { w: .92, snout: .95 }, power: 'roar', dragon: { name: 'Golden dragon', acc: 0xffe27a, stripe: .5, w: [0x8a4a08, 0xffcc48, 0xfff2c0], horns: 'ram', hc: [0xa86c14, 0xfff0b8], sp: [0xb87a18, 0xfff0a8], tail: 'spade', breath: 'fire', span: .72 }, about: 'The royal cobra. Everyone runs when he roars.', goal: { k: 'boss_reef', n: 1, t: 'Eat the Drowned King in the Reef' } },
  { id: 'dave', name: "Dave's Cousin", a: 0x1a1420, b: 0x7a35c0, c: 0xc8f040, belly: 0x5a4a6a, eye: 0xff4040, horn: 0xc8f040, pat: 'spider', glow: 0xa050ff, glowAmt: .8, rough: .7, head: { h: 1.15, eyes: [[.34, .6, .42, .2], [.24, .36, .44, .13], [.46, .74, .5, .12]], horn: .5 }, extras: ['legs'], power: 'web', dragon: { name: 'Spider dragon', acc: 0xc8f040, stripe: .6, w: [0x3c1670, 0xa45cf0, 0xc8f040], horns: 'swept', hc: [0x4a2a78, 0xd8ff60], sp: [0x4a2288, 0xc8f040], tail: 'club', breath: 'green', span: .7 }, about: 'Eight legs, six eyes, and no idea he is a snake.', goal: { k: 'daves', n: 3, t: 'Find Spider Dave in all 3 lands' } },
];
// Six colours make a set. A diamond is rare and stands in for whichever colour is missing.
export const GEMS = [
  { name: 'Ruby', c: 0xff1838, css: '#ff5068', shape: 'round', coins: 2 }, { name: 'Topaz', c: 0xff8a08, css: '#ffa83c', shape: 'tri', coins: 2 }, { name: 'Emerald', c: 0x08c850, css: '#3ce07c', shape: 'step', coins: 2 },
  { name: 'Aquamarine', c: 0x10d8e8, css: '#5ceaf4', shape: 'drop', coins: 2 }, { name: 'Sapphire', c: 0x1848ff, css: '#6c94ff', shape: 'oval', coins: 2 }, { name: 'Amethyst', c: 0xa028ff, css: '#c47cff', shape: 'tall', coins: 2 },
  { name: 'Diamond', c: 0xd8f0ff, css: '#ffffff', shape: 'star', coins: 10, rare: 1 },
];
export const JEWEL_SKIN = { id: 'jewel', a: 0xff60c0, b: 0x60c0ff, c: 0xffffff, belly: 0xffffff, eye: 0xff40c0, horn: 0xffffff, spike: 0xffffff, pat: 'jewel', glow: 0xffffff, glowAmt: .55, rough: .12, metal: .2, head: { gems: 1 }, extras: ['crystals'], seed: 4 };
export const RIVAL_SKINS = [
  { id: 'r1', a: 0xa8562a, b: 0x4a2010, c: 0xf0c890, belly: 0xe8c8a0, eye: 0xf0c030, pat: 'python', head: {}, seed: 11 },
  { id: 'r2', a: 0x5a6a78, b: 0x222a34, c: 0xc8d8e0, belly: 0xc0c8cc, eye: 0xf06030, pat: 'diamond', head: { w: 1.12 }, seed: 5 },
  { id: 'r3', a: 0xe06a50, b: 0xfff0e0, c: 0x201818, belly: 0xf8e0d0, eye: 0x181818, pat: 'bands', head: { w: .9 }, seed: 2 },
  { id: 'r4', a: 0x7a4ab0, b: 0x2a1448, c: 0xe0b0ff, belly: 0xd0b8e0, eye: 0x80ff60, pat: 'python', head: {}, seed: 23 },
  { id: 'r5', a: 0x6a8a2a, b: 0x3a2a14, c: 0xd8d070, belly: 0xd8d0a0, eye: 0xffa020, pat: 'diamond', head: { snout: .85 }, seed: 9 },
  { id: 'r6', a: 0x207a8a, b: 0x083440, c: 0x80f0d8, belly: 0xc0e8e0, eye: 0xffe040, pat: 'python', head: { w: .95 }, seed: 31 },
];
for (const s of RIVAL_SKINS) s.horn = 0x4a4038;
export const BOSS_SKINS = {
  volcano: { id: 'b1', a: 0x241a18, b: 0x120c0c, c: 0xff7a20, belly: 0x5a2a1a, eye: 0xffe040, horn: 0x1c1414, spike: 0x3a2018, pat: 'magma', glow: 0xff4a08, glowAmt: 2.4, head: { boss: 1, w: 1.1, brow: 2, horn: 0, fang: 1 } },
  jungle: { id: 'b2', a: 0x3c5a24, b: 0x1c2c12, c: 0x8ab83a, belly: 0x9a8a5a, eye: 0xc8ff40, horn: 0x5a4020, spike: 0x4a3418, pat: 'vine', glow: 0x90ff30, glowAmt: .9, rough: .7, head: { boss: 1, w: 1.15, h: 1.1, brow: 1.8, horn: 0, fang: 1 } },
  reef: { id: 'b3', a: 0x123a5c, b: 0x0a1a30, c: 0x60fff0, belly: 0x7ab0c0, eye: 0xff5040, horn: 0x90c8c8, spike: 0x40a0b0, pat: 'deep', glow: 0x40ffe8, glowAmt: 1.8, head: { boss: 1, frill: 1, w: 1.05, brow: 1.8, horn: 0, fang: 1.1 } },
};
export const POWERS = {
  charge: { short: 'Shield', name: 'Shield Charge', cd: 11, dur: 1.5, icon: 'shield', tip: 'Charge ahead. Nothing can bite you.' },
  spin: { short: 'Spin', name: 'Shell Spin', cd: 13, dur: 2.6, icon: 'shell', tip: 'Spin in your shell and knock rivals away.' },
  fire: { short: 'Fire', name: 'Fire Trail', cd: 13, dur: 4, icon: 'flame', tip: 'Leave a burning trail behind you.' },
  burrow: { short: 'Dig', name: 'Burrow', cd: 12, dur: 2.4, icon: 'down', tip: 'Dive down and strike from below.' },
  ice: { short: 'Freeze', name: 'Ice Breath', cd: 12, dur: .7, icon: 'ice', tip: 'Freeze everyone in front of you.' },
  shadow: { short: 'Hide', name: 'Shadow', cd: 14, dur: 5, icon: 'moon', tip: 'Turn invisible. Rivals forget you.' },
  magnet: { short: 'Magnet', name: 'Gem Magnet', cd: 12, dur: 4, icon: 'magnet', tip: 'Pull every gem and orb to your mouth.' },
  zap: { short: 'Zap', name: 'Lightning', cd: 13, dur: .5, icon: 'bolt', tip: 'Stun the rivals closest to you.' },
  roar: { short: 'Roar', name: 'Royal Roar', cd: 14, dur: .8, icon: 'crown', tip: 'Everyone near you panics and drops food.' },
  web: { short: 'Web', name: 'Web Trap', cd: 12, dur: .5, icon: 'web', tip: 'Drop a sticky web that holds rivals still.' },
};
export const ARENAS = [
  { id: 'jungle', name: 'Jungle', boss: 'Old Mossback', bossTitle: 'Older than the trees', need: 0, event: 'The river is flooding', eventTip: 'Deep water carries you away', tough: .9, crystals: -1, accent: '#a8dc3c', orb: 0xffe060, big: 0xff60d8, seed: 23 },
  { id: 'reef', name: 'Coral reef', boss: 'The Drowned King', bossTitle: 'He wants his crown back', need: 350, event: 'A whirlpool is opening', eventTip: 'Pearls inside. So is trouble', tough: 1, crystals: 0, accent: '#3fe0dc', orb: 0xffb0d8, big: 0xffcf50, seed: 37 },
  { id: 'volcano', name: 'Volcano', boss: 'Magmaw', bossTitle: 'The snake under the mountain', need: 1000, event: 'The lava is rising', eventTip: 'Stay on the dark rock', tough: 1.1, crystals: 1, accent: '#ff7a30', orb: 0xc8ff50, big: 0x30e8d8, seed: 11 },
];
// Three crowns per arena. Each one starts rivals higher and makes the boss quicker.
export const CROWNS = [
  { name: 'Bronze', col: '#e09a5c', target: 100, rival: 1, boss: .86, coin: 1 },
  { name: 'Silver', col: '#d5dfe8', target: 200, rival: 1.22, boss: 1.02, coin: 1.6 },
  { name: 'Gold', col: '#ffd24a', target: 320, rival: 1.32, boss: 1.12, coin: 2.4 },
];
export const UPGRADES = [
  { id: 'start', name: 'Starting level', unit: n => 'Start at level ' + (3 + n * 2), max: 20, cost: n => Math.round(40 * Math.pow(1.24, n)), icon: 'egg' },
  { id: 'speed', name: 'Speed', unit: n => '+' + n * 2 + '% speed', max: 15, cost: n => Math.round(50 * Math.pow(1.28, n)), icon: 'wind' },
  { id: 'food', name: 'Food value', unit: n => '+' + n * 8 + '% from food', max: 20, cost: n => Math.round(40 * Math.pow(1.24, n)), icon: 'drum' },
];
export const NAMES = ['Noodle', 'Wriggles', 'Toots', 'Spaghetti', 'Captain Hiss', 'Slinky', 'Big Belch', 'Nibbles', 'Ssssteve', 'Fangela', 'Lord Lunch', 'Zigzag', 'Bogey', 'Squirm', 'Monty', 'Grandma Fang', 'Pickle', 'Coil Boy', 'Rattles', 'Sock', 'Mr Bitey', 'Dizzy', 'Turbo', 'Whiffy', 'Kiwi', 'Pavlova', 'Hoki', 'Jandal', 'Twisty', 'Banjo', 'Chomp', 'Gumboot', 'Marmite', 'Tangle', 'Stinky Pete Jr', 'Feijoa'];
export const EVOS = [{ lv: 20, name: 'Horned', t: 'You grew horns' }, { lv: 50, name: 'Spiked', t: 'You grew spikes' }, { lv: 100, name: 'Winged', t: 'You grew wings' },
  { lv: 150, name: 'Dragon', t: 'You turned into a dragon', dur: 2.7, next: 'Grow into a dragon', soon: 'You become a dragon at level 150' },
  { lv: 200, name: 'Breath', t: 'Chase a snake and watch', dur: 2.3, next: 'Get dragon breath', soon: 'Dragon breath at level 200' },
  { lv: 300, name: 'Flying', t: 'You can cross water and lava', dur: 2.5, next: 'Learn to fly', soon: 'You can fly at level 300' },
  { lv: 500, name: 'Elder dragon', t: 'The oldest and strongest of all', dur: 2.9, next: 'Become an elder', soon: 'Elder dragon at level 500' }];
export const evoAt = (l, max = EVOS.length) => { let n = 0; while (n < max && l >= EVOS[n].lv) n++; return n; };
export const nextEvo = had => EVOS.slice(had).find(e => e.next); // had: how many changes he has made already
// What comes out of each dragon's mouth: particle type, hot colour, cool colour, and what it does to a snake.
export const BREATHS = {
  fire: { name: 'Fire breath', t: 'flame', c: 0xffc850, c2: 0xe82c04, tint: [1, .45, .12] }, blue: { name: 'Blue fire', t: 'flame', c: 0x9cdcff, c2: 0x1440e8, tint: [.35, .6, 1] },
  ice: { name: 'Frost breath', t: 'mist', c: 0xe8f8ff, c2: 0x78ccf8, tint: [.7, .92, 1], chill: 1 }, water: { name: 'Water breath', t: 'water', c: 0xa8f0ff, c2: 0x189cd8, tint: [.4, .85, 1] },
  sand: { name: 'Sand storm', t: 'mist', c: 0xffe8b0, c2: 0xc88838, tint: [1, .8, .45] }, spark: { name: 'Lightning breath', t: 'spark', c: 0xfffff0, c2: 0xffd020, tint: [1, .95, .4] }, green: { name: 'Venom breath', t: 'flame', c: 0xf0ffa0, c2: 0x48b808, tint: [.6, 1, .25] },
};
