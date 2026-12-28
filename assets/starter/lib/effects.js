// effects.js: optional extras for outdoor sets, all in code. NOTHING here runs unless the scene calls it, and none of it
// is a default look: pick what the story needs (a pond for a lake story, moss for an old temple, a clean town stays clean).
//
//   const SUN = [-0.6, -0.75, 1];                                     // towards the sun, set coordinates
//   E.lights.sun({ from: SUN, size: 20 });  const sky = createSky(E, { sun: { dir: SUN } });
//   const FX = createEffects(E, { sky });                             // after the set exists, before createCinematic
//   const pond = blob([0, -3], [4, 2.4], 7);                          // an organic outline + a test for "inside"
//   FX.water({ outline: pond.points });                               // mirrors the set and the cast
//   FX.grass({ areas: [[-12, -9, 12, 6]], skip: (x, y) => pond.inside(x, y, 1.05) });
//   FX.flowers({ areas: [...], count: 400 });  FX.forest({ areas: [...], hills: [[x, y, r, flat]], count: 600 });
//   FX.weather(oldHouse, { amount: 0.8, moss: 0.6 });                 // stains, streaks, moss on this house only
//   FX.grade((f) => (f < 200 ? 'cheerful' : 'tense'));                // colour mood per scene; the sky stays blue
//
// Switches for tests: ?fx=none, ?fx=plants,water,grade,weather, or FX.set('water', false) in the console.
import * as THREE from 'three';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';

const T = THREE, Q = new URLSearchParams(location.search);
const KEYS = ['plants', 'water', 'grade', 'weather'];

const NOISE = `
float h13(vec3 p){ p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float vn(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(mix(h13(i), h13(i + vec3(1,0,0)), f.x), mix(h13(i + vec3(0,1,0)), h13(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(h13(i + vec3(0,0,1)), h13(i + vec3(1,0,1)), f.x), mix(h13(i + vec3(0,1,1)), h13(i + vec3(1,1,1)), f.x), f.y), f.z); }
float fbm(vec3 p){ return (.5 * vn(p) + .25 * vn(p * 2.03 + 7.1) + .125 * vn(p * 4.01 + 3.3) + .0625 * vn(p * 8.1 + 1.7)) / .9375; }
`;

function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const mix = (a, b, t) => '#' + new T.Color(a).lerp(new T.Color(b), t).getHexString();

// Joins small geometries into one, each with its own vertex colour (z up): the shape that is then copied.
export function mergeParts(parts) {                      // [{ geo, color }]
  const pos = [], nor = [], col = [], idx = [];
  for (const { geo, color } of parts) {
    const base = pos.length / 3, p = geo.attributes.position, n = geo.attributes.normal, c = new T.Color(color);
    for (let i = 0; i < p.count; i++) { pos.push(p.getX(i), p.getY(i), p.getZ(i)); nor.push(n.getX(i), n.getY(i), n.getZ(i)); col.push(c.r, c.g, c.b); }
    if (geo.index) for (let i = 0; i < geo.index.count; i++) idx.push(geo.index.getX(i) + base);
    else for (let i = 0; i < p.count; i++) idx.push(base + i);
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new T.Float32BufferAttribute(col, 3)); g.setIndex(idx);
  return g;
}

// An organic closed outline around `at` with radii [rx, ry]: points (scaled by k) and inside(x, y, k).
export function blob(at, [rx, ry], seed = 1, wobble = 1) {
  const r = rng(seed), p1 = r() * 6.283, p2 = r() * 6.283;
  const rr = (u) => 1 + wobble * (0.1 * Math.sin(3 * u + p1) + 0.06 * Math.sin(5 * u + p2));
  const ring = (k = 1, n = 72) => Array.from({ length: n }, (_, i) => { const u = (i / n) * 2 * Math.PI; return [at[0] + rx * k * rr(u) * Math.cos(u), at[1] + ry * k * rr(u) * Math.sin(u)]; });
  return { points: ring(), ring, inside: (x, y, k = 1) => { const dx = (x - at[0]) / rx, dy = (y - at[1]) / ry; return Math.hypot(dx, dy) < k * rr(Math.atan2(dy, dx)); } };
}

