// grove.js: the optional nature of lib/nature.js in one small village green: an old tree on a stone mound with roots and moss,
// two smaller species, climbers, curved roof tiles, computed surfaces, a mixed forest on the hills and shafts of sun.
// A demo of the calls, not a look to copy: species, colours and amounts come from the story.
// Open /three/?scene=grove.js&f=1 (or the player with ?scene=grove.js). ?nature=none = the same set without it.
// ?falling=1 adds falling leaves, which are never on by themselves.
import { createEngine } from './lib/engine.js';
import { createKit } from './lib/kit.js';
import { createAvatarKit } from './lib/avatar.js';
import { createCrowd } from './lib/crowd.js';
import { createBuildings } from './lib/buildings.js';
import { createSky } from './lib/sky.js';
import { createCinematic } from './lib/cinematic.js';
import { createEffects } from './lib/effects.js';
import { createNature } from './lib/nature.js';
import { cameraCuts } from './lib/anim.js';

const Q = new URLSearchParams(location.search), PLAIN = Q.get('nature') === 'none';
const E = createEngine({ sky: '#9FD3FF' }), T = E.THREE;
const { mat, box } = createKit(E), B = createBuildings(E), AV = createAvatarKit(E);
const SUN = [-0.86, -0.42, 0.72];                                            // low from the left: relief, long shadows, shafts across the picture
E.lights.hemi('#DCEBFA', '#E6E8D2', 0.85);
const sun = E.lights.sun({ target: [0, 3, 1], from: SUN, intensity: 2.6, color: [1.0, 0.96, 0.88], size: 20 });
E.lights.area([0, -10, 6], [0, 5, 1], 1.0, 24, 12, [1.0, 0.98, 0.95]);
const sky = createSky(E, { time: 'day', clouds: 22, seed: 14, sun: { dir: SUN } });

// ------------------------------------------------------------ the set
const lawn = box('lawn', [150, 76, 0.2], [0, 21, -0.1], mat('lawn', { color: '#7DBA5A', rough: 0.95 }), 0, false);
const path = box('path', [44, 2.4, 0.04], [0, 1.4, 0.02], mat('path', { color: '#CFC6B6', rough: 0.95 }), 0, false);
const cottage = B.house({ at: [-5.4, 7.4, 0], w: 4.6, d: 3.4, floors: 1, base: 0.2, walls: 'stucco', wall: '#EFE3C8', roof: 'gable', roofLook: PLAIN ? 'tiles' : 'pantiles', roofColor: '#A65A3A', pitch: 0.7, door: { color: '#3D6B72' }, windows: { x: [-1.5, 1.5] }, chimney: true });
const barn = B.house({ at: [6.2, 7.8, 0], w: 4.4, d: 3.4, floors: 1, base: 0.2, walls: 'stucco', wall: '#C9D6D2', roof: 'gable', ridge: 'y', roofLook: PLAIN ? 'tiles' : 'pantiles', roofColor: '#8C4F3C', pitch: 0.8, door: { color: '#7A4E2B' }, windows: { x: [-1.4, 1.4] } });
B.bench({ at: [2.6, 2.9, 0] }); B.lamp({ at: [-2.9, 2.9, 0] });
const HILLS = [[-28, 60, 27, 0.33], [14, 70, 34, 0.31], [47, 62, 27, 0.33]];
for (const [x, y, r, f] of HILLS) { const h = new T.Mesh(new T.SphereGeometry(r, 48, 24), new T.MeshStandardMaterial({ color: '#7FAE62', roughness: 0.95 })); h.position.set(x, y, -2); h.scale.z = f; E.SET.add(h); }
const people = createCrowd(E, AV, { count: 7, area: [-4.4, 0.6, 4.8, 2.3], seed: 27, minGap: 0.95, faceToward: [0, -4] });
people.react(36, 'look', { at: [0.4, 6] });

