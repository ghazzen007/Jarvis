"""Cut the Scarface boss sheet (art/scarface_sheet.webp) into src/assets/scarface.png + .json.

Frames are defined by connected components of the keyed sheet. Where fire from one frame
touches the next, the merged component is split with explicit rules (see SPLIT).
Per frame we export: atlas rect, anchor (mane centroid x, feet y) and the bounding box of
the drawn fire relative to the anchor -- the game uses that box as the attack's hitbox.
"""
import json, pathlib
import numpy as np, cv2
from PIL import Image

ROOT = pathlib.Path(__file__).resolve().parent.parent
SCALE = 0.95
a = np.asarray(Image.open(ROOT / 'art' / 'scarface_sheet.webp').convert('RGB')).astype(int)
r, g, b = a[..., 0], a[..., 1], a[..., 2]
bg = (np.minimum(r, b) > 150) & (g < 120) & (np.abs(r - b) < 70)
LABELS = [(10, 10, 340, 40), (730, 10, 1015, 40), (10, 224, 365, 252), (945, 228, 1115, 258), (10, 460, 250, 490),
          (890, 460, 1095, 490), (10, 652, 270, 682), (630, 652, 945, 684), (20, 842, 290, 872), (570, 844, 750, 874)]
fg = (~bg).astype(np.uint8)
for x0, y0, x1, y1 in LABELS: fg[y0:y1, x0:x1] = 0
# despill magenta fringe on the outline
mag = np.minimum(r, b) - g
for _ in range(2):
    t = fg == 0
    adj = np.zeros_like(t); adj[1:] |= t[:-1]; adj[:-1] |= t[1:]; adj[:, 1:] |= t[:, :-1]; adj[:, :-1] |= t[:, 1:]
    fg[(fg == 1) & adj & (mag > 70) & (np.abs(r - b) < 60)] = 0
n, lab, st, _ = cv2.connectedComponentsWithStats(fg, 8)

def comp_at(x, y):  # component id under a sheet point (robust to id renumbering)
    for dx in range(0, 30):
        for sx in (x + dx, x - dx):
            i = lab[y, sx]
            if i and st[i, 4] > 1500: return int(i)
    raise SystemExit(f'no component near {x},{y}')

# each frame: list of (component seed point, optional x-range / y rule)
def C(x, y, xr=None, yrule=None): return (x, y, xr, yrule)
FRAMES = {
    'idle':   [[C(97, 120)], [C(264, 120)], [C(426, 120)], [C(583, 120)]],
    'slash':  [[C(800, 130)], [C(983, 130)], [C(1137, 130)], [C(1300, 150)]],
    'heavy':  [[C(86, 360)], [C(250, 360)], [C(393, 345)], [C(530, 400, (0, 680))], [C(530, 400, (680, 808))], [C(530, 400, (808, 2000))]],
    'jump':   [[C(1025, 380)], [C(1180, 330, (0, 1255))], [C(1180, 330, (1255, 2000))], [C(1432, 380)]],
    'breath': [[C(74, 570)], [C(212, 570)], [C(340, 570, (0, 472))], [C(340, 570, (472, 632))], [C(340, 570, (632, 2000))]],
    'aoe':    [[C(963, 580)], [C(1092, 580)], [C(1208, 580)], [C(1340, 580)], [C(1480, 590)]],
    'dash':   [[C(78, 750)], [C(212, 750)], [C(344, 750)], [C(490, 750)]],
    'special': [[C(684, 760)], [C(829, 760)],
                [C(960, 760, (0, 1050))], [C(960, 760, (1050, 2000))],
                [C(1240, 760, (0, 1305))], [C(1240, 760, (1305, 2000))]],
    'hurt':   [[C(96, 940)], [C(259, 940)], [C(431, 940)]],
    'death':  [[C(649, 945)], [C(820, 956)], [C(1035, 968)]],
}

def fire_mask(px):
    R, G, B = px[..., 0], px[..., 1], px[..., 2]
    return (R > 200) & (G > 80) & (B < 170) & (R - B > 70)

frames, used = {}, np.zeros(n, bool)
for name, lst in FRAMES.items():
    out = []
    for parts in lst:
        mask = np.zeros(fg.shape, bool)
        for (sx, sy, xr, _yr) in parts:
            i = comp_at(sx, sy); used[i] = True
            m = lab == i
            if xr:
                cols = np.arange(fg.shape[1])
                m &= ((cols >= xr[0]) & (cols < xr[1]))[None, :]
            mask |= m
        out.append(mask)
    frames[name] = out
