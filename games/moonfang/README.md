# Moonfang: Curse of the Cinder King

A pixel-art 2D boss-rush brawler for phones. The playable build is one self-contained file at
`public/moonfang/index.html`, which is served at `/moonfang/` with the rest of the site.

**Hero:** the suited detective. He punches (3-hit combo), flying-kicks, jumps, dodges, and turns into the moon-cursed wolf knight once the moon bar is full.

**Chapters**
1. Cemetery Gate: three waves of ember imps, with an elite in the last one.
2. Chapel Road: Vance, the Hired Fist (the brawler in sunglasses).
3. Moon Bridge: Raven, the Exiled Blade (the dark swordsman). In phase 2 he summons shadow clones.
4. Blue Pyre Ruins: the Wraith of the Blue Pyre, from the first demo.
5. Throne of Cinders: Leonis, the Cinder King (the lion knight). He breathes fire, raises fire walls, leaps, dashes, casts an AOE, and fires a flame wave.

**Systems:** dodge with i-frames, and a PERFECT dodge (slow-mo plus moon energy) for late dodges. Hit combos earn a D–S rank. Bosses flash red before they strike, have poise breaks, and enter a second phase at 50% HP. The game has a chapter rank, saves your chapter progress, and generates synth music and sound effects for each chapter.

**Controls:** on-screen buttons, or ← → move · J hit · K jump · L kick · Shift dodge · I wolf · P pause.

## Rebuilding
`src/` holds the source: `head.html` and the `*.js` parts, which are concatenated in name order and inlined together with the sprite atlases. `build_assets.py` slices the uploaded sprite sheets and GIFs into those atlases (it needs Pillow, NumPy and SciPy).
