# Cut one-figure-per-file paintings (on magenta) into the unit pictures the game uses: public/art/u/<cls>/<name>.webp
# (base, p{p}t{t}, u{p} for an Ultimate) and their artmeta.json entries [w, h, feet x, feet y, gun tip x, gun tip y].
# Every picture of a unit is sized to the same figure height as its base (Ultimates 8% taller), so tiers keep one scale.
# usage: python3 tools/art/tiers.py PAINT_DIR [cls ...]   (PAINT_DIR/<cls>/<name>.png)
import sys, os, json, glob, numpy as np
from PIL import Image
from scipy import ndimage as nd
src = sys.argv[1]
R = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.abspath(R + '/../..')
mp = f'{ROOT}/src/game/artmeta.json'; meta = json.load(open(mp))
H0 = {'heli': 190, 'plane': 200}   # target picture heights; soldiers 236 (the old painted sheets' size)
def cut(f):   # one figure per file: key out the flat background (as cut.py does), keep the big pieces, crop
  im = np.asarray(Image.open(f).convert('RGB')).astype(np.float32)
  border = np.concatenate([im[:12].reshape(-1, 3), im[-12:].reshape(-1, 3), im[:, :12].reshape(-1, 3), im[:, -12:].reshape(-1, 3)])
  M = np.median(border, 0); d = np.sqrt(((im - M) ** 2).sum(2))
  a = np.clip((d - 40) / 110, 0, 1); af = np.maximum(a, 1e-3)[..., None]
  F = np.clip((im - (1 - af) * M) / af, 0, 255)
  sp = (1 - a)[..., None]; g = F[..., 1:2]
  for ch in (0, 2):   # what is left of the magenta in soft edges: pull red and blue down toward green
    c = F[..., ch:ch + 1]; F[..., ch:ch + 1] = np.where(sp > 0.05, np.minimum(c, np.maximum(g, c * (1 - sp))), c)
  arr = np.dstack([F, a * 255]).astype(np.uint8)
  al = arr[..., 3] > 60
  lab, n = nd.label(al)
  if n > 1:   # drop stray specks, keep the figure and anything big beside it
    sz = nd.sum(al, lab, range(1, n + 1)); keep = np.isin(lab, [i + 1 for i in range(n) if sz[i] >= 0.02 * sz.max()])
    keep = nd.binary_dilation(keep, iterations=2); arr[..., 3] = np.where(keep, arr[..., 3], 0)
  ys, xs = np.where(arr[..., 3] > 20)
  return Image.fromarray(arr).crop((xs.min(), ys.min(), xs.max() + 1, ys.max() + 1))
for cls in (sys.argv[2:] or sorted(os.listdir(src))):
  out = f'{ROOT}/public/art/u/{cls}'
  for f in sorted(glob.glob(f'{src}/{cls}/*.png')):
    name = os.path.basename(f)[:-4]
    im = cut(f)
    h = round(H0.get(cls, 236) * (1.08 if name.startswith('u') else 1))
    im = im.resize((max(1, round(im.width * h / im.height)), h), Image.LANCZOS)
    b = np.asarray(im)[..., 3] > 60; bx = np.where(b[int(b.shape[0] * 0.85):].any(0))[0]
    ax = round(float(bx.mean()) / im.width, 3) if len(bx) else 0.5
    a = np.asarray(im)[..., 3]; Hh = a.shape[0]   # gun tip: the right-most solid pixel in the middle band
    band = a[int(Hh * 0.25):int(Hh * 0.8)] > 140; cols = np.where(band.any(0))[0]
    mx = int(cols.max()) if len(cols) else im.width - 1
    my = int(np.median(np.where(band[:, mx])[0]) + Hh * 0.25) if len(cols) else Hh // 2
    im.save(f'{out}/{name}.webp', 'WEBP', quality=84, method=6)
    meta[f'u/{cls}/{name}'] = [im.width, im.height, ax, 0.998, round(mx / im.width, 3), round(my / im.height, 3)]
    print(cls, name, im.size, flush=True)
json.dump(meta, open(mp, 'w'), separators=(',', ':'))
