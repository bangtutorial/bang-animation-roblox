// grow.js: the shapes behind lib/nature.js: trees that grow, roots that crawl, carved bark, leaves, moss, stones.
// Set coordinates (z up), no images. Scenes normally call lib/nature.js; use these directly for something unusual.
//   space colonization  -> growTree(): twigs reach for free points ("light") inside a crown shape
//   procedural roots    -> growRoots(): each root feels for the lowest gap between the stones
//   displacement        -> bark and stones get real grooves cut into the mesh (carve)
//   instancing          -> clusterGeo() + scatter(): one cluster of leaves or flowers, thousands of copies
//   translucency        -> petal materials let the sun through (translucent())
//   hair strands        -> strands(): moss blades combed over any surface that faces up
import * as THREE from 'three';
const T = THREE, PI = Math.PI;

export function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;

// ---------------------------------------------------------------- noise
const h3 = (x, y, z) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 2147483647 ^ 0x5bd1e995); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
export function vn(x, y, z) {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z); let u = x - i, v = y - j, w = z - k; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); w = w * w * (3 - 2 * w);
  return lerp(lerp(lerp(h3(i, j, k), h3(i + 1, j, k), u), lerp(h3(i, j + 1, k), h3(i + 1, j + 1, k), u), v),
    lerp(lerp(h3(i, j, k + 1), h3(i + 1, j, k + 1), u), lerp(h3(i, j + 1, k + 1), h3(i + 1, j + 1, k + 1), u), v), w);
}
export const fbm = (x, y, z) => (0.5 * vn(x, y, z) + 0.25 * vn(x * 2.03 + 7, y * 2.03, z * 2.03) + 0.125 * vn(x * 4.1, y * 4.1 + 3, z * 4.1) + 0.0625 * vn(x * 8.2, y * 8.2, z * 8.2 + 5)) / 0.9375;

// ---------------------------------------------------------------- merged geometry builder
export class Mesher {
  constructor() { this.p = []; this.n = []; this.u = []; this.m = []; this.i = []; }
  get count() { return this.p.length / 3; }
  build() {
    const g = new T.BufferGeometry(), f = (a, n) => new T.Float32BufferAttribute(a, n);
    g.setAttribute('position', f(this.p, 3)); g.setAttribute('normal', f(this.n, 3)); g.setAttribute('uv', f(this.u, 2)); g.setAttribute('uv1', f(this.u, 2)); g.setAttribute('moss', f(this.m, 1));
    g.setIndex(this.i); g.computeBoundingSphere(); return g;
  }
  // a rows x cols grid of points, the last column repeats the first (closed tube / globe): smooth normals, no seam
  grid(P, rows, cols, uvs, moss) {
    const N = new Float64Array(P.length), at = (r, c) => (r * cols + c) * 3, base = this.count;
    const e1 = [0, 0, 0], e2 = [0, 0, 0];
    for (let r = 0; r + 1 < rows; r++) for (let c = 0; c + 1 < cols; c++) for (const [a, b, d] of [[at(r, c), at(r, c + 1), at(r + 1, c)], [at(r, c + 1), at(r + 1, c + 1), at(r + 1, c)]]) {
      for (let k = 0; k < 3; k++) { e1[k] = P[b + k] - P[a + k]; e2[k] = P[d + k] - P[a + k]; }
      const x = e1[1] * e2[2] - e1[2] * e2[1], y = e1[2] * e2[0] - e1[0] * e2[2], z = e1[0] * e2[1] - e1[1] * e2[0];
      for (const q of [a, b, d]) { N[q] += x; N[q + 1] += y; N[q + 2] += z; }
      this.i.push(base + a / 3, base + b / 3, base + d / 3);
    }
    for (let r = 0; r < rows; r++) { const a = at(r, 0), b = at(r, cols - 1); for (let k = 0; k < 3; k++) N[a + k] = N[b + k] = N[a + k] + N[b + k]; }
    for (let q = 0; q < P.length; q += 3) { const l = Math.hypot(N[q], N[q + 1], N[q + 2]) || 1; this.p.push(P[q], P[q + 1], P[q + 2]); this.n.push(N[q] / l, N[q + 1] / l, N[q + 2] / l); }
    for (const v of uvs) this.u.push(v); for (const v of moss) this.m.push(v);
  }
}

