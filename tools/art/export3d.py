# Export light game models for the live 3D units (owner 2026-12-05 prototype: soldiers drawn live in 3D so they turn
# freely). Bodies are posed holding a rifle (as soldier3d.py does), the pose baked in, cut down to a few thousand
# triangles with small textures; guns carry every attachment as a named part the game shows or hides.
# usage:
#   python3 tools/art/export3d.py body BODY_RIG.glb GUN.glb OUT.glb [TRIS]   -> body + an empty "mount" (gun stock, +x muzzle)
#   python3 tools/art/export3d.py gun GUN.glb OUT.glb ATTDIR [TRIS]           -> gun + att-<name> parts + an empty "tip"
# Units are metres for a 1.75 m soldier, feet at the origin, facing -y (glTF: +z).
import bpy, sys, os, math
from mathutils import Vector, Matrix
args = [a for a in sys.argv[1:] if not a.startswith('-')]
MODE = args[0]
GUNLEN = 1.05
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene

def imp(f):
  before = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=f)
  return [o for o in bpy.data.objects if o not in before]

def mesh_bounds(ms):
  mn = Vector((1e9,) * 3); mx = -mn
  dg = bpy.context.evaluated_depsgraph_get()
  for o in ms:
    e = o.evaluated_get(dg); me = e.to_mesh()
    for v in me.vertices: p = e.matrix_world @ v.co; mn = Vector(map(min, mn, p)); mx = Vector(map(max, mx, p))
    e.to_mesh_clear()
  return mn, mx

def join(ms):
  ms = [o for o in ms if o.type == 'MESH']
  if len(ms) > 1:
    bpy.ops.object.select_all(action='DESELECT')
    for o in ms: o.select_set(True)
    bpy.context.view_layer.objects.active = ms[0]; bpy.ops.object.join()
  return ms[0]

def tris(o): return sum(len(p.vertices) - 2 for p in o.data.polygons)

def slim(o, target):
  n = tris(o)
  if n > target:
    m = o.modifiers.new('dec', 'DECIMATE'); m.ratio = target / n
    bpy.context.view_layer.objects.active = o; bpy.ops.object.modifier_apply(modifier=m.name)
  return o

def shrink(px):
  for im in bpy.data.images:
    if im.size[0] > px: im.scale(px, px)

