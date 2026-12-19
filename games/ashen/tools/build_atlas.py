"""Cut the Ashen Knight move sheet (art/ashen_sheet.webp) into a game atlas.

- keys out the flat magenta background and despills the magenta fringe
- finds each frame per row (rows are fixed bands of the sheet)
- anchors every frame on the head (hair centroid) + ground line (feet),
  so frames never jitter relative to each other
- downsamples to game size and packs src/assets/ashen.png + ashen.json
Run: python3 tools/build_atlas.py   (needs pillow numpy opencv-python-headless)
"""
import json, pathlib
import numpy as np, cv2
from PIL import Image

ROOT = pathlib.Path(__file__).resolve().parent.parent
SRC = ROOT / 'art' / 'ashen_sheet.webp'
SCALE = 100 / 146            # idle standing height 146 src px -> 100 game px (boss is ~1.4x taller)
ROWS = [  # name, band y0..y1, per-row scale correction
    ('idle', 17, 166, 1.0), ('jab', 181, 330, 1.0), ('cross', 346, 494, 1.0),
    ('jump', 509, 638, 1.0), ('kick', 652, 776, 1.06), ('highkick', 782, 912, 1.06),
    ('hop', 918, 1018, 1.0)]

a = np.asarray(Image.open(SRC).convert('RGB')).astype(int)
r, g, b = a[..., 0], a[..., 1], a[..., 2]
alpha = (~((np.minimum(r, b) > 170) & (g < 110))).astype(np.uint8)
mag = np.minimum(r, b) - g
for _ in range(2):                       # despill: magenta-cast pixels touching the background
    t = alpha == 0
    adj = np.zeros_like(t)
    adj[1:] |= t[:-1]; adj[:-1] |= t[1:]; adj[:, 1:] |= t[:, :-1]; adj[:, :-1] |= t[:, 1:]
    alpha[(alpha == 1) & adj & (mag > 60)] = 0
# stray magenta speckles anywhere (magenta has r ~= b; the crimson coat does not)
alpha[(np.abs(r - b) < 45) & (np.minimum(r, b) - g > 95)] = 0
rgba = np.dstack([a, alpha * 255]).astype(np.uint8)

frames = {}
tiles = []
for name, y0, y1, rs in ROWS:
    y0, y1 = max(0, y0 - 4), min(a.shape[0], y1 + 4)
    m = alpha[y0:y1]
    n, lab, st, _ = cv2.connectedComponentsWithStats(m, connectivity=8)
    big = sorted([i for i in range(1, n) if st[i, 4] > 800], key=lambda i: st[i, 0])
    lst = []
    for i in big:
        x, y, w, h = map(int, st[i, :4])
        # include small detached bits (sword tips) that sit inside this frame's box
        keep = np.isin(lab[y:y + h, x:x + w], [i] + [j for j in range(1, n) if 15 < st[j, 4] <= 800
                                                   and x <= st[j, 0] <= x + w])
        crop = rgba[y0 + y:y0 + y + h, x:x + w].copy()
        crop[~keep] = 0
        op = crop[..., 3] > 0
        ys, xs = np.nonzero(op)
        top = ys.min()
        hx = xs[ys < top + 14].mean()          # head anchor: hair centroid
        s = SCALE * rs
        im = Image.fromarray(crop, 'RGBA')
        nw, nh = max(1, round(w * s)), max(1, round(h * s))
        im = im.resize((nw, nh), Image.BOX)
        q = np.asarray(im).copy()
        q[..., 3] = np.where(q[..., 3] >= 128, 255, 0)
        im = Image.fromarray(q, 'RGBA')
        lst.append(dict(img=im, ax=round(hx * s, 1)))
    frames[name] = lst

# pack: one row per animation
pad = 2
W = max(sum(f['img'].width + pad for f in lst) for lst in frames.values())
H = sum(max(f['img'].height for f in lst) + pad for lst in frames.values())
atlas = Image.new('RGBA', (W, H))
meta, y = {}, 0
for name, lst in frames.items():
    x, rh, out = 0, max(f['img'].height for f in lst), []
    for f in lst:
        im = f['img']
        atlas.paste(im, (x, y))
        out.append([x, y, im.width, im.height, f['ax']])   # x, y, w, h, anchorX (ground = bottom)
        x += im.width + pad
    meta[name] = out
    y += rh + pad
atlas.save(ROOT / 'src' / 'assets' / 'ashen.png')
json.dump(dict(size=[W, H], frames=meta), open(ROOT / 'src' / 'assets' / 'ashen.json', 'w'))
print('atlas', W, H, {k: len(v) for k, v in meta.items()})
