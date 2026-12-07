# Every look of a 3D soldier made from its approved designs (owner 2026-12-06; the Rifleman has its own, rifle3d.py): body
# by highest tier (1, 2-3, 4-5), weapon by the path at tier 3+ (g1/g2 path 1 at tiers 3/5, g3/g4 path 2, g5/g6 path 3, g0
# the starting one), and an Ultimate per path. Must match `gearLook` in src/game/artlib.ts.
# usage: python3 tools/art/unit3d.py CLS MODELDIR OUTDIR [parallel]   (MODELDIR has body0..3-rig.glb, ult0..2-rig.glb, g0..g6.glb)
# How each holds its weapon (HOLD for soldier3d.py, the weapon's length in metres; the Pistoleer's Rapid path is akimbo).
HOLD = {'pistol': ('pistol', 0.36), 'shotgun': ('rifle', 1.0), 'sniper': ('rifle', 1.25), 'flamer': ('rifle', 1.0),
        'mg': ('rifle', 1.15), 'grenade': ('rifle', 0.9), 'rail': ('rifle', 1.2)}
AKIMBO = {'pistol': ('g3', 'g4')}
# Items that are not held (the Machine Gunner's sandbag nest and bunker): the soldier keeps his starting gun in those looks.
GUNSUB = {'mg': {'g5': 'g0', 'g6': 'g0'}}
import itertools, os, sys, subprocess, concurrent.futures as cf
def look(t, ult=None):
  if ult is not None: return f'u{ult}', (f'ult{ult}', f'g{2 + 2 * ult}')
  top = max(t); body = 3 if top >= 4 else 2 if top >= 2 else 1 if top >= 1 else 0
  g = 0
  for p in range(3):
    if t[p] >= 3: g = (2 if t[p] >= 5 else 1) + 2 * p
  return f'b{body}-g{g}', (f'body{body}', f'g{g}')
def all_looks():
  out = {}
  for t in itertools.product(range(6), repeat=3):
    s = sorted(t, reverse=True)
    if s[1] > 2 or s[2] > 0: continue
    n, v = look(t); out[n] = v
  for u in range(3): n, v = look(None, u); out[n] = v
  return out
if __name__ == '__main__':
  C, M, OUT = sys.argv[1:4]; P = int(sys.argv[4]) if len(sys.argv) > 4 else 2; hold, glen = HOLD[C]
  looks = all_looks(); print(len(looks), 'looks', flush=True)
  def go(item):
    n, (body, gun) = item
    if os.path.exists(f'{OUT}/{n}/meta-o.json'): return n + ' skip'
    env = dict(os.environ, HOLD=hold, GUNLEN=str(glen), ALL='1', AKIMBO='1' if gun in AKIMBO.get(C, ()) else '0')
    cmd = ['python3', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'soldier3d.py'), f'{M}/{body}-rig.glb', f'{M}/{GUNSUB.get(C, {}).get(gun, gun)}.glb', f'{OUT}/{n}']
    r = subprocess.run(cmd, capture_output=True, text=True, env=env)
    return n + (' ok' if os.path.exists(f'{OUT}/{n}/meta-o.json') else ' FAIL ' + r.stderr[-300:])
  with cf.ThreadPoolExecutor(P) as ex:
    for r in ex.map(go, sorted(looks.items())): print(r, flush=True)
