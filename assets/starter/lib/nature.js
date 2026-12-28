// nature.js: optional detailed nature for outdoor sets, all in code. NOTHING here runs unless the scene calls it, and there is
// no house style: species, colours, sizes and amounts come from the story (a mango tree in a village, a bare oak in autumn).
//
//   const NT = createNature(E, { sun });                              // sun = the light from E.lights.sun(); after the set exists
//   const hill = NT.mound({ at: [0, 6], r: 1.7, h: 0.4, stones: 24, moss: 0.8 });
//   NT.tree({ at: [0, 6], height: 7, spread: 3.4, shape: 'umbrella', leaves: 'leaf', color: '#6FA53B', roots: true, moss: 0.6, ground: hill.ground });
//   const birch = NT.species({ height: 4, spread: 1.2, shape: 'oval', color: '#D9B33C', bark: '#E6E0D4' });
//   birch([5, 7, 0]); birch([-6, 8, 0], 1.2);                          // grown once, planted many times
//   NT.climbers({ from: [-2.4, 4], to: [-2.4, 7.4], out: [1, 0], height: 4 });
//   NT.rays();                                                        // shafts of sun past roofs and through the crowns
//   NT.falling({ color: '#E8A33C', shape: 'leaf' });                   // ONLY when the story or the user asks for it
//
// ?nature=none in the URL shows the set without any of it. Motion is a function of the frame, so every render matches.
import * as THREE from 'three';
import * as G from './grow.js';
import { createPBR } from './pbr.js';
import { RaysPass } from './rays.js';
const T = THREE, PI = Math.PI, Q = new URLSearchParams(location.search);
const hex = (c) => '#' + c.getHexString();
// one colour -> the three tones of a leaf or petal: heart, middle, tip
const tones = (c, blossom) => { const k = new T.Color(c), h = {}; k.getHSL(h); const at = (l, s) => hex(new T.Color().setHSL(h.h, Math.min(1, h.s * s), Math.max(0.05, Math.min(0.95, l))));
  return blossom ? [at(h.l * 0.62, 1.05), hex(k), at(h.l + (1 - h.l) * 0.62, 1.1)] : [at(h.l * 0.62, 1), hex(k), at(h.l + (1 - h.l) * 0.2, 1)]; };

