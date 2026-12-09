# Render a rigged 3D soldier holding a 3D gun (with attachments) into the game's 5 aiming directions (owner 2026-12-05:
# the Rifleman built from Meshy models). Arms reach the gun by inverse kinematics; the gun sits at the right shoulder
# pointing forward.
# usage: python3 tools/art/soldier3d.py BODY_RIG.glb GUN.glb OUTDIR [att-name=ATT.glb ...]
#   attachments: reddot, scope, nscope, suppressor, muzzle, laser, light, extmag, drum, bipod (placed on the gun by its size)
# Writes OUTDIR/d{0-4}.png (0 toward the camera ... 4 away; the game mirrors the left side) and OUTDIR/meta.json with
# the feet and the muzzle in each picture (0-1 of the picture).
import bpy, sys, os, math, json, mathutils
from mathutils import Vector, Matrix
from bpy_extras.object_utils import world_to_camera_view
args = [a for a in sys.argv[1:] if not a.startswith('-')]
body, gunf, out = args[0], args[1], args[2]
atts = dict(a.split('=', 1) for a in args[3:])
# HOLD=pistol (owner 2026-12-06, the Pistoleer): held out in front at chest height in both hands; AKIMBO=1 a second gun
# in the left hand. Default: a long gun at the right shoulder.
# HOLD=bow (the Archer): an upright bow in the front hand, the string drawn to the face. HOLD=ground (the Mortar): he
# kneels beside a weapon standing on the ground (tube, field gun, rocket rack, truck). HOLD=drone (the Drone Op): a tablet
# in both hands and the drone hovering by his shoulder. HOLD=throw (the Chemist's flasks and potions, owner 2026-12-08): the
# flask upright in the raised right hand by the shoulder, ready to throw overarm, the left arm pointing at the target. (owner 2026-12-07, from their approved painted designs)
HOLD = os.environ.get('HOLD', 'rifle'); AKIMBO = os.environ.get('AKIMBO') == '1'
GUNLEN = float(os.environ.get('GUNLEN', '0.36' if HOLD == 'pistol' else '1.05'))   # metres, muzzle to stock, for a 1.75 m soldier
os.makedirs(out, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene

def imp(f):
  before = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=f)
  return [o for o in bpy.data.objects if o not in before]

objs = imp(body)
for o in objs:
  if o.type == 'MESH' and o.name.lower().startswith('icosphere'): bpy.data.objects.remove(o)
arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE')
if arm.animation_data: arm.animation_data.action = None
for pb in arm.pose.bones: pb.matrix_basis = Matrix()
# (owner 2026-12-07: arms held straight out) glTF import leaves bone tails metres away, so inverse kinematics aimed each
# forearm's far-off tail at the grip and the arms always came out straight. Tails go to the next joint instead.
bpy.context.view_layer.objects.active = arm; bpy.ops.object.mode_set(mode='EDIT')
eb = arm.data.edit_bones
for sd in ('Left', 'Right'):
  ua, fa, hd = (next(b for b in eb if b.name.lower() == f'{sd}{n}'.lower()) for n in ('Arm', 'ForeArm', 'Hand'))
  ua.tail = fa.head.copy(); fa.tail = hd.head.copy(); hd.tail = hd.head + (hd.head - fa.head).normalized() * 0.08 * (ua.length / 0.25)
bpy.ops.object.mode_set(mode='OBJECT')
bpy.context.view_layer.update()
M = arm.matrix_world
def bone(n): return next(b for b in arm.pose.bones if b.name.lower() == n.lower())
def head(n): return M @ bone(n).head
meshes = [o for o in bpy.data.objects if o.type == 'MESH']

def mesh_bounds(ms):
  mn = Vector((1e9,) * 3); mx = -mn
  dg = bpy.context.evaluated_depsgraph_get()
  for o in ms:
    e = o.evaluated_get(dg); me = e.to_mesh()
    for v in me.vertices: p = e.matrix_world @ v.co; mn = Vector(map(min, mn, p)); mx = Vector(map(max, mx, p))
    e.to_mesh_clear()
  return mn, mx
bmn, bmx = mesh_bounds(meshes); H = bmx.z - bmn.z; ground = bmn.z
FEET0 = Vector(((head('LeftFoot').x + head('RightFoot').x) / 2, (head('LeftFoot').y + head('RightFoot').y) / 2, ground))   # before any kneeling
k = H / 1.75   # everything below is in metres for a 1.75 m soldier

# ---- the gun: long axis along x in the file; the thin end is the muzzle ----
gun = imp(gunf); gm = [o for o in gun if o.type == 'MESH']
g = gm[0]
if len(gm) > 1:
  for o in gm: o.select_set(True)
  bpy.context.view_layer.objects.active = g; bpy.ops.object.join()
gmn, gmx = mesh_bounds([g]); ext = gmx - gmn; turned = False
# a gun modelled standing up (or along y): turn its longest side onto x first
SPECIAL = HOLD in ('bow', 'ground', 'drone', 'throw')   # drawn the way they stand: never turned
if not SPECIAL and ext.z > ext.x * 1.15 and ext.z >= ext.y:
  g.data.transform(g.matrix_world); g.matrix_world = Matrix(); g.data.transform(Matrix.Rotation(math.radians(90), 4, 'Y')); turned = True
