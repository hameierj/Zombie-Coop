# Weapon models: drop stray pieces Meshy made from faint ghost copies in a reference picture (owner 2026-12-07: the
# Shotgunner held two shotguns). Keeps the biggest loose piece and every piece whose box overlaps it; the rest goes.
# ONLY=1 keeps the biggest piece alone (drops muzzle glows modelled as loose streaks).
# usage: [KEEP=n] [ONLY=1] python3 tools/art/gclean.py IN.glb [OUT.glb]   (no OUT: just report the pieces)
import os, sys, bpy, bmesh
from mathutils import Vector
IN = sys.argv[1]; OUT = sys.argv[2] if len(sys.argv) > 2 else None
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=IN)
meshes = [o for o in bpy.context.scene.objects if o.type == 'MESH']
report = []
for o in meshes:
  bm = bmesh.new(); bm.from_mesh(o.data)
  ext = max(o.dimensions) or 1.0
  # glTF splits points along texture seams: weld touching points so a piece is a real piece
  bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=ext * 2e-4); bm.verts.ensure_lookup_table()
  seen = set(); parts = []
  for v in bm.verts:
    if v.index in seen: continue
    stack = [v]; comp = []; seen.add(v.index)
    while stack:
      x = stack.pop(); comp.append(x)
      for e in x.link_edges:
        y = e.other_vert(x)
        if y.index not in seen: seen.add(y.index); stack.append(y)
    pts = [o.matrix_world @ c.co for c in comp]
    mn = Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts))); mx = Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
    parts.append((comp, mn, mx))
  # KEEP=n keeps the n-th biggest piece instead (a ghost made of several smudged copies can outweigh the real gun)
  big = sorted(parts, key=lambda p: -len(p[0]))[min(int(os.environ.get('KEEP', '0')), len(parts) - 1)]; bmn, bmx = big[1], big[2]; pad = (bmx - bmn) * 0.05
  def overlaps(p): return all(p[1][i] <= bmx[i] + pad[i] and p[2][i] >= bmn[i] - pad[i] for i in range(3))
  drop = [p for p in parts if p is not big and (os.environ.get('ONLY') == '1' or not overlaps(p))]
  mostly = sorted(len(p[0]) for p in parts)[::-1][:4]
  report.append(f'{o.name}: {len(parts)} pieces, {len(drop)} stray ({sum(len(p[0]) for p in drop)} of {len(bm.verts)} verts) biggest {mostly}')
  if OUT and drop:
    bmesh.ops.delete(bm, geom=[v for p in drop for v in p[0]], context='VERTS'); bm.to_mesh(o.data)
  bm.free()
print(IN.split('/')[-2] + '/' + IN.split('/')[-1], '|', '; '.join(report))
if OUT: bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB')
