# Sets and lighting

## Set coordinates

All set pieces, characters and camera keys use Z-up set coordinates: x to the right, y away from the front (into the
set), z up. A character with root rotation 0 faces -y, toward a camera placed at negative y. Everything is added to
`engine.SET`, which turns them into three.js space; `b2t(x, y, z)` converts one point if you need it.

## Building blocks (`lib/kit.js`)

```js
const { mat, box } = createKit(E);
const wood = mat('floorwood', { map: CT.woodPlanks(), tile: 0.9 });       // textured, 0.9 repeats per metre
const red  = mat('red', { color: '#E84545', rough: 0.4 });                 // plain colour
const lamp = mat('lamp', { color: '#FFE8A3', rough: 0.6, emit: 1.5 });     // glows in its own colour
box('table_top', [1.25, 0.85, 0.06], [0.9, 1.25, 0.74], wood, 0.015);      // name, [w, d, h], centre, mat, bevel
```

- Blocks, houses and props cast shadows; anything that glows does not. Pass `false` as the last argument of `box()` for
  floors, roads and other flat ground.
- Everything is a box. Bevel 0.01-0.05 m on furniture (rounded toy edges catch light), 0 on walls and floors.
- Textured blocks use box projection, so a 1 m shelf and a 5 m wall show the same plank or tile size.
- Props worth having: bed (frame, mattress, blanket, pillow, headboard), desk, chair, table, counter + cabinets, fridge,
  shelf with cans, boxes with tape, rug, toy blocks, window (emissive sky glass + white frame bars), curtains, lamp.
- Proportions for blocky characters (they are 1.2-1.3 m tall): seats 0.45 m, tables 0.74 m, counters 0.9 m, doors
  2.0 x 0.9 m, room height 2.4 m.

## Towns: buildings and street dressing (`lib/buildings.js`)

Design the place from the story first, the same way as the characters: where and when it is (a suburb, a city block,
a seaside village, a market town, a snowy hill town, a school, another country or era) decides the buildings, the
roofs, the colours and the props. Nothing in the starter is a look to copy. Two rules for every outdoor set:

1. **Real roofs.** Blocky does not mean box houses with a flat lid. Houses get pitched roofs (gable, hip, shed) with
   an overhang, shingles or clay tiles, trim, framed windows, doors with frames and steps. Flat roofs are for shops,
   flats and offices, and then with a parapet, an awning and a sign.
2. **Never an empty street.** A frame reads as a place when it has three layers: props in the foreground (a bush, a
   mailbox, a lamp, a fence, a car, a bin), the buildings in the middle, and trees, a hill, a tower or the sky behind.
   Add life that moves: chimney smoke, snow, falling leaves, flags, lit windows at night, extras. Keep the paths
   actors walk, the doors they use and the camera's lines clear (`avoid` circles).

```js
const B = createBuildings(E);
const h = B.house({ at: [x, y, 0], rot: 0, w: 3.6, d: 3.2, floors: 2, base: 0.25,
  walls: 'siding' | 'brick' | 'stucco' | 'plain', wall: '#E9D6B4', trim: '#F4F1EA',
  roof: 'gable' | 'hip' | 'shed' | 'flat', ridge: 'x' (gables on the sides) | 'y' (gable faces the street),
  pitch: 0.6, overhang: 0.28, roofLook: 'shingles' | 'tiles' | 'plain', roofColor: '#5B6B7A', snow: false,
  door: { x, color, glass } | false, steps, porch: true | { depth, w, roof, rail },
  windows: { x: [offsets] | count, shutters, box }, sideWindows: true, lit: true | false | material,
  chimney: true | { x, y, color }, shopfront: { color }, awning: { colors, depth },
  sign: 'CAFE' | { text: 'TOY\nSHOP', bg: '#D7263D', ink: '#FFFFFF' } | canvas, signW: 2.4, signH: 0.6 });
h.userData.door;          // doorstep in set coordinates (for actors)
B.smoke(h.userData.chimneyTop);   // returns update(f): call it in setFrame
```

Props, each with `snow: true` where it makes sense: `tree({ kind: 'round' | 'pine' | 'bare', h })`, `bush`,
`fence({ from, to, z, kind: 'picket' | 'rail' })`, `mailbox`, `lamp({ glow })`, `bench`, `bin`, `hydrant`, `car`,
`snowman`, `pot`. `dress({ area, items: { bush: 8, mailbox: 3, pine: 5, ... }, seed, avoid, snow })` scatters them
without overlaps. For lit windows that switch off by day, pass your own emissive material as `lit` and change its
`emissiveIntensity` in your day / night function (or use `B.windowLit`).