def flat(o):   # matte: the painted cartoon look has no shine
  for s in o.material_slots:
    m = s.material
    if not m or not m.use_nodes: continue
    b = next((n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'), None)
    if not b: continue
    for k in ('Metallic', 'Roughness'):
      if b.inputs[k].is_linked: m.node_tree.links.remove(b.inputs[k].links[0])
    b.inputs['Metallic'].default_value = 0; b.inputs['Roughness'].default_value = 0.9

def export(path, objs):
  bpy.ops.object.select_all(action='DESELECT')
  for o in objs: o.select_set(True)
  bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_apply=True, export_yup=True,
                            export_image_format='JPEG', export_jpeg_quality=80, export_animations=False, export_skins=False,
                            export_morph=False, export_extras=False)

def load_gun(f, k):
  """The gun, scaled so it is GUNLEN*k long, stock at the origin, muzzle toward +x."""
  g = join(imp(f)); gmn, gmx = mesh_bounds([g]); L = gmx.x - gmn.x
  vs = [g.matrix_world @ v.co for v in g.data.vertices]
  def tall(x0, x1):
    zs = [v.z for v in vs if x0 <= v.x <= x1]; return (max(zs) - min(zs)) if zs else 0
  muzzle_pos = tall(gmx.x - L * 0.12, gmx.x) < tall(gmn.x, gmn.x + L * 0.12)
  s = GUNLEN * k / L
  stock = Vector((gmn.x if muzzle_pos else gmx.x, (gmn.y + gmx.y) / 2, (gmn.z + gmx.z) / 2))
  flip = 1 if muzzle_pos else -1
  g.data.transform(Matrix.Diagonal((s * flip, s * flip, s, 1)) @ Matrix.Translation(-stock)); g.matrix_world = Matrix()
  return g

def gun_dims(g):
  mn, mx = mesh_bounds([g]); return mx.x, mx.z, mn.z, mx.y - mn.y

def place(g, f, at, along=0.0, sizex=None, sizez=None, sidey=0.0):
  a = join(imp(f)); mn, mx = mesh_bounds([a]); c = (mn + mx) / 2; ext = mx - mn
  sc_ = (sizex / ext.x) if sizex else (sizez / ext.z)
  a.data.transform(Matrix.Scale(sc_, 4) @ Matrix.Translation(-c)); a.matrix_world = Matrix()
  mn, mx = mesh_bounds([a])
  x, z, anchor = at
  dz = {'bottom': z - mn.z, 'top': z - mx.z, 'mid': z}[anchor]
  dx = x - (mn.x if along == 'start' else (mx.x if along == 'end' else 0))
  a.data.transform(Matrix.Translation((dx, sidey, dz)))
  return a

def attach(g, name, f, k=1.0, barrel_bot=None):
  L, top, bot, width = gun_dims(g)
  if name == 'reddot': return place(g, f, (L * 0.52, top - 0.01 * k, 'bottom'), sizex=0.13 * k)
  if name == 'suppressor': return place(g, f, (L - 0.005 * k, (top + bot) / 2 + (top - bot) * 0.22, 'mid'), along='start', sizex=0.2 * k)
  # the laser hangs under the barrel (owner 2026-12-05: so it and its beam always show)
  if name == 'laser': return place(g, f, (L * 0.7, (barrel_bot if barrel_bot is not None else bot) + 0.004 * k, 'top'), sizex=0.11 * k)
  if name == 'extmag': return place(g, f, (L * 0.47, (top + bot) / 2, 'top'), sizez=0.3 * k)
  if name == 'drum': return place(g, f, (L * 0.47, (top + bot) / 2 - 0.02 * k, 'top'), sizez=0.2 * k)
  if name == 'bipod': return place(g, f, (L * 0.78, (top + bot) / 2, 'top'), sizez=0.22 * k)

if MODE == 'gun':
  gunf, out, attdir = args[1], args[2], args[3]; T = int(args[4]) if len(args) > 4 else 1500
  g = load_gun(gunf, 1.0); L, top, bot, width = gun_dims(g)
  g.name = 'gun'
  barrel_bot = min((v.co.z for v in g.data.vertices if L * 0.62 <= v.co.x <= L * 0.78), default=(top + bot) / 2)
  slim(g, T); flat(g)
  parts = [g]
  for n in ('reddot', 'suppressor', 'laser', 'extmag', 'drum', 'bipod'):
    a = attach(g, n, f'{attdir}/att-{n}.glb', barrel_bot=barrel_bot); a.name = f'att-{n}'; slim(a, 400); flat(a); parts.append(a)
  # the muzzle, and the laser's lens (front end of the laser part, its middle height)
  tip = bpy.data.objects.new('tip', None); sc.collection.objects.link(tip)
  tip.location = (L, 0, (top + bot) / 2 + (top - bot) * 0.22); parts.append(tip)
  la = next(p for p in parts if p.name == 'att-laser'); lmn, lmx = mesh_bounds([la])
  lz = bpy.data.objects.new('lens', None); sc.collection.objects.link(lz)
  lz.location = (lmx.x, (lmn.y + lmx.y) / 2, (lmn.z + lmx.z) / 2); parts.append(lz)
  sup = next(p for p in parts if p.name == 'att-suppressor'); smn, smx = mesh_bounds([sup])
  st = bpy.data.objects.new('tip-suppressor', None); sc.collection.objects.link(st)
  st.location = (smx.x, 0, (smn.z + smx.z) / 2); parts.append(st)
  shrink(256)
  export(out, parts)
  print('gun', out, tris(g), flush=True)
  sys.exit(0)

# ---- body: posed holding the gun (arms by IK), pose baked, normalised ----
bodyf, gunf, out = args[1], args[2], args[3]; T = int(args[4]) if len(args) > 4 else 7000
objs = imp(bodyf)
for o in objs:
  if o.type == 'MESH' and o.name.lower().startswith('icosphere'): bpy.data.objects.remove(o)
arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE')
if arm.animation_data: arm.animation_data.action = None
for pb in arm.pose.bones: pb.matrix_basis = Matrix()
bpy.context.view_layer.update()
M = arm.matrix_world
def bone(n): return next(b for b in arm.pose.bones if b.name.lower() == n.lower())
def head(n): return M @ bone(n).head
meshes = [o for o in bpy.data.objects if o.type == 'MESH']
bmn, bmx = mesh_bounds(meshes); H = bmx.z - bmn.z; ground = bmn.z
k = H / 1.75
g = load_gun(gunf, k); L, top, bot, width = gun_dims(g)
sh = head('RightArm')
stock_at = Vector((sh.x * 0.55, sh.y - 0.06 * k, sh.z - 0.01 * k))
R = Matrix(((0, 1, 0), (-1, 0, 0), (0, 0, 1))).to_4x4()
g.matrix_world = Matrix.Translation(stock_at) @ R
bpy.context.view_layer.update()
grip = g.matrix_world @ Vector((L * 0.32, 0, bot + (top - bot) * 0.35))
fore = g.matrix_world @ Vector((L * 0.62, 0, bot + (top - bot) * 0.45))
def ik(side, target, pole):
  e = bpy.data.objects.new(f'{side}T', None); sc.collection.objects.link(e); e.location = target
  p = bpy.data.objects.new(f'{side}P', None); sc.collection.objects.link(p); p.location = pole
  c = bone(f'{side}ForeArm').constraints.new('IK'); c.target = e; c.pole_target = p; c.chain_count = 2; c.pole_angle = math.radians(-90)
ik('Right', grip, sh + Vector((-0.35 * k, 0.25 * k, -0.45 * k)))
ik('Left', fore, head('LeftArm') + Vector((0.25 * k, -0.1 * k, -0.5 * k)))
bpy.context.view_layer.update()
fwd = Vector((0, -1, 0))
for side in ('Right', 'Left'):
  c = bone(f'{side}Hand').constraints.new('DAMPED_TRACK'); e = bpy.data.objects.new(f'{side}H', None); sc.collection.objects.link(e)
  e.location = (grip if side == 'Right' else fore) + fwd * 0.3 * k; c.target = e; c.influence = 0.6
bpy.context.view_layer.update()
feet = Vector(((head('LeftFoot').x + head('RightFoot').x) / 2, (head('LeftFoot').y + head('RightFoot').y) / 2, ground))
# bake the pose into the mesh
for o in meshes:
  bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
  for m in list(o.modifiers):
    if m.type == 'ARMATURE': bpy.ops.object.modifier_apply(modifier=m.name)
  mw = o.matrix_world.copy(); o.parent = None; o.matrix_world = mw
  bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
body = join(meshes); body.name = 'body'
N = Matrix.Scale(1 / k, 4) @ Matrix.Translation(-feet)
body.data.transform(N); body.matrix_world = Matrix()
slim(body, T); flat(body)
mount = bpy.data.objects.new('mount', None); sc.collection.objects.link(mount)
mount.matrix_world = N @ Matrix.Translation(stock_at) @ R
shrink(512)
export(out, [body, mount])
print('body', out, tris(body), flush=True)
