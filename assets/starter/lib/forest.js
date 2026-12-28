// forest.js: trees for the distance, 1 unit high, light enough for thousands of copies but with real leaves on the outline.
// FX.forest() in lib/effects.js plants them.
//   broad (spreading crown of several domes) | tall (upright oval) | pine (drooping tiers) | palm (bent trunk, feathered fronds) | bush
import * as THREE from 'three';
import { rng, vn, smooth, translucent, twoSided } from './grow.js';
const T = THREE, PI = Math.PI;

function builder() {
  const p = [], n = [], c = [], idx = [];
  const vert = (x, N, col, k) => { p.push(x.x, x.y, x.z); n.push(N.x, N.y, N.z); c.push(col[0] * k, col[1] * k, col[2] * k); return p.length / 3 - 1; };
  return { p, n, c, idx, vert, tris: () => idx.length / 3,
    build() { const g = new T.BufferGeometry(), f = (a, s) => new T.Float32BufferAttribute(a, s); g.setAttribute('position', f(p, 3)); g.setAttribute('normal', f(n, 3)); g.setAttribute('color', f(c, 3)); g.setIndex(idx); g.computeBoundingSphere(); return g; } };
}
const V = (x, y, z) => new T.Vector3(x, y, z), LEAF = [1, 1, 1], WOOD = [0.25, 0.165, 0.11];