**Signs.** Give the house a text and the sign is drawn in the board's own proportions, with the letters centred and as
large as they fit. For a free-standing board use `panel('banner', CT.board('SCIENCE FAIR', [3.8, 1.2], { bg, ink }), [3.8, 1.2],
[x, y, z])`: the same size twice, so nothing is stretched. `CT.sign()` is for rule posters with a pictogram (2:3 upright).
Look at one still per sign: every word complete, nothing touching the frame.

`street.js` in the starter shows every option on one street (`?snow=1` for winter). Pick from it; do not reuse its
row of houses as is.

## Sky (`lib/sky.js`)

**The sky is never a flat colour.** An empty sky reads as unfinished as an empty street. Every outdoor film gets a
gradient dome and drifting clouds; at night also stars and a moon with a soft glow; at dusk warm clouds and a few
stars. All in code, no images.

```js
import { createSky } from './lib/sky.js';
const sky = createSky(E, { time: 'night', clouds: 22, size: [22, 44], seed: 3,
                           moon: { dir: [-16, 80, 30], size: 2.1 } });   // dir = a direction in set coordinates
sky.setTime(day ? 'day' : 'night');   // 'day' | 'dusk' | 'night' | 'overcast', or { top, horizon, cloudTop, ... }
```

| option | default | what it does |
|---|---|---|
| `time` | `'day'` | palette: dome top and horizon colours, cloud top and bottom, stars, moon, sun |
| `clouds`, `size`, `height`, `dist` | 22, [22, 44] m, [14, 50] m, [110, 165] m | how many puffy clouds, how wide, how high, how far |
| `drift` | 1.2 m/s | sideways drift (each cloud a little faster or slower) |
| `stars`, `starSize` | 700, 2.6 px | night stars, twinkling slowly |
| `moon`, `sun` | moon on / sun off | `{ dir, size (degrees), color, glow, halo, haloSize }`; `moon: false` hides it |
| `seed` | 3 | another seed = other clouds |

- The sky follows the camera, so it never ends behind a hill and the far plane never cuts it. The engine updates it
  after the scene's `setFrame` (`E.afterFrame`), so cuts, exports and motion-blur sub-frames all match.
- Clouds are spread around the whole horizon (stratified), so every camera direction has some, and they always pass
  in front of the moon. Keep the moon's direction the same in every shot of one place.
- Choose the time from the story (a midnight story is a night sky, a school morning is day); switch it per shot
  with `setTime`. Rooms seen through a window show the same sky.
- Low cameras looking up and wide shots show the most sky: check one still per such shot for at least one cloud.

## Optional effects (`lib/effects.js`)

Five extras for outdoor sets. **None is on by default and none is a look to add to every film.** Use one when the story
or the user asks for it: a pond because something happens at the pond, moss because the house is abandoned, a cold mood
because the storm arrives. `park.js` in the starter shows all of them in one place (`?fx=none` = the same set without).

```js
import { createEffects, blob } from './lib/effects.js';
const SUN = [-0.6, -0.75, 1];                                 // towards the sun: front left, about 45 degrees high
E.lights.sun({ from: SUN, size: 20 });                        // shadows fall away from the sun you see
const sky = createSky(E, { time: 'day', sun: { dir: SUN } });
const FX = createEffects(E, { sky });                         // after the set, before createCinematic
const pond = blob([0, -3], [4, 2.4], 7);                      // an organic outline, with pond.inside(x, y, scale)
FX.water({ outline: pond.points });
FX.grass({ areas: [[-12, -9, 12, 6]], skip: (x, y) => pond.inside(x, y, 1.05) || onPath(x, y) });
```

| call | what it adds | notes |
|---|---|---|
| `FX.grass`, `FX.flowers` | thousands of blades and flowers that sway in the wind | instancing: one draw call each. `skip(x, y)` keeps them off paths, houses, water and the actors' marks; `colors` from the story's palette |
| `FX.forest({ areas, hills, count, kinds })` | a leafy mixed forest behind a town or on the hills | `kinds` = shares of `broad`, `tall`, `pine`, `palm`, `bush`: palms on a tropical coast, pines in the mountains. `colors: [dark, light]` or one pair per kind; `accents` = share of trees in an `accent` colour (0 = none). Full detail within `near` (24 m) of `center`, lighter trees beyond |
| `FX.copies(geo, mat, list)` | the same for any prop: bricks, books, candles, stones | `mergeParts()` joins several small shapes into one first |
| `FX.water`, `FX.puddles` | a pond, canal or wet street that mirrors people, houses and sky | planar reflection. All water lies at one height (`waterZ`, 0.03). `ripple: 0` is a mirror. Costs about one more pass, only while water is in view |
| `FX.weather(target, { amount, moss })` | uneven colour, rain streaks, splashed dirt, moss on roofs and at the foot of walls | on the buildings you name, nothing else. 0.3 lived in, 0.8 old, 1 a ruin. A cheerful toy town stays clean |
| `FX.grade(mood)` | a colour mood per scene: `'cheerful'`, `'golden'`, `'tense'`, `'flushed'`, or your own `{ temp, sh, hi, sat, con, vig }` | a function of the frame changes it on a cut: `FX.grade((f) => f < 900 ? 'cheerful' : 'tense')`. Warm moods leave the blue sky blue |

