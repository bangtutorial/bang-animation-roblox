---
name: bang-animation-roblox
description: "Make short narrated 3D kids' animation with BLOCKY AVATAR characters (Roblox-like look: 2x2x1-stud torso, block legs and arms, small rounded head with a sticker face and 8 swappable expressions, chunky hair) in toy-like 3D sets, built in three.js. Main story format: the town rule ('In this town, ...' / 'Di kota ini, ...': one strange rule, a fast montage of its consequences, an outsider narrator, trouble, a twist that flips the rule, a callback and a joke), told by a fast first-person narrator pitched up to a kid voice, one shot per clause with a moving camera, crowds of extras, whip pans and 2-3 word pop captions; a shorter superpower-day format too. Flow with the user: theme + length -> a short synopsis to approve -> a copy-ready voice-over script for their own TTS (ElevenLabs or any) -> they send the audio -> the skill builds the film -> an HTML PREVIEW PLAYER (live render, seek bar with chapters, play/pause, volume, subtitles on/off, speed, fullscreen) -> only after approval the MP4 render (headless browser on the GPU, CPU fallback; GPU video encoder, libx264 fallback). Free and offline by default: clothing, faces, wallpaper, tiles, wood, quilts, bricks, siding and roof tiles are DRAWN IN CODE (Canvas2D), houses with real roofs, street props and the sky (gradient, drifting clouds, stars, moon) are BUILT IN CODE, a toy-realism layer adds depth of field, sky reflections, texture relief and toy-plastic avatars, cartoon sound effects are SYNTHESIZED in numpy, captions are burned with ffmpeg. Image models, TTS or music through a connector (such as Higgsfield) are an optional upgrade, never a requirement. Covers the script formats (original premises only), word timings, shot planning on the narration, the cast lineup, sets, an EEVEE-matching light recipe, keyframe animation (poses, walks, expressions, phase glow, ripples, camera cuts), motion blur, soundtrack mixing to -14 LUFS and word-by-word pop captions. Use when the user asks for 'bang-animation-roblox', 'animasi roblox', a Roblox-style or blocky-avatar animation, 'kayak Max Phase Through', a kids' short with blocky characters, porting a Blender blocky animation to three.js, or code-made textures for blocky avatars. Not for 2D cut-out stickman (bang-animation-stickman), flat ink AI-video shorts (bang-animation-flatink), realistic 3D shorts (bang-3d-shorts) or motion graphics (bang-motion)."
license: MIT
metadata:
  author: Bang Tutorial
  author_url: https://youtube.com/bangtutorial
  version: "1.10.0"
  updated: "2026-12-19"
---

# Bang Animation Roblox: blocky-avatar kids' shorts in three.js

Short vertical (9:16, 1080x1920, 30 fps) narrated cartoons with blocky avatar characters in small toy-like 3D sets,
built in code and rendered in the browser. The worked example is **"Max Phase Through"** (a boy who falls through his
bed and can phase through anything): its first shot is in `assets/starter/scene.js`.

Talk to the user in their language; everything inside the video (VO, captions, names, signs) is English for a global
audience unless the user asks otherwise.

## The flow with the user (default, no connectors)

| # | who | what | stop for |
|---|---|---|---|
| 1 | user | asks for a story: a theme and a length ("a kid who can pause time, 40 seconds") | |
| 2 | skill | **short synopsis**: title (= the rule), format and tone, the 9 beats, characters, sets, estimated length (`references/script.md`) | the user's OK or changes |
| 3 | skill | **voice-over script, ready to copy**: one plain block with only the spoken words, plus voice and TTS settings to use; the kid sound comes later from the pitch shift (`references/script.md`) | |
| 4 | user | generates the narration in their TTS (ElevenLabs or any) or records it, and sends the audio file in the chat | the audio |
| 5 | skill | **builds the film**: word timings, shot list, cast lineup, sets, animation, sound effects + mix, captions config | |
| 6 | skill | **HTML preview**: starts `three/serve.py` and gives the player link (`http://localhost:8800/`): live render, seek bar with chapters, play/pause, volume, subtitles on/off, speed, quality, fullscreen (`references/render.md`) | the user's OK, or fixes by chapter / time |
| 7 | skill | **MP4 render** only after the OK: `scripts/render.py` renders on the GPU, falls back to the CPU when there is none, encodes on a GPU encoder or libx264, burns the subtitles, adds the soundtrack | |
| 8 | skill | sends the MP4 and says what the render used (GPU or CPU, encoder) | |

