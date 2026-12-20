import sys, json, base64, io
sys.path.insert(0, '/tmp/claude-0/s/094841987542/scratchpad/tools')
from key import *
from scipy import ndimage
from PIL import ImageSequence
U = '/root/.claude/uploads/6aa4239d-6413-58a1-bc5a-48991ed71396/'
S = '/tmp/claude-0/s/094841987542/scratchpad/'

def tight(im):
    bb = im.getbbox()
    return im.crop(bb), bb

def pack(frames_by_anim, pad=1, maxw=2048):
    """frames_by_anim: {anim: [(img, ox, oy)]} -> atlas image, meta {anim: [[sx,sy,w,h,ox,oy]]}"""
    items = [(a, i, f) for a, fl in frames_by_anim.items() for i, f in enumerate(fl)]
    # shelf pack sorted by height
    order = sorted(range(len(items)), key=lambda k: -items[k][2][0].height)
    x = y = shelf = 0; pos = {}
    for k in order:
        im = items[k][2][0]
        if x + im.width > maxw: x = 0; y += shelf + pad; shelf = 0
        pos[k] = (x, y); x += im.width + pad; shelf = max(shelf, im.height)
    H = y + shelf
    W = max(pos[k][0] + items[k][2][0].width for k in pos)
    atlas = Image.new('RGBA', (W, H))
    meta = {a: [None] * len(fl) for a, fl in frames_by_anim.items()}
    for k, (a, i, (im, ox, oy)) in enumerate(items):
        px, py = pos[k]; atlas.paste(im, (px, py))
        meta[a][i] = [px, py, im.width, im.height, round(ox, 1), round(oy, 1)]
    return atlas, meta

def scale_img(im, s, nearest=False):
    if s == 1: return im
    w, h = max(1, round(im.width * s)), max(1, round(im.height * s))
    return im.resize((w, h), Image.NEAREST if nearest else Image.LANCZOS)

# ---------------- lion knight ----------------
def lion():
    im = key_magenta(Image.open(U + '9258cf5b-image.png'))
    a = np.array(im); alpha = a[..., 3] > 100
    lab, n = ndimage.label(alpha, structure=np.ones((3, 3)))
    objs = ndimage.find_objects(lab)
    text = np.zeros(n + 1, bool)
    for i, o in enumerate(objs):
        h = o[0].stop - o[0].start
        if h < 26 and (o[0].start in range(10, 45) or o[0].start in range(220, 260) or o[0].start in range(455, 490) or o[0].start in range(650, 685) or o[0].start in range(840, 875)):
            text[i + 1] = True
    a[..., 3] = np.where(text[lab], 0, a[..., 3])
    # tiny specks
    sizes = ndimage.sum(alpha, lab, range(1, n + 1))
    small = np.concatenate([[False], sizes < 6])
    a[..., 3] = np.where(small[lab], 0, a[..., 3])
    bands = {1: (36, 200, 194), 2: (205, 440, 432), 3: (484, 648, 637), 4: (672, 842, 805), 5: (870, 1008, 1000)}
    A = {
        'idle': (1, [(28, 167), (199, 329), (362, 490), (521, 646)]),
        'slash': (1, [(719, 881), (900, 1062), (1062, 1206), (1206, 1510)]),
        'heavy': (2, [(16, 156), (180, 320), (337, 452), (474, 672), (672, 912)]),
        'jump': (2, [(961, 1092), (1108, 1250), (1250, 1369), (1366, 1500)]),
        'breath': (3, [(13, 140), (150, 282), (294, 404), (488, 582), (662, 752)]),
        'aoe': (3, [(916, 1012), (1041, 1148), (1158, 1256), (1256, 1434), (1436, 1525)]),
        'dash': (4, [(14, 143), (147, 279), (280, 411), (416, 564)]),
        'special': (4, [(613, 755), (751, 885), (885, 1040), (1040, 1168), (1168, 1310), (1310, 1520)]),
        'hurt': (5, [(28, 166), (194, 326), (359, 506)]),
        'death': (5, [(594, 706), (724, 918), (936, 1137)]),
    }
    SC = 0.72
    out = {}
    for name, (band, rects) in A.items():
        y0, y1, gy = bands[band]; fl = []
        for (x0, x1) in rects:
            crop = Image.fromarray(a[y0:y1, x0:x1].copy(), 'RGBA')
            c = np.array(crop).astype(int)
            R, G, B, AL = c[..., 0], c[..., 1], c[..., 2], c[..., 3]
            fire = (R > 190) & (G > 90) & (B < 140)
            body = (AL > 100) & ~fire
            ys, xs = np.nonzero(body)
            # anchor: median x of body pixels in the lower half of the body
            lowcut = np.percentile(ys, 45) if len(ys) else 0
            sel = ys >= lowcut
            ax = float(np.median(xs[sel])) if sel.any() else crop.width / 2
            t, bb = tight(crop)
            ox = (bb[0] - ax); oy = (bb[1] + y0 - gy)
            t = harden(scale_img(t, SC))
            fl.append((t, ox * SC, oy * SC))
        out[name] = fl
    return out