- Set the sun with `from` in front of the houses (negative y). A sun behind them puts the whole street in their shadow.
- Reflections show the underside of what stands near the bank: check one still per water shot.
- `?fx=none` or `?fx=water,plants` in the URL, or `FX.set('grade', false)`, compares with and without.
- Measured on an RTX 3070 Ti in a scene with 32,000 blades, 2,400 trees and a pond: 9 ms per frame without, 14 ms with all.

## Detailed nature and surfaces (`lib/nature.js`, `lib/pbr.js`)

For outdoor sets that deserve more than simple props: trees that really branch, roots, moss, stones, climbing plants, curved
roof tiles, streets and walls with real relief, shafts of sun. All computed in code, no images. **Nothing is on by default
and there is no house species**: the tree, its colour and its surroundings come from the story (a mango tree in a village
yard, a bare oak on a windy hill, birches around a lake). `grove.js` shows every call once (`?nature=none` = without).

```js
import { createNature } from './lib/nature.js';
const sun = E.lights.sun({ from: [-0.86, -0.42, 0.72], size: 20 });
const NT = createNature(E, { sun });                                   // after the set, before createCinematic
const hill = NT.mound({ at: [0, 6], r: 1.8, h: 0.45, stones: 22, moss: 0.7 });
NT.tree({ at: [0, 6], height: 7, spread: 3.4, shape: 'umbrella', color: '#5C9238', roots: true, moss: 0.6,
          ground: hill.ground, avoid: (x, y, z) => insideHouse(x, y, z) });
const birch = NT.species({ height: 5, spread: 1.1, shape: 'oval', color: '#A9BF4A', bark: '#EDE6DA' });
birch([5, 9, 0]); birch([-6, 8, 0], 1.2, 2);                            // at, scale, turn
```

| call | what it adds | notes |
|---|---|---|
| `NT.tree({ ... })` | one grown tree: branches search for light inside the crown, carved bark, leaves or flowers the sun shines through | `height`, `spread` (crown radius), `clear` (bare trunk), `shape` `round` / `umbrella` / `oval`, `leaves` `'leaf'` / `'blossom'` / `'none'`, `color` or `colors: [heart, middle, tip]`, `density`, `gnarl` 0 straight to 0.8 twisted, `bark`, `moss`, `seed`. `roots: true` feel their way over `ground(x, y)`; `avoid(x, y, z)` keeps the crown out of houses and off the actors |
| `NT.species({ ... })` | the same tree, grown once and planted many times | returns `(at, scale, turn)`. Use two or three species, not one repeated |
| `NT.mound({ ... })` | earth and stones around a tree, a bed, a rockery | returns `.ground(x, y)` for roots, props and feet |
| `NT.climbers({ from, to, out, height, cover })` | ivy on a wall | `from` and `to` run along the foot of the wall, `out` points away from it |
| `NT.litter({ at, r, count, color, shape })` | leaves or petals lying still on the ground | `z` = a height, or `(x, y) => height` (null = keep that spot clean) |
| `NT.rays({ amount })` | shafts of sun past roofs and through the crowns | call it after the trees. Soft on purpose: it never glares. Best with a low sun from the side |
| `NT.falling({ color, shape, wind, when })` | leaves or petals in the air | **never on your own**: only when the story needs it (autumn, a storm, a wedding) or the user asks |
| `NT.surfaces.apply(target, name)` | colour, relief, roughness and crevice shade on a set piece, or on the plain walls of a building | `plaster`, `asphalt`, `paver`, `concrete`, `tile`, `bark`, `rock`, `foliage`, `soil`, `lawn`, `wood`; `tint`, `gain`, `bump`. Fine on streets, walls and paths; a big empty field shows the repeat, so cover it with grass |
| `roofLook: 'pantiles'` in `B.house` | real curved clay tiles on a gable roof | each tile a little different; `'tiles'` is the drawn version |

