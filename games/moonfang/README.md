# Moonfang

A one-screen pixel-art boss fight for phones (and desktop). Open `index.html` in any browser — it is fully self-contained.

- **Detective** — the animated GIF sprite, sliced into moves: jab, jab, heavy cross (HIT ×3), flying spin kick (KICK), jump + air kick.
- **Wolf knight** — fill the moon bar by landing and taking hits, then tap WOLF: greatsword cleaves, a moon-wave projectile (WAVE), a healing HOWL that clears projectiles, and an air plunge (attack while jumping). Lasts 15 s, takes ~half damage.
- **Wraith of the Blue Pyre** — soul bolts, flame pillars, a floor tide you jump over, a close-range nova, teleports; at half HP it enters phase two and adds spectral rain.

Keyboard: ← → move · J hit · K jump · L kick/wave · I wolf/howl · P pause.

Files: `src/game.html` is the source; `assets/` holds the cut-out sprites and the detective frame table; `python3 build.py` embeds them into `index.html`.
Detective sprite by @ICE2TIQ.