# ---------------- gif characters ----------------
def gif_frames(path):
    im = Image.open(path)
    return [f.convert('RGB') for f in ImageSequence.Iterator(im)], [f.info.get('duration', 100) for f in ImageSequence.Iterator(im)]

def gif_char(specs, target_h, nearest=False, keyfn=None, anchor_from=None, fixed=None, rgba=False, th=110, flip=()):
    """specs: {anim: (path, [frame indices])}. Each gif: anchor from its frame 0 (feet)."""
    out = {}; cache = {}
    for anim, (path, idx) in specs.items():
        if path not in cache:
            if rgba:
                keyed = [f.convert('RGBA') for f in ImageSequence.Iterator(Image.open(path))]
            else:
                frs, _ = gif_frames(path)
                keyed = [keyfn(f) for f in frs]
            if path in flip: keyed = [k.transpose(Image.FLIP_LEFT_RIGHT) for k in keyed]
            f0 = np.array(keyed[0])[..., 3] > 100
            ys, xs = np.nonzero(f0)
            top, bot = ys.min(), ys.max()
            h = bot - top
            low = ys > bot - h * 0.12
            ax = float((xs[low].min() + xs[low].max()) / 2)
            s = fixed if fixed else target_h / h
            cache[path] = (keyed, ax, bot, s)
        keyed, ax, bot, s = cache[path]
        fl = []
        for i in idx:
            t, bb = tight(keyed[i])
            ox, oy = bb[0] - ax, bb[1] - bot - 1
            ti = scale_img(t, s, nearest)
            if not nearest: ti = harden(ti, th)
            fl.append((ti, ox * s, oy * s))
        out[anim] = fl
    return out

def raven():
    k = key_magenta
    g1, g2, g3, g4, g5 = [U + n for n in ['3c8bce0b-image.gif', '4bea1350-image.gif', '50fbe1e6-image.gif', 'caf09428-image.gif', '75e8426a-image.gif']]
    return gif_char({
        'idle': (g5, [0, 1, 2, 3]),
        'run': (g3, [0, 1, 2, 3]),
        'runblade': (g4, [0, 1, 2, 3]),
        'moves1': (g1, list(range(8))),
        'moves2': (g2, list(range(8))),
    }, 88, keyfn=k)

def brawler():
    p = U + '60f84e46-image.gif'
    return gif_char({'all': (p, list(range(24)))}, 62, nearest=True, keyfn=lambda f: key_color(f, (192, 255, 238), 60))

def imp():
    p = U + '9a68703e-image.gif'
    return gif_char({'idle': (p, list(range(10)))}, 46, nearest=False, keyfn=lambda f: key_color(f, (4, 50, 71), 30))

def ronin():
    n = lambda k: U + k + '-image.gif'
    A0 = np.array(Image.open(n('e78ae581')).convert('RGBA'))[..., 3] > 100
    ys = np.nonzero(A0)[0]; sc = 104 / (ys.max() - ys.min())
    return gif_char({
        'idle': (n('e78ae581'), list(range(12))),
        'seal': (n('8b37299c'), list(range(12))),
        'enter': (n('4c75bb12'), list(range(23))),
        'exit': (n('f96e2ae0'), list(range(4))),
        'flip': (n('7574e212'), list(range(17))),
        'over': (n('45789ce4'), list(range(23))),
        'rise': (n('9e591be9'), list(range(17))),
        'cutter': (n('09b99291'), list(range(28))),
        'kick': (n('ab04265e'), list(range(11))),
    }, 104, fixed=sc, rgba=True, th=70, flip=(n('7574e212'), n('ab04265e')))

def b64(im):
    bio = io.BytesIO()
    if im.mode=='RGBA' and len(im.getcolors(1<<24) or [])>256:
        im = im.quantize(256, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.NONE)
    im.save(bio, 'PNG', optimize=True); return 'data:image/png;base64,' + base64.b64encode(bio.getvalue()).decode()

if __name__ == '__main__':
    assets = {}
    for name, fn in [('ronin', ronin), ('lion', lion), ('raven', raven), ('brawler', brawler), ('imp', imp)]:
        fr = fn(); atlas, meta = pack(fr)
        atlas.save(S + f'assets/{name}.png')
        assets[name] = {'img': b64(atlas), 'meta': meta}
        print(name, atlas.size, {k: len(v) for k, v in meta.items()})
    for k in ['det', 'boss']:
        assets[k] = b64(Image.open(S + f'assets/old_{k}.png'))
    assets['detMeta'] = json.load(open(S + 'assets/det_meta.json'))
    js = 'window.__ASSETS=' + json.dumps(assets, separators=(',', ':')) + ';'
    open(S + 'assets/assets.js', 'w').write(js)
    print('assets.js', len(js) // 1024, 'KB')