function trunk(b, pts, seg = 5) {                                             // [[x, y, z, r], ...]
  const ring = pts.map(([x, y, z, r]) => Array.from({ length: seg }, (_, i) => { const a = (i / seg) * 2 * PI, d = V(Math.cos(a), Math.sin(a), 0); return b.vert(V(x + d.x * r, y + d.y * r, z), d, WOOD, 0.8 + 0.4 * (z % 0.13) / 0.13); }));
  for (let k = 0; k + 1 < ring.length; k++) for (let i = 0; i < seg; i++) { const j = (i + 1) % seg, a = ring[k], u = ring[k + 1]; b.idx.push(a[i], a[j], u[i], a[j], u[j], u[i]); }
}
function core(b, [x, y, z, r], k) {                                           // a dark, coarse dome inside the leaves: no holes, deep shade
  const R = 4, S = 7, id = []; for (let i = 0; i <= R; i++) for (let j = 0; j < S; j++) { const t = (i / R) * PI, a = (j / S) * 2 * PI, d = V(Math.sin(t) * Math.cos(a), Math.sin(t) * Math.sin(a), Math.cos(t)); id.push(b.vert(V(x, y, z).addScaledVector(d, r), d, LEAF, k)); }
  for (let i = 0; i < R; i++) for (let j = 0; j < S; j++) { const q = (j + 1) % S, a = i * S + j, e = i * S + q; b.idx.push(id[a], id[a + S], id[e], id[e], id[a + S], id[e + S]); }
}
function tuft(b, at, dir, size, shade, R, leaves, droop = 0.25) {             // a handful of folded leaves bursting out of one point
  const s0 = V(-dir.y, dir.x, 0.001).normalize(), s1 = V().crossVectors(dir, s0), spin = R() * 6.28;
  for (let k = 0; k < leaves; k++) {
    const a = spin + (k / leaves) * 2 * PI, lean = 0.55 + 0.5 * R(), out = dir.clone().multiplyScalar(1 - 0.45 * lean).addScaledVector(s0, Math.cos(a) * lean).addScaledVector(s1, Math.sin(a) * lean).normalize(), side = V().crossVectors(out, dir).normalize().multiplyScalar(size * (0.2 + 0.08 * R())), L = size * (0.75 + 0.5 * R());
    const mid = at.clone().addScaledVector(out, L * 0.5), tip = at.clone().addScaledVector(out, L); tip.z -= L * droop;
    const N = dir.clone().multiplyScalar(0.75).add(V(0, 0, 0.45)).addScaledVector(out, 0.35).normalize(), g = shade * (0.85 + 0.3 * R());
    const i0 = b.vert(at, N, LEAF, g * 0.55), i1 = b.vert(mid.clone().add(side), N, LEAF, g), i2 = b.vert(mid.clone().sub(side), N, LEAF, g), i3 = b.vert(tip, N, LEAF, g * 1.25); b.idx.push(i0, i1, i2, i1, i3, i2);
  }
}
function crown(b, lobes, count, size, R, leaves) {
  const total = lobes.reduce((s, l) => s + l[3] * l[3], 0), z0 = Math.min(...lobes.map((l) => l[2] - l[3])), z1 = Math.max(...lobes.map((l) => l[2] + l[3]));
  for (const l of lobes) core(b, [l[0], l[1], l[2] - l[3] * 0.1, l[3] * 0.7], 0.3 + 0.2 * ((l[2] - z0) / (z1 - z0)));
  for (let i = 0, g = 0; i < count && g < count * 12; g++) {
    let k = R() * total, l = lobes[0]; for (const q of lobes) { k -= q[3] * q[3]; if (k <= 0) { l = q; break; } } if (g < lobes.length * 4) l = lobes[g % lobes.length];                                    // the tops first: they face the lens
    const z = g < lobes.length * 4 ? 0.8 + 0.2 * R() : 1 - R() * 1.7, a = R() * 2 * PI, r = Math.sqrt(Math.max(0, 1 - z * z)), d = V(r * Math.cos(a), r * Math.sin(a), z), at = V(l[0], l[1], l[2]).addScaledVector(d, l[3] * (0.86 + 0.14 * R()));
    if (lobes.some((q) => q !== l && at.distanceTo(V(q[0], q[1], q[2])) < q[3] * 0.82)) continue;                                           // hidden inside a neighbour
    const h = (at.z - z0) / (z1 - z0); tuft(b, at, d, size * (0.8 + 0.4 * R()), 0.5 + 0.55 * h + 0.18 * d.z, R, leaves); i++;
  }
}
export function forestTree(kind, seed, near = false, away = false) {
  const b = builder(), R = rng(seed), many = near ? 1.9 : away ? 0.5 : 1, small = near ? 0.72 : away ? 1.42 : 1;
  if (kind === 'broad') { const L = [[0, 0, 0.66, 0.24]]; for (let i = 0; i < 5; i++) { const a = (i / 5) * 2 * PI + R(), r = 0.2 + 0.07 * R(); L.push([r * Math.cos(a), r * Math.sin(a), 0.5 + 0.14 * R(), 0.15 + 0.05 * R()]); } L.push([0.07 * (R() - 0.5), 0.07 * (R() - 0.5), 0.84, 0.15]);
    trunk(b, [[0, 0, -0.05, 0.055], [0.015, 0, 0.18, 0.04], [0, 0.01, 0.5, 0.03]]); crown(b, L, Math.round(168 * many), 0.105 * small, R, 5); }
  else if (kind === 'tall') { const L = [[0, 0, 0.5, 0.15], [0.03, 0.02, 0.66, 0.17], [-0.03, 0, 0.82, 0.13], [0.09, -0.05, 0.54, 0.1], [-0.09, 0.06, 0.6, 0.11], [0.01, 0, 0.94, 0.075]];
    trunk(b, [[0, 0, -0.05, 0.035], [0.01, 0, 0.25, 0.027], [0, 0, 0.6, 0.02]]); crown(b, L, Math.round(140 * many), 0.09 * small, R, 5); }
  else if (kind === 'bush') crown(b, [[0, 0, 0.3, 0.3], [0.28, 0.08, 0.22, 0.22], [-0.26, -0.1, 0.24, 0.23]], 26, 0.22, R, 4);
  else if (kind === 'pine') { trunk(b, [[0, 0, -0.05, 0.032], [0, 0, 0.5, 0.02], [0, 0, 0.96, 0.006]]);
    const tiers = 7; for (let t = 0; t < tiers; t++) { const h = 0.2 + (t / tiers) * 0.76, rad = 0.225 * Math.pow(1 - t / tiers, 0.85) + 0.02, n = Math.round((15 - t * 1.6) * (near ? 1.7 : 1)); core(b, [0, 0, h, rad * 0.55], 0.26);
      for (let i = 0; i < n; i++) { const a = (i / n) * 2 * PI + t + 0.3 * R(), k = 0.55 + 0.45 * R(), d = V(Math.cos(a), Math.sin(a), -0.12).normalize(); tuft(b, V(Math.cos(a) * rad * k, Math.sin(a) * rad * k, h + 0.03 * (R() - 0.5)), d, 0.1 * (near ? 0.8 : 1), 0.45 + 0.6 * (t / tiers) + 0.2 * k, R, 4, 0.5); } }
    tuft(b, V(0, 0, 0.95), V(0, 0, 1), 0.07, 1.1, R, 4, 0); }
  else { const lean = 0.09 + 0.08 * R(), top = V(lean, 0, 0.8); trunk(b, [[0, 0, -0.05, 0.03], [lean * 0.12, 0, 0.2, 0.021], [lean * 0.45, 0, 0.5, 0.017], [lean, 0, 0.8, 0.015]]);
    for (let i = 0; i < 12; i++) { const a = (i / 12) * 2 * PI + 0.3 * R(), up = 0.75 * R(), L = 0.3 + 0.07 * R(), d = V(Math.cos(a), Math.sin(a), 0), s = V(-d.y, d.x, 0), at = (t) => top.clone().addScaledVector(d, L * t * (1 - 0.18 * t * up)).add(V(0, 0, L * ((0.35 + 0.75 * up) * t - (0.95 + 0.25 * up) * t * t))), n = near ? 14 : 9;
      for (let k = 0; k < n; k++) for (const q of [-1, 1]) { const t0 = 0.06 + (k / n) * 0.9, w = 0.095 * Math.sin(PI * Math.min(1, 0.14 + t0 * 0.86)) + 0.012, p0 = at(t0), p1 = at(t0 + 0.8 / n), tip = at(Math.min(1, t0 + 1.4 / n)).addScaledVector(s, q * w).add(V(0, 0, -w * 0.45)), N = V(0, 0, 1).addScaledVector(s, q * 0.35).normalize(), g = 0.62 + 0.45 * up + 0.15 * R();
        const i0 = b.vert(p0, N, LEAF, g * 0.8), i1 = b.vert(p1, N, LEAF, g * 0.8), i2 = b.vert(tip, N, LEAF, g * 1.2); b.idx.push(i0, i1, i2); } }
    for (let i = 0; i < 4; i++) core(b, [top.x + 0.022 * Math.cos(i * 1.6), 0.022 * Math.sin(i * 1.6), 0.782, 0.015], 0.55); }
  const g = b.build(); g.userData.tris = b.tris(); return g;
}