// ---------------------------------------------------------------- a tube along a path, optionally with grooves cut in
// path: [[x, y, z, r], ...]; carve > 0 = depth of the bark grooves as a share of the radius
const _t = new T.Vector3(), _u = new T.Vector3(), _v = new T.Vector3(), _q = new T.Quaternion(), _pt = new T.Vector3();
export function tube(M, path, { seg = 8, step = 0.1, carve = 0, seed = 0, flare = null, mossAt = null } = {}) {
  if (path.length < 2) return;
  const curve = new T.CatmullRomCurve3(path.map((p) => new T.Vector3(p[0], p[1], p[2])), false, 'centripetal');
  const cum = [0]; for (let i = 1; i < path.length; i++) cum.push(cum[i - 1] + Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1], path[i][2] - path[i - 1][2]));
  const L = cum[cum.length - 1]; if (L < 1e-4) return;
  const rows = Math.max(2, Math.round(L / step) + 1), cols = seg + 1, P = new Float64Array(rows * cols * 3), uvs = [], moss = [];
  const R0 = path[0][3], rep = Math.max(1, Math.round((2 * PI * R0) / 0.8)) * 0.8;                     // whole bark repeats around the trunk
  curve.getTangentAt(0, _t); _u.set(Math.abs(_t.z) < 0.9 ? 0 : 1, 0, Math.abs(_t.z) < 0.9 ? 1 : 0).cross(_t).normalize(); const prev = _t.clone();
  let j = 0;
  for (let r = 0; r < rows; r++) {
    const s = r / (rows - 1), d = s * L; while (j + 2 < path.length && cum[j + 1] < d) j++;
    const k = Math.min(1, Math.max(0, (d - cum[j]) / (cum[j + 1] - cum[j] || 1)));
    curve.getPoint((j + k) / (path.length - 1), _pt); curve.getTangent(Math.min(1, (j + k) / (path.length - 1)), _t);
    _q.setFromUnitVectors(prev, _t); _u.applyQuaternion(_q).normalize(); prev.copy(_t); _v.crossVectors(_t, _u);
    const rad = lerp(path[j][3], path[j + 1][3], k);
    for (let c = 0; c < cols; c++) {
      const a = (c / seg) * 2 * PI; let R = rad;
      if (flare) R *= flare(d, Math.atan2(Math.sin(a) * _v.y + Math.cos(a) * _u.y, Math.sin(a) * _v.x + Math.cos(a) * _u.x));
      if (carve > 0) {
        const tw = a + d * 0.55, kx = Math.cos(tw) * (2.2 + rad * 9), ky = Math.sin(tw) * (2.2 + rad * 9);
        const g1 = 1 - Math.abs(2 * vn(kx + seed, ky, d * 0.9 + seed) - 1), g2 = 1 - Math.abs(2 * vn(kx * 2.3, ky * 2.3 + seed, d * 1.7) - 1), lump = fbm(kx * 0.45, ky * 0.45 + seed, d * 1.1);
        R *= 1 + carve * (lump * 1.3 - 0.65) - carve * (1.25 * Math.pow(g1, 5) + 0.6 * Math.pow(g2, 6));
      }
      const q = (r * cols + c) * 3, cx = Math.cos(a) * R, sy = Math.sin(a) * R;
      P[q] = _pt.x + _u.x * cx + _v.x * sy; P[q + 1] = _pt.y + _u.y * cx + _v.y * sy; P[q + 2] = _pt.z + _u.z * cx + _v.z * sy;
      uvs.push((c / seg) * rep, d); moss.push(mossAt ? mossAt(P[q], P[q + 1], P[q + 2], (_u.z * cx + _v.z * sy) / (R || 1)) : 0);
    }
  }
  M.grid(P, rows, cols, uvs, moss);
}

