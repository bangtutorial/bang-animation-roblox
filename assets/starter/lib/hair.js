// hair.js: sculpted hair made of plump, rounded locks, like toy clay. A lock is combed: it starts on the scalp, slides over the
// head along a comb direction, lets go, falls or curls, and ends in a soft tip. Locks overlap in layers like roof tiles.
// Used by lib/avatar.js: describe a hairdo in the character's `hair` object (see references/characters.md). Every hairdo is
// designed for its character from the story; salon.js shows what the parts can do, it is not a cast to copy.
// Head coordinates: z up, the face looks towards -y. One hairdo = one mesh with vertex colours (about 15,000 triangles, half for extras).
import * as THREE from 'three';
const T = THREE, PI = Math.PI, RAD = PI / 180;
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const norm = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const mix = (a, b, t) => a + (b - a) * t, clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), sm = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const rngOf = (s) => { let a = (s * 7919 + 13) >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

export function hairGeometry(spec, { hs, hz, half, seed = 1 }) {
  const h = { cap: 0.42, back: 'short', sides: 'none', fringe: 'none', top: 'flat', tie: 'none', part: 1, volume: 1, length: 1, messy: 0.25, detail: 1, color: '#4A2E1C', ...spec };
  if (h.top === 'messy') h.messy = Math.max(h.messy, 0.75);
  const rnd = rngOf(h.seed ?? seed), U = (a, b) => a + (b - a) * rnd(), vol = h.volume, len = h.length, D = h.detail, top = hz + half, HR = 0.085, K0 = h.plump ?? 1;       // plump: 0 slim locks .. 1 clay locks .. 1.5 very chunky
  // ------------------------------------------------------------ the head (and shoulders) as a distance: < 0 inside
  const rbox = (x, y, z, a, b, c, r) => { const qx = Math.abs(x) - a + r, qy = Math.abs(y) - b + r, qz = Math.abs(z) - c + r; return Math.hypot(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qy, qz), 0) - r; };
  const head = (p) => rbox(p[0], p[1], p[2] - hz, half, half * 0.97, half, HR), body = (p) => rbox(p[0], p[1], p[2] + 0.26, 0.6, 0.137, 0.262, 0.02);
  const dome = (p, n) => vol * 0.026 * Math.max(0, 1 - (p[0] * p[0] + p[1] * p[1]) / (half * half * 1.1)) * clamp(n[2] * 1.6 - 0.6);              // a rounded crown on the flat top of the head
  const grad = (f, p) => { const e = 0.002; return norm([f([p[0] + e, p[1], p[2]]) - f([p[0] - e, p[1], p[2]]), f([p[0], p[1] + e, p[2]]) - f([p[0], p[1] - e, p[2]]), f([p[0], p[1], p[2] + e]) - f([p[0], p[1], p[2] - e])]); };
  const C = [0, 0, hz], onHead = (d, off = 0) => { let t = 0.42; for (let i = 0; i < 14; i++) t -= head([C[0] + d[0] * t, C[1] + d[1] * t, C[2] + d[2] * t]) - off; return [C[0] + d[0] * t, C[1] + d[1] * t, C[2] + d[2] * t]; };
  const dir = (az, th) => [Math.sin(az * RAD) * Math.sin(th * RAD), -Math.cos(az * RAD) * Math.sin(th * RAD), Math.cos(th * RAD)];                    // az 0 = face, 90 = the character's left, 180 = back; th from the crown down
  const Z = (k) => hz - half + 2 * half * k;                                     // height on the head: 0 chin .. 1 top

  // ------------------------------------------------------------ mesh
  const P = [], N = [], C3 = [], UV = [], SW = [], I = []; let hangs = 0, loose = 0;
  const base = new T.Color(h.color), tips = h.tips ? new T.Color(h.tips) : base.clone().lerp(new T.Color('#FFFFFF'), 0.06), streak = h.streaks ? new T.Color(h.streaks.color) : null, tmp = new T.Color();
  const vert = (p, n, c, u, v) => { P.push(p[0], p[1], p[2]); N.push(n[0], n[1], n[2]); C3.push(c.r, c.g, c.b); UV.push(u, v); SW.push(hangs, loose); return P.length / 3 - 1; };

  // One lock. root: a point near the scalp; v: start direction; stop(p, s): true where it should end; comb(p, n, v, s): a direction to turn to;
  // off: height above the scalp, lift(s): extra height along the way, stick(s, p): 1 lies on the head .. 0 free; g: gravity; w, th: half width, thickness;
  // sharp: 1 needle .. 6 blunt; flip: outward flick at the tip; wave: [size, waves, phase]
  function lock({ root, v, stop = null, max = 0.3, off = 0.014, lift = null, stick = () => 1, comb = null, turn = 5, g = 2, w = 0.03, th = 0.013, sharp = 2.2, flip = 0, wave = null, round = false, late = 0.45, tone = 1, color = null, tip = null, from = 0.55 }) {
    const ds = 0.007, look = { w, th, sharp, flip, wave, round, late, tone, color, tip, from }; let p = root.slice(), d = norm(v), s = 0; const raw = [], hang = (q) => Math.min(head(q), body(q));
    { const n0 = grad(head, p); p = add(p, n0, off * 0.35 - head(p)); }
    for (let i = 0; i < 260; i++) {
      const n = grad(head, p), hd = head(p), k = clamp(stick(s, p)), want = off * Math.min(1, 0.35 + s * 14) + (lift ? lift(s, p) : 0) + (k > 0 ? dome(p, n) : 0);
      if (k > 0) p = add(p, n, (want - hd) * k * 0.45);
      const f = hang(p); if (f < 0.006) { const m = grad(hang, p); p = add(p, m, 0.006 - f); const q = dot(d, m); if (q < 0) d = add(d, m, -q); }
      raw.push([p, n]);
      if (s >= max || (stop && s > 0.03 && stop(p, s))) break;
      if (p[2] < 0.15 && k < 0.6) { const f1 = p[1] < 0.0 ? -1 : 1, gap = 0.147 + off * 0.5 - f1 * p[1]; if (gap > 0 && Math.abs(p[1]) > 0.05) { d = add(d, [0, f1, 0], clamp(gap * 5, 0, 0.3)); if (p[2] < 0.03) p = add(p, [0, f1, 0], gap * 0.3); } }     // long hair passes in front of or behind the shoulders
      if (comb) { const c = comb(p, n, d, s); if (c) d = add(d, c, turn * ds); }
      d = add(d, [0, 0, -1], g * ds * (1.4 - k)); if (k > 0) d = add(d, n, -dot(d, n) * k); d = norm(d); p = add(p, d, ds); s += ds;
    }
    skin(raw, ds, look);
  }
  // the solid lock around a path [[point, outward normal], ...]
  function skin(raw, ds, { w = 0.03, th = 0.013, sharp = 2.2, flip = 0, wave = null, round = false, late = 0.45, tone = 1, color = null, tip = null, from = 0.55 }) {
    if (!round) { w *= 1 + 0.32 * K0; th *= 1 + 0.75 * K0; sharp *= 1 + 0.55 * K0; }
    if (raw.length < 4) return; const L = (raw.length - 1) * ds, seg = Math.max(5, Math.round(clamp(L / (round ? 0.0075 : 0.021), 6, 26) * D)), cols = D > 0.7 && !round ? 8 : 4, rows = [], sides = [];
    let side = null;
    for (let i = 0; i <= seg; i++) {
      const t = i / seg, x = t * (raw.length - 1), a = Math.min(raw.length - 2, Math.floor(x)), f = x - a; let q = raw[a][0].map((c, j) => mix(c, raw[a + 1][0][j], f)), n = norm(raw[a][1].map((c, j) => mix(c, raw[a + 1][1][j], f)));
      const i0 = Math.max(0, a - 2), i1 = Math.min(raw.length - 1, a + 3), tg = norm(add(raw[i1][0], raw[i0][0], -1)); let b = norm(cross(tg, n)); if (side && dot(b, side) < 0.2) b = norm(add(side, tg, -dot(side, tg))); if (side) b = norm(add(b, side, 0.6)); b = norm(add(b, tg, -dot(b, tg))); side = b; const m = norm(cross(b, tg));
      if (wave) { const o = wave[0] * sm(0.05, 0.5, t) * Math.sin(2 * PI * wave[1] * t + wave[2]); q = add(q, b, o); q = add(q, m, wave[0] * (round ? 1 : 0.5) * sm(0.1, 0.6, t) * Math.cos(2 * PI * wave[1] * t + wave[2])); }
      if (flip) q = add(q, m, flip * Math.pow(sm(0.55, 1, t), 1.6));
      rows.push([q, m, b, tg, t]);
    }
    let free = 0, fall = 0, was = null; const ride = rows.map(([q, , , tg]) => { const l = was ? Math.hypot(...add(q, was, -1)) : 0; was = q; if (head(q) > 0.03 || q[2] < 0.04) { free += l; fall += l * clamp(-tg[2] * 1.3); } return [fall, free]; });
    const c0 = color ? new T.Color(color) : base, c1 = tip ? new T.Color(tip) : color ? c0 : tips;
    const prof = cols === 8 ? [0, 0.6, 0.93, 0.8, 1, 0.8, 0.93, 0.6, 0] : [0, 0.82, 1, 0.82, 0], id = [], back = [];
    for (const [q, m, b, tg, t] of rows) {
      [hangs, loose] = ride[id.length];
      const W = w * mix(from, 1, sm(0, 0.28, t)) * Math.pow(1 - Math.pow(t, sharp), 0.85) + 0.0006, H = th * mix(0.6, 1, sm(0, 0.25, t)) * Math.pow(1 - Math.pow(t, sharp + 0.6), 0.7) + 0.0004, bend = (W * W) / 0.36;
      tmp.copy(c0).lerp(c1, sm(late, 1, t)).multiplyScalar(tone * mix(0.6, 1, sm(0, 0.4, t)));
      const row = []; for (let j = 0; j <= cols; j++) { const u = (j / cols) * 2 - 1, y = H * prof[j] - bend * u * u, o = add(add(q, b, u * W), m, y), sl = j === 0 ? 1.5 : j === cols ? -1.5 : ((prof[j - 1] - prof[j + 1]) * H * cols) / (4 * W + 1e-4); row.push(vert(o, norm(add(m, b, -clamp(sl, -1.6, 1.6) * -1 * -1)), tmp, (u + 1) / 2, t * L * 5)); } id.push(row);
      const dk = tmp.clone().multiplyScalar(0.5), nm = m.map((x) => -x); back.push(round ? [vert(add(q, b, -W), norm(add(nm, b, -1)), tmp, 0, t * L * 5), vert(add(add(q, b, -W * 0.5), m, -H * 0.85), norm(add(nm, b, -0.4)), tmp, 0.3, t * L * 5), vert(add(add(q, b, W * 0.5), m, -H * 0.85), norm(add(nm, b, 0.4)), tmp, 0.7, t * L * 5), vert(add(q, b, W), norm(add(nm, b, 1)), tmp, 1, t * L * 5)] : [vert(add(add(q, b, -W), m, -bend), nm, dk, 0, t), vert(add(add(q, b, W), m, -bend), nm, dk, 1, t)]);
    }
    hangs = loose = 0;
    for (let i = 0; i < seg; i++) { for (let j = 0; j < cols; j++) { const a = id[i][j], b = id[i][j + 1], c = id[i + 1][j], e = id[i + 1][j + 1]; I.push(a, b, c, b, e, c); } for (let j = 0; j + 1 < back[i].length; j++) { const a = back[i][j], b = back[i][j + 1], c = back[i + 1][j], e = back[i + 1][j + 1]; I.push(a, c, b, b, c, e); } }
  }

  // a lock along a drawn line; nrm(point, tangent, t) = its outside
  function trace(points, nrm, look, closed = false) {
    const cv = new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p)), closed), L = cv.getLength(), m = Math.max(6, Math.round(L / 0.007)), raw = [];
    for (let i = 0; i <= m; i++) { const q = cv.getPointAt(i / m).toArray(), tg = cv.getTangentAt(Math.min(0.9999, i / m)).toArray(); raw.push([q, norm(nrm(q, tg, i / m))]); } skin(raw, L / m, look);
  }
  // ------------------------------------------------------------ scalp: a thin cap up to the hairline, so nothing shines through
  const bald = h.cap === 0 && h.top === 'flat' && h.fringe === 'none', backEnd = { short: 0.16, chin: 0.1, neck: 0.02, shoulder: -0.38, long: -0.95 }[h.back] ?? 0.16, sideEnd = h.sides === 'none' ? 0.62 : 0.42;
  const line = h.hairline ?? (h.fringe === 'curtain' ? 0.95 : h.fringe === 'none' ? 0.86 : 0.9), keys = [[0, line - 0.01], [24, line], [44, line - 0.05], [58, 0.76], [68, 0.62], [76, h.sides === 'none' ? 0.56 : 0.47], [84, h.sides === 'none' ? 0.58 : 0.5], [98, 0.63], [112, 0.52], [126, Math.max(0.07, backEnd)], [180, Math.max(0.05, backEnd - 0.02)]];
  const hairline = (az) => { const a = Math.abs(((az + 540) % 360) - 180); for (let i = 1; i < keys.length; i++) if (a <= keys[i][0]) return mix(keys[i - 1][1], keys[i][1], sm(keys[i - 1][0], keys[i][0], a)); return keys[keys.length - 1][1]; };
  const thetaAt = (az, k) => { let r = 0.3; const s = Math.sin(az * RAD), c = -Math.cos(az * RAD), z = Z(k); for (let i = 0; i < 12; i++) r -= head([s * r, c * r, z]); return Math.atan2(Math.max(0.001, r), z - hz) / RAD; };
  { const A = Math.round(72 * Math.max(0.5, D)), R = 12, id = [], shade = base.clone().multiplyScalar(0.55);
    for (let a = 0; a <= A; a++) { const az = (a / A) * 360, e = thetaAt(az, bald && Math.abs(((az + 540) % 360) - 180) < 100 ? 0.72 : hairline(az)), col = []; for (let r = 0; r <= R; r++) { const q0 = onHead(dir(az, bald ? mix(e * 0.72, e, r / R) : (r / R) * e), r === R ? 0.0005 : 0.006), q = bald ? q0 : add(q0, [0, 0, 1], dome(q0, grad(head, q0)) * 0.8); col.push(vert(q, grad(head, q), shade, az / 30, r / 3)); } id.push(col); }
    for (let a = 0; a < A; a++) { if (bald && Math.abs((((a + 0.5) / A) * 360 + 540) % 360 - 180) < 62) continue; for (let r = 0; r < R; r++) I.push(id[a][r], id[a][r + 1], id[a + 1][r], id[a + 1][r], id[a][r + 1], id[a + 1][r + 1]); } }

  // ------------------------------------------------------------ comb directions
  const swept = h.fringe === 'none' && !bald && (h.tie ?? 'none') === 'none' && ['flat', 'quiff', 'swept'].includes(h.top);
  const down = (p, n) => norm(add([0, 0, -1], n, n[2])), whorl = swept ? [0, -half * 1.2, top] : [0.02 * h.part, 0.045, top], away = (c) => (p, n) => { const a = [p[0] - c[0], p[1] - c[1], 0]; return norm(add(add(a, n, -dot(a, n)), [0, 0, -1], 0.35)); };
  const M = h.messy, tone = () => U(0.82, 1.12), j = (a) => U(-a, a);
  const wind = h.wind ? [h.wind[0], h.wind[1] ?? 0, h.wind[2] ?? 0.1] : null, curlIn = { in: -0.034, out: 0.042 }[h.ends] ?? null;      // wind [x, y, z]: everything blown one way; ends 'in' | 'out'
  const streaked = (share) => streak && rnd() < (h.streaks.share ?? share) ? { color: h.streaks.color } : {};
  const flow = (az, th, o) => { const d = dir(az, th), root = onHead(d, 0); lock({ root, v: add(away(whorl)(root, grad(head, root)), [j(0.5 * M), j(0.5 * M), 0]), tone: tone(), ...o, ...(wind && o.comb ? { comb: (p, nn, v, s) => { const c = o.comb(p, nn, v, s) || [0, 0, 0], k = sm(0.01, 0.12, s); const q = add(add(c, [0, 0, 1], 0.75 * k), wind, 1.7 * k); return add(q, nn, -dot(q, nn) * 0.8); }, turn: 11, g: 0.4, stick: (s, p) => 1 - 0.8 * sm(0.09, 0.2, s), flip: 0.012 } : {}), ...(curlIn !== null ? { flip: curlIn * U(0.8, 1.15) } : {}) }); };

  const halo = h.tie === 'halo', cloud = h.top === 'cloud', tufts = h.top === 'tufts';
  const tieAt = { buns: [[half * 0.78, 0.03, top + 0.004], [-half * 0.78, 0.03, top + 0.004]], fountain: [[0, 0.03, top + 0.07]], ponytail: [[0, half + 0.035, top - 0.07]], braid: [[0, half + 0.03, top - 0.1]], bun: [[0, half * 0.45, top + 0.03]], pigtails: [[half + 0.03, 0.03, top - 0.09], [-half - 0.03, 0.03, top - 0.09]] }[h.top === 'bun' && h.tie === 'none' ? 'bun' : h.tie];
  const n = (k) => Math.max(3, Math.round(k * mix(0.6, 1, D) * (1 - 0.2 * K0)));

  // ------------------------------------------------------------ back and sides, from the nape up: each layer lies on the one below
  if (!bald && !tieAt && !halo && !tufts && !((h.top === 'curly' || cloud) && backEnd >= 0)) {
    const long = backEnd < 0, bottom = long ? backEnd * len : backEnd, layers = long ? [[74, 15, 0.012, 0], [50, 14, 0.022, 0.06], [28, 11, 0.032, 0.14]] : [[80, 15, 0.011, 0], [58, 14, 0.019, 0.16], [36, 12, 0.027, 0.32], [16, 8, 0.033, 0.5]];
    const arc = long ? 92 : 112;                        // how far round from the back
    layers.forEach(([th, count, off, up], L) => { for (let i = 0, c = n(count); i < c; i++) {
      const az = 180 + mix(-arc, arc, (i + 0.5 + j(0.25)) / c), out = Math.abs(az - 180) / arc, end = long && Math.abs(az - 180) > 68 ? 0.03 + j(0.03) : mix(bottom, long ? bottom + 0.08 : Math.max(bottom, h.sides === 'none' ? 0.6 : 0.4), sm(0.45, 1, out)) + up * (long ? 1 : 0.9) + j(0.05 + 0.07 * M);
      flow(az, th + j(4), { stop: (p) => p[2] < Z(end), max: long ? 0.62 * len + 0.2 : 0.42, off: off * (0.8 + 0.35 * vol), comb: (p, nn, v, s) => add(down(p, nn), [v[0] * 0.4, 0, 0]), turn: long ? 7 : 6, stick: long ? (s, p) => 1 - sm(0.52, 0.3, (p[2] - hz + half) / (2 * half)) : (s, p) => 1,
        lift: h.back === 'chin' ? (s, p) => 0.05 * vol * sm(0.75, 0.3, (p[2] - hz + half) / (2 * half)) * (1 - 0.45 * sm(0.3, 0.1, (p[2] - hz + half) / (2 * half))) : null, g: long ? 3.2 : 2, w: (long || h.back === 'chin' ? 0.044 : 0.034) * U(0.85, 1.15), th: long ? 0.013 : 0.012, sharp: long ? 3 : 2.1, flip: (long ? U(-0.02, 0.03) : U(0.0, 0.012)) + M * U(-0.004, 0.035), wave: long ? [U(0.005, 0.01) + 0.018 * (h.wavy ?? 0.35), U(0.8, 1.1) + 0.7 * (h.wavy ?? 0.35), 0.9 + j(0.5)] : null, ...streaked(0.12) }); } });
    if (h.back === 'chin') for (const sx of [-1, 1]) for (let i = 0, c = n(7); i < c; i++) flow(sx * mix(54, 98, (i + 0.5) / c), 44 + j(5), { stop: (p) => p[2] < Z(0.13 + j(0.02)), max: 0.5, off: 0.022, comb: (p, nn) => down(p, nn), turn: 7, lift: (s, p) => 0.05 * vol * sm(0.75, 0.3, (p[2] - hz + half) / (2 * half)) * (1 - 0.45 * sm(0.3, 0.1, (p[2] - hz + half) / (2 * half))), w: 0.04, sharp: 3 });
    if (h.sides === 'short' || h.sides === 'long') for (const sx of [-1, 1]) for (let L = 0; L < 2; L++) for (let i = 0, c = n(h.sides === 'long' ? (L ? 7 : 10) : L ? 4 : 6); i < c; i++) {
      const az = sx * mix(h.sides === 'long' ? 50 : 58, 108, (i + 0.5) / c), end = h.sides === 'long' ? (i < c * 0.5 ? mix(backEnd < -0.6 ? -0.45 : -0.1, backEnd < -0.6 ? -0.95 : -0.35, rnd()) * len : 0.03 + j(0.03)) : mix(0.34, 0.52, (i + rnd()) / c) + 0.12 * L;
      flow(az, (L ? 34 : 56) + j(4), { stop: (p) => p[2] < Z(end), max: 0.8, off: (0.016 + 0.01 * L) * vol, comb: (p, nn, v) => down(p, nn), turn: 7, stick: (s, p) => (h.sides === 'long' ? 1 - sm(0.42, 0.2, (p[2] - hz + half) / (2 * half)) : 1), g: 3, w: (h.sides === 'long' ? 0.034 : 0.028) * U(0.85, 1.2), sharp: h.sides === 'long' ? 3 : 2.2, flip: j(0.012) + M * U(0, 0.02), wave: h.sides === 'long' ? [0.007 + 0.016 * (h.wavy ?? 0.35), 1 + 0.7 * (h.wavy ?? 0.35), 1 + j(0.4)] : null, ...streaked(0.3) }); }
  }

  // ------------------------------------------------------------ top and front
  if (swept) {                                                                   // combed back from the forehead: every lock starts at the hairline and rises first
    const rise = (h.top === 'flat' ? 0.012 : h.top === 'quiff' ? 0.05 : 0.036) * vol, rowsN = [[1, 15, 0], [0.82, 12, 0.008], [0.6, 9, 0.014]];
    rowsN.forEach(([k, count, more], L) => { for (let i = 0, c = n(count); i < c; i++) {
      const u = ((i + 0.5 + j(0.12)) / c) * 2 - 1, az = u * 64, th = thetaAt(az, hairline(az) + 0.02) * k, root = onHead(dir(az, th), 0), fan = u * 0.55, edge = 1 - 0.55 * u * u;
      lock({ root, v: norm([fan * 0.4, L ? 0.8 : 0.35, 1 - 0.7 * Math.abs(u)]), comb: (p, nn, v, s) => { const b1 = [fan * (1 - s * 4) + h.part * 0.1 * (1 - Math.abs(u)), 1, p[1] > half * 0.55 ? -1.3 : -0.25 * Math.abs(u) * sm(0.05, 0.2, s)]; return add(b1, nn, -dot(b1, nn)); }, turn: 13, max: 0.4 + j(0.03), stop: (p) => p[1] > 0 && p[2] < Z(0.62 + 0.1 * L + j(0.05)), off: (0.018 + more) * (1 - 0.5 * u * u),
        lift: (s, p) => rise * edge * sm(0, 0.07, s) * (1 - sm(0.12, 0.36, s) * 0.75), stick: () => 1, g: 1, w: 0.031 * U(0.85, 1.15) * (1 - 0.25 * u * u), th: 0.016, sharp: 2.4, flip: U(0, 0.01) + M * U(0, 0.03), tone: tone(), from: 0.62, ...streaked(0.08) }); } });
  } else if (!bald && !tieAt && !halo && !tufts) {
    if (h.top === 'spiky') { [[4, 6, 1.1], [24, 11, 1.1], [43, 14, 1], [60, 13, 0.85]].forEach(([th, count, k], L) => { for (let i = 0, c = n(count); i < c; i++) { const az = ((i + 0.5 * (L % 2) + j(0.2)) / c) * 360, a = Math.abs(((az + 540) % 360) - 180); if (a < 52 && L > 2) continue; const root = onHead(dir(az, th + j(4)), 0), nn = grad(head, root), o = norm([root[0], root[1] + 0.02, 0.0001]);
      lock({ root, v: add(add(nn, o, 0.5), [j(0.25), j(0.25), 0.25]), comb: () => [o[0] * 0.3, o[1] * 0.3 + 0.12, 1], turn: 6 + 5 * rnd(), stick: (s) => 1 - sm(0.02, 0.06, s), off: 0.026, g: 0, max: 0.135 * k * len * U(0.85, 1.2), w: 0.037 * vol * U(0.85, 1.15), th: 0.02, sharp: 1.7, late: 0.55, tone: tone() * 1.05, from: 0.75, ...streaked(0.12) }); } }); }
    if (h.top === 'mohawk') { const c = n(h.count ?? 26); for (let i = 0; i < c; i++) { const a = i * 137.5, r = Math.sqrt((i + 0.5) / c), th = h.top === 'mohawk' ? mix(-60, 75, (i + 0.5) / c) : 12 + 46 * r, az = h.top === 'mohawk' ? 180 + j(6) : a, root = onHead(dir(az, th), 0), nn = grad(head, root);
      lock({ root, v: add(add(nn, away(whorl)(root, nn), 0.35), [j(0.25), 0.1 + j(0.2), 0.35]), stick: () => 0, g: 0.6, max: (h.top === 'mohawk' ? 0.13 : 0.125 - 0.03 * r) * len * U(0.85, 1.25), w: 0.042 * vol, th: 0.026, sharp: 1.35, tone: tone() * 1.1, from: 1, comb: () => [j(0.6), j(0.6), 0.2], turn: 6, ...streaked(0.12) }); } }
    else if (h.top !== 'curly' && h.top !== 'spiky' && !cloud) { const c = n(15 + 11 * M); for (let i = 0; i < c; i++) { const az = (i / c) * 360 + j(12); if ((h.fringe !== 'none' || h.top === 'wave') && Math.abs(((az + 540) % 360) - 180) < (h.fringe === 'curtain' || h.top === 'wave' ? 78 : 40)) continue;            // the crown: short locks out of the whorl
      flow(az, 1 + 15 * rnd(), { stop: (p) => p[2] < Z(U(0.6, 0.78)), max: 0.24, off: 0.036 * (0.8 + 0.3 * vol), comb: (p, nn) => away(whorl)(p, nn), turn: 4, w: 0.034 * U(0.8, 1.15), th: 0.014, sharp: 1.9, flip: 0.006 + M * U(0.005, 0.05), ...streaked(0.12) }); } }
  }
  if (h.top === 'curly') { const c = n(h.count ? h.count * 4 : 190); for (let i = 0; i < c; i++) { const z = 1 - ((i + 0.5) / c) * 1.62, a = i * 137.5, th = Math.acos(clamp(z, -1, 1)) / RAD, az = a % 360, f = Math.abs(((az + 540) % 360) - 180); if (th > thetaAt(az, hairline(az)) + (f < 60 ? 1 : -5)) continue;
      const root = onHead(dir(az, th), 0), nn = grad(head, root), ph = rnd() * 6.28; lock({ root, v: add(nn, [j(0.5), j(0.5), 0]), stick: () => 0, g: 6, max: 0.082 * len * U(0.8, 1.25) * mix(0.75, 1.3, vol - 0.5), w: 0.0155 * vol, th: 0.0155 * vol, sharp: 9, round: true, wave: [0.0125 * vol, U(1.0, 1.5), ph], tone: tone(), from: 0.95, ...streaked(0.12) }); } }

  // ------------------------------------------------------------ fringe: from the crown forward, over the edge, onto the forehead
  const F = h.fringe, front = (x, y) => onHead(norm([x, y, half * 1.15]), 0);
  const bang = (x0, y0, to, o) => { const root = front(x0, y0); lock({ root, v: [to[0] * 0.5, -1, 0.1], comb: (p, nn, v, s) => { let c = p[1] > -half * 0.8 ? [to[0] * 0.55, -1, 0] : [to[0], -0.05, -1]; if (wind) c = add(add(c, [0, 0, 1], p[1] > -half * 0.8 ? 0 : 0.45), wind, 1.9); return add(c, nn, -dot(c, nn)); }, turn: 9, stop: (p) => p[1] < 0 && p[2] < Z(to[1]), max: 0.36, off: 0.02, lift: (s) => 0.014 * vol * Math.sin(PI * clamp(s / 0.2)), g: 1.5, w: 0.026, th: 0.012, sharp: 1.8, tone: tone(), ...streaked(0.14), ...o }); };
  if (F === 'spiky' || (F !== 'none' && h.top === 'messy' && F === 'none')) { const c = n(h.count ? h.count + 6 : 15); for (let i = 0; i < c; i++) { const u = ((i + 0.5) / c) * 2 - 1; bang(u * 0.12 + j(0.012), mix(-0.02, -0.075, rnd()), [u * 0.45 + h.part * 0.22 + j(0.35 * M), mix(0.64, 0.8, rnd()) - 0.1 * M * rnd()], { w: 0.022 * U(0.75, 1.35), flip: M * U(-0.004, 0.022), off: 0.016 + 0.012 * rnd() }); } }
  if (F === 'straight') { const c = n(11); for (let L = 0; L < 2; L++) for (let i = 0; i < c; i++) { const u = ((i + 0.5 * (L + 0.5)) / c) * 2 - 1; bang(u * 0.135, 0.02 - 0.04 * L, [u * 0.12, 0.69 - 0.05 * (len - 1) + 0.045 * L + j(0.014)], { w: 0.0225, th: 0.009, sharp: 4.5, off: 0.009 + 0.007 * L, lift: null, from: 0.8 }); } }
  if (F === 'straight') for (const sx of [-1, 1]) for (let i = 0; i < 3; i++) bang(sx * (0.128 + 0.004 * i), 0.0 + 0.02 * i, [sx * (0.25 + 0.2 * i), 0.36 + 0.07 * i + j(0.03)], { w: 0.019, off: 0.012, th: 0.009, lift: null, max: 0.42 });
  if (F === 'side' || F === 'swoop') { const c = n(F === 'swoop' ? 7 : 12), sd = h.part; for (let i = 0; i < c; i++) { const u = (i + 0.5) / c; bang(-sd * mix(0.1, -0.05, u) + j(0.008), mix(-0.02, -0.09, rnd()), [sd * mix(0.35, 1.5, u), mix(0.8, 0.52, u) + j(0.03)], { w: (F === 'swoop' ? 0.036 : 0.027) * U(0.85, 1.2), max: 0.42, flip: M * U(0, 0.02), off: 0.016 + 0.012 * u, lift: (s) => (F === 'swoop' ? 0.035 : 0.018) * vol * Math.sin(PI * clamp(s / 0.24)) }); }
    for (let i = 0; i < 4; i++) bang(-sd * (0.11 + 0.008 * i), -0.05 + 0.02 * i, [-sd * (0.9 + 0.2 * i), 0.56 + j(0.05)], { w: 0.022 }); }
  if (F === 'curtain') for (const sx of [-1, 1]) for (let L = 0; L < 2; L++) { const c = n(L ? 5 : 7); for (let i = 0; i < c; i++) { const u = (i + 0.5) / c, end = h.sides === 'long' ? mix(0.3, -0.1, u) : mix(0.5, 0.3, u); bang(sx * mix(0.012, 0.06, u) + h.part * 0.012, mix(-0.1, 0.03, u), [sx * mix(1.15, 2.2, u), end + 0.1 * L + j(0.05)], { w: 0.03 * U(0.85, 1.2), max: 0.5, off: 0.017 + 0.01 * L, stick: (s, p) => 1 - 0.75 * sm(0.55, 0.3, (p[2] - hz + half) / (2 * half)), lift: (s) => 0.022 * vol * Math.sin(PI * clamp(s / 0.22)), flip: U(-0.004, 0.016) + 0.02 * M * rnd() }); } }

  // ------------------------------------------------------------ shapes of our own
  if (h.top === 'wave') { const sd = h.part, H = vol;                            // a breaker: broad locks climb over the forehead and roll in on one side
    for (let i = 0; i < 6; i++) { const y = -half + 0.004 + i * 0.041, k = 1 - 0.06 * i, q = [[-0.15, -0.075], [-0.142, -0.02], [-0.095, 0.03], [-0.01, 0.052], [0.085, 0.048], [0.15, 0.012], [0.166, -0.045], [0.135, -0.082], [0.097, -0.068], [0.098, -0.034], [0.124, -0.028]].map(([x, z], m) => [sd * x * (1 + 0.06 * H), y + (m > 5 ? -0.016 : 0) + 0.004 * Math.sin(m), top + z * k * H - 0.002]);
      trace(q, (p, tg) => { const m = cross(tg, [0, 1, 0]); return [m[0] * sd, m[1], m[2] * sd]; }, { w: 0.0235, th: 0.017, sharp: 4, tone: tone() * (1 - 0.03 * i), from: 0.55, late: 0.3, ...streaked(0.2) }); } }
  if (h.top === 'sprout') { const c = h.count ?? 3;                               // a little plant on the crown
    for (let i = 0; i < c; i++) { const a = (i / c) * 2 * PI + 0.5, R = 0.085 * vol, C2 = [whorl[0], whorl[1] - 0.02, top + 0.01], dx = Math.cos(a), dy = Math.sin(a); trace([[0, -0.02], [0.012, 0.05], [0.045, 0.1], [R, 0.112], [R * 1.35, 0.085]].map(([r, z]) => [C2[0] + dx * r * vol, C2[1] + dy * r * vol, C2[2] + z * vol * len]), (p, tg) => cross(cross([dx, dy, 0], [0, 0, 1]).map((x) => -x), tg), { w: 0.026, th: 0.014, sharp: 2.4, tone: 1.12, from: 0.4, ...streaked(0) }); } }
  if (cloud) { const c = n(h.count ?? 118);                                        // whipped swirls all over the head
    for (let i = 0; i < c; i++) { const z = 1 - ((i + 0.5) / c) * 1.66, az = (i * 137.5) % 360, f = Math.abs(((az + 540) % 360) - 180), th = Math.acos(clamp(z, -1, 1)) / RAD; if (th > thetaAt(az, hairline(az)) + (f < 60 ? 1 : -4)) continue; const root = onHead(dir(az, th), 0.012 + 0.012 * rnd()), nn = grad(head, root), b1 = norm(cross(nn, [0.3, 0.2, 1])), b2 = cross(nn, b1), r0 = 0.043 * vol * U(0.85, 1.25), s0 = rnd() * 6.28, turnw = rnd() < 0.5 ? -1 : 1, q = [];
      for (let s = 0; s <= 1.001; s += 0.08) { const a = s0 + turnw * s * 8.2, r = r0 * (1 - 0.86 * s); q.push(add(add(add(root, b1, Math.cos(a) * r), b2, Math.sin(a) * r), nn, 0.006 + 0.034 * s * vol)); } trace(q, () => nn, { w: 0.0175 * vol, th: 0.0175 * vol, sharp: 9, round: true, tone: tone(), from: 0.75, ...streaked(0.12) }); } }
  if (tufts) for (const sx of [-1, 1]) for (let i = 0; i < 6; i++) { const az = sx * mix(84, 158, i / 5), root = onHead(dir(az, thetaAt(az, mix(0.66, 0.5, i / 5))), 0), nn = grad(head, root);        // a bald top with a proud tuft over each ear
    lock({ root, v: add(nn, [0, 0.5, 0.3]), comb: () => [sx * 0.7, 0.75, 0.55], turn: 6, stick: (s) => 1 - sm(0.01, 0.05, s), g: 0.5, max: (0.095 - 0.006 * i) * len, w: 0.026 * vol, th: 0.02, sharp: 1.8, flip: 0.03, tone: tone(), from: 0.9 }); }
  if (halo) { const ring = (az) => mix(47, 60, sm(20, 150, Math.abs(((az + 540) % 360) - 180))), at = (az, up = 0, off = 0.018) => onHead(dir(az, ring(az) + up), off);                    // a plait worn like a crown
    for (let i = 0, c = n(26); i < c; i++) { const az = (i / c) * 360 + j(3), root = onHead(dir(az, 3 + 4 * rnd()), 0), to = at(az); lock({ root, v: add(to, root, -1), comb: (p, nn) => { const q = add(to, p, -1); return norm(add(q, nn, -dot(q, nn))); }, turn: 12, stop: (p) => Math.hypot(...add(to, p, -1)) < 0.02, max: 0.3, off: 0.014, g: 0, w: 0.026, th: 0.009, sharp: 5, tone: tone(), ...streaked(0.12) }); }
    for (let i = 0, c = n(38); i < c; i++) { const az = ((i + 0.5) / c) * 360, e = hairline(az); const root = onHead(dir(az, thetaAt(az, e) - 1), 0), to = at(az); if (dot(add(root, to, -1), add(root, to, -1)) < 0.0004) continue; lock({ root, v: add(to, root, -1), comb: (p, nn) => { const q = add(to, p, -1); return norm(add(q, nn, -dot(q, nn))); }, turn: 12, stop: (p) => Math.hypot(...add(to, p, -1)) < 0.02, max: 0.3, off: 0.012, g: 0, w: 0.024, th: 0.009, sharp: 5, tone: tone() * 0.95, from: 0.15 }); }
    const m = 26; for (let i = 0; i < m; i++) for (const s of [-1, 1]) { const a0 = ((i + (s > 0 ? 0.5 : 0)) / m) * 360, st = 360 / m, mid = at(a0, 0, 0.045); trace([at(a0 - st * 0.75, s * 6.5, 0.02), at(a0 - st * 0.2, s * 5, 0.036), at(a0 + st * 0.35, s * 0.5, 0.044), at(a0 + st * 0.95, -s * 5, 0.026)], (p) => add(p, C, -1), { w: 0.0165 * vol, th: 0.016 * vol, sharp: 3.2, tone: tone() * 1.05, from: 0.45, ...streaked(0.15) }); } }
  // ------------------------------------------------------------ gathered hair: everything is combed to the tie, then falls from it
  if (tieAt && !bald) {
    for (const K of tieAt) { const one = tieAt.length === 1, c = n(one ? 34 : 18), sx = Math.sign(K[0]) || 1;
      for (let i = 0; i < c; i++) { const az = one ? (i / c) * 360 + j(4) : sx * mix(4, 176, (i + 0.5) / c), a = Math.abs(((az + 540) % 360) - 180), root = onHead(dir(az, thetaAt(az, hairline(az) + 0.03) - 2), 0); if (F !== 'none' && a < 50 && rnd() < 0.35) continue;
        lock({ root, v: norm(add(K, root, -1)), comb: (p, nn) => { const q = add(K, p, -1), l = Math.hypot(...q) || 1, e = q.map((x) => x / l); return add(e, nn, -dot(e, nn) * 0.9); }, turn: 14, stop: (p) => Math.hypot(...add(K, p, -1)) < 0.035, max: 0.5, off: 0.014 + 0.006 * rnd(), stick: h.tie === 'fountain' ? (s, p) => 1 - sm(0.07, 0.03, Math.hypot(p[0], p[1] - 0.03)) : () => 1, g: 0, w: 0.026, th: 0.01, sharp: 5, tone: tone(), from: 0.25, ...streaked(0.1) }); }
      if (!one) for (let i = 0, m = n(15); i < m; i++) { const u = (i + 0.5) / m, a = mix(-34, 100, u), root = onHead(dir(a < 0 ? sx * 6 : 180 - sx * 5, Math.abs(a) + j(1.5)), 0);      // two ties: a parting down the middle, combed to both sides
        if (F !== 'none' && a < -22) continue;
        lock({ root, v: norm(add(K, root, -1)), comb: (p, nn) => { const q = add(K, p, -1), l = Math.hypot(...q) || 1, e = q.map((x) => x / l); return add(e, nn, -dot(e, nn) * 0.9); }, turn: 12, stop: (p) => Math.hypot(...add(K, p, -1)) < 0.035, max: 0.5, off: 0.017 + 0.007 * (i % 2), g: 0, w: 0.025 * U(0.9, 1.15), th: 0.012, sharp: 3, tone: tone(), from: 0.8, ...streaked(0.08) }); }
      const T0 = h.tie === 'none' ? 'bun' : h.tie;
      if (T0 === 'buns') for (let i = 0; i < 2; i++) { const root = onHead(dir(sx * (48 + 9 * i), 62), 0); lock({ root, v: [sx * 0.6, -0.5, -1], comb: (p, nn) => down(p, nn), turn: 6, stick: (s) => 1 - sm(0.03, 0.09, s), g: 7, max: (0.2 + 0.05 * i) * len, w: 0.012, th: 0.012, round: true, sharp: 9, wave: [0.014, 2.4, i * 2], tone: tone(), from: 0.9 }); }
      if (T0 === 'fountain') { const c2 = n(26); for (let i = 0; i < c2; i++) { const a = (i / c2) * 2 * PI + j(0.08), f = Math.cos(a - PI / 2 * -1), front = Math.sin(a) < -0.45, L = (front ? 0.17 : 0.46) * len * U(0.9, 1.12); lock({ root: add(K, [Math.cos(a) * 0.014, Math.sin(a) * 0.014, 0]), v: [Math.cos(a) * 0.62, Math.sin(a) * 0.62 + 0.1, 1.45 + 0.4 * (i % 2)], stick: () => 0, g: front ? 15 : 9.5, max: L, w: 0.03 * vol, th: 0.014, sharp: 2.6, flip: 0.02, tone: tone(), from: 0.5, ...streaked(0.15) }); } }
      else if (T0 === 'bun' || T0 === 'buns') { const R = (T0 === 'buns' ? 0.058 : 0.052) * vol, B = add(K, [0, 0.01, 0.03]); for (let i = 0; i < n(16); i++) { const ph = (i / n(16)) * 2 * PI, q = []; for (let s = 0; s <= 1.001; s += 0.1) { const a = ph + s * 2.6, el = mix(-0.9, 1.25, s); q.push(add(B, [Math.cos(a) * Math.cos(el) * R, Math.sin(a) * Math.cos(el) * R, Math.sin(el) * R * 0.85])); } ribbon(q, B, 0.022 * vol, 0.012, 4); } }
      else if (T0 === 'braid') { for (let i = 0; i < 9; i++) for (const s of [-1, 1]) { const z = K[2] - 0.02 - i * 0.045 * len, y = K[1] + 0.012 + 0.014 * Math.sin(i * 0.8), k = 1 - i * 0.06; ribbon([[s * 0.034 * k, y, z + 0.022], [s * 0.03 * k, y + 0.016, z], [s * 0.002, y + 0.022, z - 0.03], [-s * 0.014 * k, y + 0.008, z - 0.048]], [0, y - 0.03, z], 0.021 * k, 0.014, 4); } }
      else { const c2 = n(T0 === 'ponytail' ? 13 : 9), L = (T0 === 'ponytail' ? 0.42 : 0.34) * len; for (let i = 0; i < c2; i++) { const a = (i / c2) * 2 * PI, o = [Math.cos(a) * 0.02, Math.sin(a) * 0.012, Math.sin(a) * 0.018], dirn = one ? [Math.cos(a) * 0.35, 1, 0.55 + 0.25 * Math.sin(a)] : [sx, 0.15 + 0.3 * Math.cos(a), 0.4 + 0.3 * Math.sin(a)];
        lock({ root: add(K, o), v: norm(dirn), stick: () => 0, g: 13, max: L * U(0.82, 1.12), w: 0.028 * vol, th: 0.015, sharp: 2.6, wave: [0.01, 1, 0.8 + j(0.6)], flip: j(0.02), tone: tone(), from: 0.7, ...streaked(0.15) }); } }
      { const M4 = new T.TorusGeometry(0.026 * vol, 0.0085, 8, 18), q = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 0, 1), new T.Vector3(...(T0 === 'bun' || T0 === 'buns' || T0 === 'fountain' ? [0, 0, 1] : one ? [0, 0.85, 0.5] : [sx, 0.1, 0.3])).normalize()); M4.applyQuaternion(q); const b0 = P.length / 3, col = new T.Color(h.band ?? '#D7263D'); for (let i = 0; i < M4.attributes.position.count; i++) vert([M4.attributes.position.getX(i) + K[0], M4.attributes.position.getY(i) + K[1], M4.attributes.position.getZ(i) + K[2]], [M4.attributes.normal.getX(i), M4.attributes.normal.getY(i), M4.attributes.normal.getZ(i)], col, 0.5, 0.5); for (let i = 0; i < M4.index.count; i++) I.push(M4.index.getX(i) + b0); }
    }
  }
  // a hair clip: { color, side, shape: 'bar' | 'dot' | 'bow' }
  for (const cl of [].concat(h.clip ?? [])) { const sx = cl.side ?? 1, p0 = onHead(dir(sx * 50, 52), 0.042 + 0.01 * vol), n0 = grad(head, p0), tg = norm(cross(n0, [0, 0.35, 1])), b0 = cross(n0, tg), col = new T.Color(cl.color ?? '#FFC83D'), M4 = new T.Matrix4().makeBasis(new T.Vector3(...tg), new T.Vector3(...b0), new T.Vector3(...n0)).setPosition(...p0), put = (g) => { g.applyMatrix4(M4); const b1 = P.length / 3, A = g.attributes; for (let i = 0; i < A.position.count; i++) vert([A.position.getX(i), A.position.getY(i), A.position.getZ(i)], [A.normal.getX(i), A.normal.getY(i), A.normal.getZ(i)], col, 0.5, 0.5); if (g.index) for (let i = 0; i < g.index.count; i++) I.push(g.index.getX(i) + b1); else for (let i = 0; i < A.position.count; i++) I.push(b1 + i); };
    if (cl.shape === 'dot') put(new T.SphereGeometry(0.026, 16, 10).scale(1, 1, 0.5)); else if (cl.shape === 'bow') { for (const s of [-1, 1]) put(new T.SphereGeometry(0.03, 14, 10).scale(1, 0.72, 0.42).rotateZ(s * 0.35).translate(s * 0.03, 0.004, 0)); put(new T.SphereGeometry(0.013, 12, 8).translate(0, 0, 0.006)); } else put(new T.CapsuleGeometry(0.0095, 0.062, 5, 10).rotateZ(PI / 2).scale(1, 1, 0.7)); }
  // a lock along a given line, its outside turned away from c
  function ribbon(q, c, w, th, sharp) { const cv = new T.CatmullRomCurve3(q.map((p) => new T.Vector3(...p))), seg = 10, prof = [0, 0.75, 1, 0.75, 0], id = [], tn = tone(); for (let i = 0; i <= seg; i++) { const t = i / seg, p = cv.getPointAt(t).toArray(), tg = cv.getTangentAt(t).toArray(), n0 = norm(add(p, c, -1)), b = norm(cross(tg, n0)), m = norm(cross(b, tg)), W = w * Math.pow(Math.sin(PI * mix(0.12, 0.93, t)), 0.6), H = th; tmp.copy(base).multiplyScalar(tn * mix(0.7, 1.05, Math.sin(PI * t))); id.push(prof.map((k, jn) => { const u = jn / 2 - 1; return vert(add(add(p, b, u * W), m, H * k - 0.004), norm(add(m, b, u * 0.9)), tmp, jn / 4, t * 2); })); } for (let i = 0; i < seg; i++) for (let k = 0; k < 4; k++) { const a = id[i][k], b = id[i][k + 1], d = id[i + 1][k], e = id[i + 1][k + 1]; I.push(a, b, d, b, e, d); } }

  const g = new T.BufferGeometry(), f = (a, k) => new T.Float32BufferAttribute(a, k); g.setAttribute('position', f(P, 3)); g.setAttribute('normal', f(N, 3)); g.setAttribute('color', f(C3, 3)); g.setAttribute('uv', f(UV, 2)); g.setAttribute('sway', f(SW, 2)); g.setIndex(I); g.computeBoundingSphere(); g.userData.tris = I.length / 3; return g;
}
// Hair hangs towards the real "down" when a head tilts, flutters a little, and streams in a wind. Motion comes from the frame, and
// the mesh itself moves, so shadows, contact shading and focus follow it. Extras (detail < 0.7) keep still.
export const HAIR = { wind: 0, to: new T.Vector3(1, 0.1, 0), list: [] };      // AV.hair.wind = 0..1 per shot; to = where the wind blows to (three.js world: x right, y up)
export function swaying(mesh, neck) {
  const A = mesh.geometry.attributes, S = A.sway.array, idx = []; for (let i = 0; i < S.length / 2; i++) if (S[i * 2 + 1] > 0.004) idx.push(i);
  if (idx.length) { A.position.setUsage(T.DynamicDrawUsage); mesh.frustumCulled = false; HAIR.list.push({ mesh, neck, idx, S, base: A.position.array.slice(), P: A.position }); }
}
const qh = new T.Quaternion(), dn = new T.Vector3(), wd = new T.Vector3();
export function swingHair(t) {
  const W = clamp(+HAIR.wind || 0), f1 = 2.1 + 5 * W, f2 = 1.7 + 5 * W, am = 0.05 + 0.12 * W;
  for (const { mesh, neck, idx, S, base, P } of HAIR.list) {
    let o = mesh, on = true; while (o) { if (!o.visible) { on = false; break; } o = o.parent; } if (!on) continue;
    neck.updateWorldMatrix(true, false); neck.getWorldQuaternion(qh).invert(); dn.set(0, -1, 0).applyQuaternion(qh); wd.copy(HAIR.to).applyQuaternion(qh); const a = P.array, dx = dn.x * 0.75, dy = dn.y * 0.75, dz = (dn.z + 1) * 0.75;
    for (const i of idx) { const k = i * 3, h = S[i * 2], l = S[i * 2 + 1], x = base[k], y = base[k + 1], z = base[k + 2], w = l * W * (0.5 + 0.16 * Math.sin(t * 9 + z * 14)), q = l * am;
      a[k] = x + dx * h + wd.x * w + Math.sin(t * f1 + y * 14) * q; a[k + 1] = y + dy * h + wd.y * w + Math.cos(t * f2 + x * 12) * q; a[k + 2] = z + dz * h + wd.z * w + 0.5 * Math.sin(t * 2.6 + x * 9) * q; }
    P.needsUpdate = true;
  }
}
let strandCanvas = null;
export function strandTexture() {                                              // fine lines along the lock
  if (strandCanvas) return strandCanvas; const c = document.createElement('canvas'); c.width = 128; c.height = 128; const x = c.getContext('2d'), r = rngOf(5); x.fillStyle = '#E9E9E9'; x.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 70; i++) { const v = Math.round(150 + 105 * r()); x.strokeStyle = `rgba(${v},${v},${v},${0.25 + 0.4 * r()})`; x.lineWidth = 0.7 + 1.8 * r(); const p = r() * 128; for (const o of [-128, 0, 128]) { x.beginPath(); x.moveTo(p + o, 0); x.bezierCurveTo(p + o + 3 * (r() - 0.5), 42, p + o, 86, p + o, 128); x.stroke(); } }
  return (strandCanvas = c);
}
