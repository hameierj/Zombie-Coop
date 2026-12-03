# Cut every generated sheet and write the game's art: public/art/**.webp and src/game/artmeta.json.
# usage: python3 tools/art/build.py SHEETS_DIR   (needs numpy, pillow, scipy)
import sys, os, json, subprocess, shutil, numpy as np
from PIL import Image
SH = sys.argv[1]
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OUT = f'{ROOT}/public/art'; TMP = '/tmp/artcut'
CUT = f'{ROOT}/tools/art/cut.py'
meta = {}
BAD = {'prop/neon/4'}   # cuts that came out wrong (a square tile with grid lines): left out
ONLY = os.environ.get('ONLY')   # e.g. ONLY=prop/ rebuilds just those pictures and keeps the rest of artmeta.json
if ONLY: meta = json.load(open(f'{ROOT}/src/game/artmeta.json'))
def cut(sheet, rows, cols=None, extra=(), target=320):
  d = f'{TMP}/{sheet}'
  if not os.path.exists(f'{d}/meta.json'):
    args = ['python3', CUT, f'{SH}/{sheet}.png', d, str(rows), '--target', str(target)] + (['--cols', str(cols)] if cols else []) + list(extra)
    subprocess.run(args, check=True)
  return d, json.load(open(f'{d}/meta.json'))
def put(d, m, rc, name, h=None, q=82, f=None, trim=False):
  if ONLY and not name.startswith(ONLY): return
  if name in BAD: return
  if rc not in m['sprites']: print('  missing', d, rc, name); return
  im = Image.open(f'{d}/{rc}.png').convert('RGBA')
  s = dict(m['sprites'][rc])
  if trim:   # keep only the main piece(s): drops grid-line slivers and stray figures from neighbouring cells
    from scipy import ndimage as nd
    arr = np.asarray(im).copy(); al = arr[..., 3] > 60
    lab, n = nd.label(nd.binary_opening(al, structure=np.ones((9, 9))))
    if n:
      sz = nd.sum(al, lab, range(1, n + 1)); keep = np.isin(lab, [i + 1 for i in range(n) if sz[i] >= 0.2 * sz.max()])
      keep = nd.binary_dilation(keep, iterations=3); arr[..., 3] = np.where(keep, arr[..., 3], 0)
      ys, xs = np.where(arr[..., 3] > 20)
      im = Image.fromarray(arr).crop((xs.min(), ys.min(), xs.max() + 1, ys.max() + 1))
      b = np.asarray(im)[..., 3] > 60; bx = np.where(b[int(b.shape[0] * 0.85):].any(0))[0]
      s['ax'] = round(float(bx.mean()) / im.width, 3) if len(bx) else 0.5; s['ay'] = 0.98
  # f: one factor for a whole sheet (units and heroes, so every tier keeps the same scale); h: a height cap per sprite
  if f: im = im.resize((max(1, round(im.width * f)), max(1, round(im.height * f))), Image.LANCZOS)
  elif h and im.height > h: im = im.resize((max(1, round(im.width * h / im.height)), h), Image.LANCZOS)
  os.makedirs(os.path.dirname(f'{OUT}/{name}.webp'), exist_ok=True)
  im.save(f'{OUT}/{name}.webp', 'WEBP', quality=q, method=6)
  # gun tip: the right-most solid pixel in the middle band (muzzle flashes start there)
  a = np.asarray(im)[..., 3]; H = a.shape[0]
  band = a[int(H * 0.25):int(H * 0.8)] > 140
  cols = np.where(band.any(0))[0]
  mx = int(cols.max()) if len(cols) else im.width - 1
  my = int(np.median(np.where(band[:, mx])[0]) + H * 0.25) if len(cols) else H // 2
  meta[name] = [im.width, im.height, s['ax'], s['ay'], round(mx / im.width, 3), round(my / im.height, 3)]

SOLDIERS = 'pistol bow shotgun rifle sniper flamer grenade mg drone mortar tesla rail chemist comms banker farmer engineer zoo cryo heli plane'.split()
for cls in SOLDIERS:
  d, m = cut(cls, 3, 6); print(cls, m['rows'])
  put(d, m, 'r0c0', f'u/{cls}/base', f=0.8)
  for p in range(3):
    for t in range(1, 6): put(d, m, f'r{p}c{t}', f'u/{cls}/p{p}t{t}', f=0.8)
# heroes: rows of 5 power stages (some sheets drew 6: take the first four and the last)
GROUPS = [['kane', 'chad', 'ghost', 'mercy'], ['hale', 'jo', 'brick', 'cinder'], ['vera', 'pixel', 'nova', 'bertha'], ['fizz', 'static', 'baroness', 'giles'], ['wrench', 'wilde']]
for k, g in enumerate(GROUPS):
  n = [6, 6, 5, 5, 5][k]   # the first two sheets drew six stages a row
  d, m = cut(f'heroes{k}', len(g), n); print('heroes', k, m['rows'])
  pick = [0, 1, 2, 3, n - 1]
  for r, h in enumerate(g):
    for st, c in enumerate(pick): put(d, m, f'r{r}c{c}', f'h/{h}/{st}', f=0.8)