// ---------------------------------------------------------------- space colonization
// limbs: hand-placed main limbs [[x,y,z], ...] starting on the trunk; crown(R) returns a random point of "light".
export function growTree({ trunk, limbs = [], crown, points = 1500, step = 0.17, reach = 3.2, kill = 0.4, up = 0.12, seed = 1, trunkR = 0.36, tip = 0.009, twigMax = 0.022, gnarl = 0 }) {
  const R = rng(seed), X = [], par = [], kids = [];
  const addNode = (p, a) => { X.push(p); par.push(a); kids.push([]); if (a >= 0) kids[a].push(X.length - 1); return X.length - 1; };
  const chain = (pts, from) => {                                              // resample a hand-drawn line into nodes
    const c = new T.CatmullRomCurve3(pts.map((p) => new T.Vector3(...p))), n = Math.max(2, Math.round(c.getLength() / step)); let a = from; const ids = [];
    for (let i = from < 0 ? 0 : 1; i <= n; i++) { const p = c.getPointAt(i / n); a = addNode([p.x, p.y, p.z], a); ids.push(a); } return ids; };
  const T0 = chain(trunk, -1);
  for (const l of limbs) { let best = T0[0], bd = 1e9; for (const i of T0) { const d = Math.hypot(X[i][0] - l[0][0], X[i][1] - l[0][1], X[i][2] - l[0][2]); if (d < bd) { bd = d; best = i; } } chain([X[best], ...l.slice(1)], best); }
  const A = []; for (let g = 0; A.length < points && g < points * 20; g++) { const p = crown(R); if (p) A.push({ p, n: -1, d: 1e9 }); }
  const see = (i0) => { for (const a of A) for (let i = i0; i < X.length; i++) { const x = a.p[0] - X[i][0], y = a.p[1] - X[i][1], z = a.p[2] - X[i][2], d = x * x + y * y + z * z; if (d < a.d) { a.d = d; a.n = i; } } };
  see(0);
  for (let it = 0; it < 90 && A.length; it++) {
    const pull = new Map();
    for (const a of A) if (a.d < reach * reach) { const n = X[a.n], l = Math.sqrt(a.d) || 1, v = pull.get(a.n) || [0, 0, 0]; v[0] += (a.p[0] - n[0]) / l; v[1] += (a.p[1] - n[1]) / l; v[2] += (a.p[2] - n[2]) / l; pull.set(a.n, v); }
    if (!pull.size) break;
    const i0 = X.length;
    for (const [n, v] of pull) {
      if (kids[n].length > 3) continue;
      v[0] += (R() - 0.5) * 0.7; v[1] += (R() - 0.5) * 0.7; v[2] += (R() - 0.5) * 0.7 + up; const l = Math.hypot(...v) || 1;
      addNode([X[n][0] + (v[0] / l) * step, X[n][1] + (v[1] / l) * step, X[n][2] + (v[2] / l) * step], n);
    }
    if (X.length === i0) break;
    see(i0);
    for (let k = A.length - 1; k >= 0; k--) if (A[k].d < kill * kill) A.splice(k, 1);
  }
  const rad = new Float64Array(X.length), e = 2.35;                           // pipe model: a branch carries the area of its twigs
  for (let i = X.length - 1; i >= 0; i--) { let s = 0; for (const c of kids[i]) s += Math.pow(rad[c], e); rad[i] = s > 0 ? Math.pow(s + Math.pow(tip * 0.45, e), 1 / e) : tip; }
  const k = (trunkR - tip) / (rad[0] - tip); for (let i = 0; i < rad.length; i++) rad[i] = tip + (rad[i] - tip) * k;
  for (let it = 0; it < 2; it++) for (let i = T0.length; i < X.length; i++) if (par[i] >= 0 && kids[i].length) { const a = X[par[i]], b = X[kids[i][0]]; for (let q = 0; q < 3; q++) X[i][q] = X[i][q] * 0.6 + (a[q] + b[q]) * 0.2; }
  if (gnarl) for (const p of X) { const k = gnarl * smooth(0.5, 1.8, p[2] - trunk[0][2]), a = 0.95, b = 2.3, [x, y, z] = p;
    p[0] += k * ((vn(x * a + 3, y * a, z * a) - 0.5) * 1.5 + (vn(x * b, y * b + 8, z * b) - 0.5) * 0.5); p[1] += k * ((vn(x * a, y * a + 31, z * a) - 0.5) * 1.5 + (vn(x * b + 5, y * b, z * b) - 0.5) * 0.5); p[2] += k * ((vn(x * a, y * a, z * a + 57) - 0.5) * 1.1 + (vn(x * b, y * b, z * b + 2) - 0.5) * 0.4); }
  const paths = [], stack = [[0, -1]];                                        // follow the thickest child; the others start their own tube
  while (stack.length) {
    const [s, from] = stack.pop(), path = []; let i = s;
    if (from >= 0) path.push([...X[from], Math.min(rad[from] * 0.8, rad[s] * 1.7)]);
    while (i !== undefined) { path.push([...X[i], from >= 0 && path.length < 3 ? rad[i] * (path.length === 1 ? 1.35 : 1.12) : rad[i]]); const c = [...kids[i]].sort((a, b) => rad[b] - rad[a]); for (const o of c.slice(1)) stack.push([o, i]); i = c[0]; }
    if (path.length > 1) paths.push(path);
  }
  const twigs = []; for (let i = 0; i < X.length; i++) if (rad[i] < twigMax && par[i] >= 0) twigs.push([X[i], X[par[i]]]);
  return { nodes: X, rad, paths, twigs, limbs: T0.length };
}
export function treeGeometry(tree, { carve = 0, seed = 0, flare = null, mossAt = null, thin = 0 } = {}) {
  const M = new Mesher();
  tree.paths.forEach((p, i) => { const r = Math.max(...p.map((q) => q[3])); if (r < thin) return;
    const big = r > 0.16, mid = r > 0.06, seg = carve ? (big ? 84 : mid ? 30 : r > 0.03 ? 9 : 5) : big ? 28 : mid ? 14 : r > 0.03 ? 8 : 5;
    tube(M, p, { seg, step: carve ? (big ? 0.03 : mid ? 0.05 : 0.17) : big ? 0.07 : 0.17, carve: r > 0.03 ? carve * (big ? 1 : 1.25) : 0, seed: seed + i * 3.7, flare: i === 0 ? flare : null, mossAt }); });
  return M.build();
}

