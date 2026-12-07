# Render an animated 3D model (FBX from Meshy / Mixamo) into game sprites (owner 2026-12-05: 3D models for the 2.5D look).
# usage: python3 tools/art/render3d.py -- MODEL.fbx OUTDIR [frames]   (env ARMS=pose.json: hold the arms in a pose saved by armpose.py)
# DEATH=1 for a one-shot animation such as a death fall: the camera stays where the hips start (the body falls away from
# its feet), the feet anchor is the ground there, the frame is 1.5x wider at 768px (the same size per metre), and the
# last frame is the animation's end.
# Writes OUTDIR/d{0-4}-{frame}.png (0 toward the camera, 1 down-right, 2 right, 3 up-right, 4 away; the game mirrors the
# left side) seen from the game's camera (orthographic, tilted 35 degrees down), plus OUTDIR/meta.json with where the
# feet are in each picture. Root motion is removed (the camera follows the hips), so the cycle runs in place.
import bpy, sys, os, math, json, mathutils
from bpy_extras.object_utils import world_to_camera_view
src, out = sys.argv[sys.argv.index('--') + 1], sys.argv[sys.argv.index('--') + 2]
NF = int(sys.argv[sys.argv.index('--') + 3]) if len(sys.argv) > sys.argv.index('--') + 3 else 12
os.makedirs(out, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.fbx(filepath=src)
d = os.path.dirname(src); base = os.path.splitext(os.path.basename(src))[0]
arm = next(o for o in bpy.context.scene.objects if o.type == 'ARMATURE')
meshes = [o for o in bpy.context.scene.objects if o.type == 'MESH']
for o in meshes:   # wire the colour texture in if the FBX only kept a path
  for slot in o.material_slots:
    m = slot.material; m.use_nodes = True; nt = m.node_tree; bsdf = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
    if not bsdf.inputs['Base Color'].is_linked and os.path.exists(os.path.join(d, base + '.png')):
      n = nt.nodes.new('ShaderNodeTexImage'); n.image = bpy.data.images.load(os.path.join(d, base + '.png')); nt.links.new(n.outputs['Color'], bsdf.inputs['Base Color'])
    bsdf.inputs['Roughness'].default_value = 0.8
    if bsdf.inputs['Metallic'].is_linked: nt.links.remove(bsdf.inputs['Metallic'].links[0])
    bsdf.inputs['Metallic'].default_value = 0
# turn the whole model with a parent (the armature's own rotation may be keyed by the animation)
piv = bpy.data.objects.new('pivot', None); bpy.context.scene.collection.objects.link(piv)
for o in [o for o in bpy.context.scene.objects if o.parent is None and o is not piv]: o.parent = piv
act = arm.animation_data.action if arm.animation_data else None
f0, f1 = (int(act.frame_range[0]), int(act.frame_range[1])) if act else (1, 1)
print('action', act and act.name, f0, f1)
hips = next((b for b in arm.pose.bones if 'hip' in b.name.lower()), arm.pose.bones[0])
sc = bpy.context.scene
sc.render.engine = 'CYCLES'; sc.cycles.samples = 24; sc.cycles.device = 'CPU'; sc.cycles.use_denoising = False
DEATH = os.environ.get('DEATH') == '1'
sc.render.resolution_x = sc.render.resolution_y = 768 if DEATH else 512; sc.render.film_transparent = True
sc.view_settings.view_transform = 'Standard'
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; bg = w.node_tree.nodes['Background']; bg.inputs[0].default_value = (1, 1, 1, 1); bg.inputs[1].default_value = 0.5
sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN')); sun.data.energy = 1.8; sun.rotation_euler = (math.radians(40), 0, math.radians(-30)); sc.collection.objects.link(sun)
cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera = cam; cam.data.type = 'ORTHO'
# the model's height in the rest frame sets the framing for every picture, so all frames share one scale
sc.frame_set(f0); bpy.context.view_layer.update()
def bounds():
  mn = mathutils.Vector((1e9,) * 3); mx = -mn
  dg = bpy.context.evaluated_depsgraph_get()
  for o in meshes:
    e = o.evaluated_get(dg); me = e.to_mesh()
    for v in me.vertices: p = e.matrix_world @ v.co; mn = mathutils.Vector(map(min, mn, p)); mx = mathutils.Vector(map(max, mx, p))
    e.to_mesh_clear()
  return mn, mx
mn, mx = bounds(); H = mx.z - mn.z; ground = mn.z; print('height', H)
cam.data.ortho_scale = H * (2.4 if DEATH else 1.6)
TILT = math.radians(35)
# ARMS: hold each arm bone along a saved direction (body frame), whatever the animation does with the arms
ARMS = json.load(open(os.environ['ARMS'])) if os.environ.get('ARMS') else None
def pbone(n): return next(b for b in arm.pose.bones if b.name.split(':')[-1].lower() == n.lower())
def hold_arms():
  if not ARMS: return
  for side in ('Left', 'Right'):
    for n in (side + 'Arm', side + 'ForeArm', side + 'Hand'):
      bpy.context.view_layer.update(); M = arm.matrix_world
      up = (M @ pbone('neck').head - M @ pbone('hips').head).normalized()
      sd = M @ pbone('RightArm').head - M @ pbone('LeftArm').head
      fwd = up.cross(sd).normalized(); sd = fwd.cross(up).normalized()
      want = (mathutils.Matrix((sd, fwd, up)).transposed() @ mathutils.Vector(ARMS[n])).normalized()
      pb = pbone(n); cur = (M @ pb.tail - M @ pb.head).normalized()
      if cur.length < 1e-6: continue
      q = cur.rotation_difference(want)   # world-space turn, then into the bone's own space
      wm = M @ pb.matrix; R = q.to_matrix().to_4x4(); loc = wm.translation.copy()
      nw = R @ wm; nw.translation = loc
      pb.matrix = M.inverted() @ nw
      # key it into the animation at this frame, or the render re-applies the animation over it
      fr = sc.frame_current + sc.frame_subframe
      pb.keyframe_insert('rotation_quaternion', frame=fr); pb.keyframe_insert('location', frame=fr)
meta = {}
S0 = float(os.environ.get('START', '0'))   # skip this share of the action first (a death's idle lead-in)
frames = [f0 + (f1 - f0) * (S0 + (1 - S0) * i / (NF - 1 if DEATH else NF)) for i in range(NF)]
# Steady body (owner 2026-12-05: zombies bobbed up and down): each picture is pinned at the top of the head's average height above
# the ground instead of the ground itself, so the head and body stay level and only the legs move (BOB=1 keeps the bounce)
neck = next((b for b in arm.pose.bones if b.name.split(':')[-1].lower() == 'head'), hips)   # (its tail is the top of the head)
hz = []
for fr in frames:
  sc.frame_set(int(fr), subframe=fr - int(fr)); bpy.context.view_layer.update(); hz.append((arm.matrix_world @ neck.tail).z)
hz0 = sum(hz) / len(hz); STEADY = os.environ.get('BOB') != '1' and not DEATH
# Stride (owner 2026-12-06: every kind its own walk): how far one cycle carries the body, in heights. A planted foot slides
# back under the hips at the walking speed, so the speed of whichever foot is on the ground, times the cycle's length,
# is the ground covered (a run also travels while both feet are in the air). The game moves through the cycle by it.
fp = {f: [] for f in ('LeftFoot', 'RightFoot')}
for fr in frames:
  sc.frame_set(int(fr), subframe=fr - int(fr)); bpy.context.view_layer.update(); hy = (arm.matrix_world @ hips.head).y
  for f in fp: p_ = arm.matrix_world @ pbone(f).head; fp[f].append((p_.y - hy, p_.z))
sp = []
for f, v in fp.items():
  z0 = min(z for _, z in v)
  for i in range(NF):
    (y1, z1), (y2, z2) = v[i], v[(i + 1) % NF]
    if max(z1, z2) < z0 + 0.04 * H: sp.append(y2 - y1)   # (+y is backward: the model faces -y)
sp.sort(); STRIDE = round(max(0.2, sp[len(sp) // 2] if sp else 0) * NF / H, 3); print('stride', STRIDE, flush=True)
if os.environ.get('STRIDE_ONLY') == '1': sys.exit(0)
sc.frame_set(f0); bpy.context.view_layer.update(); hip0 = arm.matrix_world.inverted() @ (arm.matrix_world @ hips.head)   # (in the armature's own space)
for di in range(5):
  piv.rotation_euler = (0, 0, math.radians([0, 45, 90, 135, 180][di]))
  for fi, fr in enumerate(frames):
    sc.frame_set(int(fr), subframe=fr - int(fr)); bpy.context.view_layer.update(); hold_arms(); bpy.context.view_layer.update()
    hp = arm.matrix_world @ hips.head
    if DEATH: hp = arm.matrix_world @ hip0   # (stays where the hips started, turned with the pivot)
    if di == 0 and fi == 0: print('hips', tuple(round(v, 3) for v in hp), 'bounds', tuple(round(v, 3) for v in mn), tuple(round(v, 3) for v in mx), flush=True)
    gz = ground + ((arm.matrix_world @ neck.tail).z - hz0 if STEADY else 0)
    if STEADY: np_ = arm.matrix_world @ neck.tail; hp = mathutils.Vector((np_.x, np_.y, hp.z))   # follow the head across the ground too (the tilted camera turns its sway into a bob)
    tgt = mathutils.Vector((hp.x, hp.y, gz + H * 0.5))
    dirv = mathutils.Vector((0, -math.cos(TILT), math.sin(TILT)))
    cam.location = tgt + dirv * H * 5; cam.rotation_euler = (math.pi / 2 - TILT, 0, 0)
    bpy.context.view_layer.update()
    foot = world_to_camera_view(sc, cam, mathutils.Vector((hp.x, hp.y, gz)))
    name = f'd{di}-{fi}'; sc.render.filepath = os.path.join(out, name + '.png'); bpy.ops.render.render(write_still=True)
    meta[name] = [round(foot.x, 4), round(1 - foot.y, 4)]
    print('rendered', name, flush=True)
json.dump({'frames': meta, 'n': NF, 'stride': STRIDE}, open(os.path.join(out, 'meta.json'), 'w'))
