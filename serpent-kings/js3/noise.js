// Small, fast noise helpers shared by the snake patterns and the arenas.
export const TAU = Math.PI * 2;
export const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
export const angDiff = (a, b) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };
export const hash = (x, y) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
export const vnoise = (x, y) => {
  const i = Math.floor(x), j = Math.floor(y); let f = x - i, g = y - j; f = f * f * (3 - 2 * f); g = g * g * (3 - 2 * g);
  const a = hash(i, j), b = hash(i + 1, j), c = hash(i, j + 1), d = hash(i + 1, j + 1);
  return a + (b - a) * f + (c - a) * g + (a - b - c + d) * f * g;
};
export const fbm = (x, y, o = 4) => { let s = 0, a = .5, t = 0; for (let k = 0; k < o; k++) { s += a * vnoise(x, y); t += a; x = x * 2.03 + 17; y = y * 2.03 + 9; a *= .5; } return s / t; };
// Returns [distance to the cell edge, a random id for the cell, distance to the centre].
export const voronoi = (x, y) => {
  const i = Math.floor(x), j = Math.floor(y); let a = 9, b = 9, id = 0;
  for (let p = -1; p < 2; p++) for (let q = -1; q < 2; q++) {
    const d = Math.hypot(i + p + hash(i + p, j + q) - x, j + q + hash(i + p + 91, j + q + 37) - y);
    if (d < a) { b = a; a = d; id = hash(i + p + 5, j + q + 3); } else if (d < b) b = d;
  }
  return [b - a, id, a];
};
export const rgb = h => [h >> 16 & 255, h >> 8 & 255, h & 255];
export const mix3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export function rng(seed) { let s = seed % 2147483647 || 7; return () => (s = s * 16807 % 2147483647) / 2147483647; }
