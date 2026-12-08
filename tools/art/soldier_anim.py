# Live 3D soldier export (owner 2026-12-08: "the shooting animations for units look terrible ... the rigging and
# animations in 3D might look better"). Run inside soldier3d.py (EXPORT=out.glb ANIM=1): the soldier holding his gun
# exactly as in the pictures (same inverse kinematics), with three clips keyed on one timeline and baked into the bones:
#   idle   frames 0-60    breathing and a slow sway (loops)
#   fire   frames 70-80   the recoil kick of one shot
#   reload frames 90-160  tip the gun, magazine out, a new one from the pouch, slap it in, back on aim
# The game cuts the timeline into clips by these frame ranges (30 fps). The model is cut down for phones (DECIMATE
# triangles for the body, textures at TEX px) and has an empty "tip" at the muzzle. Feet at the origin, facing -y.
import bpy, math, os
from mathutils import Vector, Matrix
EXP = os.environ['EXPORT']
TRIS = int(os.environ.get('DECIMATE', '9000')); TEX = int(os.environ.get('TEX', '512'))
sc.render.fps = 30

def blend(a, b, t):
  """A pose between two poses: numbers are mixed; the pivot is the grip if either uses it."""
  o = {}
  for key in set(a) | set(b):
    va, vb = a.get(key, 0), b.get(key, 0)
    if isinstance(va, (int, float)) and isinstance(vb, (int, float)) and not isinstance(va, bool): o[key] = va + (vb - va) * t
  o['pivot'] = 'grip' if 'grip' in (a.get('pivot'), b.get('pivot')) else 'stock'
  o['hands'] = (a.get('hand', 'fore'), b.get('hand', 'fore'), t)
  o['mag'] = a.get('mag') if t < 0.5 else b.get('mag')
  return o

def smooth(t): return t * t * (3 - 2 * t)

def place_pose(P):
  """pose() from soldier3d.py, with the left hand gliding between two places instead of jumping."""
  pv = GRIP_L if P.get('pivot') == 'grip' else Vector((0, 0, (top + bot) / 2))
  D = (Matrix.Translation((-P.get('back', 0) * k, 0, P.get('dz', 0) * k)) @ Matrix.Translation(pv)
       @ Matrix.Rotation(math.radians(P.get('roll', 0)), 4, 'X') @ Matrix.Rotation(math.radians(-P.get('pitch', 0)), 4, 'Y') @ Matrix.Translation(-pv))
  gmw = BASE_G @ D; g.matrix_basis = gmw
  gf = (gmw.to_3x3() @ Vector((1, 0, 0))).normalized()
  def spot(h): return {'fore': gmw @ FORE_L, 'mag': gmw @ (MAG_L + Vector((0, 0, -P.get('up', 0) * k))), 'top': gmw @ TOP_L, 'pouch': POUCH}[h]
  def aim(h, at): return at + (Vector((0, -0.1 * k, -0.3 * k)) if h == 'pouch' else gf * 0.3 * k)
  h0, h1, t = P.get('hands', ('fore', 'fore', 0))
  lt = spot(h0).lerp(spot(h1), t); la = aim(h0, spot(h0)).lerp(aim(h1, spot(h1)), t)
  rt = gmw @ GRIP_L
  tracked('RightT').location = rt; tracked('LeftT').location = lt
  tracked('RightH').location = rt + gf * 0.3 * k; tracked('LeftH').location = la
  bend('Spine', P.get('spine', 0)); bend('Head', P.get('head', 0))
  bpy.context.view_layer.update()
  if magprop:
    lh = bone('LeftHand'); m = arm.matrix_world @ lh.matrix
    q = m.to_quaternion(); at = m.translation + (q @ Vector((0, 1, 0))) * 0.08 * k
    s = 1.0 if P.get('mag') else 0.001   # glTF can't hide a part, so the spare magazine shrinks to nothing
    magprop.matrix_basis = Matrix.Translation(at) @ q.to_matrix().to_4x4() @ Matrix.Translation((0, 0, -0.1 * k)) @ Matrix.Diagonal((s, s, s, 1))

