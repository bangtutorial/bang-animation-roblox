// pbr.js: optional full material sets (colour, relief, roughness, crevice shade), computed on the GPU, seamless, no photos.
// Nothing changes until a scene applies one.
//   const P = createPBR(E);
//   P.apply(box('street', ...), 'asphalt', { gain: 0.8 });          // one set piece
//   P.apply(house, 'plaster');                                      // a building: its plain walls and trims keep their own colours
//   P.material('rock', { tint: '#C9C2B4' })                         // the bare material, for your own geometry (uv1 in metres)
// Surfaces: plaster, asphalt, paver (herringbone bricks), concrete, tile, bark, rock, foliage, soil, lawn, wood.
// tint = colour, gain = brightness, bump = depth of the relief (0.5 soft .. 1.5 rough).
import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
const T = THREE;

const LIB = `
precision highp float; varying vec2 vUv;
float h1(vec2 p){ p = fract(p * vec2(.1031, .1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x * 7.13 + p.y); }
vec2 h2(vec2 p){ return vec2(h1(p + 3.7), h1(p.yx + 17.3)); }
float pn(vec2 p, vec2 per){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);                       // value noise that repeats every per cells
  return mix(mix(h1(mod(i, per)), h1(mod(i + vec2(1, 0), per)), f.x), mix(h1(mod(i + vec2(0, 1), per)), h1(mod(i + 1., per)), f.x), f.y); }
float pf(vec2 uv, vec2 n){ return .5 * pn(uv * n, n) + .25 * pn(uv * n * 2. , n * 2.) + .125 * pn(uv * n * 4., n * 4.) + .0625 * pn(uv * n * 8., n * 8.) + .03; }
vec3 vor(vec2 uv, vec2 n){ vec2 p = uv * n, i = floor(p), f = fract(p); float a = 9., b = 9., id = 0.;                       // nearest, edge distance, cell id
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 g = vec2(x, y), c = mod(i + g, n), o = g + h2(c) * .9 - f; float d = dot(o, o); if (d < a) { b = a; a = d; id = h1(c + 5.); } else if (d < b) b = d; }
  return vec3(sqrt(a), sqrt(b) - sqrt(a), id); }
`;
// each surface: void surf(vec2 uv, out float h, out vec3 c, out float r)   h = height 0..1, c = linear colour, r = roughness
const SURF = {
  plaster: { size: 2.4, bump: 0.55, code: `h = .55 * pf(uv, vec2(7.)) + .35 * pf(uv + .3, vec2(34.)) + .1 * pn(uv * 240., vec2(240.));
    vec3 v = vor(uv + .02 * vec2(pn(uv * 12., vec2(12.)), pn(uv * 12. + 4., vec2(12.))), vec2(3.)); float crack = smoothstep(.012, .0, v.y) * smoothstep(.52, .7, pf(uv + .6, vec2(3.)));
    h -= crack * .5; c = vec3(.86 + .22 * (pf(uv + .1, vec2(5.)) - .5) + .1 * (h - .5)) * (1. - .45 * crack); r = .82 + .14 * pn(uv * 60., vec2(60.));` },
  asphalt: { size: 1.7, bump: 1.5, code: `vec3 v = vor(uv, vec2(120.)), w = vor(uv + .37, vec2(46.)); float st = smoothstep(.62, .1, v.x), big = smoothstep(.5, .12, w.x) * step(.55, w.z); float patchy = pf(uv, vec2(4.));
    h = .25 + .4 * st * (.5 + .5 * v.z) + .35 * big; c = mix(vec3(.10, .105, .115), mix(vec3(.20, .205, .22), vec3(.33, .325, .32), v.z), st * .7); c = mix(c, vec3(.36, .355, .35) * (.7 + .5 * w.z), big * .6); c *= .72 + .6 * patchy;
    r = .92 - .22 * smoothstep(.45, .7, patchy) - .12 * big;` },
  paver: { size: 1.6, bump: 2.2, code: `vec2 p = uv * 16., i = floor(p), f = fract(p); float k = mod(i.x - i.y, 4.); vec2 q, id;                              // herringbone, bricks 20 x 10 cm
    if (k < 1.5) { q = vec2(f.x + k, f.y) / vec2(2., 1.); id = i - vec2(k, 0.); } else { float up = k < 2.5 ? 1. : 0.; q = vec2(f.x, f.y + up) / vec2(1., 2.); id = i - vec2(0., up); }
    vec2 s = k < 1.5 ? vec2(2., 1.) : vec2(1., 2.), e = min(q, 1. - q) * s; float m = min(e.x, e.y), rnd = h1(mod(id, 16.) + 2.), rn2 = h1(mod(id, 16.) + 9.);
    float body = smoothstep(.035, .13, m), g = pf(uv, vec2(46.)), chip = smoothstep(.62, .72, pf(uv + .2, vec2(22.))) * smoothstep(.3, .05, m);
    h = body * (.62 + .16 * rnd + .12 * g) - .25 * chip * body + .06 * pn(uv * 200., vec2(200.)); c = mix(vec3(.27, .24, .2) * (.7 + .5 * g), vec3(.78) * (.66 + .5 * rnd) * (.78 + .44 * g) * mix(vec3(1.), vec3(1.05, .95, .88), rn2), body); c *= 1. - .25 * chip;
    r = mix(.97, .74 + .18 * g, body);` },
  concrete: { size: 2., bump: 0.8, code: `vec3 v = vor(uv, vec2(40.)); float pore = smoothstep(.16, .06, v.x) * step(.72, v.z), g = pf(uv, vec2(6.)); h = .6 + .25 * pf(uv, vec2(26.)) - .45 * pore; c = vec3(.74, .73, .7) * (.72 + .55 * g) * (1. - .4 * pore); r = .86;` },
  tile: { size: 0.6, bump: 0.7, code: `float g = pf(uv, vec2(9.)), fine = pn(uv * 130., vec2(130.)); h = .5 * g + .3 * fine; float soot = smoothstep(.5, .72, pf(uv + .4, vec2(4.))); c = vec3(.86) * (.7 + .55 * g) * (.92 + .16 * fine) * mix(vec3(1.), vec3(.5, .47, .44), soot * .55); r = .72 + .2 * soot;` },
  bark: { size: 0.8, bump: 2.4, code: `vec2 w = uv + vec2(.03 * (pn(uv * vec2(4., 6.), vec2(4., 6.)) - .5), 0.); float a = 1. - abs(2. * pn(w * vec2(13., 3.), vec2(13., 3.)) - 1.), b = 1. - abs(2. * pn(w * vec2(31., 7.) , vec2(31., 7.)) - 1.); vec3 v = vor(w, vec2(16., 5.));
    float cr = max(pow(a, 6.), .7 * pow(b, 7.)); float pl = smoothstep(.0, .22, v.y); h = .72 * (1. - cr) * (.55 + .45 * pl) + .2 * pf(uv, vec2(30., 9.));
    c = mix(vec3(.05, .032, .022), mix(vec3(.23, .15, .10), vec3(.42, .33, .25), v.z), smoothstep(.1, .75, h)); c *= .75 + .5 * pf(uv + .2, vec2(5.)); c = mix(c, vec3(.36, .37, .28), .35 * smoothstep(.55, .75, pf(uv + .7, vec2(7.))) * pl); r = .94 - .14 * h;` },
  rock: { size: 1.1, bump: 1.7, code: `float g = pf(uv, vec2(5.)), m = pf(uv + .3, vec2(18.)); vec3 v = vor(uv + .03 * g, vec2(6.)); float ck = smoothstep(.045, .0, v.y) * smoothstep(.4, .6, g); h = .45 * g + .4 * m - .4 * ck + .08 * pn(uv * 150., vec2(150.));
    c = mix(vec3(.30, .275, .245), vec3(.56, .53, .48), smoothstep(.3, .75, g * .6 + m * .4)) * (.85 + .3 * v.z) * (1. - .6 * ck); r = .84 + .1 * m;` },
  foliage: { size: 1.4, bump: 2.6, code: `vec3 v = vor(uv, vec2(26.)), w = vor(uv + .31, vec2(17.)); float a = smoothstep(.62, .05, v.x), b = smoothstep(.6, .05, w.x); h = .5 * max(a * (.6 + .4 * v.z), b * (.5 + .5 * w.z)) + .4 * pf(uv, vec2(5.)); c = vec3(.5, .56, .42) * mix(.28, 1.25, smoothstep(.12, .75, h)) * (.8 + .4 * v.z); r = .8;` },
  soil: { size: 1.3, bump: 1.6, code: `vec3 v = vor(uv, vec2(30.)); float g = pf(uv, vec2(7.)); h = .5 * g + .4 * smoothstep(.5, .1, v.x) * v.z; c = mix(vec3(.10, .068, .043), vec3(.23, .16, .105), g + .2 * v.z); r = .97;` },
  lawn: { size: 1.5, bump: 1.6, code: `float a = pn(uv * vec2(150., 46.), vec2(150., 46.)), b = pn(uv.yx * vec2(130., 40.) + 3., vec2(130., 40.)), g = pf(uv, vec2(5.)); h = .5 * max(a, b) + .3 * g; c = mix(vec3(.12, .22, .05), vec3(.36, .52, .14), .55 * max(a, b) + .45 * g) ; c = mix(c, vec3(.35, .29, .15), .3 * smoothstep(.6, .8, pf(uv + .5, vec2(4.)))); r = .95;` },
  wood: { size: 1.2, bump: 0.9, code: `float n = 7., y = uv.y * n, row = floor(y), fy = fract(y), sh = h1(vec2(row, 4.)), x = fract(uv.x + sh), k = h1(vec2(row, 9.)); float seam = min(smoothstep(.0, .035, min(fy, 1. - fy)), smoothstep(.0, .004, min(x, 1. - x)));
    vec2 gq = vec2(uv.x * 5. , uv.y * n * 14.); float ring = pn(gq + vec2(row * 3., 0.), vec2(5., n * 14.)), fib = pn(uv * vec2(22., 300.), vec2(22., 300.)), g = .6 * ring + .4 * fib; h = seam * (.6 + .25 * g + .1 * k);
    c = mix(vec3(.40, .215, .09), vec3(.74, .47, .23), g * .75 + .35 * (k - .3)) * (.86 + .2 * k); c *= mix(.25, 1., seam); r = mix(.9, .46 + .2 * fib, seam);` },
};

