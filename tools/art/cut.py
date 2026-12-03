# Cut a generated sprite sheet (figures on flat magenta, or glowing effects on black) into separate sprites.
# usage: python3 cut.py SHEET.png OUTDIR ROWS [--black] [--target PX]
# Writes OUTDIR/r{row}c{col}.png (trimmed RGBA), OUTDIR/meta.json (per sprite: w, h, anchor ax/ay as 0-1 of the
# trimmed image, feet on the row's baseline) and OUTDIR/contact.jpg (numbered, to check the split).
import sys, os, json, numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd

src, outdir, rows = sys.argv[1], sys.argv[2], int(sys.argv[3])
black = '--black' in sys.argv
target = int(sys.argv[sys.argv.index('--target') + 1]) if '--target' in sys.argv else 320
os.makedirs(outdir, exist_ok=True)
_im = Image.open(src).convert('RGB')
if _im.width > 3000: _im = _im.resize((_im.width // 2, _im.height // 2), Image.LANCZOS)   # half size: plenty for 256 px sprites, 4x faster
im = np.asarray(_im).astype(np.float32)
H, W, _ = im.shape

if black:
  # additive effects: alpha from brightness, colour un-premultiplied
  a = np.clip(im.max(2) / 255 * 1.15, 0, 1)
  F = np.clip(im / np.maximum(a, 1e-3)[..., None], 0, 255)
else:
  border = np.concatenate([im[:12].reshape(-1, 3), im[-12:].reshape(-1, 3), im[:, :12].reshape(-1, 3), im[:, -12:].reshape(-1, 3)])
  M = np.median(border, 0)
  d = np.sqrt(((im - M) ** 2).sum(2))
  a = np.clip((d - 40) / 110, 0, 1)
  af = np.maximum(a, 1e-3)[..., None]
  F = np.clip((im - (1 - af) * M) / af, 0, 255)
  # what is left of the magenta in soft edges: pull red and blue down toward green
  sp = (1 - a)[..., None]
  g = F[..., 1:2]
  for ch in (0, 2):
    c = F[..., ch:ch + 1]
    F[..., ch:ch + 1] = np.where(sp > 0.05, np.minimum(c, np.maximum(g, c * (1 - sp))), c)
if '--nolines' in sys.argv:   # thin grid lines drawn between cells: open them away
  solid = nd.binary_opening(a > 0.15, structure=np.ones((7, 7)))
  a = np.where(nd.binary_dilation(solid, iterations=4), a, 0)
rgba = np.dstack([F, a * 255]).astype(np.uint8)

mask = a > 0.15
core = a > (0.35 if black else 0.6)
lab, n = nd.label(nd.binary_dilation(core, iterations=4))
sizes = nd.sum(core, lab, range(1, n + 1))
order = np.argsort(-sizes)
# the figures: components at least 12% the size of a typical big one
typical = np.median(sizes[order[:max(rows * 3, 1)]]) if n else 0
big = [int(i) + 1 for i in order if sizes[i] > 0.12 * typical]
cent = {b: nd.center_of_mass(core, lab, b) for b in big}
# rows: 1-D k-means on the centre heights
ys = np.array([cent[b][0] for b in big])
cs = np.linspace(ys.min(), ys.max(), rows) if rows > 1 else np.array([ys.mean()])
for _ in range(30):
  k = np.argmin(np.abs(ys[:, None] - cs[None]), 1)
  cs = np.array([ys[k == r].mean() if (k == r).any() else cs[r] for r in range(rows)])
rowof = {b: int(k[i]) for i, b in enumerate(big)}
_w = sys.argv[sys.argv.index('--cols') + 1] if '--cols' in sys.argv else '0'
wants = [int(x) for x in _w.split(',')]   # one count for every row, or one per row
def width(b):
  xs = np.where(lab == b)[1]; return xs.max() - xs.min()
def split(b, parts, r):
  yy, xx = np.where(lab == b)
  cx = np.percentile(xx, np.linspace(100 / parts / 2, 100 - 100 / parts / 2, parts))
  for _ in range(25):
    kk = np.argmin(np.abs(xx[:, None] - cx[None]), 1)
    cx = np.array([xx[kk == j].mean() if (kk == j).any() else cx[j] for j in range(parts)])
  for j in range(1, parts):
    nl = lab.max() + 1; lab[yy[kk == j], xx[kk == j]] = nl; big.append(nl); rowof[nl] = r
for r in range(rows):
  want = wants[r] if len(wants) > 1 else wants[0]
  rb = [b for b in big if rowof[b] == r]
  if not rb: continue
  if want:
    # a regular grid: the row's cells are evenly spaced across its extent; each piece goes to the nearest cell centre,
    # and a blob that spans two or more centres (figures whose glows touch) is split pixel by pixel
    allx = np.concatenate([np.where(lab == b)[1] for b in rb])
    x0, x1 = np.percentile(allx, 0.5), np.percentile(allx, 99.5)
    cc = x0 + (np.arange(want) + 0.5) * (x1 - x0) / want
    cells = {}
    for b in rb:
      yy, xx = np.where(lab == b)
      inside = [j for j in range(want) if xx.min() + 0.1 * (x1 - x0) / want < cc[j] < xx.max() - 0.1 * (x1 - x0) / want]
      if len(inside) >= 2:
        kk = np.argmin(np.abs(xx[:, None] - cc[None]), 1)
        for j in set(kk.tolist()):
          sel = kk == j
          if j in cells: lab[yy[sel], xx[sel]] = cells[j]
          else:
            nl = lab.max() + 1; lab[yy[sel], xx[sel]] = nl; cells[j] = nl; big.append(nl); rowof[nl] = r
        big.remove(b)
      else:
        j = int(np.argmin(np.abs(cc - xx.mean())))
        if j in cells: lab[lab == b] = cells[j]; big.remove(b)
        else: cells[j] = b
    # still short (a figure that fell into its neighbour's cell): split the widest piece
    while len([b for b in big if rowof[b] == r]) < want:
      rb = [b for b in big if rowof[b] == r]; split(max(rb, key=width), 2, r)
  elif len(rb) >= 2:
    ws = {b: width(b) for b in rb}; mw = np.median(list(ws.values()))
    for b in rb:
      parts = int(round(ws[b] / mw))
      if parts >= 2 and ws[b] >= 1.6 * mw: split(b, parts, r)
cent = {b: nd.center_of_mass(core, lab, b) for b in big}
# every other labelled pixel (sparks, snowflakes, a drone beside its pilot) joins the nearest figure
owner0 = np.where(np.isin(lab, big), lab, 0)
_, (iy, ix) = nd.distance_transform_edt(owner0 == 0, return_indices=True)
owner = np.where(mask | (a > 0.02), owner0[iy, ix], 0)
grid = [sorted([b for b in big if rowof[b] == r], key=lambda b: cent[b][1]) for r in range(rows)]
cellH = H / rows
k = target / cellH          # one scale for the whole sheet, so sizes stay comparable
meta = {}
cs_ = []
for r, row in enumerate(grid):
  # the row's baseline: the median bottom of its figures' solid parts
  bots = []
  for b in row:
    yy = np.where((owner == b) & core)[0]; bots.append(yy.max())
  base = float(np.median(bots)) if bots else 0
  for c, b in enumerate(row):
    m = (owner == b) & (a > 0.02)
    yy, xx = np.where(m)
    y0, y1, x0, x1 = yy.min(), yy.max() + 1, xx.min(), xx.max() + 1
    piece = rgba[y0:y1, x0:x1].copy(); piece[..., 3] = np.where(m[y0:y1, x0:x1], piece[..., 3], 0)
    # the anchor: feet on the baseline, centred on the legs (the solid part of the bottom third)
    feet = min(max(bots[c], base), y1 - 1) if not black else (y0 + y1) / 2
    ly, lx = np.where(((owner == b) & core)[y0:y1, x0:x1])
    low = ly > (ly.max() - (ly.max() - ly.min()) * 0.3) if len(ly) else []
    axp = float(np.median(lx[low])) if len(ly) and not black else (x1 - x0) / 2
    img = Image.fromarray(piece)
    w2, h2 = max(1, round(img.width * k)), max(1, round(img.height * k))
    img = img.resize((w2, h2), Image.LANCZOS)
    name = f'r{r}c{c}'
    img.save(f'{outdir}/{name}.png')
    meta[name] = {'w': w2, 'h': h2, 'ax': round(axp / (x1 - x0), 3), 'ay': round((feet - y0) / (y1 - y0), 3)}
json.dump({'sheet': os.path.basename(src), 'rows': [len(r) for r in grid], 'k': k, 'sprites': meta}, open(f'{outdir}/meta.json', 'w'), indent=0)
# contact sheet to check the split
CW = 180
cols = max(len(r) for r in grid)
C = Image.new('RGB', (CW * cols, CW * rows), (40, 44, 52)); dr = ImageDraw.Draw(C)
for r, row in enumerate(grid):
  for c in range(len(row)):
    t = Image.open(f'{outdir}/r{r}c{c}.png'); t.thumbnail((CW - 10, CW - 24)); C.paste(t, (c * CW + 5, r * CW + 18), t)
    dr.text((c * CW + 4, r * CW + 2), f'r{r}c{c}', fill=(255, 255, 0))
C.save(f'{outdir}/contact.jpg', quality=80)
print(src, 'rows', [len(r) for r in grid])
