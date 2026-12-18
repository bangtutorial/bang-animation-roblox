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
  chimney: true | { x, y, color }, shopfront: { color }, awning: { colors, depth }, sign: canvas, signW, signH });
h.userData.door;          // doorstep in set coordinates (for actors)
B.smoke(h.userData.chimneyTop);   // returns update(f): call it in setFrame
```

Props, each with `snow: true` where it makes sense: `tree({ kind: 'round' | 'pine' | 'bare', h })`, `bush`,
`fence({ from, to, z, kind: 'picket' | 'rail' })`, `mailbox`, `lamp({ glow })`, `bench`, `bin`, `hydrant`, `car`,
`snowman`, `pot`. `dress({ area, items: { bush: 8, mailbox: 3, pine: 5, ... }, seed, avoid, snow })` scatters them
without overlaps. For lit windows that switch off by day, pass your own emissive material as `lit` and change its
`emissiveIntensity` in your day / night function (or use `B.windowLit`).

`street.js` in the starter shows every option on one street (`?snow=1` for winter). Pick from it; do not reuse its
row of houses as is.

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
| tone map | AgX, exposure 0.68 |
| grade | saturation 1.25, contrast 1.06 after tone mapping |
| AO | GTAO radius 0.35 m, 16 samples, full blend |

Tuning: every value can be overridden in the URL (`?exp=0.6&sat=1.3&ceil=5&bounce=1.5&ao=0.8`) for quick variants;
write the chosen values back into the scene. Measured against the Blender render of the same shot (mean RGB of walls,
floors and ceilings), this recipe lands within about 5-10%. Ceilings come out slightly warmer than Blender's grey-blue.

Outdoor sets: raise the hemisphere to 0.9 with a green-brown ground colour, sun 3.0, drop the ceiling and bounce panels,
add a large ground plane and a sky colour; fog (`scene.fog`) for depth.

## Look rules

- Saturated toy colours, bright and even; no dark corners. If a room reads dark, raise its ceiling panel first.
- Windows glow (emissive) instead of real outside light.
- Keep the camera inside the cut-away: never show the missing front wall's edge or the slab ends.