// Bark keeps its own colour whatever colour the leaves have (wood is the only part whose red is well above its green).
export function woodStays(mat, color = null) {
  const before = mat.onBeforeCompile, key = mat.customProgramCacheKey;
  mat.onBeforeCompile = (s, r) => { before(s, r); s.vertexShader = s.vertexShader.replace('#include <color_vertex>', '#include <color_vertex>\n if (color.r > color.g * 1.2) vColor.rgb = ' + (color ? 'vec3(' + new T.Color(color).toArray().map((v) => v.toFixed(4)).join() + ') * (.7 + color.r)' : 'color.rgb * .8') + ';'); };
  mat.customProgramCacheKey = () => key.call(mat) + 'wood' + color; return mat;
}

// points: [[x, y, z, height], ...]. kinds: { broad: 6, tall: 4, pine: 0, palm: 0 } = shares; each kind grows in patches.
// colors: [dark, light] for all kinds or { broad: [..], pine: [..] }; accents = share of trees in one of the accent colours.
// near = metres from center within which trees get more leaves, shadows and focus; beyond it they are drawn once only.
export function plantForest(E, points, { kinds = { broad: 6, tall: 4 }, colors = ['#4C8636', '#86B54A'], accent = ['#C9C04E'], accents = 0.05, trunk = null, undergrowth = true, center = [0, 0], near = 24, seed = 3 } = {}) {
  const R = rng(seed), out = new T.Group(), lots = {}, shapes = {}, C = new T.Color(), M = new T.Matrix4(), Q = new T.Quaternion(), S = new T.Vector3(), Z = V(0, 0, 1);
  const mat = woodStays(translucent(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, side: T.DoubleSide }), { sway: 0, tint: '#E6F0B0', gain: 0.7 }), trunk);
  const names = Object.keys(kinds).filter((k) => kinds[k] > 0), sum = names.reduce((s, k) => s + kinds[k], 0), pair = (k) => (Array.isArray(colors) ? colors : colors[k] ?? Object.values(colors)[0]), acc = [].concat(accent);
  const size = { broad: [1.02, 1.05], tall: [1.3, 0.95], pine: [1.25, 0.95], palm: [1.45, 0.95], bush: [0.4, 1] };
  const put = (id, p, turn, w, h, c) => (lots[id] ??= []).push([p, turn, w, h, c]);
  for (const [x, y, z, h0] of points) {
    const patch = vn(x * 0.11 + 4, y * 0.11, seed), pick = R() < 0.65 ? smooth(0.2, 0.8, patch) : R(); let k = 0, u = Math.min(0.999, pick) * sum; while (k < names.length - 1 && (u -= kinds[names[k]]) > 0) k++;
    const kind = names[k], d = Math.hypot(x - center[0], y - center[1]), lod = d < near ? 'n' : d < near * 2.1 ? 'f' : 'd', h = h0 * size[kind][0] * (0.8 + 0.5 * R()), w = h * size[kind][1] * (0.9 + 0.25 * R()), [c0, c1] = pair(kind);
    if (kind !== 'palm' && R() < accents) C.set(acc[Math.floor(R() * acc.length)]); else C.set(c0).lerp(new T.Color(c1), R()).offsetHSL((R() - 0.5) * 0.035, (R() - 0.5) * 0.1, (R() - 0.5) * 0.07 + (patch - 0.5) * 0.08).multiplyScalar(0.9);
    const cell = '|' + Math.floor(x / 30) + '_' + Math.floor(y / 45);             // cells, so patches outside the picture are skipped
    put(kind + (R() < 0.5 ? 'A' : 'B') + lod + cell, V(x, y, z), R() * 6.283, w, h, C.getHex());
    if (undergrowth && kind !== 'bush' && d > near) for (let q = 0; q < 2; q++) { const s = 1.1 + 1.1 * R(); put('bushAf' + cell, V(x + (R() - 0.5) * 3.6, y + (R() - 0.5) * 3.6, z - 0.12), R() * 6.283, s, s * 0.8, C.set(c0).lerp(new T.Color(c1), R()).multiplyScalar(0.85).getHex()); }
  }
  for (const [id, list] of Object.entries(lots)) {
    const key = id.split('|')[0], kind = key.slice(0, -2), lod = key.slice(-1), g = (shapes[key] ??= forestTree(kind, key.charCodeAt(kind.length) * 7 + kind.length, lod === 'n', lod === 'd')), m = new T.InstancedMesh(g, mat, list.length);
    list.forEach(([p, turn, w, h, c], i) => { m.setMatrixAt(i, M.compose(p, Q.setFromAxisAngle(Z, turn), S.set(w, w, h))); m.setColorAt(i, C.set(c)); });
    m.castShadow = lod === 'n'; m.receiveShadow = true; m.computeBoundingSphere(); m.name = 'forest-' + id; out.add(m);
    if (lod === 'n') twoSided(m); else { m.userData.distant = true; m.layers.set(1); }   // far trees: no contact shading, no focus depth, not in puddles
  }
  return out;
}
