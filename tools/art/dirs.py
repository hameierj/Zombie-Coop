# 2.5D pilot (owner 2026-12-05): 8-direction pictures made with the Gemini 3 Pro image model from our own art.
# Writes public/art/u/rifle/base-d{0-4}.webp (aiming: 0 down, 1 down-right, 2 right, 3 up-right, 4 up; the left side is
# mirrored in the game) and public/art/z/green1-w{0-4}-{frame}.webp (walk cycles), plus their artmeta rows.
# usage: python3 tools/art/dirs.py FOLDER (rifle-dirs.png, green1-walk.png, walk-S.png, walk-N.png, walks.png)
import os, sys, json, numpy as np
from PIL import Image
from scipy import ndimage as nd
S = sys.argv[1]; ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
meta = json.load(open(f'{ROOT}/src/game/artmeta.json'))
def matte(arr):
  im = arr.astype(np.float32); M = np.array([255, 0, 255.])
  d = np.sqrt(((im - M) ** 2).sum(2)); a = np.clip((d - 50) / 110, 0, 1)
  af = np.maximum(a, 1e-3)[..., None]; F = np.clip((im - (1 - af) * M) / af, 0, 255)
  sp = (1 - a)[..., None]; g = F[..., 1:2]
  for ch in (0, 2):   # take the magenta spill out of the edges
    c = F[..., ch:ch + 1]; F[..., ch:ch + 1] = np.where(sp > 0.05, np.minimum(c, np.maximum(g, c * (1 - sp))), c)
  return F, a
def figures(path, box=None):
  im = np.asarray(Image.open(path).convert('RGB'))
  if box: im = im[box[1]:box[3], box[0]:box[2]]
  F, a = matte(im); lab, n = nd.label(nd.binary_closing(a > 0.3, iterations=2))
  out = []
  for i, sl in enumerate(nd.find_objects(lab)):
    if sl[0].stop - sl[0].start < im.shape[0] * 0.12: continue
    m = nd.binary_dilation(lab[sl] == i + 1, iterations=3)
    out.append((sl[0].start, sl[1].start, np.dstack([F[sl], a[sl] * 255 * m]).astype(np.uint8)))
  rows = []
  for f in sorted(out, key=lambda t: t[0]):
    if rows and abs(rows[-1][0][0] - f[0]) < im.shape[0] * 0.1: rows[-1].append(f)
    else: rows.append([f])
  return [f[2] for r in rows for f in sorted(r, key=lambda t: t[1])]
def grid(path, row, n, start, count):
  im = np.asarray(Image.open(path).convert('RGB')); w = im.shape[1] / n; res = []
  for i in range(count):
    F, a = matte(im[row * 256:row * 256 + 256, int((start + i) * w):int((start + i + 1) * w)])
    lab, k = nd.label(a > 0.3); sz = nd.sum(a > 0.3, lab, range(1, k + 1)); m = nd.binary_dilation(lab == int(np.argmax(sz)) + 1, iterations=3)
    ys, xs = np.where(m & (a > 0.05)); sl = (slice(ys.min(), ys.max() + 1), slice(xs.min(), xs.max() + 1))
    res.append(np.dstack([F[sl], (a * 255 * m)[sl]]).astype(np.uint8))
  return res
def save(name, arrs, target, tip=None, torso=False):
  hs = [x.shape[0] for x in arrs]; f = target / float(np.median(hs))
  for k, x in enumerate(arrs):
    im = Image.fromarray(x); im = im.resize((max(1, round(im.width * f)), max(1, round(im.height * f))), Image.LANCZOS)
    nm = name(k); im.save(f'{ROOT}/public/art/{nm}.webp', 'WEBP', quality=84, method=6)
    a = np.asarray(im)[..., 3]; H, W = a.shape
    bx = np.where((a[int(H * 0.88):] > 60).any(0))[0]; ax = round(float(bx.mean()) / W, 3)
    if torso: ax = round(float(np.where(a[int(H * 0.03):int(H * 0.2)] > 140)[1].mean()) / W, 3)   # (walk frames: line them up on the head, or a zombie walking down the screen shuffles from side to side)
    tx, ty = tip(a) if tip else (ax, 0.5)
    meta[nm] = [W, H, ax, 0.99, round(float(tx), 3), round(float(ty), 3)]; print(nm, meta[nm])
# --- the Rifleman, aiming, five ways ---
def tipper(d):
  def t(a):
    H, W = a.shape; ys, xs = np.where(a[: int(H * 0.75)] > 140)
    if d == 0: return 0.5, 0.5   # aiming at the viewer: the muzzle is in front of the chest
    score = {1: xs + 0.6 * ys, 2: xs - 0.2 * ys, 3: xs - 0.8 * ys, 4: -ys + 0.0 * xs}[d]
    i = int(np.argmax(score)); return xs[i] / W, ys[i] / H
  return t
R = figures(f'{S}/rifle-dirs.png'); assert len(R) == 5, len(R)
base = meta['u/rifle/base']
for d in range(5): save(lambda k, d=d: f'u/rifle/base-d{d}', [R[d]], base[1] * 0.96, tipper(d))
# --- the level-1 green, walking ---
g = meta['z/green1']; tgt = g[1] * 0.98
# (owner 2026-12-05: arms always raised forward the same way in every direction) one 2K sheet, a row per direction
G = figures(f'{S}/v2/grid-a.png'); assert len(G) == 20, len(G)
rows = [G[r * 4:r * 4 + 4] for r in range(5)]
# (owner 2026-12-05: the front walk barely moved) a front sheet with a big knee lift: left knee up, stance, the same
# frame mirrored for the right knee, stance
Fr = figures(f'{S}/v2/front-a.png'); assert len(Fr) == 4, len(Fr)
rows[0] = [Fr[0], Fr[1], np.ascontiguousarray(Fr[0][:, ::-1]), Fr[3]]
for d, fr in enumerate(rows):
  print('dir', d, len(fr), 'frames'); save(lambda k, d=d: f'z/green1-w{d}-{k}', fr, tgt, torso=True)
json.dump(meta, open(f'{ROOT}/src/game/artmeta.json', 'w'), separators=(',', ':'))