- **Trees near the camera are grown, trees far away are `FX.forest`.** `B.tree` (a trunk with a few faceted balls) is only for a
  deliberately blocky toy look: next to anything detailed it reads as unfinished.
- Plan the tree like an actor: check one still of every shot for branches through heads, crowns through roofs, a trunk
  behind a face. Move the tree or pass `avoid`, do not shrink it.
- Blocky people and detailed surroundings go well together; keep the people exactly as they are.
- The page needs about 10 seconds to load instead of 4 (trees are grown and surfaces computed once). Measured on an RTX
  3070 Ti: `grove.js` 17 ms per frame with, 13 ms without. On a slow PC lower `density`, `count` and the number of species.

## Toy-realism layer (`lib/cinematic.js`)

Every scene uses it: the last line before `E.start()` is `createCinematic(E, { sky })` (indoor scenes without a sky:
`createCinematic(E)`). It keeps the blocky toy style and makes it feel like a modern game or a CG film:

| part | what it does | URL override (tests) |
|---|---|---|
| depth of field | focus = the distance to the camera's aim target, read every frame; blur grows in close-ups and fades out in wide shots, like a real lens | `?dof=0`, `?aperture=0.0004`, `?maxblur=0.01` |
| sky reflections | an environment map built from the sky palette (a neutral warm-grey room indoors), so plastic, glass and cars pick up the sky | `?env=0.45` |
| relief | normal maps computed from the tiled code textures (bricks, wood, siding, shingles, tiles, wallpaper); posters and faces stay flat | `?relief=1` |
| toy plastic | avatar materials (tagged `userData.avatar` by `lib/avatar.js`) get a glossier finish | `?plastic=0.42` |
| haze | distance fog in the horizon colour, outdoor scenes only, thinner by day | `?fog=0.005` |

`?look=flat` turns the whole layer off, to compare. **No bloom, and no colour grading by default**: both were tried on a
film and rejected (bloom made windows and bright rooms glare, a grade changes the look of every scene). A mood for single
scenes is an option, `FX.grade()` above. Keep the light recipe
above as the base and let this layer add depth and material, not colour.

- It follows `sky.setTime()`: day / night switches change the reflections and the haze colour too.
- Call it after the set and the cast exist: relief and plastic are applied to the materials present at that moment.
- Cost: one extra depth pass for the depth of field; the preview stays real-time on a GPU.

## Cut-away rooms (the Max house)

A doll-house section: back wall and side walls, no front wall, floors stacked (bedroom z = 2.6, kitchen z = 0,
basement z = -2.4), each floor a 0.2 m slab with a cream edge strip along the cut. A camera at the front sees two rooms
at once, which makes falls between floors readable in one shot.

## Lighting recipe (matches Blender EEVEE "AgX Punchy" without GI)

| light | setting |
|---|---|
| hemisphere | sky `#A9D6FF`, ground `#EEF0F2`, 0.6 |
| sun | 2.6, warm (1.0, 0.95, 0.86), rotation (55, 15, -25) deg, 4096 shadow map, soft PCF shadows |
| ceiling panels | one RectAreaLight per room, 3.6 x 2.2 m just under the ceiling, 6.5 (basement x0.6, warmer) |
| front fill | 6 x 6 m panel 4 m in front, 1.4, cool white |
| floor bounce | one panel per room on the floor facing up, 4.6 x 2.6 m, 1.0, tinted like the room (stands in for GI on ceilings) |
| tone map | AgX, exposure 0.8 |
| grade | saturation 1.45, contrast 1.12 after tone mapping (AgX desaturates; the older 1.25 / 1.06 with exposure 0.68 read dull and grey) |
| AO | GTAO radius 0.35 m, 16 samples, full blend |

Tuning: every value can be overridden in the URL (`?exp=0.6&sat=1.3&ceil=5&bounce=1.5&ao=0.8`) for quick variants;
write the chosen values back into the scene. Measured against the Blender render of the same shot (mean RGB of walls,
floors and ceilings), this recipe lands within about 5-10%. Ceilings come out slightly warmer than Blender's grey-blue.

Outdoor sets: raise the hemisphere to 0.9 with a green-brown ground colour, sun 3.0 with `from` (see Optional effects), drop the ceiling and bounce panels,
add a large ground plane and a sky from `lib/sky.js` (never a flat colour); fog (`scene.fog`) for depth.

## Look rules

- Saturated toy colours, bright and even; no dark corners. If a room reads dark, raise its ceiling panel first.
- Windows glow (emissive) instead of real outside light.
- Keep the camera inside the cut-away: never show the missing front wall's edge or the slab ends.
