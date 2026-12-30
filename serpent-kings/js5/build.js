// A small helper for building shapes out of points, colours and growth settings.
import * as T from 'three';
import { TAU, lerp } from './noise.js';

export class Builder {
  constructor() { this.p = []; this.n = []; this.uv = []; this.c = []; this.k = []; this.b = []; this.j = []; this.i = []; }
  // fn(u, v) gives {p, uv, c, k, j, b}. flip turns the faces the other way.
  grid(nu, nv, fn, flip) {
    const g = new T.BufferGeometry(), P = [], I = [], V = [];
    for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const o = fn(i / nu, j / nv); V.push(o); P.push(...o.p); }
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = i * (nv + 1) + j, b = a + nv + 1; flip ? I.push(a, b, a + 1, b, b + 1, a + 1) : I.push(a, a + 1, b, b, a + 1, b + 1); }
    g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals();
    this.add(g, (x, y, z, m) => V[m]);
  }
  add(g, fn) {
    if (!g.index) g.setIndex([...Array(g.attributes.position.count).keys()]);
    const o = this.p.length / 3, P = g.attributes.position, N = g.attributes.normal;
    for (let m = 0; m < P.count; m++) {
      const x = P.getX(m), y = P.getY(m), z = P.getZ(m), v = fn(x, y, z, m);
      this.p.push(x, y, z); this.n.push(N.getX(m), N.getY(m), N.getZ(m)); this.uv.push(...(v.uv || [0, 0])); this.c.push(...(v.c || [1, 1, 1])); this.k.push(...(v.k || [0, 0, .5, 0])); this.j.push(v.j || 0); this.b.push(...(v.b || [0, 0, 0, 0]));
    }
    for (const x of g.index.array) this.i.push(x + o);
    return this;
  }
  // A bent, tapering tube through pts. rad(u) is its thickness, at(u, a) gives the same settings as grid. flat squashes it.
  tube(pts, nu, nv, rad, at, flat = 1) {
    const cv = new T.CatmullRomCurve3(pts.map(p => p.isVector3 ? p : new T.Vector3(...p))), F = cv.computeFrenetFrames(nu), v = new T.Vector3(); cv.arcLengthDivisions = 60;
    return this.grid(nu, nv, (u, w) => { const i = Math.round(u * nu), a = w * TAU, r = rad(u); cv.getPointAt(u, v).addScaledVector(F.normals[i], Math.cos(a) * r).addScaledVector(F.binormals[i], Math.sin(a) * r * flat); return { p: v.toArray(), ...at(u, a) }; }, true);
  }
  done() {
    const g = new T.BufferGeometry(), S = (n, a, s) => g.setAttribute(n, new T.Float32BufferAttribute(a, s));
    S('position', this.p, 3); S('normal', this.n, 3); S('uv', this.uv, 2); S('color', this.c, 3); S('aK', this.k, 4); S('aJaw', this.j, 1); S('aBase', this.b, 4); g.setIndex(this.i); return g;
  }
}
export const col = h => { const c = new T.Color(h); return [c.r, c.g, c.b]; };
export const shade = (a, b, t) => { const A = col(a), B = col(b); return A.map((x, i) => lerp(x, B[i], t < 0 ? 0 : t > 1 ? 1 : t)); };