// ---------------------------------------------------------------- stones: a globe cut by planes, then roughened
export function stone(M, { at, size, seed = 1, rot = 0, carve = 1, detail = 1, mossAt = null }) {
  const R = rng(seed), rows = Math.round(30 * detail), cols = Math.round(44 * detail) + 1, P = new Float64Array(rows * cols * 3), uvs = [], moss = [], cuts = [];
  for (let i = 0; i < 9; i++) { const a = R() * 2 * PI, z = R() * 1.7 - 0.7, r = Math.sqrt(Math.max(0, 1 - z * z)); cuts.push([Math.cos(a) * r, Math.sin(a) * r, z, 0.68 + 0.26 * R()]); }
  const c = Math.cos(rot), s = Math.sin(rot);
  for (let r = 0; r < rows; r++) for (let q = 0; q < cols; q++) {
    const th = (r / (rows - 1)) * PI, a = (q / (cols - 1)) * 2 * PI, x = -Math.sin(th) * Math.cos(a), y = -Math.sin(th) * Math.sin(a), z = -Math.cos(th); let k = 1;
    if (carve) { for (const [nx, ny, nz, d] of cuts) { const t = x * nx + y * ny + z * nz; if (t > 0.05) k = Math.min(k, d / t); }
      k *= 0.9 + 0.24 * fbm(x * 2 + seed, y * 2, z * 2) - 0.09 * Math.pow(1 - Math.abs(2 * vn(x * 5, y * 5 + seed, z * 5) - 1), 5); }
    const px = x * k * size[0], py = y * k * size[1], i = (r * cols + q) * 3;
    P[i] = at[0] + px * c - py * s; P[i + 1] = at[1] + px * s + py * c; P[i + 2] = at[2] + z * k * size[2];
    uvs.push((a / (2 * PI)) * 2 * size[0] * 2, th * size[2] * 1.4); moss.push(mossAt ? mossAt(P[i], P[i + 1], P[i + 2], z) : 0);
  }
  M.grid(P, rows, cols, uvs, moss);
}

