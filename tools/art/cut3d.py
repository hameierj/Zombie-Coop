# Cut soldier3d.py renders into game pictures (owner 2026-12-05: the 3D Rifleman).
# usage: python3 tools/art/cut3d.py LOOKSDIR PREFIX REFLOOK   e.g. ... looks u/rifle/3d b0-m1
# LOOKSDIR/<look>/d{0-4}.png + meta.json -> public/art/PREFIX/<look>-d{0-4}.webp, and PREFIX/<look>.webp (the
# three-quarter view, for cards and panels), and LOOKSDIR/<look>/<dir>-<frame>.png (meta-anim.json) -> PREFIX/<look>-<dir>-<frame>, with artmeta rows [w, h, feet x, feet y, muzzle x, muzzle y] (+ laser lens x, y). One scale for
# every look: REFLOOK's front view is as tall as the painted base picture (u/<cls>/base).
import os, sys, json, glob
from PIL import Image, ImageFilter, ImageEnhance
L, PRE, REF = sys.argv[1:4]; ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
meta = json.load(open(f'{ROOT}/src/game/artmeta.json'))
base = meta[f"{'/'.join(PRE.split('/')[:2])}/base"]
for k in [k for k in meta if k.startswith(PRE + '/')]: del meta[k]
os.makedirs(f'{ROOT}/public/art/{PRE}', exist_ok=True)
for f in glob.glob(f'{ROOT}/public/art/{PRE}/*.webp'): os.remove(f)
def outlined(p):
  im = Image.open(p).convert('RGBA'); a = im.split()[3]
  # punchier colour, to sit with the painted cartoon art (the renders come out soft and grey)
  rgb = ImageEnhance.Contrast(ImageEnhance.Color(im.convert('RGB')).enhance(1.3)).enhance(1.08); im = rgb.convert('RGBA'); im.putalpha(a)
  ol = a.filter(ImageFilter.MaxFilter(5 if im.width <= 700 else 7))   # a dark cartoon edge, ~2px at a 640 render
  dark = Image.new('RGBA', im.size, (24, 26, 22, 255)); dark.putalpha(ol); dark.alpha_composite(im); return dark
r = outlined(f'{L}/{REF}/d0.png'); b = r.getbbox()
f = base[1] * 0.98 / (b[3] - b[1])
n = 0
for d in sorted(os.listdir(L)):
  mp = f'{L}/{d}/meta.json'
  if not os.path.exists(mp): continue
  rm = json.load(open(mp))
  for x in ('q', 'o', 'anim'):   # (anim: the firing and reload frames, <dir>-f1 ... <dir>-r7, from ANIM=1)
    if os.path.exists(f'{L}/{d}/meta-{x}.json'): rm.update(json.load(open(f'{L}/{d}/meta-{x}.json')))
  # d0-d4 every 45°, for the 16-direction test q1 q3 q5 q7 in between (22.5°), for 32 o1 ... o15 (11.25°)
  for dn in [f'd{i}' for i in range(5)] + [k for k in ['q1', 'q3', 'q5', 'q7'] + [f'o{i}' for i in range(1, 16, 2)] if k in rm] + sorted(k for k in rm if '-' in k):
    di = int(dn[1]) if dn[0] == 'd' and len(dn) == 2 else -1
    im = outlined(f'{L}/{d}/{dn}.png'); W, H = im.size; x0, y0, x1, y1 = im.getbbox()
    c = im.crop((x0, y0, x1, y1)); c = c.resize((max(1, round(c.width * f)), max(1, round(c.height * f))), Image.LANCZOS)
    c = c.filter(ImageFilter.UnsharpMask(radius=1.2, percent=70, threshold=2))   # crisp after the big reduction
    m = rm[dn]; fx, fy = m['feet']; tx, ty = m['tip']
    row = [c.width, c.height] + [round(v, 3) for v in ((fx * W - x0) / (x1 - x0), (fy * H - y0) / (y1 - y0), (tx * W - x0) / (x1 - x0), (ty * H - y0) / (y1 - y0))]
    if 'lens' in m: lx, ly = m['lens']; row += [round((lx * W - x0) / (x1 - x0), 3), round((ly * H - y0) / (y1 - y0), 3)]   # the laser's lens
    for nm in [f'{PRE}/{d}-{dn}'] + ([f'{PRE}/{d}'] if di == 1 else []):
      c.save(f'{ROOT}/public/art/{nm}.webp', 'WEBP', quality=86, method=6); meta[nm] = row
    n += 1
json.dump(meta, open(f'{ROOT}/src/game/artmeta.json', 'w'), separators=(',', ':'))
print('wrote', n, 'pictures; scale', round(f, 3))
