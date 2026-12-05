# Pose pictures (owner 2026-12-05; Rifleman pilot). Each look's standing picture went to the Gemini 3 Pro image model
# (GMODEL=gemini-3-pro-image-preview, tools/gemini-art.py) twice: 'redraw this exact character AIMING' from the standing
# picture on magenta, then 'this exact picture one instant later, just after he fires' from the aim. This script cuts
# those (S = the folder holding ref-/aimP-/kickP2-<look>.png) and sizes each pose to its standing picture.
# Cut the generated Rifleman poses and write public/art/u/rifle/<look>-aim|kick.webp + their artmeta rows.
import os, json, numpy as np
from PIL import Image
from scipy import ndimage as nd
import sys
S = sys.argv[1]; ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
meta = json.load(open(f'{ROOT}/src/game/artmeta.json'))
def matte(path):
  im = np.asarray(Image.open(path).convert('RGB')).astype(np.float32)
  border = np.concatenate([im[:12].reshape(-1, 3), im[-12:].reshape(-1, 3), im[:, :12].reshape(-1, 3), im[:, -12:].reshape(-1, 3)])
  M = np.median(border, 0); d = np.sqrt(((im - M) ** 2).sum(2)); a = np.clip((d - 40) / 110, 0, 1)
  af = np.maximum(a, 1e-3)[..., None]; F = np.clip((im - (1 - af) * M) / af, 0, 255)
  sp = (1 - a)[..., None]; g = F[..., 1:2]
  for ch in (0, 2):
    c = F[..., ch:ch + 1]; F[..., ch:ch + 1] = np.where(sp > 0.05, np.minimum(c, np.maximum(g, c * (1 - sp))), c)
  lab, n = nd.label(nd.binary_opening(a > 0.15, structure=np.ones((5, 5))))
  sz = nd.sum(a > 0.15, lab, range(1, n + 1)); keep = np.isin(lab, [i + 1 for i in range(n) if sz[i] >= 0.05 * sz.max()])
  keep = nd.binary_dilation(keep, iterations=4); a = np.where(keep, a, 0)
  ys, xs = np.where(a > 0.08)
  rgba = np.dstack([F, a * 255]).astype(np.uint8)[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
  return Image.fromarray(rgba), im.shape[0]
looks = ['base'] + [f'p{p}t{t}' for p in range(3) for t in range(1, 6)]
for L in looks:
  idle = Image.open(f'{ROOT}/public/art/u/rifle/{L}.webp')
  ref, _ = matte(f'{S}/ref-{L}.png'); refH = Image.open(f'{S}/ref-{L}.png').height
  for kind, src in (('aim', f'aimP-{L}.png'), ('kick', f'kickP2-{L}.png')):
    im, H0 = matte(f'{S}/{src}')
    # same pixels per canvas: the idle picture filled ref.height of a refH canvas
    f = idle.height / ref.height * (refH / H0)
    im = im.resize((max(1, round(im.width * f)), max(1, round(im.height * f))), Image.LANCZOS)
    name = f'u/rifle/{L}-{kind}'
    im.save(f'{ROOT}/public/art/{name}.webp', 'WEBP', quality=82, method=6)
    a = np.asarray(im)[..., 3]; H = a.shape[0]
    bx = np.where((a[int(H * 0.9):] > 60).any(0))[0]; ax = round(float(bx.mean()) / im.width, 3)
    band = a[int(H * 0.15):int(H * 0.7)] > 140; cols = np.where(band.any(0))[0]
    mx = int(cols.max()); my = int(np.median(np.where(band[:, mx])[0]) + H * 0.15)
    meta[name] = [im.width, im.height, ax, 0.99, round(mx / im.width, 3), round(my / im.height, 3)]
    print(name, meta[name], 'idle', meta[f'u/rifle/{L}'][:2])
json.dump(meta, open(f'{ROOT}/src/game/artmeta.json', 'w'), separators=(',', ':'))