Never render the MP4 before the user approved the preview. Changes after the preview loop back to step 5 for the
affected chapters only, then a new preview. Do not generate the narration yourself unless the user asks for it and has a
connector; never wait on a connector.

## Default = free. Connectors are optional

| part | default (free, offline) | optional upgrade |
|---|---|---|
| narration | the user's TTS export (ElevenLabs free tier or any) or their own recording | TTS through a connector, only if the user asks |
| clothing, faces, set textures | Canvas2D generators, `lib/codetex.js` | image model -> PNG in the same slots, `references/characters.md` |
| sound effects | numpy synthesis, `scripts/sfx.py` | real recordings the user licenses |
| music | none: the user chooses; their own file goes in sound.json (`from`, `loop`, `fade_out`) | music through a connector |
| preview + render | three.js in the browser, `serve.py`, `render.py`, ffmpeg | none needed |

## Building the film (step 5)

| # | step | output | reference |
|---|---|---|---|
| a | **Word timings** of the user's narration | `audio/words.json` (`scripts/word_times.py`) | `references/animation.md` |
| b | **Shot list** locked to the words, with chapter titles | `shots.json` | `references/animation.md` |
| c | **Cast**: build every character, check them side by side | `three/lineup.js` stills | `references/characters.md` |
| d | **Sets + lights** in set coordinates | `three/scene.js` | `references/sets-and-lighting.md` |
| e | **Animate** shot by shot; stills at key frames | `three/scene.js` | `references/animation.md` |
| f | **Sound**: narration pitched up (+3 to +5 semitones), SFX cues on frames (+ the user's own music, if they send one) -> master | `sound.json`, `audio/soundtrack.wav` | `references/sound.md` |
| g | **Captions** config shared by the preview and the render | `captions.json` | `references/render.md` |

## Hard rules (learned on the Max project)

1. **Original characters, look and stories only.** No Roblox name, logo, UI, sounds, catalog items or real players'
   avatars in a video. "Roblox-like" means blocky proportions, not their assets. Every premise, twist and line is new:
   never retell or lightly change someone else's video, and never name another channel or video as the model. The same for
   looks: a reference picture may show a technique, never a design to copy (hairdo, outfit, face, colour combination).
   Names are international (Max, Lily, Sam) unless the story is told in another language.
2. **One stud = 0.25 m** and the avatar proportions in `lib/avatar.js` are fixed for every character; size differences
   come from `scale` (kids 0.9-0.95, adults 1.1-1.2), never from changing part sizes per character. Everything else is
   **designed per character from the story**: hairdo (built from parts), face recipe, colours, patch, accessories.
   No two main characters share a hairdo or face, and nothing is copied from the worked example (Max's messy hair,
   orange hoodie, bolt patch). See `references/characters.md`. **Only the townspeople are blocky avatars**: monsters,
   giants, animals, aliens and props are designed freely from the story (round, organic, proportional; cute or scary),
   with `lib/creature.js` as a kit of parts, never a fixed look and never a scaled-up avatar. **Sets the same**: the place comes from the story,
   houses get real roofs (no flat-lid box houses), and no street is empty: props in front, buildings in the middle,
   trees or a skyline behind, something moving, and never a flat sky: clouds by day, clouds, stars and a moon at night
   (`lib/sky.js`, `references/sets-and-lighting.md`).
3. **Faces are stickers**: one 4x2 sheet, 8 expressions, swapped with `expr` keys. Mouths never animate per syllable;
   the narrator speaks, characters react.
4. **Frame 1 = 0.00 s.** Shot boundaries and every big action sit on word timings from `words.json`, not guesses.
   Town-rule stories cut on every clause (a new shot each 1-2 s) and the camera keeps moving (`references/animation.md`).
5. **Set coordinates everywhere** (x right, y depth, z up, faces look -y). Camera keys are `[px, py, pz, tx, ty, tz]`.
6. **Check before the preview**: stills at the first, middle and last frame of each shot and at every contact. Fix
   floating feet and bodies inside furniture before showing the user anything.
7. **Preview first, MP4 second.** The preview player renders live without motion blur; the MP4 adds motion blur
   (5 sub-frames, shutter 0.25 frame) and burns the subtitles in.
8. **GPU first, CPU fallback, both said out loud.** `render.py --gpu auto` and `--encoder auto` pick the GPU when it
   works; tell the user which renderer and encoder were used. On the CPU path warn that it is much slower.
9. **Captions**: Bangers capitals at size 160, white with a black outline, keywords yellow, centred at y = 1240 (above
   the Shorts UI, below most faces), inside a safe area of 15% on each side (`"safe": 0.15`: wider captions wrap to two
   lines, then shrink); 2-3 word chunks (`"chunk": 3`) for fast narration, single words for slow. One `captions.json`
   drives both the preview and the burn-in.
10. **Sound you cannot hear**: say which sounds are synthesized and that nobody listened to them; with the earshot skill
    installed, check each sound against a description first (`references/sound.md`). The kid voice is a pitch shift of
    the user's narration (`"pitch": 4` in sound.json, same length). Master to -14 LUFS, -1.5 dBTP.
11. **Toy-realism look by default**: every scene ends with `createCinematic(E, { sky })` just before `E.start()`:
    depth of field focused on what the camera aims at (strong in close-ups, almost none in wide shots), reflections of
    the sky, relief (normal maps) from the tiled code textures, glossier toy-plastic avatars, and haze outdoors. **No
    bloom, and no colour grading by default**: both were tried and rejected. `?look=flat` in the URL compares without the layer
    (`references/sets-and-lighting.md`).

12. **Extra effects only when the story or the user asks** (`lib/effects.js`): grass, flowers and forests by instancing, water
    that mirrors the set, stains and moss on one old building, a colour mood per scene. Nothing is on by default. Take the
    colours and amounts from the story, never from the demo (`references/sets-and-lighting.md`). **Detailed nature** (`lib/nature.js`:
    grown trees, roots, moss, mounds, climbers, light shafts, computed surfaces) works the same way, and the species comes from the
    place in the story. Trees the camera comes near are grown (`NT.tree`, `NT.species`), far ones are `FX.forest`; ball trees
    (`B.tree`) only for a deliberately blocky look. **Falling leaves or petals are never added on your own**: only when the story
    needs them or the user asks.
13. **Every sign is read before the preview**: use `CT.board(text, [w, h])` or the house option `sign: { text, bg, ink }`, so the
    text is centred and fits its board. Check one still per sign.

## Files

```
assets/starter/            copy this folder into the project as three/
  player.html              the preview player the user reviews (opened at http://localhost:8800/)
  index.html               the scene page for editing and stills (?f=45, ?scene=s02.js); render.py uses ?export=all
  scene.js                 worked example: Max Phase Through, shot S01 (house cut-away, fall through the floors)
  street.js                catalogue of lib/buildings.js: every roof type, porches, a shop, chimney smoke, props (?snow=1)
  salon.js                 catalogue of lib/hair.js: eight hairdos turning (?page=2, ?wind=1 = in a storm); not a cast to copy
  park.js                  demo of the optional effects: pond with reflections, grass, flowers, forest, one weathered house,
                           a colour mood per shot (?fx=none = without them)
  grove.js                 demo of the detailed nature: a grown tree on a stone mound, two more species, roots, moss, climbers,
                           curved roof tiles, computed surfaces, a mixed forest, light shafts (?nature=none = without them)
  town.js                  12 s demo of the town-rule visual grammar: aerial, rule poster, whip pan, tracking run,
                           crowd turning and jumping, close-up, cheer, end card
  lineup.js                cast check: every character side by side, turning (landscape)
  serve.py                 serves the project folder (byte ranges for audio seeking), receives frames and render status
  shots.example.json       the 13-shot list of the full example, with the chapter format
  lib/engine.js            renderer, AgX + grade, GTAO, lights, camera aim/pan, motion blur (+ per-frame boost), 2D overlay
                           (end cards), export, player/export modes
  lib/player.js / .css     player UI: chapters on the seek bar, volume, subtitles, speed, quality, keys, fullscreen
  lib/captions.js          caption events (same rules as scripts/captions.py)
  lib/fonts/               Bangers caption font (SIL OFL 1.1, licence in fonts/license/), used by the player and ffmpeg
  lib/kit.js               set blocks, box-projected textures, materials, rounded boxes, tapered tubes, panels (posters)
  lib/buildings.js         houses and shops (gable / hip / shed / flat roofs, porches, chimneys, awnings, signs, snow) and
                           street props (trees, bushes, fences, mailboxes, lamps, cars, benches, snowmen) + dress() scatter
  lib/sky.js               sky dome with day / dusk / night / overcast palettes, drifting puffy clouds, stars, moon or sun
  lib/cinematic.js         toy-realism layer: depth of field on the aim target, sky reflections, code-texture relief,
                           toy-plastic avatars, outdoor haze (no bloom, no grade); ?look=flat turns it off
  lib/effects.js           optional extras, off unless called: instanced plants and copies, planar reflections, weathering,
                           colour moods, blob() outlines
  lib/nature.js            optional detailed nature, off unless called: NT.tree, species, mound, climbers, litter, rays, surfaces,
                           falling (only on request)
  lib/grow.js              the shapes behind it: branching (space colonization), roots, carved bark, stones, leaf clusters, moss
  lib/forest.js            leafy trees for the distance: broad, tall, pine, palm, bush (used by FX.forest)
  lib/pbr.js               computed surfaces: plaster, asphalt, paver, concrete, tile, bark, rock, soil, lawn, wood
  lib/rays.js              shafts of sunlight from the sun's shadow map (used by NT.rays)
  lib/creature.js          sculpted non-human characters from parts: skull, muzzle, nose, hinged jaw (cavity, tongue,
                           teeth/fangs), cheeks, 1-3 eyes in sockets (round/slit, glow) with lids and brow ridges, horns,
                           ears, crest, spikes, tail, claws; real fur (shells) or smooth skin; 8 expressions; face/palm points
  lib/avatar.js            blocky avatar, expressions, phase glow, portrait camera
  lib/hair.js              hair combed from plump locks: back, sides, fringe, top, ties, clips, tips and streaks in colour;
                           hangs, flutters and streams in the wind
  lib/anim.js              tracks (Blender-like Bezier), actor (loc/rot/pose/walk/phase/expr), camera cuts + whip pans, ripples
  lib/crowd.js             extras: random cheap outfits, idle sway, react('look' | 'jump' | 'cheer'), clearPath()
  lib/codetex.js           code-drawn textures: hoodie, t-shirt, sleeve, jeans+sneakers, face sheet (eyes, brows, lashes, freckles,
                           blush, glasses, moustache, wrinkles), wallpaper, tiles, wood, quilt,
                           bricks, shop signs and banners (board), rule poster (sign), subscribe button
  lib/three/               three.js r187 (MIT) + the addons used; works offline
assets/scripts/
  word_times.py            narration -> word timings (openai-whisper)
  sfx.py                   cartoon SFX in numpy (alarm, slide whistle, boing, bloop, shimmer, whoosh, pop, thud, ...)
  soundtrack.py            sound.json (VO with pitch shift + music + SFX cues on frames) -> mastered WAV + stems
  render.py                final MP4: headless Chrome/Edge (GPU, CPU fallback) + soundtrack + subtitles, one command
  encoders.py              picks NVENC / Quick Sync / AMF / VideoToolbox, else libx264
  captions.py              captions.json -> burned-in captions, 1 word or 2-3 word chunks (also used by render.py)
  encode.py                frames -> MP4 by hand; --compare a.mp4 b.mp4 for side-by-side checks
references/
  script.md  characters.md  sets-and-lighting.md  animation.md  sound.md  render.md
```

## Quick start

```
cp -r <skill>/assets/starter  <project>/three
python <project>/three/serve.py 8800                    # preview player: http://localhost:8800/
python <skill>/assets/scripts/render.py <project>/three  # after the OK: <project>/render/film.mp4
```

Requirements: Chrome, Edge or Chromium; Python 3 with numpy; ffmpeg. Optional: `pip install openai-whisper` (word
timings), the earshot skill (sound checks). The caption font (Bangers, SIL OFL) is included in `lib/fonts/`.
