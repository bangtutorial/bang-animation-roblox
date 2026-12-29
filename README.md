<div align="center">

<img src="icon.png" width="128" alt="Bang Animation Roblox icon">

# Bang Animation Roblox

**An agent skill for narrated 3D kids' shorts with blocky avatar characters: written, built, previewed and rendered in three.js.**

[![Version](https://img.shields.io/badge/version-1.10.0-2f6fd6?style=flat-square)](CHANGELOG.md)
[![License: MIT](https://img.shields.io/badge/license-MIT-3fa34d?style=flat-square)](LICENSE)
[![Agent Skills](https://img.shields.io/badge/format-Agent%20Skills-1c2a4a?style=flat-square)](#install)
[![three.js](https://img.shields.io/badge/three.js-r187-000000?style=flat-square)](https://threejs.org)

Vertical 9:16 Shorts, 30-90 seconds. You send a theme, approve a synopsis, record the voice-over, and get an HTML
preview you can scrub before a single MP4 frame is rendered.

<img src="docs/hero.jpg" alt="Frames from films and demos made with the skill" width="100%">

</div>

---

## Why

Asking an AI agent for "an animated short" usually gets you one of two things: a slideshow of generated pictures, or a
long render you can only judge once it is finished. This skill makes the whole film **from code**, so every frame is
deterministic and editable, and it puts a **real preview player** between the build and the render: you watch the film
with its chapters, sound and subtitles, point at a second that is wrong, and only then spend GPU time on the MP4.

It also encodes what makes this genre work: a strange rule told by a fast kid narrator, a new shot on every clause, a
camera that never stops moving, crowds that react, and pop captions. Every character and every street is designed for
the story at hand, never copied from the example.

## What you get

- **Two story formats** with original examples: *the town rule* ("In this town, everything you lose walks home by
  itself...": the rule, a montage of its consequences, trouble, a twist, a callback and a joke) and *the superpower
  day*. Synopsis first, then a copy-ready voice-over script for any TTS.
- **Creatures that are not blocks**: monsters, animals and other non-human characters sculpted from parts (a muzzle, a
  hinged jaw with teeth or fangs, eyes in sockets with lids and brow ridges, horns, spikes, tail, claws) with real
  fur, designed per story, cute or scary. Props such as cars and buses are rounded toys too.
- **Blocky avatars** for the townspeople, with fixed proportions and everything else designed per character: hair built from parts (fringe,
  top, back, sides, ponytails, curls, buns), faces with options (eye shape, brows, lashes, freckles, glasses,
  moustache, wrinkles), 8 swappable expressions, outfits drawn in code.
- **Towns that feel lived in**: houses with gable, hip, shed or flat roofs, porches, chimneys with smoke, shops with
  awnings and signs, trees, fences, mailboxes, lamps, cars and snow, scattered so the paths and camera lines stay clear,
  under a sky with drifting clouds (and stars and a glowing moon at night).
- **Toy-realism look**: depth of field that follows the camera's focus, reflections of the sky, relief on bricks, wood
  and siding, glossy toy-plastic characters and soft haze outdoors, on by default.
- **Animation toolkit**: actor tracks (move, turn, pose, walk, expressions), crowds of extras that look, point, jump and
  cheer, camera cuts and whip pans, motion blur, 2D overlays for end cards.
- **Sound**: the narration pitched up to a kid voice without changing its length, cartoon effects synthesized in
  numpy and placed on frames, your own music ducked under the voice, mastered to -14 LUFS.
- **Preview player**: live render clocked by the soundtrack, seek bar split into chapters, play/pause, volume,
  subtitles on/off, speed, quality, fullscreen, keyboard shortcuts, `?t=` links to a moment.
- **One-command MP4**: headless Chrome or Edge renders on the GPU (CPU fallback), encodes with NVENC, Quick Sync, AMF
  or VideoToolbox (libx264 fallback), burns the captions and adds the soundtrack. It resumes after a crash.

## How a film is made

| # | Who | What happens |
|---|---|---|
| 1 | you | ask for a story: a theme and a length |
| 2 | skill | sends a short **synopsis** (title, beats, characters, places) and waits for your OK |
| 3 | skill | sends the **voice-over script**, ready to paste into ElevenLabs or any TTS, with voice settings |
| 4 | you | send back the audio file (and a music track, if you want one) |
| 5 | skill | builds the film: word timings, shot list, cast lineup, sets, animation, sound mix, captions |
| 6 | skill | opens the **HTML preview player**; you ask for fixes by chapter or second |
| 7 | skill | after your OK, renders the **MP4** on the GPU (or CPU) and says which it used |

## Gallery

### Characters, designed per story

<img src="docs/characters.jpg" alt="The starter lineup from the front and the back" width="100%">

The starter lineup from the front and the back. Same proportions, different hair, faces, outfits and heights, all drawn in code.

### Hair combed lock by lock

<img src="docs/hair.jpg" alt="Eight hairdos from the salon catalogue, and four of them in a storm" width="100%">

`salon.js`, a catalogue of `lib/hair.js`: plump locks like toy clay that overlap, hang and stream in the wind (bottom row).
Every character gets a hairdo designed from the story.

### Towns with real roofs

<img src="docs/buildings.jpg" alt="The street catalogue in summer and in snow" width="100%">

`street.js`, the catalogue of `lib/buildings.js`: every roof type, porches, a shop, chimney smoke and street props,
in summer and with `?snow=1`.

### Optional effects

<img src="docs/effects.jpg" alt="The same park without and with the optional effects, three shots" width="100%">

`park.js`, the same set without and with `lib/effects.js`: a pond that mirrors the people and the houses, grass, flowers and
a leafy forest, one weathered house next to a clean one, and a colour mood per shot. All in code, all off unless a story needs them.

### Detailed nature, when the story wants it

<img src="docs/nature.jpg" alt="A village green with a grown tree, its mossy roots, the view up into the crown, and a mixed forest on the hills" width="100%">

`grove.js`, a demo of `lib/nature.js`: trees that branch towards the light, roots between mossy stones, petals the sun shines
through, curved roof tiles, computed paving and plaster, a mixed forest, soft shafts of light. The species, colours and
amounts come from your story; nothing is on by default, and falling leaves only appear when you ask for them.

### The preview player

<p align="center"><img src="docs/player.jpg" alt="The HTML preview player with chapters" width="520"></p>

### The town-rule visual grammar

<img src="docs/town-demo.jpg" alt="Frames from the town demo" width="100%">

`town.js`, a 12-second demo: aerial crane-down, push-in on the rule poster, whip pan, tracking run, the crowd turning
and jumping, a close-up, the end card.

### The worked example

<img src="docs/example-max.jpg" alt="Shot S01 of the worked example" width="100%">

"Max Phase Through", shot S01: a boy wakes up, phases through his bed and falls into the kitchen.

## Quick start

> *"Use bang-animation-roblox: make a 60-second 'In this town...' short about a town where shadows go to school."*

> *"Make a 40-second superpower-day short about a kid who can pause time."*

The agent answers with a synopsis. Approve it, paste the voice-over script into your TTS, send the audio back, and open
the preview link it gives you.

## Install

Bang Animation Roblox follows the open **Agent Skills** layout (a folder with `SKILL.md`, `references/`, `assets/`) and
ships as a Claude Code **plugin**.

### As a plugin (Claude Code)

```
/plugin marketplace add bangtutorial/bang-animation-roblox
```
```
/plugin install bang-animation-roblox@bang-animation-roblox
```

### Manual

```bash
git clone https://github.com/bangtutorial/bang-animation-roblox
```

| Agent | Where it goes |
|---|---|
| Claude Code | `~/.claude/skills/bang-animation-roblox` (Windows: `C:\Users\<you>\.claude\skills\bang-animation-roblox`) |
| Codex CLI · Gemini CLI · Cursor · others | copy into the project and point the agent at `SKILL.md` |

## Requirements

| To... | You need |
|---|---|
| Preview | Python 3 (for `serve.py`) and Chrome, Edge or Chromium |
| Mix sound and render the MP4 | Python 3 with numpy, ffmpeg |
| Time shots to the narration | `pip install openai-whisper` (optional, recommended) |
| Check sounds you cannot hear | the earshot skill (optional) |

A GPU makes the render fast (about 0.1 s per frame); without one it runs on the CPU, much slower, and says so first.

## Layout

```
SKILL.md                       workflow, free vs optional parts, hard rules (read by the agent)
references/
  script.md                    story formats, synopsis and voice-over hand-off, original examples
  characters.md                avatar, hair parts, face options, outfits, extras, the optional image route
  sets-and-lighting.md         set coordinates, buildings and street dressing, signs, optional effects, rooms, the light recipe
  animation.md                 timing on the narration, actors, poses, walks, crowds, camera, rhythm
  sound.md                     kid-voice pitch, synthesized effects, your music, the mix
  render.md                    preview player, GPU/CPU render, captions, troubleshooting
assets/starter/                the three.js project to copy into a film folder
  player.html · index.html     preview player · scene page for stills and export
  scene.js                     worked example, shot S01
  town.js · street.js · salon.js · park.js · grove.js   town-rule demo · buildings catalogue · hair catalogue · optional effects · detailed nature
  lineup.js                    cast check
  lib/                         engine, kit, buildings, sky, cinematic, effects, nature, forest, pbr, creature, avatar, hair, crowd, anim, codetex, captions, player, three.js r187
assets/scripts/                word timings, SFX synth, soundtrack mixer, render, encoders, captions
docs/                          README images
```

## Not affiliated

"Roblox" in the name only describes the blocky avatar style. This skill and the videos it makes are **not affiliated
with, endorsed by or connected to Roblox Corporation**. It contains no Roblox assets, names, logos, UI, sounds or catalog
items. Use original characters, and keep the Roblox name and logo out of your videos and thumbnails.

## Contributing

Issues and pull requests are welcome. Most rules here come from real revisions on real films; if you add one, say which
failure it prevents. Bump `version` in `SKILL.md` and `.claude-plugin/`, and add a line to `CHANGELOG.md`.

## License

[MIT](LICENSE) © 2026 [Bang Tutorial](https://youtube.com/bangtutorial). three.js is included under its own MIT licence
in `assets/starter/lib/three/LICENSE`. The Bangers caption font is included under the SIL Open Font License 1.1
(`assets/starter/lib/fonts/license/OFL.txt`).