elif not SPECIAL and ext.y > ext.x * 1.15:
  g.data.transform(g.matrix_world); g.matrix_world = Matrix(); g.data.transform(Matrix.Rotation(math.radians(90), 4, 'Z')); turned = True
gmn, gmx = mesh_bounds([g]); L = gmx.x - gmn.x
# thickness (height) near each end tells the stock (thick) from the muzzle (thin)
vs = [g.matrix_world @ v.co for v in g.data.vertices]
def tall(x0, x1):
  zs = [v.z for v in vs if x0 <= v.x <= x1]; return (max(zs) - min(zs)) if zs else 0
# (owner 2026-12-07: the grenade launchers were held backwards) Every weapon reference is drawn with the muzzle on the
# right, and Meshy keeps that: the picture's right is the model's -x. The old "thin end is the muzzle" test got fat-muzzled
# launchers and slim stocks wrong, so it is only used for a weapon that had to be turned onto x above.
muzzle_pos = (tall(gmx.x - L * 0.12, gmx.x) < tall(gmn.x, gmn.x + L * 0.12)) if turned else False
if os.environ.get('FLIPGUN') == '1': muzzle_pos = not muzzle_pos
s = GUNLEN * k / L
# gun frame: origin at the stock end, +x toward the muzzle, z up
stock = Vector((gmn.x if muzzle_pos else gmx.x, (gmn.y + gmx.y) / 2, (gmn.z + gmx.z) / 2))
flip = 1 if muzzle_pos else -1
G = Matrix.Diagonal((s * flip, s * flip, s, 1)) @ Matrix.Translation(-stock)   # (turned 180 about z when the muzzle is at -x)
g.data.transform(G); g.matrix_world = Matrix()
gmn, gmx = mesh_bounds([g]); L = gmx.x
top, bot, width = gmx.z, gmn.z, gmx.y - gmn.y
# the underside of the barrel where the laser hangs (the gun's lowest point is its magazine or grip, far below)
barrel_bot = min((v.co.z for v in g.data.vertices if L * 0.62 <= v.co.x <= L * 0.78), default=(top + bot) / 2)

def place(name, f, at, along=0.0, sizex=None, sizez=None, sidey=0.0, rot=None):
  """Put attachment `f` on the gun: `at` = its anchor (x along the gun, z), scaled to sizex long (or sizez tall)."""
  ob = imp(f); m = [o for o in ob if o.type == 'MESH']
  if len(m) > 1:
    for o in m: o.select_set(True)
    bpy.context.view_layer.objects.active = m[0]; bpy.ops.object.join()
  a = m[0]; mn, mx = mesh_bounds([a])
  if rot: a.data.transform(rot); mn, mx = mesh_bounds([a])
  c = (mn + mx) / 2; ext = mx - mn
  sc_ = (sizex / ext.x) if sizex else (sizez / ext.z)
  a.data.transform(Matrix.Scale(sc_, 4) @ Matrix.Translation(-c)); a.matrix_world = Matrix()
  mn, mx = mesh_bounds([a]); ext = mx - mn
  x, z, anchor = at
  dz = {'bottom': z - mn.z, 'top': z - mx.z, 'mid': z}[anchor]
  dx = x - (mn.x if along == 'start' else (mx.x if along == 'end' else 0))
  a.data.transform(Matrix.Translation((dx, sidey, dz)))
  a.parent = g
  return a

def stand_up(m):   # rotation that stands a part's long axis upright (z)
  return Matrix.Rotation(math.radians(90), 4, 'Y')
added = {}
# attachments are sized for a rifle (GUNLEN 1.05) and shrink with smaller guns (ATTK scales them up again so they read
# at game size); a pistol's magazine sits in its grip
F = min(1.0, max(0.45, GUNLEN / 1.05)) * float(os.environ.get('ATTK', '1')); MAGX = 0.2 if HOLD == 'pistol' else 0.47
if 'reddot' in atts: added['reddot'] = place('reddot', atts['reddot'], (L * 0.52, top - 0.01 * k, 'bottom'), sizex=0.13 * k * F)
for sc_n in ('scope', 'nscope'):   # long scopes ride the top of the gun
  if sc_n in atts: added[sc_n] = place(sc_n, atts[sc_n], (L * 0.5, top - 0.01 * k, 'bottom'), sizex=0.32 * k * F)
