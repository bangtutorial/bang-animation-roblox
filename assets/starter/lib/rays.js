// rays.js: optional shafts of sunlight (volumetric light), added by NT.rays() in lib/nature.js. A thin haze is walked from the lens to every pixel; each step asks the sun's own shadow
// map "is it lit here?", so shafts appear exactly where sunlight falls past a roof or through a crown. Half resolution, blurred.
import * as THREE from 'three';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
const T = THREE;
const VS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';

export class RaysPass extends Pass {
  constructor(E, sun, depth, { amount = 0.5, far = 26, color = '#FFE9C4', crowns = [] } = {}) {
    super();
    this.E = E; this.sun = sun; this.amount = amount; const w = E.W >> 1, h = E.H >> 1, o = { type: T.HalfFloatType, depthBuffer: false };
    this.a = new T.WebGLRenderTarget(w, h, o); this.b = new T.WebGLRenderTarget(w, h, o); this.quad = new FullScreenQuad();
    this.uT = { value: 0 };
    this.march = new T.ShaderMaterial({ depthTest: false, depthWrite: false,
      uniforms: { tD: { value: depth }, tS: { value: null }, uPI: { value: new T.Matrix4() }, uCW: { value: new T.Matrix4() }, uSM: { value: new T.Matrix4() }, uL: { value: new T.Vector3() }, uC: { value: new T.Vector3() }, uFar: { value: far }, uT: this.uT, uCr: { value: Array.from({ length: 3 }, (_, i) => (crowns[i] ? new T.Vector4(...crowns[i]) : new T.Vector4(0, -99, 0, .001))) } },
      vertexShader: VS, fragmentShader: `precision highp sampler2DShadow; uniform sampler2D tD; uniform sampler2DShadow tS; uniform mat4 uPI, uCW, uSM; uniform vec3 uL, uC; uniform float uFar, uT; uniform vec4 uCr[3]; varying vec2 vUv;
        float h(vec3 p){ p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
        float n(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(mix(h(i), h(i + vec3(1,0,0)), f.x), mix(h(i + vec3(0,1,0)), h(i + vec3(1,1,0)), f.x), f.y), mix(mix(h(i + vec3(0,0,1)), h(i + vec3(1,0,1)), f.x), mix(h(i + vec3(0,1,1)), h(i + vec3(1,1,1)), f.x), f.y), f.z); }
        void main(){
          float d = texture2D(tD, vUv).x; vec4 v = uPI * vec4(vUv * 2. - 1., d * 2. - 1., 1.); v /= v.w; vec3 o = uCW[3].xyz, p = (uCW * v).xyz, r = p - o; float L = length(r); r /= L; float sky = step(.99999, d); L = min(L, uFar);
          const int N = 44; vec3 A = normalize(cross(uL, vec3(0., 1., 0.))), B = cross(A, uL); float beams = 0.; float ds = L / float(N), j = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))), lit = 0., all = 0.;
          for (int i = 0; i < N; i++) { vec3 q = o + r * (float(i) + j) * ds; vec4 s = uSM * vec4(q, 1.); s.xyz /= s.w;
            float vis = (s.x > .001 && s.x < .999 && s.y > .001 && s.y < .999 && s.z < 1.) ? texture(tS, vec3(s.xy, s.z - .0006)) : .5;
            float den = exp(-max(q.y, 0.) * .16) * (.55 + .9 * n(q * .55 + vec3(uT * .12, 0., uT * .05))); lit += vis * den; all += den;
            for (int k = 0; k < 3; k++) { vec3 w = q - uCr[k].xyz; float al = -dot(w, uL); vec2 pp = vec2(dot(w, A), dot(w, B)); float rr = length(pp) / uCr[k].w;             // under a crown: sun falls through the gaps between the blossoms
              if (rr < 1. && al > -.4) { float g2 = n(vec3(pp * 1.25 + 7., uT * .05)) * .8 + n(vec3(pp * 3.1, 3. + uT * .08)) * .2; beams += smoothstep(1., 5., (float(i) + j) * ds) * smoothstep(.7, .79, g2) * (1. - smoothstep(.75, 1., rr)) * smoothstep(-.4, 1.2, al) * (1. - vis * .6) * (.6 + .8 * n(q * 1.2 + vec3(uT * .2, 0., 0.))); } } }
          float c = dot(r, uL), g = .62, ph = .3 + (1. - g * g) / pow(1. + g * g - 2. * g * c, 1.5) * .5;                                      // brighter when looking towards the sun
          float share = lit / max(all, 1e-4), shaft = smoothstep(.04, .8, share);                                                                // evenly lit air stays clear, broken light shows
          float edge = shaft * (1. - .93 * smoothstep(.45, .97, share));
          float a = (min(ph, 1.6) * lit * .009 * edge + min(ph, .95) * beams * .14) * ds; a = a / (1. + 5. * a);                     // never brighter than a soft glow
          gl_FragColor = vec4(uC * a * mix(1., .45, sky), min(L, uFar)); }` });
    this.blur = new T.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { t: { value: null }, d: { value: new T.Vector2() } }, vertexShader: VS,
      fragmentShader: `uniform sampler2D t; uniform vec2 d; varying vec2 vUv; void main(){ vec4 c = texture2D(t, vUv); vec3 s = c.rgb; float w = 1.; for (int i = -5; i <= 5; i++) { if (i == 0) continue; vec4 k = texture2D(t, vUv + d * float(i)); float g = exp(-float(i * i) * .07) * exp(-abs(k.a - c.a) * 1.6); s += k.rgb * g; w += g; } gl_FragColor = vec4(s / w, c.a); }` });
    this.mixm = new T.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { t: { value: null }, r: { value: null }, k: { value: 1 } }, vertexShader: VS,
      fragmentShader: 'uniform sampler2D t, r; uniform float k; varying vec2 vUv; void main(){ vec4 c = texture2D(t, vUv); vec3 s = texture2D(r, vUv).rgb * k; gl_FragColor = vec4(c.rgb * (1. - .35 * clamp(s.g, 0., .8)) + s, c.a); }' });
    this.tint = new T.Color(color);
  }
  render(renderer, write, read) {
    const { camera } = this.E, s = this.sun.shadow, u = this.march.uniforms, q = this.quad, auto = renderer.autoClear; renderer.autoClear = false;
    const go = (m, rt) => { q.material = m; renderer.setRenderTarget(rt); q.render(renderer); };
    if (s.map && s.map.depthTexture) {
      u.tS.value = s.map.depthTexture; u.uSM.value.copy(s.matrix); u.uPI.value.copy(camera.projectionMatrixInverse); u.uCW.value.copy(camera.matrixWorld);
      u.uL.value.copy(this.sun.position).sub(this.sun.target.position).normalize(); u.uC.value.set(this.tint.r, this.tint.g, this.tint.b).multiplyScalar(this.sun.intensity);
      go(this.march, this.a); for (const k of [1, 2]) { this.blur.uniforms.t.value = this.a.texture; this.blur.uniforms.d.value.set(k / this.a.width, 0); go(this.blur, this.b); this.blur.uniforms.t.value = this.b.texture; this.blur.uniforms.d.value.set(0, k / this.a.height); go(this.blur, this.a); }
    }
    this.mixm.uniforms.t.value = read.texture; this.mixm.uniforms.r.value = this.a.texture; this.mixm.uniforms.k.value = s.map ? this.amount : 0; go(this.mixm, this.renderToScreen ? null : write);
    renderer.autoClear = auto;
  }
}
