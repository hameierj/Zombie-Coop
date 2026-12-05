# Save the arm pose of an animation (e.g. a Meshy zombie walk) as directions in the body's own frame, so render3d.py can
# hold another rig's arms the same way (owner 2026-12-05: keep the run, arms up like a zombie).
# usage: python3 tools/art/armpose.py -- REF.fbx OUT.json
# The body frame: up = hips -> neck, side = left arm -> right arm, forward = their cross. Works across rigs whose bone
# names differ (Meshy 'LeftArm' and Mixamo 'mixamorig:LeftArm' both match).
import bpy, sys, json, mathutils
src, out = sys.argv[sys.argv.index('--') + 1], sys.argv[sys.argv.index('--') + 2]
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.fbx(filepath=src)
arm = next(o for o in bpy.context.scene.objects if o.type == 'ARMATURE')
def bone(a, n): return next(b for b in a.pose.bones if b.name.split(':')[-1].lower() == n.lower())
def frame(a):
  M = a.matrix_world
  up = (M @ bone(a, 'neck').head - M @ bone(a, 'hips').head).normalized()
  side = (M @ bone(a, 'RightArm').head - M @ bone(a, 'LeftArm').head)
  fwd = up.cross(side).normalized(); side = fwd.cross(up).normalized()
  return mathutils.Matrix((side, fwd, up)).transposed()   # columns: side, fwd, up
BONES = ['LeftArm', 'LeftForeArm', 'LeftHand', 'RightArm', 'RightForeArm', 'RightHand']
act = arm.animation_data.action; f0, f1 = map(int, act.frame_range)
acc = {n: mathutils.Vector() for n in BONES}
sc = bpy.context.scene
for f in range(f0 + 10, f1 + 1):
  sc.frame_set(f); bpy.context.view_layer.update()
  B = frame(arm).inverted(); M = arm.matrix_world
  for n in BONES:
    b = bone(arm, n); acc[n] += B @ (M @ b.tail - M @ b.head).normalized()
json.dump({n: list(v.normalized()) for n, v in acc.items()}, open(out, 'w'))
print({n: [round(x, 2) for x in v.normalized()] for n, v in acc.items()})