if 'suppressor' in atts:   # slid a third of its length back over the barrel, so a thin glowing tip or brake can't leave a gap
  tipz = sorted(v.co.z for v in g.data.vertices if v.co.x >= L * 0.96) or [(top + bot) / 2]
  added['suppressor'] = place('suppressor', atts['suppressor'], (L - 0.2 * k * F * 0.35, tipz[len(tipz) // 2], 'mid'), along='start', sizex=0.2 * k * F)
if 'muzzle' in atts: added['muzzle'] = place('muzzle', atts['muzzle'], (L - 0.005 * k, (top + bot) / 2 + (top - bot) * 0.22, 'mid'), along='start', sizex=0.13 * k * F)
# the laser hangs under the barrel (owner 2026-12-05: so it, and its beam, always show); with a weapon light there too,
# the light takes the underside and the laser moves to the side of the barrel
if 'light' in atts: added['light'] = place('light', atts['light'], (L * 0.68, barrel_bot + 0.004 * k, 'top'), sizex=0.13 * k * F)
if 'laser' in atts:
  if 'light' in atts: added['laser'] = place('laser', atts['laser'], (L * 0.7, (top + barrel_bot) / 2, 'mid'), sizex=0.11 * k * F, sidey=-(width / 2 + 0.012 * k * F))
  else: added['laser'] = place('laser', atts['laser'], (L * 0.7, barrel_bot + 0.004 * k, 'top'), sizex=0.11 * k * F)
if 'extmag' in atts: added['extmag'] = place('extmag', atts['extmag'], (L * MAGX, (top + bot) / 2 if HOLD != 'pistol' else bot + 0.02 * k * F, 'top'), sizez=0.3 * k * F)
if 'drum' in atts: added['drum'] = place('drum', atts['drum'], (L * MAGX, (top + bot) / 2 - 0.02 * k, 'top'), sizez=0.2 * k * F)
if 'bipod' in atts: added['bipod'] = place('bipod', atts['bipod'], (L * 0.78, (top + bot) / 2, 'top'), sizez=0.22 * k * F)
if 'extmag' in added or 'drum' in added: pass
gall = [g] + list(added.values())
amn, amx = mesh_bounds(gall)
tip_local = Vector((amx.x, 0, (top + bot) / 2 + (top - bot) * 0.22))
lens_local = None
if 'laser' in added:
  lmn, lmx = mesh_bounds([added['laser']]); lens_local = Vector((lmx.x, (lmn.y + lmx.y) / 2, (lmn.z + lmx.z) / 2))

# ---- kneeling (HOLD=ground): the body drops, the right knee goes to the ground and the left foot forward ----
if HOLD == 'ground':
  bpy.context.view_layer.objects.active = arm; bpy.ops.object.mode_set(mode='EDIT'); eb = arm.data.edit_bones
  for sd in ('Left', 'Right'):
    ul, lg, ft = (next(b for b in eb if b.name.lower() == f'{sd}{n}'.lower()) for n in ('UpLeg', 'Leg', 'Foot'))
    ul.tail = lg.head.copy(); lg.tail = ft.head.copy()
  bpy.ops.object.mode_set(mode='OBJECT'); bpy.context.view_layer.update()
  thigh = (head('RightLeg') - head('RightUpLeg')).length; shin = (head('RightFoot') - head('RightLeg')).length
  ank = head('RightFoot').z - ground; hip0 = head('RightUpLeg')
  hipz = ground + (0.05 * k + thigh + ank + shin) / 2
  arm.location.z -= hip0.z - hipz; bpy.context.view_layer.update(); M = arm.matrix_world.copy()
  hp = head('Hips')
  def legik(sd, target, pole):
    e = bpy.data.objects.new(f'{sd}FT', None); sc.collection.objects.link(e); e.location = target
    p = bpy.data.objects.new(f'{sd}FP', None); sc.collection.objects.link(p); p.location = pole
    c = bone(f'{sd}Leg').constraints.new('IK'); c.target = e; c.pole_target = p; c.chain_count = 2; c.pole_angle = math.radians(-90)
  rx, lx = head('RightUpLeg').x, head('LeftUpLeg').x
  legik('Right', Vector((rx, hp.y + shin * 0.85, ground + ank * 0.7)), Vector((rx, hp.y - 0.8 * k, ground)))
  legik('Left', Vector((lx, hp.y - thigh * 0.9, ground + ank)), Vector((lx, hp.y - 0.8 * k, hipz + 0.5 * k)))
  bpy.context.view_layer.update()

# ---- where the gun sits: stock at the right shoulder, pointing forward (-y), held level ----
# (owner 2026-12-07: "holding their arms straight out to hold their gun" looked unnatural) These cartoon bodies have arms
# about as long as their shoulders are wide, so square-on the front hand can't reach the forward grip and both arms lock
# straight. Like a real shooter, the upper body turns (the left shoulder forward, TWIST degrees, spread down the spine)
# and the head turns back to the target; then the gun is placed where the hands reach it with the elbows bent.
def twist(name, deg):
  pb = bone(name)
  ax = (M @ pb.bone.matrix_local).to_3x3().inverted() @ Vector((0, 0, 1))
  pb.matrix_basis = pb.matrix_basis @ mathutils.Quaternion(ax.normalized(), math.radians(deg)).to_matrix().to_4x4()
TWIST = float(os.environ.get('TWIST', {'pistol': '15', 'bow': '45', 'ground': '0', 'drone': '0', 'throw': '20'}.get(HOLD, '40')))
if TWIST:
  for n in ('Spine02', 'Spine01', 'Spine'): twist(n, -TWIST / 3)
  twist('neck', TWIST * 0.45); twist('Head', TWIST * 0.45)
  bpy.context.view_layer.update()
def reach(side): return (head(f'{side}ForeArm') - head(f'{side}Arm')).length + (head(f'{side}Hand') - head(f'{side}ForeArm')).length
sh = head('RightArm'); lsh = head('LeftArm'); chest = head('Spine')
fwd = Vector((0, -1, 0))
GRIP_A, FORE_B = 0.24, 0.42   # where the hands go along the gun (from the stock)
sx = chest.x + (sh.x - chest.x) * 0.45; sz = sh.z + 0.0 * k
# slide the gun along its line until both hands sit at about HANDK of their reach (elbows bent, neither stretched)
HANDK = float(os.environ.get('HANDK', '0.75')); best = None
for i in range(-120, 121):
  y = lsh.y + i * 0.005 * k
  rr = (Vector((sx, y - GRIP_A * L, sz)) - sh).length / reach('Right'); rl = (Vector((sx, y - FORE_B * L, sz)) - lsh).length / reach('Left')
  c = (rr - HANDK) ** 2 + (rl - HANDK) ** 2 + 4 * max(0, rr - 0.95) ** 2 + 4 * max(0, rl - 0.95) ** 2
  if best is None or c < best[0]: best = (c, y)
sy = best[1]
stock_at = Vector((sx, sy, sz - (top + bot) / 2))
if HOLD == 'pistol':   # arms out in front, the gun's back end at about chest height (left of centre for akimbo's right gun)
  stock_at = Vector((sh.x * (0.75 if AKIMBO else 0.2), sh.y - 0.4 * k, sh.z - 0.03 * k - (bot + (top - bot) * 0.6)))
# gun local x -> world -y (forward), local y -> world +x, local z -> up
R = Matrix(((0, 1, 0), (-1, 0, 0), (0, 0, 1))).to_4x4()
g.matrix_world = Matrix.Translation(stock_at) @ R
bpy.context.view_layer.update()
grip = g.matrix_world @ Vector((L * GRIP_A, 0, bot + (top - bot) * 0.35))
fore = g.matrix_world @ Vector((L * FORE_B, 0, bot + (top - bot) * 0.45))
if HOLD == 'pistol':
  grip = g.matrix_world @ Vector((L * 0.2, 0, bot + (top - bot) * 0.3))
  fore = grip + Vector((-sh.x * 0.12, 0.01 * k, -0.035 * k))   # the left hand cups the right
  if AKIMBO:   # a second gun in the left hand, mirrored across the body
    g2 = g.copy(); g2.data = g.data; sc.collection.objects.link(g2)
    g2.matrix_world = Matrix.Translation(Vector((2 * chest.x - stock_at.x, stock_at.y, stock_at.z))) @ R
    bpy.context.view_layer.update(); fore = g2.matrix_world @ Vector((L * 0.2, 0, bot + (top - bot) * 0.3))

RPOLE = sh + Vector((-0.3 * k, 0.15 * k, -0.5 * k)); LPOLE = head('LeftArm') + Vector((0.05 * k, -0.15 * k, -0.6 * k))
sgn = 1 if sh.x > chest.x else -1   # the right side's x sign
loc = [v.co.copy() for v in g.data.vertices]   # the weapon in its own frame (rear at x 0, muzzle +x, z up)
if HOLD == 'bow':
  # the riser is where the bow is tallest; the arrow runs through it at the height of the arrowhead
  bins = {}
  for v in loc: b = int(v.x / L * 24); lo, hi = bins.get(b, (1e9, -1e9)); bins[b] = (min(lo, v.z), max(hi, v.z))
  rb = max(bins, key=lambda b: bins[b][1] - bins[b][0]); xr = (rb + 0.5) * L / 24
  tz = sorted(v.z for v in loc if v.x >= L * 0.93) or [0.0]; za = tz[len(tz) // 2]
  r = reach('Left'); dx = (chest.x - lsh.x) * 0.7; dz = 0.03 * k
  T = Vector((lsh.x + dx, lsh.y - math.sqrt(max((0.92 * r) ** 2 - dx * dx - dz * dz, 0)), lsh.z + dz))
  g.matrix_world = Matrix.Translation(T - (R @ Vector((xr, 0, za)))) @ R; bpy.context.view_layer.update()
  fore = T; grip = g.matrix_world @ Vector((0, 0, za))
  tip_local = Vector((L, 0, za))
  RPOLE = sh + Vector((sgn * 0.45 * k, 0.3 * k, 0.1 * k)); LPOLE = lsh + Vector((-sgn * 0.35 * k, 0.05 * k, -0.35 * k))
elif HOLD == 'ground':
  hp = head('Hips'); width = max(v.y for v in loc) - min(v.y for v in loc)
  cx = hp.x + sgn * (0.2 * k + width / 2); rear_y = hp.y - 0.15 * k + L / 2
  g.matrix_world = Matrix.Translation(Vector((cx, rear_y, ground - bot))) @ R; bpy.context.view_layer.update()
  mv = max(loc, key=lambda v: v.x * 0.6 + v.z); tip_local = mv.copy()   # the mouth of the tube: high and to the front
  grip = Vector((cx - sgn * width * 0.25, rear_y - L * 0.5, min(ground + (top - bot) * 0.7, sh.z - 0.2 * k)))
  fore = head('LeftLeg') + Vector((0, -0.04 * k, 0.07 * k))   # the left hand rests on the raised knee
  RPOLE = sh + Vector((sgn * 0.35 * k, 0.25 * k, -0.3 * k)); LPOLE = lsh + Vector((-sgn * 0.3 * k, 0.1 * k, -0.3 * k))
elif HOLD == 'drone':
  # a tablet held low in both hands, its screen tilted up to his face
  def boxm(n, dims, col, emit=0.0):
    bpy.ops.mesh.primitive_cube_add(size=1); o = bpy.context.object; o.name = n
    o.data.transform(Matrix.Diagonal((*dims, 1))); m = bpy.data.materials.new(n); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*col, 1)
    if emit: b.inputs['Emission Color'].default_value = (*col, 1); b.inputs['Emission Strength'].default_value = emit
    o.data.materials.append(m); return o
  tc = Vector((chest.x, sh.y - 0.27 * k, sh.z - 0.24 * k)); tilt = Matrix.Rotation(math.radians(-30), 4, 'X')
  tab = boxm('tablet', (0.32 * k, 0.22 * k, 0.02 * k), (0.32, 0.33, 0.3))
  scr = boxm('screen', (0.28 * k, 0.18 * k, 0.004 * k), (0.25, 0.75, 1.0), 2.5)
  tab.matrix_world = Matrix.Translation(tc) @ tilt
  scr.matrix_world = Matrix.Translation(tc) @ tilt @ Matrix.Translation((0, 0, 0.011 * k))
  grip = tc + Vector((sgn * 0.16 * k, 0.02 * k, 0)); fore = tc + Vector((-sgn * 0.16 * k, 0.02 * k, 0))
  # the drone hovers by his shoulder, nose forward
  dw = max(v.y for v in loc) - min(v.y for v in loc)   # the drone's width
  P = Vector((sh.x + sgn * (0.12 * k + dw / 2), sh.y - 0.15 * k, sh.z + 0.45 * k))
  g.matrix_world = Matrix.Translation(P - (R @ Vector((L / 2, 0, (top + bot) / 2)))) @ R; bpy.context.view_layer.update()
  tip_local = Vector((L, 0, (top + bot) / 2))
  RPOLE = sh + Vector((sgn * 0.3 * k, 0.1 * k, -0.5 * k)); LPOLE = lsh + Vector((-sgn * 0.3 * k, 0.1 * k, -0.5 * k))

elif HOLD == 'throw':
  # the flask upright in the raised right hand, a little behind the shoulder, ready to throw; the left arm points ahead
  hp_ = sh + Vector((sgn * 0.26 * k, 0.12 * k, 0.12 * k))
  g.matrix_world = Matrix.Translation(hp_ - (R @ Vector((L / 2, 0, bot + (top - bot) * 0.3)))) @ R; bpy.context.view_layer.update()
  grip = hp_; tip_local = Vector((L / 2, 0, top))
  fore = lsh + Vector((-sgn * 0.04 * k, -0.8 * reach('Left'), -0.12 * k))
  RPOLE = sh + Vector((sgn * 0.45 * k, 0.1 * k, -0.25 * k)); LPOLE = lsh + Vector((-sgn * 0.3 * k, 0.1 * k, -0.45 * k))

# ---- arms by inverse kinematics ----
def ik(side, target, pole):
  e = bpy.data.objects.new(f'{side}T', None); sc.collection.objects.link(e); e.location = target
  p = bpy.data.objects.new(f'{side}P', None); sc.collection.objects.link(p); p.location = pole
  c = bone(f'{side}ForeArm').constraints.new('IK'); c.target = e; c.pole_target = p; c.chain_count = 2; c.pole_angle = math.radians(-90)
  return e
ik('Right', grip, RPOLE)
ik('Left', fore, LPOLE)
bpy.context.view_layer.update()
if os.environ.get('DBGIK'):
  for sd, t in (('Right', grip), ('Left', fore)): print('IK', sd, [round(x,3) for x in t], [round(x,3) for x in head(sd + 'Hand')], [round(x,3) for x in head(sd + 'ForeArm')], round(reach(sd),3), flush=True)
# the hands follow the gun's direction a little
for side in ('Right', 'Left'):
  c = bone(f'{side}Hand').constraints.new('DAMPED_TRACK'); e = bpy.data.objects.new(f'{side}H', None); sc.collection.objects.link(e)
  e.location = (grip if side == 'Right' else fore) + fwd * 0.3 * k; c.target = e; c.influence = 0.6
bpy.context.view_layer.update()

# ---- firing and reloading frames (ANIM=1; owner 2026-12-06: shooting and, after a pause, a reload, just for the look) ----
# Keyed here rather than taken from an animation library: the hands must stay on whichever gun this look holds, so the
# gun is moved and the arms follow it by the same inverse kinematics as the standing pose.
# A pose: back (m along the gun), dz (m), pitch (deg, muzzle up), roll (deg, cant), pivot ('stock' or 'grip'), the left
# hand's place ('fore', 'mag', 'pouch', 'top'), the upper back's lean (deg, + forward) and the head's nod (deg, + down).
BASE_G = Matrix.Translation(stock_at) @ R
GRIP_L = Vector((L * GRIP_A, 0, bot + (top - bot) * 0.35)); FORE_L = Vector((L * FORE_B, 0, bot + (top - bot) * 0.45))
MAG_L = Vector((L * 0.47, 0, bot + (top - bot) * 0.05)); TOP_L = Vector((L * 0.36, -0.03 * k, top))
hips = head('Hips'); POUCH = Vector((hips.x + (head('LeftArm').x - hips.x) * 1.25, hips.y - 0.1 * k, hips.z + 0.04 * k))   # the left hip, arm hanging off the gun
POSES = {
  'f1': dict(back=0.1, pitch=12, spine=-6),
  'f2': dict(back=0.045, pitch=5, spine=-3),
  'r1': dict(back=0.05, dz=-0.08, pitch=-18, roll=25, pivot='grip', spine=4, head=6),
  'r2': dict(back=0.08, dz=-0.13, pitch=-30, roll=42, pivot='grip', spine=7, head=10, hand='mag'),
  'r3': dict(back=0.08, dz=-0.13, pitch=-30, roll=42, pivot='grip', spine=8, head=8, hand='pouch', mag=True),
  'r4': dict(back=0.08, dz=-0.13, pitch=-30, roll=42, pivot='grip', spine=7, head=12, hand='mag', mag=True),
  'r5': dict(back=0.08, dz=-0.11, pitch=-27, roll=38, pivot='grip', spine=7, head=10, hand='mag', up=0.04),
  'r6': dict(back=0.06, dz=-0.1, pitch=-20, roll=30, pivot='grip', spine=5, head=8, hand='top'),
  'r7': dict(back=0.02, dz=-0.04, pitch=-7, roll=8, pivot='grip', spine=2, head=3),
}
def tracked(n): return bpy.data.objects[n]
def bend(name, deg):
  pb = bone(name); pb.matrix_basis = Matrix()
  if not deg: return
  ax = (M @ pb.bone.matrix_local).to_3x3().inverted() @ Vector((1, 0, 0))
  pb.matrix_basis = mathutils.Quaternion(ax.normalized(), math.radians(deg)).to_matrix().to_4x4()
magprop = None
def pose(P):
  """Put the gun, arms, back and head into pose P (empty dict = the standing aim). Pre-pivot coordinates."""
  global magprop
  pv = GRIP_L if P.get('pivot') == 'grip' else Vector((0, 0, (top + bot) / 2))
  D = (Matrix.Translation((-P.get('back', 0) * k, 0, P.get('dz', 0) * k)) @ Matrix.Translation(pv)
       @ Matrix.Rotation(math.radians(P.get('roll', 0)), 4, 'X') @ Matrix.Rotation(math.radians(-P.get('pitch', 0)), 4, 'Y') @ Matrix.Translation(-pv))
  gmw = BASE_G @ D; g.matrix_basis = gmw
  gf = (gmw.to_3x3() @ Vector((1, 0, 0))).normalized()
  hand = P.get('hand', 'fore')
  lt = {'fore': gmw @ FORE_L, 'mag': gmw @ (MAG_L + Vector((0, 0, -P.get('up', 0) * k))), 'top': gmw @ TOP_L, 'pouch': POUCH}[hand]
  rt = gmw @ GRIP_L
  tracked('RightT').location = rt; tracked('LeftT').location = lt
  tracked('RightH').location = rt + gf * 0.3 * k
  tracked('LeftH').location = lt + (Vector((0, -0.1 * k, -0.3 * k)) if hand == 'pouch' else gf * 0.3 * k)
  bend('Spine', P.get('spine', 0)); bend('Head', P.get('head', 0))
  bpy.context.view_layer.update()
  if magprop:
    magprop.hide_render = not P.get('mag')
    lh = bone('LeftHand'); m = piv.matrix_world.inverted() @ arm.matrix_world @ lh.matrix
    q = m.to_quaternion(); at = m.translation + (q @ Vector((0, 1, 0))) * 0.08 * k   # the hand bone's own length is unreliable
    magprop.matrix_basis = Matrix.Translation(at) @ q.to_matrix().to_4x4() @ Matrix.Translation((0, 0, -0.1 * k))
    bpy.context.view_layer.update()
  if os.environ.get('DBG') and magprop: print('MAG', magprop.hide_render, magprop.parent and magprop.parent.name, [round(x,3) for x in magprop.matrix_world.translation], [round(x,3) for x in magprop.dimensions], [round(x,3) for x in (arm.matrix_world @ bone('LeftHand').tail)], flush=True)
  if os.environ.get('DBG'): print('DBG', P.get('hand'), [round(x,3) for x in lt], [round(x,3) for x in tracked('LeftT').matrix_world.translation], [round(x,3) for x in (arm.matrix_world @ bone('LeftHand').head)], flush=True)
ANIM = os.environ.get('ANIM') == '1'
if ANIM:
  # a spare magazine for the hand coming up from the pouch
  bpy.ops.mesh.primitive_cube_add(size=1); magprop = bpy.context.object
  magprop.data.transform(Matrix.Diagonal((0.04 * k, 0.1 * k, 0.21 * k, 1))); mm = bpy.data.materials.new('mag'); mm.use_nodes = True
  mm.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (0.05, 0.05, 0.05, 1); magprop.data.materials.append(mm)
  magprop.hide_render = True   # placed in the left hand by pose()

# ---- night vision goggles (NVG=1; owner 2026-12-06: shown on every look once the Night Vision Goggles perk is learned) ----
# Built here from simple shapes: two tubes flipped down over the eyes on a mount up to the helmet (a strap round a cap or
# a bare head), dark olive, with glowing green lenses.
if os.environ.get('NVG') == '1':
  dg = bpy.context.evaluated_depsgraph_get(); pts = []
  for o in meshes:
    e = o.evaluated_get(dg); me = e.to_mesh(); pts += [e.matrix_world @ v.co for v in me.vertices]; e.to_mesh_clear()
  hb, ht = head('Head'), M @ bone('head_end').head
  hx = hb.x; eyez = hb.z + (ht.z - hb.z) * 0.42
  band = [p for p in pts if abs(p.z - eyez) < 0.02 * k]
  mid = [p for p in band if abs(p.x - hx) < 0.05 * k]
  fy = min(p.y for p in mid)                         # the face's front at eye height (the body faces -y)
  hw = max(p.x for p in band if abs(p.y - fy) < 0.25 * k) - min(p.x for p in band if abs(p.y - fy) < 0.25 * k)
  hw = min(hw, 0.5 * k)
  def mat(n, col, emit=0.0):
    m = bpy.data.materials.new(n); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*col, 1); b.inputs['Roughness'].default_value = 0.55
    if emit: b.inputs['Emission Color'].default_value = (*col, 1); b.inputs['Emission Strength'].default_value = emit
    return m
  dark, lens, metal = mat('nvg', (0.045, 0.055, 0.04)), mat('nvg-lens', (0.2, 0.9, 0.3), 1.2), mat('nvg-mount', (0.12, 0.12, 0.11))
  r, L, sep = 0.095 * hw, 0.2 * hw, 0.215 * hw
  y0 = fy - 0.02 * k
  goggles = []
  def add(o, m): o.data.materials.append(m); goggles.append(o); return o
  for sx in (-1, 1):
    bpy.ops.mesh.primitive_cylinder_add(vertices=24, radius=r, depth=L, location=(hx + sx * sep, y0 - L / 2, eyez), rotation=(math.radians(90), 0, 0))
    add(bpy.context.object, dark)
    bpy.ops.mesh.primitive_cylinder_add(vertices=24, radius=r * 1.12, depth=L * 0.18, location=(hx + sx * sep, y0 - L * 0.95, eyez), rotation=(math.radians(90), 0, 0))
    add(bpy.context.object, dark)
    bpy.ops.mesh.primitive_cylinder_add(vertices=24, radius=r * 0.78, depth=0.004 * k, location=(hx + sx * sep, y0 - L * 1.05, eyez), rotation=(math.radians(90), 0, 0))
    add(bpy.context.object, lens)
  bpy.ops.mesh.primitive_cube_add(size=1, location=(hx, y0 - L * 0.35, eyez + r * 0.2)); o = bpy.context.object
  o.scale = (sep * 1.3, L * 0.5, r * 1.1); add(o, dark)                       # the bridge between the tubes
  top = eyez + (ht.z - eyez) * 0.3                                          # the mount up to the helmet's front
  bpy.ops.mesh.primitive_cube_add(size=1, location=(hx, y0 - L * 0.25, (eyez + top) / 2 + r * 0.4)); o = bpy.context.object
  o.scale = (r * 1.2, r * 0.9, top - eyez); add(o, metal)
  bpy.ops.mesh.primitive_cube_add(size=1, location=(hx, y0 - L * 0.1, top + r * 0.4)); o = bpy.context.object
  o.scale = (r * 2.2, r * 1.2, r * 1.1); add(o, metal)
  if os.environ.get('NVG_STRAP') == '1':                                     # no helmet to clip it to: a strap round the head
    bpy.ops.mesh.primitive_torus_add(major_radius=hw * 0.53, minor_radius=0.012 * k, location=(hx, (fy + hb.y) / 2 + 0.03 * k, top + r * 0.3))
    add(bpy.context.object, dark)
  for o in goggles:
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
    bpy.ops.object.shade_smooth()
  meshes += goggles

# ---- live 3D export (EXPORT=out.glb, with ANIM=1): the animated model instead of pictures; see soldier_anim.py ----
if os.environ.get('EXPORT'):
  exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'soldier_anim.py')).read()); sys.exit(0)