const made = new WeakMap();
export function createPBR(E, { res = 1024 } = {}) {
  if (made.has(E.renderer)) return made.get(E.renderer);                      // one set of textures per film
  const { renderer } = E, quad = new FullScreenQuad(), sets = {}, mats = {};
  const rt = (type) => { const t = new T.WebGLRenderTarget(res, res, { type, depthBuffer: false, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter, wrapS: T.RepeatWrapping, wrapT: T.RepeatWrapping, anisotropy: 8 }); return t; };
  function bake(name) {
    if (sets[name]) return sets[name];
    const { size, bump, code } = SURF[name], old = renderer.getRenderTarget();
    const pass = (out, type) => { const t = rt(type), m = new T.ShaderMaterial({ depthTest: false, depthWrite: false, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
      fragmentShader: LIB + `void surf(vec2 uv, out float h, out vec3 c, out float r){ ${code} }\nvoid main(){ float h, r; vec3 c; vec2 uv = vUv; ${out} }` }); quad.material = m; renderer.setRenderTarget(t); quad.render(renderer); m.dispose();
      const x = t.texture; x.repeat.set(1 / size, 1 / size); x.channel = 1; return x; };
    const map = pass('surf(uv, h, c, r); gl_FragColor = vec4(c, 1.);', T.HalfFloatType);
    const px = (1 / res).toFixed(8), k = (bump * res / 512).toFixed(3);
    const normal = pass(`float hx, hy; vec3 q; surf(uv, h, c, r); surf(fract(uv + vec2(${px}, 0.)), hx, q, r); surf(fract(uv + vec2(0., ${px})), hy, q, r); vec2 d = vec2(hx - h, hy - h) * ${k} * 4.; gl_FragColor = vec4(normalize(vec3(-d, 1.)) * .5 + .5, 1.);`, T.UnsignedByteType);
    const orm = pass('surf(uv, h, c, r); gl_FragColor = vec4(mix(.35, 1., smoothstep(.0, .5, h)), r, 0., 1.);', T.UnsignedByteType);     // crevices keep less sky light
    renderer.setRenderTarget(old); return (sets[name] = { map, normal, orm, size });
  }
  function material(name, { tint = '#FFFFFF', bump = 1, rough = 1, side = T.FrontSide, vertexColors = false, gain = 1 } = {}) {
    const key = [name, tint, bump, rough, side, vertexColors, gain].join(); if (mats[key]) return mats[key];
    const s = bake(name), m = new T.MeshStandardMaterial({ color: new T.Color(tint).multiplyScalar(gain), map: s.map, normalMap: s.normal, roughnessMap: s.orm, aoMap: s.orm, roughness: rough, metalness: 0, side, vertexColors });
    m.normalScale.set(bump, bump); m.userData.pbr = name; return (mats[key] = m);
  }
  // target: a mesh, a building or group, or a list of them. In a group only plain, solid, unlit parts change.
  function apply(target, name, { tint = null, ...look } = {}) {
    for (const t of [].concat(target)) {
      if (t.isMesh) { metres(t, E.SET); t.material = material(name, { tint: tint ?? '#FFFFFF', ...look }); continue; }
      const list = []; t.traverse((m) => { const a = m.material; if (m.isMesh && !m.isInstancedMesh && a?.isMeshStandardMaterial && !a.map && !a.transparent && a.roughness > 0.55 && a.metalness < 0.4 && !a.userData.avatar && !(a.emissive.getHex() && a.emissiveIntensity > 0.2)) list.push(m); });
      for (const m of list) { metres(m, E.SET); m.material = material(name, { tint: tint ?? '#' + m.material.color.getHexString(), gain: name === 'plaster' ? 1.12 : 1.25, bump: m.material.roughness > 0.9 ? 1 : 0.6, ...look }); }
    }
    return target;
  }
  const api = { bake, material, apply, sets, surfaces: Object.keys(SURF) }; made.set(E.renderer, api); return api;
}