# special f3's fire arc dips under f2 (x 838-902, y >= 805): give those pixels to f3
sp = frames['special']
moved = sp[1] & (np.arange(fg.shape[0])[:, None] >= 805) & (np.arange(fg.shape[1])[None, :] >= 838)
sp[1] &= ~moved; sp[2] |= moved
# loose embers: attach small components to the frame whose box contains them
boxes = []
for name, lst in frames.items():
    for k, m in enumerate(lst):
        ys, xs = np.nonzero(m); boxes.append((name, k, xs.min(), xs.max(), ys.min(), ys.max()))
for i in range(1, n):
    if used[i] or st[i, 4] < 12: continue
    cx, cy = st[i, 0] + st[i, 2] / 2, st[i, 1] + st[i, 3] / 2
    for name, k, x0, x1, y0, y1 in boxes:
        if x0 <= cx <= x1 and y0 <= cy <= y1:
            frames[name][k] |= lab == i; break

rgba = np.dstack([a, fg * 255]).astype(np.uint8)
packed, meta, prev = {}, {}, None
for name, lst in frames.items():
    res = []
    for m in lst:
        ys, xs = np.nonzero(m); x0, x1, y0, y1 = xs.min(), xs.max() + 1, ys.min(), ys.max() + 1
        crop = rgba[y0:y1, x0:x1].copy(); crop[~m[y0:y1, x0:x1]] = 0
        fire = fire_mask(crop) & (crop[..., 3] > 0)
        body = (crop[..., 3] > 0) & ~fire
        bys, bxs = np.nonzero(body)
        mane = body & (crop[..., :3].min(2) > 150) & (crop[..., :3].max(2) - crop[..., :3].min(2) < 45)
        mys, mxs = np.nonzero(mane)
        if len(mxs) > 30:
            top = mys.min(); sel = mys < top + 40
            ax = mxs[sel].mean(); prev = ax + x0
        else:
            ax = (prev if prev is not None else (x0 + x1) / 2) - x0   # fireball-only frame
        foot = bys.max() + 1 if len(bys) > 200 else crop.shape[0]
        fys, fxs = np.nonzero(fire)
        hb = None
        if len(fxs) > 150:   # fire hitbox relative to anchor (x right, y up from feet)
            hb = [round((fxs.min() - ax) * SCALE), round((fxs.max() + 1 - ax) * SCALE),
                  round((foot - fys.max() - 1) * SCALE), round((foot - fys.min()) * SCALE)]
        im = Image.fromarray(crop, 'RGBA')
        nw, nh = max(1, round(im.width * SCALE)), max(1, round(im.height * SCALE))
        im = im.resize((nw, nh), Image.BOX); q = np.asarray(im).copy(); q[..., 3] = np.where(q[..., 3] >= 128, 255, 0)
        res.append(dict(img=Image.fromarray(q, 'RGBA'), ax=round(ax * SCALE, 1), foot=round(foot * SCALE), hb=hb))
    packed[name] = res

pad, W = 2, 0
rows = []
for name, lst in packed.items():   # shelf-pack, max width 2048
    rows.append(name)
x = y = rowh = 0; MAXW = 2048
for name in rows:
    out = []
    for f in packed[name]:
        im = f['img']
        if x + im.width > MAXW: x, y, rowh = 0, y + rowh + pad, 0
        f['pos'] = (x, y); x += im.width + pad; rowh = max(rowh, im.height); W = max(W, x)
        out.append(f)
H = y + rowh
atlas = Image.new('RGBA', (W, H))
for name in rows:
    fr = []
    for f in packed[name]:
        atlas.paste(f['img'], f['pos'])
        # x, y, w, h, anchorX, footY (from top of frame), fire hitbox [x0, x1, y0, y1] or null
        fr.append([f['pos'][0], f['pos'][1], f['img'].width, f['img'].height, f['ax'], f['foot'], f['hb']])
    meta[name] = fr
atlas.save(ROOT / 'src' / 'assets' / 'scarface.png')
json.dump(dict(size=[W, H], frames=meta), open(ROOT / 'src' / 'assets' / 'scarface.json', 'w'))
print('atlas', W, H, {k: len(v) for k, v in meta.items()})