// ---------------------------------------------------------------- roots: feel for the lowest way outwards over ground(x, y)
export function growRoots(M, { at, ground, count = 9, length = 2.6, r0 = 0.15, seed = 1, start = 0.22, z0 = 0.1, carve = 0, mossAt = null, detail = 1 }) {
  const R = rng(seed), out = [];
  function root(x, y, a, r, len, lvl) {
    const path = [], st = 0.075, n = Math.round(len / st), home = a; let turn = 0;
    if (lvl === 0) { const h = ground(at[0], at[1]); path.push([at[0] + Math.cos(a) * 0.06, at[1] + Math.sin(a) * 0.06, h + 0.44, r * 0.6]); path.push([at[0] + Math.cos(a) * 0.2, at[1] + Math.sin(a) * 0.2, h + 0.2, r * 1.05]); }
    for (let i = 0; i < n; i++) {
      const t = i / n, rr = Math.max(0.012, r * Math.pow(1 - t, 0.75)); path.push([x, y, ground(x, y) + rr * 0.3 + 0.012 * Math.sin(i * 0.7 + a * 5), rr]);
      let best = 0, bc = 1e9;
      for (let k = -3; k <= 3; k++) { const d = turn * 0.4 + k * 0.17, b = a + d, c = 2.4 * ground(x + Math.cos(b) * 0.2, y + Math.sin(b) * 0.2) + 1.2 * ground(x + Math.cos(b) * 0.42, y + Math.sin(b) * 0.42) + 0.16 * Math.abs(d) + 0.22 * (1 - Math.cos(b - home)) + 0.1 * R(); if (c < bc) { bc = c; best = d; } }
      turn = best; a += best; x += Math.cos(a) * st; y += Math.sin(a) * st;
      if (lvl < 2 && i > 4 && R() < 0.085) root(x, y, a + (R() < 0.5 ? -1 : 1) * (0.45 + 0.4 * R()), rr * 0.68, len * (1 - t) * (0.5 + 0.35 * R()), lvl + 1);
    }
    out.push(path);
  }
  for (let i = 0; i < count; i++) { const a = ((i + 0.5 * R()) / count) * 2 * PI; root(at[0] + Math.cos(a) * (start + 0.16), at[1] + Math.sin(a) * (start + 0.16), a, r0 * (0.75 + 0.5 * R()), length * (0.7 + 0.5 * R()), 0); }
  out.forEach((p, i) => { const r = p[0][3]; tube(M, p, { seg: Math.round((carve ? (r > 0.07 ? 26 : 12) : r > 0.07 ? 12 : 7) * detail), step: carve ? 0.04 : 0.08, carve, seed: i * 5.1 + seed, mossAt }); });
  return out;
}