d, m = cut('airmisc', 3, 6); print('airmisc', m['rows'])
for st in range(5): put(d, m, f'r0c{st}', f'h/hawk/{st}', f=0.8); put(d, m, f'r1c{st}', f'h/ace/{st}', f=0.8)
put(d, m, 'r0c5', 'u/heli/pad', 256); put(d, m, 'r1c5', 'u/plane/pad', 256)
# zombies and bosses
d, m = cut('zombies', 3, '6,6,5'); print('zombies', m['rows'])
Z = [['green1', 'green2', 'green3', 'green4', 'green5', 'yellow'], ['burrower', 'red', 'black', 'white', 'purple', 'grey'], ['bloater', None, 'brute', 'juggernaut', 'abomination']]
for r, row in enumerate(Z):
  for c, n in enumerate(row):
    if n: put(d, m, f'r{r}c{c}', f'z/{n}', 300 if r == 2 and c >= 2 else 200)
d, m = cut('bosses', 2, 3, target=420); print('bosses', m['rows'])
for r, row in enumerate([['exploder', 'leaper', 'titan'], ['brood', 'screamer', 'juggernaut']]):
  for c, n in enumerate(row): put(d, m, f'r{r}c{c}', f'boss/{n}', 400)
d, m = cut('gadgets', 3, 4); print('gadgets', m['rows'])
for r, row in enumerate([['wire', 'mine', 'oil', 'light'], ['junk', 'tower', 'sandbag', 'sentry']]):
  for c, n in enumerate(row): put(d, m, f'r{r}c{c}', f'g/{n}', 200, trim=(n == 'sandbag'))
d, m = cut('projectiles', 4, 6, target=200); print('projectiles', m['rows'])
for r, row in enumerate([['bullet', 'arrow', 'grenade', 'flask', 'rocket', 'shell'], ['coin', 'bar', 'notes', 'nail', 'drone', 'slug'], [], ['eagle', 'ape', 'tiger', 'shard', 'canister', 'orb']]):
  for c, n in enumerate(row): put(d, m, f'r{r}c{c}', f'p/{n}', 128)
d, m = cut('fx', 3, 6, extra=['--black'], target=220); print('fx', m['rows'])
for r, row in enumerate([['muzzle', 'boom', 'puff', 'flamejet', 'flame', 'ring'], ['frost', 'ice', 'bolt', 'spark', 'beam', 'toxic'], ['smoke', 'sparks', 'glint', 'hit', 'gas', 'holy']]):
  for c, n in enumerate(row): put(d, m, f'r{r}c{c}', f'fx/{n}', 160)
d, m = cut('blocks', 2, 4); print('blocks', m['rows'])
for r, row in enumerate([['rock', 'pillar', 'pit', 'crater'], ['tent', 'stump', 'grave', 'wall']]):
  for c, n in enumerate(row): put(d, m, f'r{r}c{c}', f'b/{n}', 256)
LOOKS = 'street chem swamp badlands hive neon scrapyard graveyard forest beach snow carnival moon lava castle factory farm'.split()
for i in range(0, len(LOOKS), 3):
  grp = LOOKS[i:i + 3]
  d, m = cut(f'props{i // 3}', len(grp), 6, extra=['--nolines']); print('props', grp, m['rows'])
  for r, look in enumerate(grp):
    for c in range(6): put(d, m, f'r{r}c{c}', f'prop/{look}/{c}', 160, trim=True)
# seamless textures: a square from each half, made to tile by cross-fading it with itself shifted by half
def tileable(img, size=512):
  a = np.asarray(img.convert('RGB').resize((size, size), Image.LANCZOS)).astype(np.float32)
  b = np.roll(np.roll(a, size // 2, 0), size // 2, 1)
  t = np.linspace(-1, 1, size); w = np.minimum(1, (1 - np.maximum(np.abs(t)[:, None], np.abs(t)[None])) * 2.2)[..., None]
  return Image.fromarray((a * w + b * (1 - w)).astype(np.uint8))
def halves(sheet):
  im = Image.open(f'{SH}/{sheet}.png'); W, H = im.size; s = min(W // 2, H) - 40
  l = im.crop(((W // 2 - s) // 2, (H - s) // 2, (W // 2 - s) // 2 + s, (H - s) // 2 + s))
  r = im.crop((W // 2 + (W // 2 - s) // 2, (H - s) // 2, W // 2 + (W // 2 - s) // 2 + s, (H - s) // 2 + s))
  return l, r
os.makedirs(f'{OUT}/map', exist_ok=True)
for look in LOOKS:
  l, r = halves(f'tex-{look}')
  tileable(l).save(f'{OUT}/map/{look}-ground.webp', 'WEBP', quality=80); tileable(r).save(f'{OUT}/map/{look}-road.webp', 'WEBP', quality=80)
  meta[f'map/{look}-ground'] = [512, 512, 0, 0, 0, 0]; meta[f'map/{look}-road'] = [512, 512, 0, 0, 0, 0]
l, r = halves('liquids')
tileable(l).save(f'{OUT}/map/water.webp', 'WEBP', quality=80); tileable(r).save(f'{OUT}/map/lava.webp', 'WEBP', quality=80)
meta['map/water'] = [512, 512, 0, 0, 0, 0]; meta['map/lava'] = [512, 512, 0, 0, 0, 0]
json.dump(dict(sorted(meta.items())), open(f'{ROOT}/src/game/artmeta.json', 'w'), separators=(',', ':'))
print(len(meta), 'sprites')
