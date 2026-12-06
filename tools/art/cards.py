# Painted menu pictures (owner 2026-12-06): cut Gemini's cartoon redraws of each 3D look (one figure on magenta per
# file) into public/art/u/<cls>/card/<look>.webp and artmeta.json.
# usage: python3 tools/art/cards.py PAINTED_DIR CLS
import sys, os, json, subprocess, glob, shutil
from PIL import Image
src, cls = sys.argv[1], sys.argv[2]
R = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.abspath(R + '/../..')
OUT = f'{ROOT}/public/art/u/{cls}/card'; os.makedirs(OUT, exist_ok=True)
mp = f'{ROOT}/src/game/artmeta.json'; meta = json.load(open(mp))
for f in sorted(glob.glob(src + '/*.png')):
  n = os.path.basename(f)[:-4]; tmp = f'/tmp/cardcut/{n}'; shutil.rmtree(tmp, ignore_errors=True)
  subprocess.run(['python3', R + '/cut.py', f, tmp, '1', '--target', '360'], check=True, capture_output=True)
  im = max((Image.open(g) for g in glob.glob(tmp + '/r*c*.png')), key=lambda i: i.width * i.height)   # the figure, not a stray speck
  if im.height > 360: im = im.resize((round(im.width * 360 / im.height), 360), Image.LANCZOS)
  im.save(f'{OUT}/{n}.webp', quality=88, method=6)
  meta[f'u/{cls}/card/{n}'] = [im.width, im.height, 0.5, 0.998, 0.99, 0.4]
  print(n, im.size, flush=True)
json.dump(meta, open(mp, 'w'), separators=(',', ':'))
