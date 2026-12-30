// Things lying on the ground that are real 3D shapes: seven kinds of gem, and the chunks a bitten snake breaks into.
import * as T from 'three';
import { TAU, clamp } from './noise.js';
import { merge } from './serpent.js';
import { GEMS } from './data.js';

// Turns rings of points [radius, height] into a cut stone. shape(a) lets the outline be round, square or drop-shaped.
function cut(n, rings, shape = () => 1, turn = 0) {
  const P = [], at = (r, h, i, o) => { const a = (i + o) / n * TAU + turn, k = shape(a) * r; return [Math.cos(a) * k, h, Math.sin(a) * k]; }, tri = (a, b, c) => P.push(...a, ...b, ...c);
  for (let q = 0; q < rings.length - 1; q++) { const [r0, h0] = rings[q], [r1, h1] = rings[q + 1], o0 = q % 2 * .5, o1 = (q + 1) % 2 * .5; for (let i = 0; i < n; i++) { const s = o1 > o0 ? 0 : 1, a = at(r0, h0, i, o0), b = at(r0, h0, i + 1, o0), c = at(r1, h1, i + (s ? 0 : 0), o1), d = at(r1, h1, i + 1, o1); if (o1 > o0) { tri(a, c, b); tri(b, c, d); } else { tri(a, d, b); tri(a, c, d); } } }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.computeVertexNormals(); return g;
}
const poly = k => a => { const s = TAU / k, q = ((a % s) + s) % s - s / 2; return Math.cos(s / 2) / Math.cos(q); };
const SHAPES = {
  round: () => cut(10, [[0, .5], [.42, .5], [.8, .3], [.86, .2], [.42, -.4], [0, -.85]]),
  oval: () => cut(12, [[0, .46], [.45, .46], [.84, .24], [.88, .14], [.4, -.4], [0, -.62]]).scale(.82, 1, 1.18),
  step: () => cut(8, [[0, .46], [.62, .46], [.8, .3], [.92, .12], [.7, -.25], [.4, -.55], [0, -.6]], a => poly(4)(a) > .82 ? .98 : poly(4)(a) * 1.22, TAU / 16).scale(.78, 1, 1.1),
  tri: () => cut(9, [[0, .46], [.5, .46], [.9, .2], [.95, .1], [.4, -.45], [0, -.75]], a => .72 + .3 * Math.cos(3 * a)),
  tall: () => cut(6, [[0, 1.05], [.42, .55], [.5, .5], [.5, -.45], [.42, -.55], [0, -1.05]]),
  drop: () => cut(12, [[0, .45], [.45, .45], [.8, .22], [.85, .12], [.4, -.4], [0, -.7]], a => .82 + .42 * Math.pow(Math.max(0, Math.sin(a)), 5)),
  star: () => cut(16, [[0, .6], [.35, .55], [.92, .3], [1, .18], [.5, -.4], [0, -1]]),
};
export class Loot {
  constructor(scene) {
    this.scene = scene; this.gems = GEMS.map(g => { const m = new T.MeshStandardMaterial({ color: g.c, roughness: .05, metalness: .3, flatShading: true, envMapIntensity: 2.2 }); m.customProgramCacheKey = () => 'gem'; m.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', '{ float k = .5 + .5 * sin(dot(normal, vec3(7.3, 11.1, 5.7)) * 2.1), q = .5 + .5 * sin(dot(normal, vec3(-13.7, 6.1, 9.3)) * 1.7); totalEmissiveRadiance += diffuseColor.rgb * (.1 + 1.15 * k * k) + mix(diffuseColor.rgb, vec3(1.), .75) * pow(q, 9.) * .95; diffuseColor.rgb *= .35 + .65 * k; }'); }; return this.mesh(SHAPES[g.shape](), m, 48); });
    const W = g => { g.setAttribute('color', new T.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(1), 3)); return g; }, lobe = z => W(new T.SphereGeometry(.92, 14, 10).scale(1, .86, 1.02).translate(0, .62, z)), ring = W(new T.SphereGeometry(.95, 14, 7).scale(1, .87, .34).translate(0, .62, 0)); const m = new T.MeshStandardMaterial({ roughness: .42 }); this.lobes = this.mesh(merge([lobe(.66), lobe(-.66)]), m, 150); this.bands = this.mesh(merge([ring.clone().translate(0, .02, .66), ring.translate(0, .02, -.66)]), m, 150);
    this.m = new T.Matrix4(); this.q = new T.Quaternion(); this.e = new T.Euler(); this.p = new T.Vector3(); this.s = new T.Vector3(); this.hide();
  }
  mesh(g, m, n) { const o = new T.InstancedMesh(g, m, n); o.frustumCulled = false; o.castShadow = o.receiveShadow = true; o.count = 0; this.scene.add(o); return o; }
  begin() { this.lobes.count = this.bands.count = 0; for (const g of this.gems) g.count = 0; }
  put(o, x, y, z, s, a, tx = 0, tz = 0) { if (o.count >= o.instanceMatrix.count) return -1; o.setMatrixAt(o.count, this.m.compose(this.p.set(x, y, z), this.q.setFromEuler(this.e.set(tx, a, tz)), this.s.set(s, s, s))); return o.count++; }
  gem(k, x, y, z, s, a) { this.put(this.gems[k], x, y, z, s, a, .5, .16); }
  chunk(x, y, z, s, a, ca, cb) { const i = this.put(this.lobes, x, y, z, s, a); if (i < 0) return; this.lobes.setColorAt(i, ca); this.bands.setColorAt(this.put(this.bands, x, y, z, s, a), cb); }
  end() { for (const o of [this.lobes, this.bands, ...this.gems]) { o.visible = o.count > 0; if (!o.count) continue; o.instanceMatrix.needsUpdate = true; if (o.instanceColor) o.instanceColor.needsUpdate = true; } }
  hide() { this.begin(); this.end(); }
}
