# Every look of the 3D Rifleman (owner 2026-12-05): body by highest tier, gun by the path past tier 3, attachments by
# tiers 1, 2 and 4, and an Ultimate per path. Must match `rifleLook` in src/game/artlib.ts.
# NVG=1 (with ALL=1): every look again wearing night vision goggles, as <look>-nvg. QUART=1: the 32-direction in-betweens (o1 o3 ... o15). HALF=1: also the 16-direction in-betweens (q1 q3 q5 q7), after the main five.
# usage: python3 tools/art/rifle3d.py MODELDIR OUTDIR [parallel]   (MODELDIR has body0..3, ult1..3 rigs, gun-*, att-*)
import itertools, os, sys, subprocess, concurrent.futures as cf
def look(t, ult=None):
  if ult is not None:
    gun, atts = [('p1t5', ['laser', 'reddot', 'suppressor']), ('p2t5', ['drum']), ('m1', [])][ult]
    return f'u{ult}', (f'ult{ult + 1}', gun, atts)
  top = max(t); body = 3 if top >= 4 else 2 if top >= 2 else 1 if top >= 1 else 0
  gun = 'p1t5' if t[0] >= 5 else 'scar' if t[0] >= 3 else 'p2t5' if t[1] >= 5 else 'm4' if t[1] >= 3 else 'm1'
  a = set()
  if t[0] >= 1: a.add('reddot')
  if t[0] >= 2: a.add('suppressor')
  if t[0] >= 4: a.add('laser')
  if t[1] >= 1: a.add('extmag')
  if t[1] >= 2: a.discard('extmag'); a.add('drum')
  if t[1] >= 4 and gun != 'p2t5': a.add('bipod')
  a = sorted(a)
  return f'b{body}-{gun}' + ('-' + '.'.join(a) if a else ''), (f'body{body}', gun, a)
def all_looks():
  out = {}
  for t in itertools.product(range(6), repeat=3):
    s = sorted(t, reverse=True)
    if s[1] > 2 or s[2] > 0: continue
    n, v = look(t); out[n] = v
  for u in range(3): n, v = look(None, u); out[n] = v
  return out
if __name__ == '__main__':
  M, OUT = sys.argv[1], sys.argv[2]; P = int(sys.argv[3]) if len(sys.argv) > 3 else 4
  looks = all_looks(); print(len(looks), 'looks', flush=True)
  def go(item):
    n, (body, gun, atts) = item
    MF = 'meta-o.json' if os.environ.get('QUART') == '1' else 'meta-q.json' if os.environ.get('HALF') == '1' else 'meta.json'
    if os.environ.get('NVG') == '1': n += '-nvg'   # NVG=1 ALL=1: the night-vision set, every direction
    if os.path.exists(f'{OUT}/{n}/{MF}'): return n + ' skip'
    cmd = ['python3', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'soldier3d.py'), f'{M}/{body}-rig-rigged_character_glb_url.glb', f'{M}/gun-{gun}.glb', f'{OUT}/{n}'] + [f'{x}={M}/att-{x}.glb' for x in atts]
    r = subprocess.run(cmd, capture_output=True, text=True)
    return n + (' ok' if os.path.exists(f'{OUT}/{n}/{MF}') else ' FAIL ' + r.stderr[-300:])
  with cf.ThreadPoolExecutor(P) as ex:
    for r in ex.map(go, sorted(looks.items())): print(r, flush=True)