# ---- PROP=file (the Farmer's tractor, dogs and barn, owner 2026-12-08: like the painted ones, the thing stands on the
# ground while he holds his tool): PROPH metres tall, centred just behind him (owner 2026-12-08: beside him, the game's
# mirroring for left-facing aims made it jump sides as he turned). It is not on the pivot, so it stays put while he aims.
PROPS = []
if os.environ.get('PROP'):
  PROPS = [o for o in imp(os.environ['PROP']) if o.type in ('MESH', 'EMPTY')]
  pm = [o for o in PROPS if o.type == 'MESH']; pmn, pmx = mesh_bounds(pm)
  ps = float(os.environ.get('PROPH', '1.0')) * k / (pmx.z - pmn.z)
  for o in pm: o.data.transform(o.matrix_world); o.matrix_world = Matrix(); o.data.transform(Matrix.Scale(ps, 4))
  pmn, pmx = mesh_bounds(pm); pw = pmx.x - pmn.x
  sg = 1 if head('RightArm').x > head('Spine').x else -1
  if os.environ.get('PROPAT') == 'front':   # something low (the Farmer's dogs, a trap) at his feet, in front, or he hides it
    to = Vector((FEET0.x - (pmn.x + pmx.x) / 2, FEET0.y - 0.25 * k - pmx.y, ground - pmn.z))
  else: to = Vector((FEET0.x - (pmn.x + pmx.x) / 2, FEET0.y + 0.3 * k - pmn.y, ground - pmn.z))
  for o in pm: o.data.transform(Matrix.Translation(to))