// ---------------------------------------------------------------- instanced clusters
// a flower of five petals around +z
function flower(out, c, dir, size, col, R) {
  const q = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 0, 1), new T.Vector3(...dir).normalize()), spin = R() * 6.28, cup = 0.3 + 0.25 * R();
  for (let k = 0; k < 5; k++) {
    const a = spin + (k / 5) * 2 * PI, w = 0.36 + 0.05 * R(), e = cup * (0.8 + 0.5 * R()), pts = [[0.04, 0, 0], [0.5, w, cup * 0.62], [0.5, -w, cup * 0.62], [0.92, w * 0.72, e * 0.9], [0.92, -w * 0.72, e * 0.9], [0.9, 0, cup * 0.78]];
    const base = out.p.length / 3;
    pts.forEach(([x, y, z], i) => { const v = new T.Vector3((x * Math.cos(a) - y * Math.sin(a)) * size, (x * Math.sin(a) + y * Math.cos(a)) * size, z * size).applyQuaternion(q);
      out.p.push(c[0] + v.x, c[1] + v.y, c[2] + v.z); const n = new T.Vector3(-Math.cos(a) * 0.35, -Math.sin(a) * 0.35, 1).normalize().applyQuaternion(q), l = Math.hypot(...c) || 1; n.x += (c[0] / l) * 0.7; n.y += (c[1] / l) * 0.7; n.z += (c[2] / l) * 0.7; n.normalize(); out.n.push(n.x, n.y, n.z);
      const cc = new T.Color(i === 0 ? col[0] : i > 2 ? col[2] : col[1]); out.c.push(cc.r, cc.g, cc.b); });
    out.i.push(base, base + 2, base + 1, base + 1, base + 2, base + 5, base + 2, base + 4, base + 5, base + 1, base + 5, base + 3);
  }
}
export function clusterGeo({ seed = 1, flowers = 8, size = 0.075, radius = 0.12, colors = ['#C2185B', '#FF9CC6', '#FFD6E8'], leaf = false } = {}) {
  const R = rng(seed), out = { p: [], n: [], c: [], i: [] };
  for (let k = 0; k < flowers; k++) {
    const z = 1 - ((k + 0.5) / flowers) * 1.55, a = k * 2.39996 + R() * 0.5, r = Math.sqrt(Math.max(0, 1 - z * z)), d = [r * Math.cos(a), r * Math.sin(a), z];
    if (!leaf) flower(out, d.map((v) => v * radius * (0.75 + 0.4 * R())), d, size * (0.85 + 0.3 * R()), colors, R);
    else {                                                                   // a leaf: a folded kite
      const v = new T.Vector3(...d), s = new T.Vector3(-d[1], d[0], 0.3 * (R() - 0.5)).normalize(), L = size * (1.5 + 0.8 * R()), W = size * 0.45, b = v.clone().multiplyScalar(radius * 0.4), base = out.p.length / 3;
      const N = v.clone().multiplyScalar(0.4).add(new T.Vector3(0, 0, 0.8)).normalize(), droop = new T.Vector3(0, 0, -L * 0.25);
      [b, b.clone().addScaledVector(v, L * 0.5).addScaledVector(s, W), b.clone().addScaledVector(v, L * 0.5).addScaledVector(s, -W), b.clone().addScaledVector(v, L).add(droop)].forEach((p, i) => { out.p.push(p.x, p.y, p.z); out.n.push(N.x, N.y, N.z); const cc = new T.Color(colors[i === 0 ? 0 : i === 3 ? 2 : 1]); out.c.push(cc.r, cc.g, cc.b); });
      out.i.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
    }
  }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(out.p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(out.n, 3)); g.setAttribute('color', new T.Float32BufferAttribute(out.c, 3)); g.setIndex(out.i); return g;
}

