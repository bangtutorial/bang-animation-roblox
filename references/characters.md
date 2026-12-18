# Characters: blocky avatars, code-drawn textures, the optional image route

## The avatar (`lib/avatar.js`)

One stud `S = 0.25 m`. Every character uses the same parts; only `scale`, colours, textures and hair change.

| part | size (studs) | pivot (set coordinates, before scale) |
|---|---|---|
| legs (L, R) | 1 x 1 x 2 | hip joint at z = 2S, x = +-S/2 (L = the character's left = +x when facing -y) |
| torso | 2 x 1 x 2 | on the hips |
| arms (L, R) | 0.8 x 0.8 x 2 | shoulder at z = 3.5S, hangs down; bottom 20% of the arm texture is the hand (skin) |
| head | 1.25 cube, rounded (bevel 0.085) | neck on top of the torso |
| face | sticker plane on the head front, one cell of a 4x2 sheet | moves with the neck |

`root` is between the feet on the floor. Height at scale 1 = 1.31 m; Max (a kid) uses 0.92, adults 1.1-1.2.

```js
const P = AV.buildAvatar('Lily', {
  outfit: { front: CT.tshirt({ color: '#9B6BFF' }), back: CT.tshirt({ color: '#9B6BFF', graphic: 'none' }),
            sleeve: CT.sleeve({ color: '#9B6BFF' }), leg: CT.jeansSneakers({ denim: '#2C3E66' }) },
  faces: CT.faceSheet({ eyes: 'wide', lashes: true, blush: true }), skin: '#C98E64', scale: 0.9,
  hair: { color: '#1E1612', back: 'shoulder', sides: 'long', fringe: 'curtain', tie: 'pigtails' },
});
```

### Design every character from the story

Nothing about a character's look is fixed by the skill. For each one decide, from who they are in this story (age,
job, mood, era, what the plot needs us to notice), and write it down in the synopsis or the cast file:

- the hairdo (built from the parts below), its colour;
- the face (eye shape and size, brows, lashes, freckles, blush, glasses, moustache, wrinkles);
- skin tone, outfit colours, the chest patch or graphic (or none), accessories built as boxes on `P.neck` / `P.torso`
  (hats, scarves, bags);
- the height (`scale`).

Rules: no two main characters share a hairdo or a face recipe; the cast should read apart in silhouette and colour at
thumbnail size; and **never reuse the worked example's look** (Max: messy brown hair, orange hoodie, bolt patch, the
default face) for a new character, not even as a starting point. Values in the starter scenes are examples only.

### Hair, built from parts

`hair` is an object (or, in old projects, a colour plus `hairStyle: 'messy' | 'short' | 'long' | 'none'`):

| key | values | what it adds |
|---|---|---|
| `color` | any colour | |
| `cap` | 0 to 0.5 (default 0.42) | thickness over the top of the head; 0 = bald on top |
| `back` | `none`, `short`, `neck`, `shoulder`, `long` | the back of the head, down to that length |
| `sides` | `none`, `short`, `long` | locks over the ears (short = sideburns, long = to the chin) |
| `fringe` | `none`, `straight`, `side`, `spiky`, `curtain`, `swoop` | bangs, a side sweep, spiky clumps, a parted curtain, one big lock |
| `top` | `flat`, `messy`, `spiky`, `curly`, `quiff`, `mohawk`, `bun` | crown clumps, standing spikes, curls (an afro at `volume` 1.3+), a quiff, a crest, a bun |
| `tie` | `none`, `ponytail`, `pigtails`, `braid` | |
| `part` | -1 or 1 | which way a side fringe or swoop goes |
| `volume`, `length` | about 0.8 to 1.5 | size of curls, spikes and locks; length of back, side locks and ties |
| `count`, `seed` | numbers | how many spikes, curls or clumps; a different random layout |