# ---- materials, light, camera (as render3d.py) ----
for o in [o for o in bpy.data.objects if o.type == 'MESH']:
  for slot in o.material_slots:
    m = slot.material
    if not m: continue
    m.use_nodes = True; bsdf = next((n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'), None)
    if not bsdf: continue
    bsdf.inputs['Roughness'].default_value = 0.8
    if bsdf.inputs['Metallic'].is_linked: m.node_tree.links.remove(bsdf.inputs['Metallic'].links[0])
    bsdf.inputs['Metallic'].default_value = 0
piv = bpy.data.objects.new('pivot', None); sc.collection.objects.link(piv)
for o in [o for o in bpy.data.objects if o.parent is None and o is not piv and o not in PROPS and o.type in ('ARMATURE', 'MESH', 'EMPTY')]:
  mw = o.matrix_world.copy(); o.parent = piv; o.matrix_world = mw
sc.render.engine = 'CYCLES'; sc.cycles.samples = int(os.environ.get('SAMPLES', '96')); sc.cycles.device = 'CPU'; sc.cycles.use_denoising = True
sc.render.resolution_x = sc.render.resolution_y = int(os.environ.get('RES', '1024')); sc.render.film_transparent = True
sc.view_settings.view_transform = 'Standard'
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; bg = w.node_tree.nodes['Background']; bg.inputs[0].default_value = (1, 1, 1, 1); bg.inputs[1].default_value = 0.36
def light(n, e, rx, rz, ang=4):   # a key from the front left, a fill from the right, a rim from behind (shape, not flat)
  o = bpy.data.objects.new(n, bpy.data.lights.new(n, 'SUN')); o.data.energy = e; o.data.angle = math.radians(ang)
  o.rotation_euler = (math.radians(rx), 0, math.radians(rz)); sc.collection.objects.link(o); return o
light('key', 2.0, 42, -35); light('fill', 0.7, 60, 70, 20); light('rim', 2.2, -60, 160, 6)
cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera = cam; cam.data.type = 'ORTHO'
cam.data.ortho_scale = H * 1.75
if PROPS:   # twice as wide, same pixels per metre, so the thing beside him fits
  sc.render.resolution_x *= 2; cam.data.ortho_scale *= 2
TILT = math.radians(35)
feet = FEET0
meta = {}
# direction d: the soldier aims toward the camera (0), down-right (1), right (2), up-right (3), away (4)
# HALF=1 (owner 2026-12-05, the 16-direction test): the in-between angles instead, saved as q1 q3 q5 q7 (22.5° steps)
# QUART=1 (the 32-direction test): the angles between those, saved as o1 o3 ... o15 (11.25° steps)
QUART = os.environ.get('QUART') == '1'
HALF = os.environ.get('HALF') == '1' or QUART
PFX, STEP = ('o', 11.25) if QUART else ('q', 22.5)
# ALL=1: all 17 pictures of the 32 directions in one go (d0-d4, q1-q7, o1-o15), with the three meta files
ALL = os.environ.get('ALL') == '1'
if ALL: views = [(f'd{i}', i * 45) for i in range(5)] + [(f'q{i}', i * 22.5) for i in (1, 3, 5, 7)] + [(f'o{i}', i * 11.25) for i in range(1, 16, 2)]
else: views = [(f'{PFX}{i}' if HALF else f'd{i}', (i * STEP) if HALF else [0, 45, 90, 135, 180][i]) for i in (range(1, 16, 2) if QUART else [1, 3, 5, 7] if HALF else range(5))]
for nm0, deg in views:
 for fr in (list(POSES) if ANIM else ['']):
  nm = f'{nm0}-{fr}' if fr else nm0
  if ANIM: pose(POSES[fr])
  piv.rotation_euler = (0, 0, math.radians(deg))
  bpy.context.view_layer.update()
  fp = piv.matrix_world @ feet
  tgt = Vector((fp.x, fp.y, ground + H * 0.5))
  dirv = Vector((0, -math.cos(TILT), math.sin(TILT)))
  cam.location = tgt + dirv * H * 5; cam.rotation_euler = (math.pi / 2 - TILT, 0, 0)
  bpy.context.view_layer.update()
  f2 = world_to_camera_view(sc, cam, fp)
  t2 = world_to_camera_view(sc, cam, g.matrix_world @ tip_local)
  sc.render.filepath = os.path.join(out, f'{nm}.png'); bpy.ops.render.render(write_still=True)
  meta[nm] = {'feet': [round(f2.x, 4), round(1 - f2.y, 4)], 'tip': [round(t2.x, 4), round(1 - t2.y, 4)]}
  if lens_local is not None:
    l2 = world_to_camera_view(sc, cam, g.matrix_world @ lens_local); meta[nm]['lens'] = [round(l2.x, 4), round(1 - l2.y, 4)]
  print('rendered', nm, flush=True)
if ANIM: json.dump(meta, open(os.path.join(out, 'meta-anim.json'), 'w'))
elif ALL:
  for f, x in (('meta-q.json', 'q'), ('meta-o.json', 'o')): json.dump({k: v for k, v in meta.items() if k[0] == x}, open(os.path.join(out, f), 'w'))
  json.dump({k: v for k, v in meta.items() if k[0] == 'd'}, open(os.path.join(out, 'meta.json'), 'w'))
else: json.dump(meta, open(os.path.join(out, f'meta-{PFX}.json' if HALF else 'meta.json'), 'w'))
