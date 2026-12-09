# Every look of a 3D soldier made from its approved designs (owner 2026-12-06; the Rifleman has its own, rifle3d.py): body
# by highest tier (1, 2-3, 4-5), weapon by the path at tier 3+ (g1/g2 path 1 at tiers 3/5, g3/g4 path 2, g5/g6 path 3, g0
# the starting one), and an Ultimate per path. Must match `gearLook` in src/game/artlib.ts.
# usage: python3 tools/art/unit3d.py CLS MODELDIR OUTDIR [parallel]   (MODELDIR has body0..3-rig.glb, ult0..2-rig.glb, g0..g6.glb;
#   attachment models in ATTDIR, default MODELDIR/../att)
# How each holds its weapon (HOLD for soldier3d.py, the weapon's length in metres; the Pistoleer's Rapid path is akimbo).
HOLD = {'pistol': ('pistol', 0.36), 'shotgun': ('rifle', 1.0), 'sniper': ('rifle', 1.25), 'flamer': ('rifle', 1.0),
        'mg': ('rifle', 1.15), 'grenade': ('rifle', 0.9), 'rail': ('rifle', 1.2), 'tesla': ('rifle', 1.1),
        'bow': ('bow', 0.85), 'mortar': ('ground', 0.75), 'drone': ('drone', 0.55),
        'chemist': ('rifle', 0.9), 'farmer': ('rifle', 1.5), 'engineer': ('pistol', 0.45),
        'banker': ('throw', 0.12), 'comms': ('throw', 0.22), 'zoo': ('throw', 0.3),
        'cryo': ('rifle', 0.55)}   # a coin to flick, a radio to talk into, a parrot on the hand
# a weapon that is held differently from the unit's own, or is its own size (the Archer's crossbows are shouldered; the
# Mortar's ground weapons and the Drone Op's drones each have their own length)
HOLDG = {'bow': {'g2': ('rifle', 0.95), 'g3': ('rifle', 0.9), 'g4': ('rifle', 1.0)},
         'mortar': {'g1': ('ground', 0.8), 'g2': ('ground', 1.5), 'g3': ('ground', 1.1), 'g4': ('ground', 1.7), 'g5': ('ground', 0.8), 'g6': ('ground', 0.85)},
         'cryo': {'g1': ('pistol', 0.35), 'g2': ('rifle', 0.95), 'g3': ('throw', 0.4), 'g5': ('rifle', 0.65)},   # the Handyman: drill, chainsaw, cable coil, frosted wrench
         'farmer': {'g1': ('rifle', 1.4), 'g2': ('rifle', 1.6)},
         'chemist': {'g0': ('throw', 0.3), 'g1': ('rifle', 0.7), 'g5': ('throw', 0.36), 'g6': ('throw', 0.36)},
         'drone': {'g1': ('drone', 0.65), 'g2': ('drone', 0.75), 'g3': ('drone', 0.7), 'g4': ('drone', 0.85), 'g5': ('drone', 0.6), 'g6': ('drone', 0.9)}}
AKIMBO = {'pistol': ('g3', 'g4')}
# Items that are not held (the Machine Gunner's sandbag nest and bunker, the Tesla's coil towers): the soldier keeps his starting gun in those looks.
GUNSUB = {'mg': {'g5': 'g0', 'g6': 'g0'}, 'farmer': {'g3': 'g0', 'g4': 'g0', 'g5': 'g0', 'g6': 'g0'},
          'engineer': {f'g{i}': 'g0' for i in range(1, 7)}, 'banker': {f'g{i}': 'g0' for i in range(1, 7)},
          'comms': {f'g{i}': 'g0' for i in range(1, 7)}, 'zoo': {f'g{i}': 'g0' for i in range(1, 7)}, 'cryo': {'g4': 'g0', 'g6': 'g0'}, 'tesla': {'g5': 'g0', 'g6': 'g0'}}
# Things that stand behind the soldier instead (PROP for soldier3d.py, metres tall; under 0.6 m in front, at his feet), as in their painted pictures: the
# Farmer's tractor, machine, dogs, barn; the Engineer's traps and machines (she keeps her nail gun).
PROP = {'farmer': {'g3': 1.25, 'g4': 1.3, 'g5': 0.55, 'g6': 1.5},
        'engineer': {'g1': 0.55, 'g2': 0.9, 'g3': 1.0, 'g4': 1.0, 'g5': 1.1, 'g6': 0.8},   # traps, shredders, sentry, turret nest
        'banker': {'g1': 1.0, 'g2': 1.1, 'g3': 0.45, 'g4': 0.9, 'g5': 1.6, 'g6': 0.45},   # bank, bank, briefcase, vault, the heavy, gold case
        'comms': {'g1': 1.5, 'g2': 1.0, 'g3': 1.0, 'g4': 0.8, 'g5': 1.2, 'g6': 1.4},     # mast, command tent, drum kit, war drums, camera, dish
        'zoo': {'g1': 0.9, 'g2': 1.1, 'g3': 0.7, 'g4': 0.9, 'g5': 1.6, 'g6': 1.7},      # tiger, sabre-tooth, eagle, phoenix, gorillas
        'cryo': {'g4': 0.8, 'g6': 1.6}}   # the Handyman's cable reel and walk-in freezer
