"""Cut the Ashen Knight move sheet (art/ashen_sheet.webp) and move GIFs (art/moves/) into one game atlas.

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
    ('jab', 181, 330, 1.0), ('cross', 346, 494, 1.0),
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


# ---------------------------------------------------------------------------
# Move GIFs (art/moves/*.gif): one animation per file on flat magenta.
# Same character, so each file is scaled to make its stance frame 100 px tall.
# Frames are anchored on the head; the frame's height above/below the GIF's ground
# line is kept (gy) so jumps stay airborne and slams stay grounded.
# Blue-white slash trails become the hitbox of that frame (trail drawn = trail hits).
MOVES = [  # row, file, frames kept, floor-line fixes {frame: src y}
    ('idle2', 'idle.gif', [0, 1, 2, 3], {}),
    ('run', 'run.gif', [0, 1, 2, 3], {}),
    ('blade', 'blade.gif', [1, 2, 3, 4, 5, 6, 7], {}),
    # the generator's camera drifts up ~55 px from frame 4 on: pin those frames to their own floor
    ('rush', 'rush.gif', [3, 4, 5, 6, 7], {4: 398, 5: 398, 6: 404, 7: 398}),
    ('rising', 'rising.gif', [1, 2, 3, 4, 5, 6, 7], {4: 445, 5: 407, 6: 409, 7: 409}),
]
MOVE_H = 100

def key_rgb(a):
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    al = (~((np.minimum(r, b) > 170) & (g < 115))).astype(np.uint8)
    mag = np.minimum(r, b) - g
    for _ in range(2):
        t = al == 0
        adj = np.zeros_like(t)
        adj[1:] |= t[:-1]; adj[:-1] |= t[1:]; adj[:, 1:] |= t[:, :-1]; adj[:, :-1] |= t[:, 1:]
        al[(al == 1) & adj & (mag > 60) & (np.abs(r - b) < 70)] = 0
    al[(np.abs(r - b) < 45) & (mag > 95)] = 0
    n, lab, st, _ = cv2.connectedComponentsWithStats(al, connectivity=8)
    for i in range(1, n):
        if st[i, 4] < 12: al[lab == i] = 0          # dust specks from GIF dithering
    return al

def trail_mask(a, al):
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    t = (al > 0) & (((b - r > 40) & (b > 170)) | ((r > 215) & (g > 215) & (b > 215)))
    t = cv2.morphologyEx(t.astype(np.uint8), cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
    n, lab, st, _ = cv2.connectedComponentsWithStats(t, connectivity=8)
    keep = np.zeros_like(t, bool)
    for i in range(1, n):
        if st[i, 4] >= 700: keep |= lab == i
    return keep

def head_x(body, a):
    # hair = near-black AND neutral (the cape's dark folds are crimson: r >> g)
    dark = body & (a.max(axis=2) < 80) & (a[..., 0] - a[..., 1] < 22)
    dark = cv2.morphologyEx(dark.astype(np.uint8), cv2.MORPH_OPEN, np.ones((3, 3), np.uint8)) > 0
    rows = np.nonzero((dark.sum(axis=1) >= 8))[0]
    top = rows.min()
    ys, xs = np.nonzero(dark[top:top + 30])
    med = np.median(xs); xs = xs[np.abs(xs - med) < 40]
    return xs.mean()

for name, fn, keep_idx, floors in MOVES:
    gif = Image.open(ROOT / 'art' / 'moves' / fn)
    raw = []
    for k in range(gif.n_frames):
        gif.seek(k); raw.append(np.asarray(gif.convert('RGB')).astype(int))
    data = []
    for a in raw:
        al = key_rgb(a); tr = trail_mask(a, al); body = (al > 0) & ~tr
        data.append((a, al, tr, body))
    a0, al0, tr0, body0 = data[0]
    ys0 = np.nonzero(body0.any(axis=1))[0]
    ground = ys0.max(); s = MOVE_H / (ground - ys0.min())
    lst = []
    for k in keep_idx:
        a, al, tr, body = data[k]
        hx = head_x(body, a); gl = floors.get(k, ground)
        ys, xs = np.nonzero(al)
        x0, x1, y0, y1 = xs.min(), xs.max() + 1, ys.min(), ys.max() + 1
        rgba = np.dstack([a, al * 255]).astype(np.uint8)[y0:y1, x0:x1]
        im = Image.fromarray(rgba, 'RGBA')
        nw, nh = max(1, round((x1 - x0) * s)), max(1, round((y1 - y0) * s))
        q = np.asarray(im.resize((nw, nh), Image.BOX)).copy()
        q[..., 3] = np.where(q[..., 3] >= 110, 255, 0)
        hb = None
        if tr.any():
            ty, tx = np.nonzero(tr)
            hb = [round((tx.min() - hx) * s, 1), round((tx.max() - hx) * s, 1),
                  round((gl - ty.max()) * s, 1), round((gl - ty.min()) * s, 1)]
        lst.append(dict(img=Image.fromarray(q, 'RGBA'), ax=round((hx - x0) * s, 1),
                        gy=round((gl - y1) * s, 1), hb=hb))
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
        out.append([x, y, im.width, im.height, f['ax'], f.get('gy', 0), f.get('hb')])   # x, y, w, h, anchorX, ground offset, hitbox
        x += im.width + pad
    meta[name] = out
    y += rh + pad
atlas.save(ROOT / 'src' / 'assets' / 'ashen.png')
json.dump(dict(size=[W, H], frames=meta), open(ROOT / 'src' / 'assets' / 'ashen.json', 'w'))
print('atlas', W, H, {k: len(v) for k, v in meta.items()})
for k in [m[0] for m in MOVES]: print(k, [(f[4], f[5], f[6]) for f in meta[k]])

# check strip: red = head anchor, blue = ground line, green = hitbox
from PIL import ImageDraw
strip = Image.new('RGB', (W * 2, sum(max(f['img'].height for f in frames[m[0]]) + 30 for m in MOVES) * 2), (40, 40, 48))
yy = 0
for m in MOVES:
    rh = max(f['img'].height for f in frames[m[0]]) + 30; xx = 0
    cell = Image.new('RGB', (W, rh), (40, 40, 48)); d = ImageDraw.Draw(cell)
    for f in frames[m[0]]:
        im = f['img']; gl = rh - 12
        cell.paste(im, (xx, int(gl - f['gy'] - im.height)), im)
        d.line([(xx + f['ax'], 0), (xx + f['ax'], rh)], fill=(255, 0, 0))
        d.line([(xx - 4, gl), (xx + im.width + 4, gl)], fill=(60, 120, 255))
        if f['hb']:
            a0, a1, b0, b1 = f['hb']; d.rectangle([xx + f['ax'] + a0, gl - b1, xx + f['ax'] + a1, gl - b0], outline=(0, 255, 0))
        xx += im.width + 12
    strip.paste(cell.resize((W * 2, rh * 2), Image.NEAREST), (0, yy * 2)); yy += rh
strip.save(ROOT / 'art' / 'moves_check.png')
