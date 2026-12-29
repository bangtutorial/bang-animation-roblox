// salon.js: what the hair parts of lib/hair.js can do: eight finished hairdos, slowly turning (landscape, like lineup.js).
// A catalogue of possibilities, not a cast to copy: every character gets a hairdo designed from the story.
// Open /three/?scene=salon.js&f=1. ?page=2 = the second four; ?wind=1 = in a storm; ?hair=blocks = the older boxes and balls.
import { createEngine } from './lib/engine.js';
import { createAvatarKit, EXPR } from './lib/avatar.js';
import { createCinematic } from './lib/cinematic.js';
import * as CT from './lib/codetex.js';

const Q = new URLSearchParams(location.search), E = createEngine({ width: 1920, height: 800, lens: 90, sky: '#A9B4C4' }), AV = createAvatarKit(E);
export const HAIRDOS = [
  { skin: '#D9A27A', shirt: '#2F7F8C', face: { brows: 'thick' }, hair: { color: '#8C4A22', tips: '#C98240', top: 'wave', sides: 'short', back: 'short' } },                                   // a breaker rolling to one side
  { skin: '#C98E64', shirt: '#F2B630', face: { eyes: 'round', blush: true }, hair: { color: '#3A2418', top: 'sprout', fringe: 'straight', sides: 'short', back: 'short' } },                  // three little leaves on the crown
  { skin: '#A8714A', shirt: '#E8717F', face: { eyes: 'wide', lashes: true }, hair: { color: '#3B2136', tie: 'buns', fringe: 'side', back: 'neck', band: '#FFC83D' } },                       // two buns and loose curls
  { skin: '#EBC3A0', shirt: '#6C8F5A', face: { lashes: true, freckles: true }, hair: { color: '#A8672E', tips: '#C4853F', tie: 'halo', back: 'short', sides: 'short' } },                    // a plait worn like a crown
  { skin: '#E0A982', shirt: '#7A6BD8', face: { brows: 'thin', lashes: true }, hair: { color: '#2A3440', tips: '#3D5563', back: 'chin', fringe: 'side', ends: 'in', clip: { color: '#FF8A5C', side: -1 } } },   // a bell-shaped bob
  { skin: '#F0C49C', shirt: '#D9573F', hair: { color: '#B98A4A', tips: '#E2BC78', fringe: 'spiky', sides: 'short', back: 'short', wind: [1, 0.25, 0.12], length: 1.1 } },                     // always windswept
  { skin: '#8A5A3C', shirt: '#3E8EDE', face: { eyes: 'round', brows: 'thick' }, hair: { color: '#4A3428', tips: '#6B4C38', top: 'cloud', back: 'short', volume: 1.1 } },                      // whipped swirls
  { skin: '#C58A5E', shirt: '#2FA36B', face: { eyes: 'wide', lashes: true, blush: true }, hair: { color: '#241A1C', tips: '#5A3340', tie: 'fountain', sides: 'short', back: 'neck', band: '#FF6FA3' } },   // a fountain from the crown
];
E.lights.hemi('#DDE6F5', '#B9B2A8', 0.75);
E.lights.sun({ target: [0, 0, 1], from: [-0.7, -0.9, 1.1], intensity: 2.3, size: 4 });
E.lights.area([0, -5, 2.4], [0, 0, 1.1], 1.6, 8, 4, [1, 0.98, 0.95]);
E.lights.area([2.5, 3, 2.6], [0, 0, 1.2], 2.2, 5, 3, [0.85, 0.92, 1]);
const page = Q.get('page') === '2' ? 4 : 0;
const people = HAIRDOS.slice(page, page + 4).map((s, i) => {
  const shirt = CT.tshirt({ color: s.shirt }), P = AV.buildAvatar('model' + i, { skin: s.skin, hair: s.hair, faces: CT.faceSheet(s.face || {}), outfit: { front: shirt, back: shirt, sleeve: CT.sleeve({ color: s.shirt }), leg: CT.jeansSneakers({}) } });
  P.root.position.set((i - 1.5) * 1.0, 0, 0); AV.setExpr(P, EXPR.smile); return P;
});
createCinematic(E, { dof: 0 });
E.start({ first: 1, last: 240, label: 'salon: hair parts', setFrame: (f) => {
  AV.hair.wind = Q.has('wind') ? +Q.get('wind') : 0;
  for (const P of people) P.root.rotation.z = ((f - 1) / 240) * 2 * Math.PI;
  E.aim([0, -4.35, 1.35], [0, 0, 1.14]);
} });