REST = {}
# (frame, pose): the idle is keyed from a sine; the fire and reload from soldier3d.py's poses
KEYS = [(70, REST), (71, POSES['f1']), (73, POSES['f2']), (78, REST), (80, REST),
        (90, REST), (96, POSES['r1']), (103, POSES['r2']), (111, POSES['r3']), (120, POSES['r4']), (128, POSES['r5']),
        (137, POSES['r6']), (147, POSES['r7']), (156, REST), (160, REST)]
def pose_at(f):
  if f <= 60:   # idle: chest rises and falls, the gun drifts a little
    a = 2 * math.pi * f / 60
    return {'dz': 0.006 * math.sin(a), 'pitch': 0.8 * math.sin(a + 0.6), 'spine': 1.0 * math.sin(a), 'head': -0.6 * math.sin(a + 0.4), 'back': 0.004 * math.sin(a)}
  for (f0, p0), (f1, p1) in zip(KEYS, KEYS[1:]):
    if f0 <= f <= f1: return blend(p0, p1, smooth((f - f0) / max(1, f1 - f0)))
  return REST

FRAMES = list(range(0, 61)) + list(range(70, 81)) + list(range(90, 161))
for pb in arm.pose.bones: pb.rotation_mode = 'QUATERNION'
targets = [tracked(n) for n in ('RightT', 'LeftT', 'RightH', 'LeftH')]
for f in FRAMES:
  sc.frame_set(f); place_pose(pose_at(f))
  for e in targets: e.keyframe_insert('location', frame=f)
  for n in ('Spine', 'Head'): bone(n).keyframe_insert('rotation_quaternion', frame=f)
  for o in [g] + ([magprop] if magprop else []):
    o.rotation_mode = 'QUATERNION'; loc, rot, scl = o.matrix_basis.decompose()
    o.location, o.rotation_quaternion, o.scale = loc, rot, scl
    for p in ('location', 'rotation_quaternion', 'scale'): o.keyframe_insert(p, frame=f)

# bake the inverse kinematics into plain bone keys, then drop the constraints and helpers
bpy.ops.object.select_all(action='DESELECT'); arm.select_set(True); bpy.context.view_layer.objects.active = arm
bpy.ops.object.mode_set(mode='POSE'); bpy.ops.pose.select_all(action='SELECT')
bpy.ops.nla.bake(frame_start=0, frame_end=160, step=1, only_selected=False, visual_keying=True, clear_constraints=True, use_current_action=True, bake_types={'POSE'})
bpy.ops.object.mode_set(mode='OBJECT')
for e in targets: bpy.data.objects.remove(e)

# the muzzle, for shots
tip = bpy.data.objects.new('tip', None); sc.collection.objects.link(tip); tip.parent = g; tip.matrix_parent_inverse = Matrix(); tip.location = tip_local

# cut down for phones: the body to about TRIS triangles, everything else by the same share; textures to TEX px
def tris(o): return sum(len(p.vertices) - 2 for p in o.data.polygons)
bodym = [o for o in bpy.data.objects if o.type == 'MESH' and o.find_armature() == arm]
total = sum(tris(o) for o in bodym) or 1
for o in [o for o in bpy.data.objects if o.type == 'MESH']:
  n = tris(o); r = min(1.0, TRIS / total) if o in bodym else min(1.0, max(1500, n * TRIS / total * 0.5) / max(n, 1))
  if r >= 0.999: continue
  bpy.context.view_layer.objects.active = o; m = o.modifiers.new('dec', 'DECIMATE'); m.ratio = r
  bpy.ops.object.modifier_move_to_index(modifier='dec', index=0); bpy.ops.object.modifier_apply(modifier='dec')
for im in bpy.data.images:
  if im.size[0] > TEX: im.scale(TEX, TEX)

sc.frame_start, sc.frame_end = 0, 160; sc.frame_set(0)
bpy.ops.export_scene.gltf(filepath=EXP, export_format='GLB', export_animations=True, export_animation_mode='SCENE',
                          export_force_sampling=True, export_frame_range=True, export_apply=False, export_image_format='WEBP',
                          export_yup=True)
print('exported', EXP, sum(tris(o) for o in bpy.data.objects if o.type == 'MESH'), 'triangles', flush=True)