A few combinations: grandma = `{ cap: 0.36, back: 'neck', fringe: 'curtain', top: 'bun' }`; grandpa bald with
side hair = `{ cap: 0, back: 'short', sides: 'short' }`; sporty kid = `{ back: 'short', top: 'spiky', count: 11 }`;
girl with a ponytail = `{ back: 'neck', fringe: 'side', tie: 'ponytail' }`; curly hair = `{ top: 'curly', volume: 1.1 }`.

### Faces

`CT.faceSheet(options)` draws the 8 expressions with the same features on each:

| key | values |
|---|---|
| `eyes` | `oval` (default), `round`, `wide`, `narrow` (sleepy, suspicious), `dot` (tiny, no shine) |
| `eyeSize`, `eyeGap` | 0.7 to 1.3; -0.05 to 0.06 (wider set) |
| `brows` | `normal`, `thick`, `thin`, `flat` (stern), `none` |
| `lashes`, `freckles`, `wrinkles` | true / false |
| `blush` | true or a colour |
| `glasses` | `none`, `round`, `square` |
| `mustache` | `none`, `thin`, `bushy`, `handlebar` |
| `ink`, `mouth`, `tongue` | line and mouth colours |

Hats, beards bigger than a moustache, scarves and bags are boxes or tubes you parent to `P.neck` or `P.torso`.

Pivots to animate: `P.root` (location + rotation), `P.hips`, `P.leg_L`, `P.leg_R`, `P.arm_L`, `P.arm_R`, `P.neck`.
Rotation order ZYX, radians. See `animation.md` for the pose table.

Expressions (`EXPR`): 0 smile, 1 surprised, 2 smirk, 3 sad, 4 sleep, 5 laugh, 6 mischief, 7 scared.

Skin tones that read well under the default light: `#F2C9A5`, `#E8B48C`, `#E0A982`, `#C98E64`, `#9C6B4A`, `#6E4A33`.

## Extras (`lib/crowd.js`)

A town needs people. `createCrowd(E, AV, { count, area: [x0, y0, x1, y1], seed, faceToward?, avoid })` places 15-30
extras with random skin, height and a random hairdo from the same parts (`randomHair`), one of six random face
recipes (`randomFace`), wearing a few shared outfit variants drawn at 256 px (cheap on the
GPU) and a small face sheet (extras never get close-ups). They sway and glance on their own; `react(frame, 'look',
{ at: [x, y] })` turns every head toward a point one by one, `'jump'` is a surprised hop, `'cheer'` puts arms up.
`clearPath([[x, y], ...], radius)` keeps them off running paths and camera paths.

Main characters still use `buildAvatar` with full-size textures and keys.

## Cast check (`lineup.js`)

Put every character in `CAST`, open `/?scene=lineup.js`, take stills at frames 1, 30, 60 (front, side, back) and
`mp.portrait(i, expr)` close-ups. Check: same proportions, readable silhouettes (hair and outfit colours differ between
characters), faces centred on the head, no texture seams on the arms and legs. Show the user before animating.

## Code-drawn textures (default, `lib/codetex.js`)

Every function returns a `<canvas>`; pass it where a texture is expected. All arguments are optional.

| function | slot | main options |
|---|---|---|
| `hoodieFront` | torso front 1024x1024 | `color`, `cord`, `badge`: `'none'` (default), `'bolt'`, `'star'`, `'heart'`, `'paw'`, `'smile'`; `badgeColor` |
| `hoodieBack` | torso back | `color` |
| `tshirt` | torso front/back | `color`, `graphic: 'none'` (default) `\| 'star'` |
| `sleeve` | arms and torso sides 512x1024, plain with short elbow creases | `color` |
| `jeansSneakers` | legs 512x1024: trousers above, shoe below | `denim`, `shoe`, `stripe` |
| `faceSheet` | face 4x2 cells, transparent | `ink`, `mouth`, `tongue` |
| `wallpaperStars` | wall, tiles seamlessly | `base`, `star`, `moon`, `n` |
| `tiles` | kitchen / bathroom wall or floor | `base`, `grout`, `n` |
| `woodPlanks` | floors, ceilings, tables | `light`, `dark`, `gap`, `rows` |
| `quilt` | bed covers | `blue`, `yellow`, `cream`, `n` |
| `bricks` | basement, outside walls | `brick`, `mortar`, `rows`, `cols` |
| `sign` | a town rule poster: number badge, pictogram (crossed out or not), 1-3 lines | `number`, `text`, `icon` (`walk`, `run`, `talk`, `sleep`, `eye`, `none`), `ban` |
| `subscribeButton` | end-card button (transparent) | `label`, `color` |

