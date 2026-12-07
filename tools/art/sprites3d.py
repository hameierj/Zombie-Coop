# Turn render3d.py output into game pictures: crop, a dark cartoon outline, one shared scale, feet anchors.
# usage: python3 tools/art/sprites3d.py RENDERDIR NAME REFNAME   e.g. ... r z/green1 z/green1
# env KIND=x writes NAME-x<dir>-<frame> (a death) instead of the walk's -w; SCALE=f sets the scale (a death rendered with
# render3d DEATH=1 has the walk's size per metre, so pass the scale the walk printed)
# writes public/art/NAME-w<dir>-<frame>.webp and their artmeta rows (sized so the figure is as tall as REFNAME).
import os, sys, json, glob, numpy as np
from PIL import Image, ImageFilter
R, NAME, REF = sys.argv[1:4]; ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
meta = json.load(open(f'{ROOT}/src/game/artmeta.json')); rm = json.load(open(f'{R}/meta.json'))
KIND = os.environ.get('KIND', 'w')
for k in [k for k in meta if k.startswith(f'{NAME}-{KIND}')]: del meta[k]
for f in glob.glob(f'{ROOT}/public/art/{NAME}-{KIND}*.webp'): os.remove(f)
ims = {}
for key in rm['frames']:
  im = Image.open(f'{R}/{key}.png').convert('RGBA')
  a = im.split()[3]; ol = a.filter(ImageFilter.MaxFilter(7))   # outline: the silhouette grown by 3px, in dark green-black
  dark = Image.new('RGBA', im.size, (24, 30, 20, 255)); dark.putalpha(ol)
  dark.alpha_composite(im); ims[key] = dark
hs = [ims[k].getbbox()[3] - ims[k].getbbox()[1] for k in ims if k.startswith('d0-')]
f = float(os.environ['SCALE']) if os.environ.get('SCALE') else meta[REF][1] * 0.98 / float(np.median(hs))
for key, im in ims.items():
  x0, y0, x1, y1 = im.getbbox(); c = im.crop((x0, y0, x1, y1)); c = c.resize((max(1, round(c.width * f)), max(1, round(c.height * f))), Image.LANCZOS)
  fx, fy = rm['frames'][key]; W, H = im.size
  ax, ay = (fx * W - x0) / (x1 - x0), (fy * H - y0) / (y1 - y0)
  d, k = key[1:].split('-'); nm = f'{NAME}-{KIND}{d}-{k}'
  c.save(f'{ROOT}/public/art/{nm}.webp', 'WEBP', quality=86, method=6)
  # (ay can be past 1: the render pins the head, so the anchor sits below the feet while they are off the ground)
  meta[nm] = [c.width, c.height, round(ax, 3), round(ay, 3), round(ax, 3), 0.5] + ([rm['stride']] if KIND == 'w' and rm.get('stride') else [])   # (7th: the cycle's stride in heights)
json.dump(meta, open(f'{ROOT}/src/game/artmeta.json', 'w'), separators=(',', ':'))
print('wrote', len(ims), 'frames; scale', round(f, 3))