// ------------------------------------------------------------ the optional nature
const gust = (f) => (f > 190 ? 0.5 : 0);
const NT = createNature(E, { sun, wind: gust }), FX = createEffects(E, { sky });
if (!PLAIN) {
  NT.surfaces.apply(path, 'paver', { tint: '#CDB79C' }); NT.surfaces.apply(lawn, 'lawn', { gain: 1.15 }); NT.surfaces.apply([cottage, barn], 'plaster');
  const hill = NT.mound({ at: [0.2, 6.2], r: 1.8, h: 0.45, stones: 22, moss: 0.7 });
  const inHouse = (x, y, z) => z < 4.6 && ((x < -2.9 && y > 5.2) || (x > 3.7 && y > 5.6));
  NT.tree({ at: [0.2, 6.2], height: 7.4, spread: 3.5, shape: 'umbrella', leaves: 'blossom', color: '#9C7FE0', gnarl: 0.45, roots: true, moss: 0.6, ground: hill.ground, avoid: inHouse, seed: 4 });
  const maple = NT.species({ height: 4.4, spread: 1.6, shape: 'round', color: '#D9772E', seed: 3 }), birch = NT.species({ height: 5, spread: 1.15, shape: 'oval', color: '#A9BF4A', bark: '#EDE6DA', gnarl: 0.12, seed: 8 });
  maple([-10.2, 5.2, 0]); maple([11.2, 6.0, 0], 1.1, 2); birch([-8.8, 9.6, 0], 1, 1); birch([2.9, 10.6, 0], 1.1, 3); birch([9.6, 9.8, 0], 0.95, 4); birch([-2.2, 11, 0], 1.05, 5);
  NT.climbers({ from: [-3.08, 5.72], to: [-3.08, 9.0], out: [1, 0], z: 0.2, height: 2.2, cover: 0.55 });
  NT.litter({ at: [0.4, 4.4], r: 4.2, count: 1400, color: '#9C7FE0', shape: 'petal', size: 0.05, z: (x, y) => (Math.hypot(x - 0.2, y - 6.2) < 1.85 ? null : y > 0.2 && y < 2.6 ? 0.042 : 0.004) });
  if (Q.has('falling')) NT.falling({ area: [-6, -2, 7, 9], top: 6.5, color: '#9C7FE0', shape: 'petal', size: 0.05, wind: gust });
  NT.rays();
}
const taken = (x, y) => (y > 0.1 && y < 2.7) || Math.hypot(x - 0.2, y - 6.2) < 1.75 || (x < -2.9 && x > -7.9 && y > 5.5 && y < 9.3) || (x > 3.8 && x < 8.6 && y > 5.9 && y < 9.7);
FX.grass({ areas: [[-14, -9, 14, 0.2]], skip: taken, density: 190 }); FX.grass({ areas: [[-16, 2.6, 16, 13]], skip: taken, density: 110 });
FX.flowers({ areas: [[-11, -8, 11, 0]], skip: taken, count: 420, colors: ['#FFFFFF', '#FFC83D', '#F2A3C0'] });
FX.forest({ areas: [[-58, 16, 58, 40]], hills: HILLS, count: 1700, kinds: { broad: 5, tall: 3, pine: 3 }, colors: { broad: ['#5E8F34', '#8DB64A'], tall: ['#3F7A36', '#5C9A44'], pine: ['#2F5F3A', '#477A48'] }, accent: ['#D9A441', '#D9772E'], accents: 0.06 });

// ------------------------------------------------------------ four shots: the green, the roots, up into the crown, the hills
const cam = cameraCuts(E, [
  { from: 1, keys: [[1, [-2.6, -9.4, 2.2, 0.3, 4.6, 2.6]], [70, [1.6, -8.0, 1.7, 0.3, 4.6, 2.7]]] },
  { from: 71, keys: [[71, [2.3, 3.4, 1.0, 0.3, 5.9, 0.5]], [120, [1.1, 3.6, 0.8, 0.0, 6.0, 0.6]]] },
  { from: 121, keys: [[121, [2.6, 4.2, 1.2, -0.3, 6.0, 3.6]], [180, [2.0, 3.6, 1.3, -0.7, 6.0, 4.4]]] },
  { from: 181, keys: [[181, [-3, -20, 14, 0, 10, 1.5]], [240, [3, -17, 12, 0, 12, 1.8]]] },
]);
createCinematic(E, { sky });
E.start({ first: 1, last: 240, label: 'grove: optional nature', setFrame: (f) => { people.apply(f); cam(f); } });
window.NT = NT; window.FX = FX;