export function createEffects(E, o = {}) {
  const { SET, scene, camera, renderer, composer } = E, q = Q.get('fx');
  const on = Object.fromEntries(KEYS.map((n) => [n, q === null || q === 'all' ? true : q.split(',').includes(n)]));
  const uT = { value: 0 }, stats = {}, R = rng(o.seed ?? 5);
  const never = () => false;

  // ================================================================ plants: one shape, thousands of copies (instancing)
  const plants = new T.Group(); plants.name = 'fx-plants'; SET.add(plants);
  // copies(geometry, material, [[x, y, z, turn, width, height, tilt, colour], ...]): use it for any repeated prop
  // (stones, bricks, books, candles). One draw call however many there are.
  function copies(geo, mat, list, { cast = false, parent = plants } = {}) {
    const m = new T.InstancedMesh(geo, mat, list.length), M = new T.Matrix4(), q4 = new T.Quaternion(), e = new T.Euler(0, 0, 0, 'ZYX'), c = new T.Color();
    list.forEach(([x, y, z, turn = 0, w = 1, h = w, tilt = 0, color = '#FFFFFF'], i) => {
      e.set(tilt, 0, turn); q4.setFromEuler(e); m.setMatrixAt(i, M.compose(new T.Vector3(x, y, z), q4, new T.Vector3(w, w, h))); m.setColorAt(i, c.set(color));
    });
    m.castShadow = cast; m.receiveShadow = true; m.frustumCulled = false; parent.add(m);
    return m;
  }
  const windy = (mat, amp) => {
    mat.onBeforeCompile = (s) => { s.uniforms.uT = uT;
      s.vertexShader = 'uniform float uT;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        float w = sin(uT * 2.1 + instanceMatrix[3].x * .9 + instanceMatrix[3].y * .6) + .5 * sin(uT * 3.7 + instanceMatrix[3].x * 2.3);
        transformed.y += w * ${amp.toFixed(3)} * transformed.z * transformed.z;`); };
    mat.customProgramCacheKey = () => 'windy' + amp; return mat;
  };
  // areas: [[x0, y0, x1, y1], ...] in set coordinates; skip(x, y) keeps plants off paths, houses and water.
  // density: blades per square metre (170 reads as a lawn from standing height, 260 for a close camera).
  function grass({ areas, skip = never, density = 170, height = [0.08, 0.2], colors = ['#5E9E3C', '#8CC655'], tint = '#B9D568', z = 0.012, wind = 0.35 }) {
    const g = new T.BufferGeometry(), w = 0.5;
    g.setAttribute('position', new T.Float32BufferAttribute([-w, 0, 0, w, 0, 0, -w * .72, .06, .5, w * .72, .06, .5, 0, .2, 1], 3));
    g.setAttribute('normal', new T.Float32BufferAttribute([0, -.25, .97, 0, -.25, .97, 0, -.25, .97, 0, -.25, .97, 0, -.25, .97], 3));
    g.setAttribute('color', new T.Float32BufferAttribute([.58, .62, .5, .58, .62, .5, .92, .96, .84, .92, .96, .84, 1.2, 1.2, 1.02], 3));   // dark at the foot
    g.setIndex([0, 1, 2, 1, 3, 2, 2, 3, 4]);
    const list = [];
    for (const [x0, y0, x1, y1] of areas) for (let i = 0, n = Math.round((x1 - x0) * (y1 - y0) * density); i < n; i++) {
      const x = x0 + R() * (x1 - x0), y = y0 + R() * (y1 - y0); if (skip(x, y)) continue;
      const patch = .5 + .5 * Math.sin(x * .9 + 1.3 * Math.sin(y * .7)), h = height[0] + (height[1] - height[0]) * (.65 * R() + .35 * patch);
      list.push([x, y, z, R() * 6.283, .035 + .02 * R(), h, (R() - .5) * .5, mix(mix(colors[0], colors[1], R()), tint, patch * .35)]);
    }
    stats.grass = (stats.grass || 0) + list.length;
    return copies(g, windy(new T.MeshStandardMaterial({ vertexColors: true, roughness: .85, side: T.DoubleSide }), wind), list);
  }
  function flowers({ areas, skip = never, count = 300, colors = ['#FFFFFF', '#FFC83D', '#FF6FA3'], heart = '#FFD23F', stem = '#4C8A3E', size = 1, drifts = true }) {
    const petal = new T.SphereGeometry(.5, 8, 5).scale(1, .55, .4), parts = [];
    for (let k = 0; k < 5; k++) parts.push({ geo: petal.clone().translate(.55, 0, 0).rotateZ((k / 5) * 6.283).translate(0, 0, 3), color: '#FFFFFF' });
    parts.push({ geo: new T.SphereGeometry(.36, 8, 6).translate(0, 0, 3.12), color: heart }, { geo: new T.CylinderGeometry(.09, .09, 3, 5).rotateX(Math.PI / 2).translate(0, 0, 1.5), color: stem });
    const list = [];
    for (let i = 0; list.length < count && i < count * 8; i++) {
      const a = areas[Math.floor(R() * areas.length)], x = a[0] + R() * (a[2] - a[0]), y = a[1] + R() * (a[3] - a[1]);
      if (skip(x, y) || (drifts && Math.sin(x * 1.7) * Math.cos(y * 1.3) < -.15)) continue;
      const s = (.055 + .025 * R()) * size; list.push([x, y, 0, R() * 6.283, s, s * (1 + .5 * R()), (R() - .5) * .3, colors[Math.floor(R() * colors.length)]]);
    }
    stats.flowers = (stats.flowers || 0) + list.length;
    return copies(mergeParts(parts), windy(new T.MeshStandardMaterial({ vertexColors: true, roughness: .7 }), .02), list);
  }
  // A forest for the distance: areas on flat ground, hills [[x, y, radius, flatness]] for spheres scaled in z whose
  // centre is at z = hillZ. Trees near the camera are better built with B.tree (more detail).
  function forest({ areas = [], hills = [], hillZ = -2, count = 500, height = [2.4, 4.4], colors = ['#63A848', '#93CC5E'], accent = '#D8CF58', accents = .12, trunk = '#6B4A30', skip = never, clearings = true }) {
    const parts = [{ geo: new T.CylinderGeometry(.06, .09, .42, 7).rotateX(Math.PI / 2).translate(0, 0, .2), color: trunk }];
    for (const [x, y, z, r, c] of [[0, 0, .62, .3, '#FFFFFF'], [.2, .06, .5, .21, '#E6ECE0'], [-.19, -.08, .52, .22, '#EEF2E8'], [.03, -.12, .84, .19, '#FFFFFF']])
      parts.push({ geo: new T.IcosahedronGeometry(r, 0).rotateX(x * 9).rotateZ(z * 5).translate(x, y, z), color: c });
    const size = [...areas.map((a) => (a[2] - a[0]) * (a[3] - a[1])), ...hills.map(([, , r]) => Math.PI * r * r)], sum = size.reduce((a, b) => a + b, 0), list = [];
    const add = (x, y, z) => { const h = height[0] + (height[1] - height[0]) * R(); list.push([x, y, z, R() * 6.283, h * (.85 + .3 * R()), h, 0, mix(mix(colors[0], colors[1], R()), accent, R() < accents ? .55 : 0)]); };
    size.forEach((s, k) => { const n = Math.round((count * s) / sum);
      for (let i = 0, got = 0; got < n && i < n * 6; i++) {
        let x, y, z = 0;
        if (k < areas.length) { const a = areas[k]; x = a[0] + R() * (a[2] - a[0]); y = a[1] + R() * (a[3] - a[1]); if (clearings && Math.sin(x * .21) + Math.cos(y * .27) < -.5) continue; }
        else { const [hx, hy, hr, flat] = hills[k - areas.length], a = R() * 6.283, d = hr * .98 * Math.sqrt(R()); x = hx + d * Math.cos(a); y = hy + d * Math.sin(a); z = hillZ + flat * Math.sqrt(hr * hr - d * d) - .15; if (z < .05) { got++; continue; } }
        if (skip(x, y)) continue; add(x, y, z); got++;
      } });
    stats.trees = (stats.trees || 0) + list.length;
    return copies(mergeParts(parts), new T.MeshStandardMaterial({ vertexColors: true, roughness: .9 }), list, { cast: true });
  }

  // ================================================================ water: the set mirrored in a flat plane (planar reflection)
  // All water of a film lies at one height (o.waterZ, default 0.03 m): one extra picture serves every pond and puddle.
  // It is drawn only while water is in view, and costs about one more pass of the scene.
  const level = o.waterZ ?? 0.03;
  const RT = new T.WebGLRenderTarget(Math.round((E.W * 2) / 3), Math.round((E.H * 2) / 3), { type: T.HalfFloatType, samples: 4 });
  const vcam = new T.PerspectiveCamera(), texM = { value: new T.Matrix4() }, uMix = { value: 1 }, waters = [];
  function surface(geo, { deep = '#1B6C7E', skyColor = null, ripple = 1, mirror = .42, puddle = false, cover = .45 } = {}) {
    const pal = o.sky?.palette?.();
    const mat = new T.ShaderMaterial({
      uniforms: { tRef: { value: RT.texture }, uM: texM, uT, uMix, uDeep: { value: new T.Color(deep) }, uSky: { value: new T.Color(skyColor ?? pal?.horizon ?? '#A9D9FF') }, uRip: { value: ripple }, uBase: { value: mirror }, uCut: { value: .68 - .36 * cover } },
      transparent: puddle, depthWrite: !puddle,
      vertexShader: 'uniform mat4 uM; varying vec4 vR; varying vec3 vP; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vP = w.xyz; vR = uM * w; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: `uniform sampler2D tRef; uniform float uT, uMix, uRip, uBase, uCut; uniform vec3 uDeep, uSky; varying vec4 vR; varying vec3 vP; ${NOISE}
        float hgt(vec2 p){ return vn(vec3(p * 1.6 + vec2(uT * .25, uT * .1), uT * .35)) * .6 + vn(vec3(p * 4.2 - vec2(uT * .2, uT * .3), uT * .5)) * .3; }
        void main(){
          vec2 p = vP.xz; float e = .04, a = hgt(p);
          vec2 g = vec2(hgt(p + vec2(e, 0.)) - a, hgt(p + vec2(0., e)) - a) / e * .09 * uRip;
          vec3 N = normalize(vec3(-g.x, 1., -g.y)), V = normalize(cameraPosition - vP);
          float F = uBase + (1. - uBase) * pow(1. - max(dot(N, V), 0.), 4.);
          vec2 uv = vR.xy / vR.w + N.xz * vec2(.036, .055);
          vec3 refl = mix(uSky, texture2D(tRef, clamp(uv, .002, .998)).rgb, uMix);
          ${puddle ? 'float al = smoothstep(uCut, uCut + .035, fbm(vec3(p * .55 + 3.7, 1.))) * uMix * .92; if (al < .01) discard; gl_FragColor = vec4(mix(uDeep, refl, max(F, .55)), al);' : 'gl_FragColor = vec4(mix(uDeep, refl, F), 1.);'} }` });
    const m = new T.Mesh(geo, mat); m.position.z = level; m.name = 'fx-water'; SET.add(m); waters.push(m);
    return m;
  }
  // water({ outline: [[x, y], ...] }) a pond or lake; or { area: [x0, y0, x1, y1] } a canal, a pool.
  // ripple 0 = a mirror, 1 = a light breeze; mirror 0-1 = how much it reflects when seen from above.
  function water({ outline = null, area = null, ...look }) {
    let g;
    if (outline) { const s = new T.Shape(); outline.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y))); g = new T.ShapeGeometry(s); }
    else { const [x0, y0, x1, y1] = area; g = new T.PlaneGeometry(x1 - x0, y1 - y0).translate((x0 + x1) / 2, (y0 + y1) / 2, 0); }
    return surface(g, look);
  }
  // puddles({ area }): wet patches on a flat street after rain. cover 0-1 = how much of the area is wet.
  const puddles = ({ area, deep = '#4A4E57', ripple = .35, cover = .45 }) => water({ area, deep, ripple, cover, puddle: true });

  const fr = new T.Frustum(), pm = new T.Matrix4(), v = new T.Vector3(), tv = new T.Vector3(), rot = new T.Matrix4(), look = new T.Vector3(), plane = new T.Plane(), cp = new T.Vector4(), qv = new T.Vector4(), nrm = new T.Vector3(0, 1, 0);
  function reflect() {
    if (!waters.length || !on.water) return;
    camera.updateMatrixWorld(true); scene.updateMatrixWorld();
    fr.setFromProjectionMatrix(pm.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    if (camera.position.y <= level || !waters.some((m) => m.visible && fr.intersectsObject(m))) return;
    const pos = tv.set(0, level, 0), cam = camera.position;
    rot.extractRotation(camera.matrixWorld);
    v.subVectors(pos, cam).reflect(nrm).negate().add(pos); vcam.position.copy(v);
    look.set(0, 0, -1).applyMatrix4(rot).add(cam);
    const target = new T.Vector3().subVectors(pos, look).reflect(nrm).negate().add(pos);
    vcam.up.set(0, 1, 0).applyMatrix4(rot).reflect(nrm); vcam.lookAt(target);
    vcam.near = camera.near; vcam.far = camera.far; vcam.updateMatrixWorld(); vcam.projectionMatrix.copy(camera.projectionMatrix);
    texM.value.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(vcam.projectionMatrix).multiply(vcam.matrixWorldInverse);
    plane.setFromNormalAndCoplanarPoint(nrm, pos).applyMatrix4(vcam.matrixWorldInverse); cp.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant);
    const P = vcam.projectionMatrix.elements;                                    // oblique near plane: nothing below the water
    qv.set((Math.sign(cp.x) + P[8]) / P[0], (Math.sign(cp.y) + P[9]) / P[5], -1, (1 + P[10]) / P[14]);
    cp.multiplyScalar(2 / cp.dot(qv)); P[2] = cp.x; P[6] = cp.y; P[10] = cp.z + 1; P[14] = cp.w;
    const seen = waters.map((m) => m.visible), old = renderer.getRenderTarget();
    waters.forEach((m) => { m.visible = false; });
    renderer.setRenderTarget(RT); renderer.clear(); renderer.render(scene, vcam); renderer.setRenderTarget(old);
    waters.forEach((m, i) => { m.visible = seen[i]; });
  }

  // ================================================================ grade: a colour mood per scene (after tone mapping)
  // Off unless FX.grade() is called. temp -1 cold .. 1 warm, sh / hi = tint of shadows / highlights, sat, con, vig = dark corners.
  const MOODS = {
    neutral: { temp: 0, sh: [0, 0, 0], hi: [0, 0, 0], sat: 1, con: 1, vig: 0 },
    cheerful: { temp: .3, sh: [.02, .005, .03], hi: [.04, .03, -.01], sat: 1.05, con: 1.03, vig: .12 },
    golden: { temp: .75, sh: [.045, 0, .045], hi: [.085, .05, -.045], sat: 1.07, con: 1.03, vig: .22 },
    tense: { temp: -.65, sh: [-.03, .02, .06], hi: [-.03, .01, .035], sat: .68, con: 1.1, vig: .42 },
    flushed: { temp: .75, sh: [.06, -.01, 0], hi: [.07, .015, -.04], sat: 1.05, con: 1.05, vig: .36 },
    ...(o.moods || {}),
  };
  let gp = null, moodAt = null;
  function grade(mood) {                                   // a mood name, or (frame) => name | { temp, sh, hi, sat, con, vig }
    moodAt = typeof mood === 'function' ? mood : () => mood;
    if (gp) return;
    gp = new ShaderPass({
      uniforms: { tDiffuse: { value: null }, amt: { value: 1 }, temp: { value: 0 }, sh: { value: new T.Vector3() }, hi: { value: new T.Vector3() }, sat: { value: 1 }, con: { value: 1 }, vig: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform sampler2D tDiffuse; uniform float amt, temp, sat, con, vig; uniform vec3 sh, hi; varying vec2 vUv;
      void main(){ vec4 t = texture2D(tDiffuse, vUv); float blue = smoothstep(.04, .3, t.b - t.r), k = temp > 0. ? 1. - .85 * blue : 1.;   // a warm grade leaves the blue sky blue
        vec3 c = t.rgb * (vec3(1.) + vec3(.11, .012, -.15) * temp * k);
        float l = dot(c, vec3(.2126, .7152, .0722)); c += sh * (1. - l) * (1. - l) + hi * l * l * k;
        c = mix(vec3(dot(c, vec3(.2126, .7152, .0722))), c, sat); c = (c - .5) * con + .5;
        vec2 d = (vUv - .5) * vec2(.85, 1.); c *= 1. - vig * smoothstep(.28, .78, length(d));
        gl_FragColor = vec4(mix(t.rgb, clamp(c, 0., 1.), amt), t.a); }` });
    composer.addPass(gp); apply();
  }

  // ================================================================ weather: uneven colour, streaks, splashed dirt, moss
  // targets: a building, a mesh or a list of them. Their materials are copied, so nothing else in the set gets dirty.
  // amount 0.3 = lived in, 0.8 = old, 1 = a ruin; moss 0 = dry. Glass, lamps, signs and avatars are left alone.
  const uW = { value: 1 };
  function weather(targets, { amount = .8, moss = .6 } = {}) {
    const done = new Map(), key = 'weather' + amount + '_' + moss;
    const skip = (m) => !m.isMeshStandardMaterial || m.transparent || m.roughness < .3 || m.metalness > .4 || m.userData.avatar ||
      (m.emissive.getHex() !== 0 && m.emissiveIntensity > .2) || (m.map && m.map.wrapS !== T.RepeatWrapping);
    const copy = (m) => { if (skip(m)) return m; if (done.has(m)) return done.get(m);
      const c = m.clone(); c.userData = { ...m.userData }; done.set(m, c); stats.weathered = (stats.weathered || 0) + 1;
      c.onBeforeCompile = (s) => { s.uniforms.uW = uW;
        s.vertexShader = 'varying vec3 vWP, vWN;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vWP = (modelMatrix * vec4(transformed, 1.)).xyz; vWN = normalize(mat3(modelMatrix) * objectNormal);');
        s.fragmentShader = 'uniform float uW; varying vec3 vWP, vWN;\n' + NOISE + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
        { float W = uW * ${amount.toFixed(2)}, up = clamp(vWN.y, 0., 1.), side = 1. - abs(vWN.y);
          float n1 = fbm(vWP * .9), n2 = fbm(vWP * 4.1 + 9.); vec3 c = diffuseColor.rgb;
          c *= mix(1., .62 + .76 * n1, .85 * W);
          float st = smoothstep(.5, .7, fbm(vec3(vWP.x * 5.5, vWP.y * .4, vWP.z * 5.5))) * side;
          c = mix(c, c * vec3(.46, .42, .36), st * .6 * W);
          float base = smoothstep(1.05, 0., vWP.y + (n2 - .5) * 1.1) * side;
          c = mix(c, vec3(.20, .16, .10), base * .55 * W);
          float m = smoothstep(.5, .64, n2 * .55 + n1 * .45 + up * .06 + base * .14);
          c = mix(c, vec3(.13, .23, .05) * (.6 + 1.1 * n2), clamp(m * (up * .8 + base * .85 + side * .14), 0., 1.) * W * ${moss.toFixed(2)});
          diffuseColor.rgb = c; }`); };
      c.customProgramCacheKey = () => key; return c; };
    for (const t of [].concat(targets)) t.traverse((m) => { if (m.isMesh && !m.isInstancedMesh) m.material = Array.isArray(m.material) ? m.material.map(copy) : copy(m.material); });
  }

  // ---------------------------------------------------------------- per frame, switches
  function apply() { plants.visible = on.plants; uMix.value = on.water ? 1 : 0; uW.value = on.weather ? 1 : 0; if (gp) gp.uniforms.amt.value = on.grade ? 1 : 0; }
  let last = 1;
  E.afterFrame((f) => {
    last = f; uT.value = f / E.FPS;                        // wind and ripples come from the frame, so every render matches
    if (gp) { const m = moodAt(f), k = { ...MOODS.neutral, ...(typeof m === 'string' ? MOODS[m] : m) }, u = gp.uniforms;
      u.temp.value = k.temp; u.sat.value = k.sat; u.con.value = k.con; u.vig.value = k.vig; u.sh.value.set(...k.sh); u.hi.value.set(...k.hi); }
    reflect();
  });
  const set = (name, v) => { on[name] = v; apply(); if (window.mp) window.mp.setFrame(last); };
  apply();
  return { copies, grass, flowers, forest, water, puddles, grade, weather, set, on, stats, plants, MOODS };
}