# guns whose muzzle is the thicker end (a big flash hider and a slim wooden stock fool the thickness test)
FLIPGUN = {'mortar': {'g4'}, 'farmer': {'g1', 'g2'}}   # the rocket truck: rockets drawn pointing left; the Farmer's scythes: drawn upright, blade at the top
# Attachments a tier puts on the gun (owner 2026-12-07: like the Rifleman's, they show on the unit): (path, tier, part).
# They stay on through later guns. An Ultimate keeps its own path's parts. Must match `ATT3D` in src/game/artlib.ts.
ATT = {'pistol': [(0, 4, 'reddot'), (1, 2, 'extmag'), (2, 1, 'laser'), (2, 2, 'light')],
       'shotgun': [(1, 4, 'drum'), (2, 2, 'muzzle')], 'sniper': [(1, 4, 'suppressor'), (2, 4, 'laser')],
       'mg': [(2, 1, 'bipod')], 'rail': [(0, 1, 'reddot')], 'grenade': [(1, 2, 'reddot')]}
ATTK = {'pistol': 2.0}   # parts drawn bigger so they read at game size (1.5 on rifle-sized guns)
import itertools, os, sys, subprocess, concurrent.futures as cf
C = sys.argv[1] if len(sys.argv) > 1 else ''
def atts(t, ult=None):
  return sorted({a for p, k, a in ATT.get(C, []) if (p == ult if ult is not None else t[p] >= k)})
def look(t, ult=None):
  a = atts(t, ult); x = ('-' + '.'.join(a)) if a else ''
  if ult is not None: return f'u{ult}{x}', (f'ult{ult}', f'g{2 + 2 * ult}', a)
  top = max(t); body = 3 if top >= 4 else 2 if top >= 2 else 1 if top >= 1 else 0
  g = 0
  for p in range(3):
    if t[p] >= 3: g = (2 if t[p] >= 5 else 1) + 2 * p
  return f'b{body}-g{g}{x}', (f'body{body}', f'g{g}', a)
def all_looks():
  out = {}
  for t in itertools.product(range(6), repeat=3):
    s = sorted(t, reverse=True)
    if s[1] > 2 or s[2] > 0: continue
    n, v = look(t); out[n] = v
  for u in range(3): n, v = look(None, u); out[n] = v
  return out
if __name__ == '__main__':
  C, M, OUT = sys.argv[1:4]; P = int(sys.argv[4]) if len(sys.argv) > 4 else 2
  AD = os.environ.get('ATTDIR', os.path.join(os.path.dirname(M.rstrip('/')), 'att'))
  looks = all_looks(); print(len(looks), 'looks', flush=True)
  def go(item):
    n, (body, gun, at) = item
    if os.path.exists(f'{OUT}/{n}/meta-o.json'): return n + ' skip'
    hold, glen = HOLDG.get(C, {}).get(GUNSUB.get(C, {}).get(gun, gun), HOLD[C])
    env = dict(os.environ, HOLD=hold, GUNLEN=str(glen), ALL='1', ATTK=str(ATTK.get(C, 1.5)), AKIMBO='1' if gun in AKIMBO.get(C, ()) else '0',
               **({'PROP': f'{M}/{gun}.glb', 'PROPH': str(PROP[C][gun]), 'PROPAT': 'front' if PROP[C][gun] < 0.6 else 'back'} if gun in PROP.get(C, {}) else {}),
               FLIPGUN='1' if GUNSUB.get(C, {}).get(gun, gun) in FLIPGUN.get(C, ()) else '0')
    cmd = ['python3', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'soldier3d.py'), f'{M}/{body}-rig.glb', f'{M}/{GUNSUB.get(C, {}).get(gun, gun)}.glb', f'{OUT}/{n}'] + [f'{x}={AD}/{x}.glb' for x in at]
    r = subprocess.run(cmd, capture_output=True, text=True, env=env)
    return n + (' ok' if os.path.exists(f'{OUT}/{n}/meta-o.json') else ' FAIL ' + r.stderr[-300:])
  with cf.ThreadPoolExecutor(P) as ex:
    for r in ex.map(go, sorted(looks.items())): print(r, flush=True)
