// park.js: the optional effects of lib/effects.js in one small park: a pond that mirrors the set, grass and flowers, a
// forest on the hills, one old house with stains and moss next to a clean one, puddles, and a colour mood per shot.
// A demo of the calls, not a look to copy: a film uses only the effects its story asks for.
// Open /three/?scene=park.js&f=1 (or the player with ?scene=park.js). ?fx=none shows the same set without them.
import { createEngine } from './lib/engine.js';
import { createKit, boxGeo } from './lib/kit.js';
import { createAvatarKit } from './lib/avatar.js';
import { createCrowd } from './lib/crowd.js';
import { createBuildings } from './lib/buildings.js';
import { createSky } from './lib/sky.js';
import { createCinematic } from './lib/cinematic.js';
import { createEffects, blob } from './lib/effects.js';
import { cameraCuts } from './lib/anim.js';
import * as CT from './lib/codetex.js';

const E = createEngine({ sky: '#9FD3FF' }), T = E.THREE;
const { mat, box } = createKit(E), B = createBuildings(E), AV = createAvatarKit(E);
const SUN = [-0.62, -0.74, 0.98];                                            // one direction for the light and the sun in the sky
E.lights.hemi('#DCEBFA', '#E6E8D2', 0.85);
E.lights.sun({ target: [0, 2, 1], from: SUN, intensity: 2.6, color: [1.0, 0.96, 0.88], size: 18 });
const sky = createSky(E, { time: 'day', clouds: 22, seed: 8, sun: { dir: SUN } });

// ------------------------------------------------------------ the set
box('lawn', [150, 70, 0.2], [0, 24, -0.1], mat('lawn', { color: '#7DBA5A', rough: 0.95 }), 0, false);
box('path', [40, 1.9, 0.02], [0, 3.6, 0.01], mat('path', { map: CT.tiles({ base: '#D9CDB8', grout: '#C4B79F', n: 4 }), tile: 0.6, rough: 0.95 }), 0, false);
const old = B.house({ at: [-3.3, 6.9, 0], w: 4.4, d: 3.2, floors: 1, base: 0.15, walls: 'stucco', wall: '#EADFC8', roof: 'gable', roofLook: 'tiles', roofColor: '#B5542E', door: { color: '#7A4E2B' }, windows: { x: [-1.4, 1.4] } });
B.house({ at: [2.9, 6.9, 0], w: 4.2, d: 3.0, floors: 1, base: 0.12, walls: 'plain', wall: '#9CC3D9', roof: 'flat', shopfront: { color: '#2F3440' }, awning: { colors: ['#2F8F6B', '#F4F1EA'] }, sign: { text: 'BOAT RENTAL', bg: '#2F6FB0', ink: '#FFFFFF' }, signW: 2.6, signH: 0.6 });
B.bench({ at: [-0.2, 5.0, 0] }); B.lamp({ at: [6.2, 4.9, 0] }); B.tree({ at: [-7.4, 5.6, 0], h: 3.8 }); B.tree({ at: [7.9, 6.4, 0], h: 3.4, seed: 5 });
for (const [x, y, r] of [[-26, 58, 26], [12, 68, 34], [44, 60, 27]]) {
  const h = new T.Mesh(new T.SphereGeometry(r, 48, 24), new T.MeshStandardMaterial({ color: '#86BA70', roughness: 0.95 })); h.position.set(x, y, -2); h.scale.z = 0.32; E.SET.add(h);
}
const pond = blob([0, -1.3], [4.3, 2.3], 7), r = CT.rng(8), stone = ['#B9B2A6', '#A39C91', '#CBC4B6'];
pond.ring(1.06, 44).forEach(([x, y], i) => { const w = 0.32 + 0.28 * r(), h = 0.12 + 0.12 * r(), m = new T.Mesh(boxGeo(w, w * 0.75, h, 0.05), mat('stone' + (i % 3), { color: stone[i % 3], rough: 0.9 }));
  m.position.set(x, y, h * 0.4); m.rotation.z = r() * 3; m.castShadow = m.receiveShadow = true; E.SET.add(m); });
const people = createCrowd(E, AV, { count: 9, area: [-4.6, 2.9, 5.0, 4.4], seed: 12, minGap: 0.9, faceToward: [0, -2] });
people.react(40, 'cheer');

// ------------------------------------------------------------ the optional effects
const FX = createEffects(E, { sky });
const taken = (x, y) => pond.inside(x, y, 1.03) || (y > 2.55 && y < 4.65) || (y > 5.1 && y < 8.7 && x > -5.7 && x < 5.2);
FX.water({ outline: pond.ring(1.03) });                                        // the pond mirrors people, houses and sky
FX.puddles({ area: [-20, 2.7, 20, 4.5], cover: 0.35 });                       // wet patches on the path
FX.grass({ areas: [[-12, -8, 12, 2.6]], skip: taken, density: 230 });
FX.grass({ areas: [[-14, 4.6, 14, 12]], skip: taken, density: 120 });
FX.flowers({ areas: [[-9, -7, 9, 2.4]], skip: taken, count: 420, colors: ['#FFFFFF', '#FFC83D', '#FF6FA3', '#B07CFF'] });
FX.forest({ areas: [[-55, 14, 55, 40]], hills: [[-26, 58, 26, 0.32], [12, 68, 34, 0.32], [44, 60, 27, 0.32]], count: 1500 });
FX.weather(old, { amount: 0.85, moss: 0.7 });                                  // only the left house is old
FX.grade((f) => (f <= 120 ? 'golden' : f <= 180 ? 'cheerful' : 'tense'));

// ------------------------------------------------------------ three shots
const cam = cameraCuts(E, [
  { from: 1, keys: [[1, [-4.6, -8.2, 1.5, 0.2, 3.0, 1.35]], [120, [2.8, -6.9, 1.15, 0.0, 3.4, 1.5]]] },
  { from: 121, keys: [[121, [-6.3, 1.2, 1.5, -3.9, 5.6, 1.6]], [180, [0.6, 0.9, 1.6, 0.4, 5.6, 1.7]]] },
  { from: 181, keys: [[181, [-5, -13, 8.5, 0, 9, 1.5]], [240, [4, -11, 10.5, 0, 14, 1.5]]] },
]);
createCinematic(E, { sky });
E.start({ first: 1, last: 240, label: 'park: optional effects', setFrame: (f) => { people.apply(f); cam(f); } });