// uniforms shared by every plant: time, wind, and how much light passes through a petal
export const U = { uT: { value: 0 }, uWind: { value: 0 }, uThrough: { value: 1 }, uMoss: { value: 1 } };
export function translucent(mat, { sway = 0.02, tint = '#FFFFFF', gain = 1 } = {}) {
  const c = new T.Color(tint);
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U, { uTint: { value: c } });
    s.vertexShader = 'uniform float uT, uWind;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
      { vec3 o = instanceMatrix[3].xyz; float a = ${sway.toFixed(3)} * (1. + 3.5 * uWind), w = uT * (1.6 + 3. * uWind);
        transformed += a * vec3(sin(w + o.x * 1.3 + o.z), cos(w * .8 + o.y * 1.7), .5 * sin(w * 1.3 + o.x * 2.1)); }
      #endif`);
    s.fragmentShader = 'uniform float uThrough; uniform vec3 uTint;\n' + s.fragmentShader.replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      #if NUM_DIR_LIGHTS > 0
      { vec3 Ls = directionalLights[0].direction; float sh = 1.;
        #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
          sh = getShadow( directionalShadowMap[0], directionalLightShadows[0].shadowMapSize, directionalLightShadows[0].shadowIntensity, directionalLightShadows[0].shadowBias * 2., directionalLightShadows[0].shadowRadius * 2.5, vDirectionalShadowCoord[0] );
        #endif
        float back = saturate(dot(-normal, Ls)), glow = pow(saturate(dot(-geometryViewDir, Ls)), 2.5);
        vec3 thru = diffuseColor.rgb * uTint;                                // light picks up the petal's own colour on the way through
        reflectedLight.directDiffuse += uThrough * ${gain.toFixed(2)} * directionalLights[0].color * RECIPROCAL_PI * thru * (.75 * back + .9 * glow + .28) * mix(.3, 1., sh); }
      #endif`);
  };
  mat.customProgramCacheKey = () => 'thru' + sway + tint + gain; return mat;
}
const _M = new T.Matrix4(), _Q = new T.Quaternion(), _S = new T.Vector3(), _Z = new T.Vector3(0, 0, 1), _C = new T.Color(), _D = new T.Vector3();
// Leaves are seen from both sides, but the passes that draw the scene's shape (contact shading, focus) use one-sided materials.
export function twoSided(m) {
  m.onBeforeRender = (r, s, c, g, mat) => { if (mat.isMeshNormalMaterial || mat.isMeshDepthMaterial) { mat.userData.side0 = mat.side; mat.side = T.DoubleSide; } };
  m.onAfterRender = (r, s, c, g, mat) => { if (mat.userData.side0 !== undefined) { mat.side = mat.userData.side0; delete mat.userData.side0; } }; return m;
}
export function scatter(geo, mat, list, { cast = true, receive = true } = {}) {   // list: [x, y, z, nx, ny, nz, spin, sx, sz, colour]
  const m = new T.InstancedMesh(geo, mat, Math.max(1, list.length)), sp = new T.Quaternion();
  list.forEach(([x, y, z, nx, ny, nz, spin, sx, sz, col], i) => { _Q.setFromUnitVectors(_Z, _D.set(nx, ny, nz).normalize()); sp.setFromAxisAngle(_Z, spin); _Q.multiply(sp); m.setMatrixAt(i, _M.compose(_D.set(x, y, z), _Q, _S.set(sx, sx, sz))); m.setColorAt(i, _C.set(col)); });
  m.count = list.length; m.castShadow = cast; m.receiveShadow = receive; m.computeBoundingSphere(); return mat.side === T.DoubleSide ? twoSided(m) : m;
}
// clusters along the thin twigs; heart = the middle of the crown (clusters turn away from it)
export function onTwigs(tree, count, heart, { seed = 3, spread = 0.1, size = [0.8, 1.3], tints = ['#FFFFFF'] } = {}) {
  const R = rng(seed), list = [];
  for (let i = 0; i < count; i++) { const [a, b] = tree.twigs[Math.floor(R() * tree.twigs.length)], t = R(), p = a.map((v, k) => lerp(v, b[k], t) + (R() - 0.5) * 2 * spread), d = p.map((v, k) => v - heart[k]), l = Math.hypot(...d) || 1, s = lerp(size[0], size[1], R());
    list.push([...p, d[0] / l + (R() - 0.5) * 0.9, d[1] / l + (R() - 0.5) * 0.9, d[2] / l + 0.45 + (R() - 0.5) * 0.6, R() * 6.28, s, s, tints[Math.floor(R() * tints.length)]]); }
  return list;
}

