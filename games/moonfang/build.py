"""Embed the sprites into one self-contained index.html (works offline and as a single-file artifact)."""
import base64, json, pathlib
root = pathlib.Path(__file__).parent
b64 = lambda n: 'data:image/png;base64,' + base64.b64encode((root / 'assets' / n).read_bytes()).decode()
assets = dict(det=b64('det.png'), wolf=b64('wolf.png'), boss=b64('boss.png'),
              meta=json.loads((root / 'assets' / 'detective-frames.json').read_text()),
              sword=dict(json.loads((root / 'assets' / 'sword_walk.json').read_text()), img=b64('sword_walk.png')))
html = (root / 'src' / 'game.html').read_text().replace('%%ASSETS%%', json.dumps(assets))
(root / 'index.html').write_text(html)
print('wrote index.html', len(html), 'bytes')
