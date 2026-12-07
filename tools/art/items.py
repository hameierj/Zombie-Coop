# Upgrade-button item pictures (owner 2026-12-05: show the attachment or kit a tier gives, not the whole soldier).
# usage: python3 tools/art/items.py CLS SRCDIR p0t1=file.png ...   -> public/art/u/CLS/item/p{p}t{t}.webp + artmeta rows
# The source's background (flat light grey, or magenta) is removed by flood fill from the edges.
import os, sys, json
import numpy as np
from PIL import Image
from collections import deque
CLS, SRC = sys.argv[1], sys.argv[2]; ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
meta = json.load(open(f'{ROOT}/src/game/artmeta.json')); os.makedirs(f'{ROOT}/public/art/u/{CLS}/item', exist_ok=True)
def cutout(p, tol=38):
  im = np.array(Image.open(p).convert('RGB')).astype(int); h, w, _ = im.shape
  bg = np.median(np.concatenate([im[0], im[-1], im[:, 0], im[:, -1]]), axis=0)
  near = np.abs(im - bg).sum(2) < tol
  if bg[0] > 200 and bg[2] > 200 and bg[1] < 80: near |= (im[..., 0] > 170) & (im[..., 2] > 170) & (im[..., 1] < 110)   # magenta
  out = np.zeros((h, w), bool); q = deque()
  for x in range(w):
    for y in (0, h - 1):
      if near[y, x] and not out[y, x]: out[y, x] = True; q.append((y, x))
  for y in range(h):
    for x in (0, w - 1):
      if near[y, x] and not out[y, x]: out[y, x] = True; q.append((y, x))
  while q:
    y, x = q.popleft()
    for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
      ny, nx = y + dy, x + dx
      if 0 <= ny < h and 0 <= nx < w and near[ny, nx] and not out[ny, nx]: out[ny, nx] = True; q.append((ny, nx))
  if bg[0] > 200 and bg[2] > 200 and bg[1] < 80:   # magenta: every magenta pixel goes, holes included, and pink fringes lose their tint
    mag = (im[..., 0] - im[..., 1] > 90) & (im[..., 2] - im[..., 1] > 90); out |= mag
  # drop stray pieces: smudges (no dark outline) and specks far smaller than the item
  from scipy import ndimage
  hole, nh = ndimage.label(near & ~out)   # background showing through enclosed gaps (inside a net or a trigger guard)
  if nh: hs = ndimage.sum(np.ones_like(hole), hole, np.arange(1, nh + 1)); out |= np.isin(hole, np.arange(1, nh + 1)[hs >= h * w * 0.002])
  lab, n = ndimage.label(~out)
  if n > 1:
    idx = np.arange(1, n + 1); size = ndimage.sum(np.ones_like(lab), lab, idx)
    dark = ndimage.mean((im.max(2) < 80).astype(float), lab, idx)   # share of dark outline pixels: items are outlined, smudges are not
    inked = dark >= 0.015; big = size[inked].max() if inked.any() else size.max()
    keep = inked & (size >= big * 0.04) if inked.any() else size == size.max()
    out |= ~np.isin(lab, idx[keep])
  a = Image.fromarray(np.where(out, 0, 255).astype('uint8'))
  rgba = Image.open(p).convert('RGBA'); rgba.putalpha(a); return rgba.crop(a.getbbox())
for arg in sys.argv[3:]:
  key, f = arg.split('=', 1)
  box = None
  if '@' in f: f, b = f.split('@'); box = [float(v) for v in b.split(',')]   # crop first: x0,y0,x1,y1 as 0-1
  src = os.path.join(SRC, f)
  if box:
    im = Image.open(src); W, H = im.size; im.crop((int(box[0] * W), int(box[1] * H), int(box[2] * W), int(box[3] * H))).save('/tmp/_item_crop.png'); src = '/tmp/_item_crop.png'
  c = cutout(src); c.thumbnail((240, 240), Image.LANCZOS)
  nm = f'u/{CLS}/item/{key}'; c.save(f'{ROOT}/public/art/{nm}.webp', 'WEBP', quality=88, method=6)
  meta[nm] = [c.width, c.height, 0.5, 1, 0.5, 0.5]; print(nm, c.size)
json.dump(meta, open(f'{ROOT}/src/game/artmeta.json', 'w'), separators=(',', ':'))
