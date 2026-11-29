"""Render de referencia del STEP tal como lo lee el importador (teselado OCP, colores del CAD): reporte E2E."""
import sys, os, math, argparse
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import bpy
from mathutils import Vector
import cad_import as ci

a = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
ap = argparse.ArgumentParser(); ap.add_argument('--in', dest='src'); ap.add_argument('--out'); args = ap.parse_args(a)
bpy.ops.wm.read_factory_settings(use_empty=True)
parts = ci.read_cad(args.src)
for k, p in enumerate(parts):
    ci.tessellate(p, 0.001)
    if not p['tris']:
        continue
    v = [ci.to_three(x, 'Z', '-Y') for x in p['verts']]
    ob = ci.make_object(f'p{k}', v, p['tris'], 'paint_main')
    m = bpy.data.materials.new(f'm{k}'); m.use_nodes = True
    c = p['color'] or (0.6, 0.6, 0.6)
    lin = [((x + 0.055) / 1.055) ** 2.4 if x > 0.04045 else x / 12.92 for x in c]
    m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (*lin, 1)
    m.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = 0.5
    ob.data.materials[0] = m
sc = bpy.context.scene
sc.render.engine = 'CYCLES'; sc.cycles.samples = 32; sc.cycles.device = 'CPU'
sc.render.resolution_x, sc.render.resolution_y = 1400, 900
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True
w.node_tree.nodes['Background'].inputs[0].default_value = (0.92, 0.9, 0.86, 1); w.node_tree.nodes['Background'].inputs[1].default_value = 0.7
sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN')); sc.collection.objects.link(sun)
sun.data.energy = 3.5; sun.rotation_euler = (math.radians(45), 0, math.radians(-35))
bpy.ops.mesh.primitive_plane_add(size=40)
cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera = cam
cam.location = (3.6, -3.4, 2.4)
cam.rotation_euler = (Vector((0, -0.4, 0.5)) - cam.location).to_track_quat('-Z', 'Y').to_euler()
cam.data.lens = 38
sc.render.filepath = args.out
bpy.ops.render.render(write_still=True)
