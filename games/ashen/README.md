# Ashen Knight vs Scarface

A one-arena 2D boss duel built with **Three.js + Vite + TypeScript**. All character art comes from the
sprite sheets and move GIFs in `art/`; nothing was redrawn or invented, frames are only cleaned, aligned and retimed.
`art/moves_check.png` is the check strip for the GIF moves (red = head anchor, blue = floor, green = hitbox).

```bash
npm install
npm run dev      # local play (open on your phone via the LAN URL)
npm run build    # -> dist/
npm run atlas    # rebuild src/assets/*.png|json from art/*.webp (needs python3 pillow numpy opencv-python-headless)
```

## Controls
| Keyboard | Touch | Action |
| --- | --- | --- |
| ← → / A D | ◀ ▶ | move ("ash step" glide) |
| J / X | HIT | jab → cross → high kick → blade rush (slam); while sprinting: kick barrage |
| K / Space / W | JUMP | variable-height jump (hold = higher); HIT in air = air kick |
| L / C | BLADE | Ember Blade (4-hit sword string); holding ← / → = Rising Fang dash-in (2.2 s cooldown) |
| Shift / V | DASH | evade with invulnerability frames, also in the air |
| P / Esc | ❚❚ | pause |

## Structure
```
tools/build_atlas.py        hero sheet + move GIFs -> keyed, head-anchored, ground-aligned atlas;
                            blue-white slash trails exported as per-frame hitboxes
tools/build_boss_atlas.py   boss sheet  -> atlas + per-frame fire hitboxes (fire pixels = hitbox)
src/config.ts               every feel number (speeds, jump h/t, hitstop, shake, HP)
src/core/                   input buffer, WebAudio synth sfx + music, math
src/render/                 low-res render target + bloom/vignette/grade, pixel sprite shader, parallax arena
src/game/player.ts          Input -> Controller (state machine) -> Motor; emits events
src/game/boss.ts            Scarface AI: distance-based telegraphed attacks, phase 2 at 50% HP
src/game/world.ts           hit resolution, hitstop, shake, hazards, camera, rendering
src/game/fx.ts              particles, sparks, damage numbers, flames
src/ui/hud.ts               HP bars with delayed chip, combo counter, banners, end card
```

## Feel numbers (60 Hz fixed step, interpolated render)
- Hitstop 3 / 5 / 8 frames (light / medium / heavy), trauma² screen shake, 6-16 particle cones.
- Jump from height and apex time: g = 2h/t², v = g·t; half gravity at apex while held, 1.35× fall.
- 0.15 s input buffer on every action; full run speed in 0.08 s, stop in 0.1 s.

## Known art limits
- The run GIFs never swap legs (same leg leads in every frame), so the run is a bounding sprint loop.
- Hurt still reuses back-hop frame 0; the back-dash uses the back-hop frames.
- The move GIFs' camera drifts between frames; grounded frames are pinned to their own floor line in the builder.
- The boss sheet has no walk cycle: he moves by stalking with his charge frames, charging and leaping.
- Regenerate dedicated sheets (walk 8 frames, run 6-8, hurt 2-3) to replace these.