Give each main character its own chest patch (or none) and its own colours: the same badge on every hoodie makes the
cast look like a uniform. Extras get mostly plain tops (`crowd.js` mixes a few patches in).

Avoid full-width stripes running both ways on one texture: crossed bands read as a check / plaid pattern (the old
sleeve generator had this). Creases are short, soft and local.

How the generators look real enough: a base colour, soft gradient bands for folds, a vignette, per-pixel grain,
seams drawn as darker lines with a light line beside them, rib-knit hems, and every repeat pattern drawn again across the
edges so it tiles without a seam. Base colours were calibrated against image-model textures by mean RGB; keep new
generators within that range (saturated but not neon).

Adding a generator: copy the closest one, keep the slot size and UV layout (below), draw with the helpers `fabric`,
`band`, `ribbing`, `grain`, `stroke`, `fill`, and return the canvas. Check it in `lineup.js` and with `mp.portrait`.

### UV layouts (what part of the image lands where)

- Torso front/back: the whole image, upright; the top edge meets the neck, the bottom 6-7% is the hem.
- Sleeve (also the torso sides): the whole image, upright; on arms the bottom 20% is replaced by skin (the hand), so keep
  cuffs at 20-30% from the bottom.
- Leg: upright; trousers from the top to ~78%, the shoe from ~78% down, the sole in the bottom 7%. The bottom face of
  the block shows a thin strip near v = 0 (the sole colour).
- Face sheet: 4 columns x 2 rows, each cell 0.884 wide : 1 high, transparent background. Eyes at ~55% of the cell
  height, brows ~30%, mouth ~80%; nothing within 5% of the cell edges.
- Set textures: square, seamless, about 1 m of real size per tile (`tile` in `mat()` = repeats per metre).

## Optional: textures from an image model (via MCP or any image site)

Use only when the user asks for it or wants a richer look. Same slots, same layouts; pass a path instead of a canvas
(`front: 'textures/max_front.png'`). The page waits for files to load before it renders.

Prompt patterns that worked (GPT Image / Seedream class models, square 1:1 unless noted):

- Hoodie front: "Flat front texture of a bright orange kids' hoodie for a blocky game avatar, seen straight on, filling
  the whole square: white drawstrings from the neck, a small round lightning-bolt badge on the left chest, a kangaroo
  pocket in the lower third, rib-knit hem along the bottom edge, soft fabric folds, no body, no background, no shadows
  outside the fabric."
- Sleeve: same colour, "plain sleeve fabric, rib-knit cuff along the bottom edge", portrait 9:16, then scale to 512x1024.
- Leg: "blue jeans leg from the top down to the ankle, white sneaker with laces and a red-striped sole in the bottom
  quarter", portrait, 512x1024.
- Face sheet: "8 cartoon face expressions for a toy avatar in a 4x2 grid on a transparent background, thick black
  outlines, black oval eyes with white highlights: smile, surprised with open mouth, smirk, sad, sleeping, laughing with
  open mouth, mischievous, scared; no skin, no head outline, each face centred in its cell", 16:9; remove the
  background and check every cell is centred.
- Seamless set textures: "seamless tileable texture, flat lighting, top-down: <light blue wallpaper with small white
  stars and yellow moons | mint green square kitchen tiles with white grout | honey wood floor planks | red brick wall>".

After generating: crop or resize to the slot size, make tiles seamless (offset by half and fix the seam if needed),
compare against the code version in the lineup. Keep every image the user generated in `textures/` with the prompt in a
text file beside it.