// ---------------------------------------------------------------- moss: strands on whatever faces up
// density = strands per square metre of surface that qualifies; max keeps a big rock face affordable
export function strands(geos, { density = 5200, max = 40000, seed = 4, up = 0.25, mask = () => 1, len = [0.03, 0.06], width = 0.009, colors = ['#4F7F2A', '#7FA83A', '#A9C24F'] } = {}) {
  const R = rng(seed), tris = []; let total = 0; const a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3(), n = new T.Vector3();
  for (const g of geos) { const P = g.attributes.position, I = g.index; for (let i = 0; i < I.count; i += 3) { a.fromBufferAttribute(P, I.getX(i)); b.fromBufferAttribute(P, I.getX(i + 1)); c.fromBufferAttribute(P, I.getX(i + 2)); b.sub(a); c.sub(a); n.crossVectors(b, c); const ar = n.length() / 2; if (ar < 1e-7) continue; n.divideScalar(ar * 2); if (n.z < up) continue;
    const k = mask(a.x, a.y, a.z, n.z); if (k <= 0.02) continue; total += ar * k; tris.push([total, a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z, n.x, n.y, n.z]); } }
  const list = [], count = Math.min(max, Math.round(total * density)); if (!tris.length) return list;
  for (let i = 0; i < count; i++) { const v = R() * total; let lo = 0, hi = tris.length - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (tris[m][0] < v) lo = m + 1; else hi = m; } const t = tris[lo]; let u = R(), w = R(); if (u + w > 1) { u = 1 - u; w = 1 - w; }
    const x = t[1] + t[4] * u + t[7] * w, y = t[2] + t[5] * u + t[8] * w, z = t[3] + t[6] * u + t[9] * w, l = lerp(len[0], len[1], R()) * (0.7 + 0.6 * vn(x * 3, y * 3, z * 3));
    _C.set(colors[0]).lerp(new T.Color(colors[R() < 0.5 ? 1 : 2]), R()); list.push([x, y, z - 0.004, t[10] + (R() - 0.5) * 1.1, t[11] + (R() - 0.5) * 1.1, t[12] + 0.15, R() * 6.28, width * (0.8 + 0.6 * R()), l, '#' + _C.getHexString()]); }
  return list;
}
export function bladeGeo() {                                                 // 1 high, 1 wide, curving over; dark at the foot
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, -0.36, 0.5, 0.55, 0.36, 0.5, 0.55, 0, 1.8, 1], 3));
  g.setAttribute('normal', new T.Float32BufferAttribute([0, -0.3, 0.95, 0, -0.3, 0.95, 0, -0.3, 0.95, 0, -0.3, 0.95, 0, -0.3, 0.95], 3));
  g.setAttribute('color', new T.Float32BufferAttribute([0.45, 0.5, 0.4, 0.45, 0.5, 0.4, 0.85, 0.9, 0.75, 0.85, 0.9, 0.75, 1.25, 1.25, 1.0], 3)); g.setIndex([0, 1, 2, 1, 3, 2, 2, 3, 4]); return g;
}
// a curved roof tile, 1 wide along x, 1 long along y (up the slope), lip at the lower end
export function pantileGeo(wave = 0.17, thick = 0.09) {
  const C2 = 10, p = [], idx = [], top = (u) => wave * (0.5 + 0.5 * Math.cos(u * 2 * PI)) , rows = [[-0.62, 0.05], [0.55, 0]];
  for (const [y, lift] of rows) for (let i = 0; i <= C2; i++) { const u = i / C2; p.push(u - 0.5, y, top(u) + lift + thick); }
  for (let i = 0; i <= C2; i++) { const u = i / C2; p.push(u - 0.5, -0.62, top(u) + 0.05); }
  const n = C2 + 1; for (let i = 0; i < C2; i++) { idx.push(i, i + 1, n + i, i + 1, n + i + 1, n + i); idx.push(2 * n + i, 2 * n + i + 1, i, 2 * n + i + 1, i + 1, i); }
  let g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setIndex(idx); g = g.toNonIndexed(); g.computeVertexNormals();
  const P = g.attributes.position, N = g.attributes.normal; for (let i = 0; i < P.count; i++) if (N.getZ(i) > 0.4) { const u = P.getX(i) + 0.5, s = wave * PI * Math.sin(u * 2 * PI), l = Math.hypot(s, 1); N.setXYZ(i, s / l, 0, 1 / l); }
  const uv = new Float32Array(P.count * 2); for (let i = 0; i < P.count; i++) { uv[i * 2] = P.getX(i) * 0.24; uv[i * 2 + 1] = P.getY(i) * 0.3; }
  g.setAttribute('uv', new T.BufferAttribute(uv, 2)); g.setAttribute('uv1', new T.BufferAttribute(uv.slice(), 2)); return g;
}
export { smooth, lerp };