const _m = new T.Matrix4(), _n = new T.Matrix3(), _v = new T.Vector3(), _w = new T.Vector3();
export function metres(mesh, SET) {                                           // uv1 in metres, from the side each face points to
  if (mesh.geometry.userData.metres && mesh.geometry.userData.metres !== mesh.uuid) mesh.geometry = mesh.geometry.clone();
  const g = mesh.geometry, P = g.attributes.position, N = g.attributes.normal, uv = new Float32Array(P.count * 2); if (!N) return;
  SET.updateWorldMatrix(true, false); mesh.updateWorldMatrix(true, false); _m.copy(SET.matrixWorld).invert().multiply(mesh.matrixWorld); _n.getNormalMatrix(_m);
  for (let i = 0; i < P.count; i++) { _v.fromBufferAttribute(P, i).applyMatrix4(_m); _w.fromBufferAttribute(N, i).applyMatrix3(_n); const x = Math.abs(_w.x), y = Math.abs(_w.y), z = Math.abs(_w.z);
    if (z >= x && z >= y) { uv[i * 2] = _v.x; uv[i * 2 + 1] = _v.y; } else if (y >= x) { uv[i * 2] = _w.y > 0 ? -_v.x : _v.x; uv[i * 2 + 1] = _v.z; } else { uv[i * 2] = _w.x > 0 ? _v.y : -_v.y; uv[i * 2 + 1] = _v.z; } }
  g.setAttribute('uv1', new T.BufferAttribute(uv, 2)); g.userData.metres = mesh.uuid;
}