export function createNature(E, o = {}) {
  const { SET, composer } = E, P = createPBR(E), hidden = Q.get('nature') === 'none', root = new T.Group(), stats = { trees: 0, leaves: 0, strands: 0 }, crowns = [], cache = {}, R = G.rng(o.seed ?? 5);
  root.name = 'nature'; root.visible = !hidden; SET.add(root);
  const group = (name, parent = root) => { const g = new T.Group(); g.name = name; parent.add(g); return g; };
  const solid = (geo, mat, parent) => { const m = new T.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; parent.add(m); return m; };

  // ------------------------------------------------------------ materials
  // bark, stone and soil with moss painted where the shape says so (attribute "moss")
  function mossy(name, look, green) {
    const key = name + JSON.stringify(look) + green; if (cache[key]) return cache[key];
    const m = P.material(name, look).clone(), c = new T.Color(green);
    m.onBeforeCompile = (s) => { s.uniforms.uMoss = G.U.uMoss; s.uniforms.uMC = { value: c };
      s.vertexShader = 'attribute float moss; varying float vMoss; varying vec3 vMP;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vMoss = moss; vMP = position;');
      s.fragmentShader = `uniform float uMoss; uniform vec3 uMC; varying float vMoss; varying vec3 vMP;
        float mh(vec3 p){ p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
        float mn(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(mix(mh(i), mh(i+vec3(1,0,0)), f.x), mix(mh(i+vec3(0,1,0)), mh(i+vec3(1,1,0)), f.x), f.y), mix(mix(mh(i+vec3(0,0,1)), mh(i+vec3(1,0,1)), f.x), mix(mh(i+vec3(0,1,1)), mh(i+vec3(1,1,1)), f.x), f.y), f.z); }\n` +
        s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
        { float k = smoothstep(.25, .6, vMoss * uMoss + (vMoss > .01 ? .5 * (mn(vMP * 9.) - .5) + .3 * (mn(vMP * 37.) - .5) : 0.)); diffuseColor.rgb = mix(diffuseColor.rgb, uMC * (.35 + .9 * mn(vMP * 60.)), k * .9); }`); };
    m.customProgramCacheKey = () => 'mossy' + green; return (cache[key] = m);
  }
  const foliage = (blossom, tip) => (cache['leaf' + blossom + tip] ??= G.translucent(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, side: T.DoubleSide }), { sway: blossom ? 0.012 : 0.02, tint: tip, gain: blossom ? 1.05 : 0.95 }));
  const blade = G.bladeGeo(), hairM = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, side: T.DoubleSide });
  const greens = (c) => { const k = new T.Color(c); return [hex(k.clone().multiplyScalar(0.62)), hex(k), hex(k.clone().lerp(new T.Color('#D8D070'), 0.35))]; };
  const patchy = (x, y, z) => G.smooth(0.42, 0.62, G.vn(x * 2.3, y * 2.3, z * 2.3 + 4) + 0.12);
  function hair(geos, amount, { color, ...look }, parent) { if (amount <= 0) return; const l = G.strands(geos, { density: 5200 * amount, colors: greens(color), ...look }); stats.strands += l.length; if (l.length) parent.add(G.scatter(blade, hairM, l, { cast: false })); }

  // ------------------------------------------------------------ trees
  // height, spread (crown radius), clear (bare trunk below the crown), shape 'round' | 'umbrella' | 'oval', trunk (radius),
  // leaves 'leaf' | 'blossom' | 'none', color (or colors [heart, middle, tip]), tints (variation between clusters), density,
  // gnarl 0 straight .. 0.8 twisted, bark (colour), moss 0..1 on the trunk foot, mossColor, seed.
  function build(spec, at, avoid) {
    const s = { height: 4, spread: 1.6, shape: 'round', leaves: 'leaf', color: '#6A9E3C', density: 1, gnarl: 0.3, bark: '#CDAE92', moss: 0, mossColor: '#6E9A34', seed: 1, ...spec };
    const S = s.spread, H = s.height, clear = s.clear ?? H * (s.shape === 'umbrella' ? 0.52 : 0.4), rz = ((H - clear) / 2) * 1.12, cz = clear + rz * (s.shape === 'umbrella' ? 0.72 : 0.95), cut = { umbrella: -0.24, round: -0.7, oval: -0.92 }[s.shape] ?? -0.7, trunkR = s.trunk ?? 0.03 + 0.085 * S, top = clear * 0.86, rr = G.rng(s.seed);
    const free = (p) => !avoid || !avoid(p[0] + at[0], p[1] + at[1], p[2] + (at[2] || 0)), blossom = s.leaves === 'blossom';
    const crown = (r) => { let x, y, z, l; do { x = r() * 2 - 1; y = r() * 2 - 1; z = r() * 2 - 1; l = x * x + y * y + z * z; } while (l > 1 || l < 0.1); if (z < cut) return null; const a = Math.atan2(y, x), lobe = 1 + 0.07 * Math.sin(a * 5 + s.seed) + 0.05 * Math.sin(a * 9), p = [x * S * lobe, y * S * lobe, cz + z * rz * 1.12]; return free(p) ? p : null; };
    const n = S > 2.6 ? 7 : S > 1.2 ? 5 : 3, limbs = [[[0, 0, top], [0.05 * S, 0, top + (H - top) * 0.35], [-0.04 * S, 0.05 * S, top + (H - top) * 0.7]]];
    for (let k = 0; k < n; k++) { const a = (k / n) * 2 * PI + s.seed + 0.4 * (rr() - 0.5), c = Math.cos(a), q = Math.sin(a), z1 = top * (0.86 + 0.14 * rr()), rise = s.shape === 'umbrella' ? 0.42 : s.shape === 'oval' ? 0.62 : 0.5;
      const l = [[0, 0, z1], [c * S * 0.17, q * S * 0.17, z1 + (H - z1) * 0.18], [c * S * 0.45, q * S * 0.45, z1 + (H - z1) * (rise * 0.72)], [c * S * 0.78, q * S * 0.78, z1 + (H - z1) * rise]]; while (l.length > 2 && !free(l[l.length - 1])) l.pop(); limbs.push(l); }
    const w = 0.03 * S + 0.02, big = S > 2.4, tree = G.growTree({ seed: s.seed, gnarl: s.gnarl * Math.min(1.5, 0.5 + S * 0.25), trunkR, points: Math.round(Math.max(120, Math.min(3200, 145 * S * S))), step: big ? 0.16 : 0.17, kill: 0.36, reach: Math.max(2, S * 0.8), tip: 0.0085, crown, limbs,
      trunk: [[0, 0, -0.05], [w * (rr() - 0.5) * 3, w * (rr() - 0.5) * 3, top * 0.38], [w * (rr() - 0.5) * 3, w * (rr() - 0.5) * 3, top * 0.72], [0, 0, top]] });
    const fl = trunkR * 0.66, flare = (d, a) => 1 + 0.9 * Math.exp(-d / fl) * (0.8 + 0.28 * Math.cos(a * 5 + 1) + 0.14 * Math.cos(a * 8));
    const mossAt = s.moss ? (x, y, z, nz) => s.moss * ((1 - G.smooth(top * 0.25, top * 0.8, z)) * (0.45 + 0.6 * G.vn(x * 2, y * 2, z * 1.5)) + (z > top * 0.8 ? 0.8 * G.smooth(0.5, 0.95, nz) * G.vn(x * 1.5, y * 1.5, 3) : 0)) : null;
    const wood = G.treeGeometry(tree, { carve: 0.13, seed: s.seed, flare, mossAt }), barkM = mossy('bark', { tint: s.bark, gain: 1.25 }, s.mossColor);
    const tone = s.colors ?? tones(s.color, blossom), parts = [];
    if (s.leaves !== 'none') { const per = blossom ? 10 : 11, shapes = (big ? [1, 2, 3, 4] : [1, 2]).map((k) => G.clusterGeo({ seed: s.seed * 10 + k, flowers: per, size: (blossom ? 0.064 : 0.125) * (s.leafSize ?? 1), radius: blossom ? 0.105 : 0.12, colors: tone, leaf: !blossom }));
      const list = G.onTwigs(tree, Math.round((blossom ? 580 : 400) * S * S * s.density * (rz / S > 1 ? rz / S : 1)), [0, 0, cz - rz * 0.35], { seed: s.seed, spread: blossom ? 0.085 : 0.12, size: [0.8, 1.32], tints: s.tints ?? ['#FFFFFF', '#F4F4F4', '#E9ECE4'] });
      shapes.forEach((g, i) => parts.push(G.scatter(g, foliage(blossom, tone[2]), list.filter((_, k) => k % shapes.length === i)))); stats.leaves += list.length * per; }
    return { s, wood, barkM, parts, crownAt: [0, 0, cz], S, moss: s.moss && { up: -0.2, len: [0.02, 0.045], color: s.mossColor, mask: (x, y, z) => (z < top * 0.8 ? (1 - G.smooth(top * 0.2, top * 0.8, z)) * patchy(x, y, z) : 0) } };
  }
  function plant(b, at, scale = 1, turn = 0, first = false) {
    const g = group('nature-tree'); g.position.set(at[0], at[1], at[2] || 0); g.rotation.z = turn; g.scale.setScalar(scale); solid(b.wood, b.barkM, g);
    for (const p of b.parts) { const m = first ? p : new T.InstancedMesh(p.geometry, p.material, p.count); if (!first) { m.instanceMatrix = p.instanceMatrix; m.instanceColor = p.instanceColor; m.boundingSphere = p.boundingSphere; m.castShadow = m.receiveShadow = true; G.twoSided(m); } g.add(m); }
    stats.trees++; crowns.push([at[0], (at[2] || 0) + b.crownAt[2] * scale, -at[1], b.S * scale]); return g;
  }
  // tree({ at, ...spec, roots, ground, avoid }): one tree. roots true | { count, length, size }: they feel their way over
  // ground(x, y) (a mound's .ground, default flat); avoid(x, y, z) keeps the crown out of houses and off the actors.
  function tree({ at = [0, 0, 0], turn = 0, roots = false, ground = null, avoid = null, ...spec }) {
    const z0 = ground ? ground(at[0], at[1]) : at[2] || 0, pos = [at[0], at[1], z0], b = build(spec, pos, avoid), g = plant(b, pos, 1, turn, true), s = b.s;
    if (roots) { const q = { count: 9 + Math.round(s.spread), length: 0.9 + s.spread * 0.42, size: 0.35 * (s.trunk ?? 0.03 + 0.085 * s.spread), ...(roots === true ? {} : roots) }, M = new G.Mesher(), h = ground ? (x, y) => ground(x + pos[0], y + pos[1]) - z0 : () => 0;
      G.growRoots(M, { at: [0, 0], ground: h, count: q.count, length: q.length, r0: q.size, start: (s.trunk ?? 0.03 + 0.085 * s.spread) * 0.6, seed: s.seed + 2, carve: 0.16, mossAt: s.moss ? (x, y, z, nz) => s.moss * G.smooth(0.1, 0.8, nz) * (0.4 + 0.8 * G.vn(x * 2.6, y * 2.6, 7)) : null });
      const r = M.build(), rm = solid(r, b.barkM, g); rm.name = 'nature-roots'; hair([r], s.moss, { color: s.mossColor, up: 0.15, len: [0.022, 0.05], mask: (x, y, z) => patchy(x + 5, y, z), seed: 6 }, g); }
    if (b.moss) hair([b.wood], s.moss, { ...b.moss, max: 12000 }, g);
    return g;
  }
  // species(spec) -> (at, scale, turn) => tree: grown once, planted many times (roots, ground and avoid are for tree()).
  function species(spec) { let b = null; return (at, scale = 1, turn = 0) => { const first = !b; b ??= build(spec, [0, 0, 0]); return plant(b, at, scale, turn, first); }; }

  // ------------------------------------------------------------ a mound of earth and stones
  // stones = how many (0 = only earth); ground(x, y) = its surface, for roots, props and feet.
  function mound({ at = [0, 0], r = 1.7, h = 0.42, base = 0, stones = 24, stone = '#CFC8BA', soil = '#FFFFFF', moss = 0, mossColor = '#6E9A34', grass = true, seed = 12 } = {}) {
    const g = group('nature-mound'), q = G.rng(seed), list = [], k = r / 1.7, ring = Math.round(stones * 0.65);
    for (let i = 0; i < stones; i++) { const outer = i < ring, m = outer ? ring : stones - ring, a = ((outer ? i : i - ring) / m) * 2 * PI + 0.35 * (q() - 0.5), d = (outer ? 1.62 + 0.16 * (q() - 0.5) : 0.85 + 0.35 * q()) * k, f = (outer ? 1 : 0.68) * k;
      list.push({ at: [at[0] + d * Math.cos(a), at[1] + d * Math.sin(a), base + (outer ? 0.1 : 0.72 * h) + 0.05 * q()], size: [(0.3 + 0.13 * q()) * f, (0.24 + 0.1 * q()) * f, (0.24 + 0.16 * q()) * f], rot: a + PI / 2 + 0.5 * (q() - 0.5), seed: seed + 20 + i }); }
    const earth = (x, y) => { const d = Math.hypot(x - at[0], y - at[1]); return base + h * (1 - G.smooth(0.3 * r, r, d)) + 0.05 * (G.vn(x * 3, y * 3, 2) - 0.5) * (1 - G.smooth(0.77 * r, r, d)); };
    const ground = (x, y) => { let z = earth(x, y); for (const s of list) { const c = Math.cos(s.rot), n = Math.sin(s.rot), dx = x - s.at[0], dy = y - s.at[1], u = (dx * c + dy * n) / s.size[0], v = (dy * c - dx * n) / s.size[1], e = u * u + v * v; if (e < 0.92) z = Math.max(z, s.at[2] + s.size[2] * 0.86 * Math.sqrt(1 - e)); } return z; };
    const M = new G.Mesher(), rows = 26, cols = 61, p = new Float64Array(rows * cols * 3), uv = [], ms = [];
    for (let i = 0; i < rows; i++) for (let c = 0; c < cols; c++) { const d = 1.04 * r * (1 - i / (rows - 1)), a = (c / (cols - 1)) * 2 * PI, x = at[0] + d * Math.cos(a), y = at[1] + d * Math.sin(a), n = (i * cols + c) * 3; p[n] = x; p[n + 1] = y; p[n + 2] = earth(x, y); uv.push(x, y); ms.push(moss * (0.55 + 0.4 * G.vn(x * 1.7, y * 1.7, 9))); }
    M.grid(p, rows, cols, uv, ms); const top = M.build(); solid(top, mossy('soil', { gain: 1.5, tint: soil }, mossColor), g);
    if (grass) hair([top], 1.4, { color: mossColor, up: 0.2, len: [0.05, 0.11], width: 0.012, seed: 8, mask: () => 1 }, g);
    if (stones) { const N = new G.Mesher(); list.forEach((s) => G.stone(N, { ...s, detail: 1.2, mossAt: moss ? (x, y, z, nz) => moss * G.smooth(0.15, 0.8, nz) * (0.45 + 0.75 * G.vn(x * 2.1, y * 2.1, z * 2.1 + 4)) : null })); const sg = N.build(); solid(sg, mossy('rock', { gain: 1.4, tint: stone }, mossColor), g); hair([sg], moss, { color: mossColor, up: 0.3, len: [0.018, 0.045], mask: (x, y, z, nz) => patchy(x, y, z) * nz, seed: 4 }, g); }
    return { group: g, ground, stones: list };
  }

  // ------------------------------------------------------------ climbers on a wall: from [x, y] to [x, y] along its foot, out = away from the wall
  function climbers({ from, to, out = [0, -1], height = 3, z = 0, cover = 0.5, color = '#5E9A33', colors = null, size = 1, seed = 5 }) {
    const q = G.rng(seed), L = Math.hypot(to[0] - from[0], to[1] - from[1]), list = [], n = Math.round(L * height * 110), tone = colors ?? tones(color, false);
    for (let i = 0; i < n; i++) { const t = q(), h = q() * height, u = t * L; if (G.vn(u * 1.1 + seed, h * 0.75, 2) + 0.22 * G.vn(u * 4, h * 4, 5) < 0.98 - 0.96 * cover + (0.22 * h) / height) continue; const d = 0.03 + 0.05 * q();
      list.push([G.lerp(from[0], to[0], t) + out[0] * d, G.lerp(from[1], to[1], t) + out[1] * d, z + h, out[0] + (q() - 0.5) * 0.7, out[1] + (q() - 0.5) * 0.7, 0.25 * q(), q() * 6.28, (0.6 + 0.35 * q()) * size, 0.55 * size, ['#FFFFFF', '#EDF6DE', '#DDE9CC'][i % 3]]); }
    const g = group('nature-climbers'); [7, 8].forEach((k, i) => g.add(G.scatter(G.clusterGeo({ seed: k, flowers: 11, size: 0.125, radius: 0.12, colors: tone, leaf: true }), foliage(false, tone[2]), list.filter((_, j) => j % 2 === i)))); stats.leaves += list.length * 11; return g;
  }

  // ------------------------------------------------------------ leaves or petals on the ground, and falling ones (optional)
  const bit = (shape) => { const g = new T.BufferGeometry(), w = shape === 'leaf' ? 0.72 : 1; g.setAttribute('position', new T.Float32BufferAttribute([-0.6, 0, 0.16, -0.1, -0.3 * w, 0.02, 0.36, -0.27 * w, 0.04, shape === 'leaf' ? 0.75 : 0.5, 0, 0.12, 0.36, 0.27 * w, 0.04, -0.1, 0.3 * w, 0.02], 3)); g.setAttribute('normal', new T.Float32BufferAttribute(Array.from({ length: 6 }, () => [0, 0, 1]).flat(), 3)); g.setIndex([0, 1, 5, 1, 2, 5, 2, 4, 5, 2, 3, 4]); return g; };
  const bitM = (tint) => (cache['bit' + tint] ??= G.translucent(new T.MeshStandardMaterial({ roughness: 0.6, side: T.DoubleSide }), { sway: 0, tint, gain: 1 }));
  const shades = (color, colors) => colors ?? (() => { const t = tones(color, true); return [t[1], t[2], hex(new T.Color(t[1]).lerp(new T.Color(t[2]), 0.5)), t[1]]; })();
  // litter({ at, r, count, color, z }): lying still around a tree; z = height, or (x, y) => height, null to leave a spot empty.
  function litter({ at, r = 4, count = 800, color = '#E8A33C', colors = null, shape = 'leaf', size = 0.055, z = 0.01, seed = 9 }) {
    const q = G.rng(seed), c = shades(color, colors), l = []; for (let i = 0; l.length < count && i < count * 4; i++) { const a = q() * 6.283, d = r * Math.sqrt(q()) * (0.35 + 0.65 * q()) * 1.25, x = at[0] + d * Math.cos(a), y = at[1] + d * Math.sin(a), h = typeof z === 'function' ? z(x, y) : z; if (h === null || G.vn(x * 1.3, y * 1.3, 3) < 0.36) continue; l.push([x, y, h + 0.008 + 0.004 * q(), (q() - 0.5) * 0.5, (q() - 0.5) * 0.5, 1, q() * 6.28, size * (0.8 + 0.45 * q()), size, c[i % c.length]]); }
    const m = G.scatter(bit(shape), bitM(c[1]), l, { cast: false }); root.add(m); return m;
  }
  // falling({ area, top, count, color, shape, size, wind, when }): wind(f) 0..1 blows them sideways; when(f) = false hides them.
  // Never add this on your own: only when the story needs it (an autumn scene, a storm) or the user asks.
  const falls = [];
  function falling({ area = [-6, -4, 6, 8], top = 6, count = 400, color = '#E8A33C', colors = null, shape = 'leaf', size = 0.055, speed = 1, wind = () => 0, when = () => true, seed = 21 } = {}) {
    const q = G.rng(seed), c = shades(color, colors), m = new T.InstancedMesh(bit(shape), bitM(c[1]), count), s = Array.from({ length: count }, () => Array.from({ length: 6 }, () => q())); s.forEach((_, i) => m.setColorAt(i, new T.Color(c[i % c.length])));
    m.frustumCulled = false; m.castShadow = true; G.twoSided(m); root.add(m); falls.push({ m, s, area, top, size, speed, wind, when }); return m;
  }
  const M4 = new T.Matrix4(), Qt = new T.Quaternion(), Eu = new T.Euler(), S3 = new T.Vector3(), V3 = new T.Vector3();
  function fall({ m, s, area, top, size, speed, wind, when }, f) {
    m.visible = !!when(f); if (!m.visible) return; const t = f / E.FPS, w = Math.max(0, Math.min(1, +wind(f) || 0)), W = area[2] - area[0], D = area[3] - area[1], cp = E.camera.position;
    s.forEach(([a, b, h, v, u, k], i) => { const H = top + 0.6, ph = k * 6.28, z = H - ((h * H + t * (0.42 + 0.4 * v) * speed * (1 - 0.45 * w)) % H); let x = a * W + t * (0.28 + 0.2 * u + w * (6 + 5 * v)) + (0.35 + 0.35 * u) * Math.sin(t * (1.1 + u) + ph); x = area[0] + (((x % W) + W) % W);
      const y = area[1] + b * D + 0.3 * Math.sin(t * 0.9 + ph * 2) + 0.4 * w * Math.sin(t * 5 + ph), lens = G.smooth(0.9, 1.5, Math.hypot(x - cp.x, y + cp.z, z - cp.y));                                    // none may cross right in front of the lens
      Eu.set(t * (1.4 + 2 * u) * (1 + 2 * w) + ph, t * (0.9 + v) + ph * 2, ph); m.setMatrixAt(i, M4.compose(V3.set(x, y, z + 0.05), Qt.setFromEuler(Eu), S3.setScalar(size * (0.8 + 0.45 * k) * lens + 1e-5))); }); m.instanceMatrix.needsUpdate = true;
  }

  // ------------------------------------------------------------ shafts of light. Call it after the trees; amount 0.5 faint .. 1.5 strong
  let rays = null;
  function addRays({ amount = 1, color = '#FFE9C4', sun = o.sun, far = 26 } = {}) {
    if (rays || hidden) return rays; if (!sun) throw new Error('NT.rays needs the sun: createNature(E, { sun: E.lights.sun(...) })');
    const gtao = composer.passes.find((p) => p.constructor.name === 'GTAOPass'); rays = new RaysPass(E, sun, gtao.normalRenderTarget.depthTexture, { amount, color, far, crowns: [...crowns].sort((a, b) => b[3] - a[3]).slice(0, 3) }); rays.uT = rays.march.uniforms.uT = G.U.uT;
    composer.insertPass(rays, composer.passes.indexOf(gtao) + 1); return rays;
  }

  const breeze = o.wind ?? (() => 0);                                          // wind(f) 0..1: how hard leaves flutter
  E.afterFrame((f) => { G.U.uT.value = f / E.FPS; G.U.uWind.value = Math.max(0, Math.min(1, +breeze(f) || 0)); for (const x of falls) fall(x, f); });
  return { tree, species, mound, climbers, litter, falling, rays: addRays, surfaces: P, stats, root };
}
