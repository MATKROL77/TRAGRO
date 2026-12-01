import os
"""
Núcleo del generador paramétrico (Blender sin interfaz, bpy).

Convención: TODA la geometría se escribe en coordenadas de three.js (metros, Y arriba, Z hacia adelante,
X lateral). Al final cada objeto se convierte a Blender (rotación +90° en X) y el exportador glTF lo vuelve a
convertir: el GLB queda exactamente en las coordenadas del configurador.

Piezas: cada `Piece` es una malla bmesh con un material; un `Module` junta piezas en un objeto con varios
materiales. Biselado real (bmesh.ops.bevel en aristas > 30°) + normales ponderadas por área (modificador).
"""
import math
import random
import bpy
import bmesh
from mathutils import Matrix, Vector, Euler

# three (x, y, z) -> blender (x, -z, y)
TO_BL = Matrix.Rotation(math.radians(90), 4, 'X')
TO_BL_INV = TO_BL.inverted()


def reset(seed: int):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    random.seed(seed)
    sc = bpy.context.scene
    sc.unit_settings.system = 'METRIC'
    sc.render.engine = 'CYCLES'
    sc.cycles.device = 'CPU'
    sc.cycles.samples = 16
    if not sc.world:
        sc.world = bpy.data.worlds.new('World')
    return sc


# ------------------------------------------------------------------ materiales

MATERIAL_DEFS = {
    # nombre: (color, metalness, roughness, extra)
    'paint_main': ('#1E4D5C', 0.1, 0.42, {'coat': 0.45}),
    'paint_accent': ('#E8792B', 0.1, 0.42, {'coat': 0.45}),
    'paint_dark': ('#22272b', 0.1, 0.45, {'coat': 0.3}),
    'metal_bare': ('#9a9ea3', 1.0, 0.32, {}),
    'chrome': ('#f2f4f6', 1.0, 0.07, {}),
    'cast_iron': ('#3d4043', 0.55, 0.62, {}),
    'galvanized': ('#b7bcc1', 0.85, 0.42, {}),
    'rubber': ('#171717', 0.0, 0.86, {}),
    'hose': ('#141414', 0.0, 0.58, {}),
    'plastic': ('#1d1f21', 0.0, 0.48, {}),
    'plastic_hopper': ('#e8792b', 0.0, 0.5, {}),
    'glass': ('#dfe9ef', 0.0, 0.04, {'transmission': 0.92}),
    'decal': ('#ffffff', 0.0, 0.35, {}),
    'light_amber': ('#e08a10', 0.0, 0.25, {'emit': '#4a2a00'}),
    'light_red': ('#a50f0f', 0.0, 0.25, {'emit': '#5a0000'}),
    'tractor_body': ('#d8dadc', 0.1, 0.4, {'coat': 0.8}),
    'metal_disc': ('#b9bcbf', 1.0, 0.3, {}),
    'metal_plate': ('#c3c7cb', 0.85, 0.45, {}),
    'paint_rim': ('#c9ccd0', 0.4, 0.45, {}),
    'cable': ('#0d0d0d', 0.0, 0.55, {}),
    'light_lens': ('#f4f7fa', 0.0, 0.1, {'emit': '#fff4dc'}),
    # polietileno rotomoldeado blanco (tanques de pulverizadora)
    'poly_white': ('#f1eee6', 0.0, 0.42, {}),
}


def hex_rgba(h):
    h = h.lstrip('#')
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    # sRGB → lineal (Blender trabaja en lineal)
    c = [(x / 12.92) if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c]
    return (*c, 1.0)


def material(name, color=None):
    m = bpy.data.materials.get(name)
    if m:
        return m
    col, metal, rough, extra = MATERIAL_DEFS.get(name, ('#808080', 0.0, 0.5, {}))
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    p = m.node_tree.nodes.get('Principled BSDF')
    p.inputs['Base Color'].default_value = hex_rgba(color or col)
    p.inputs['Metallic'].default_value = metal
    p.inputs['Roughness'].default_value = rough
    if 'coat' in extra:
        p.inputs['Coat Weight'].default_value = extra['coat']
        p.inputs['Coat Roughness'].default_value = 0.22
    if 'transmission' in extra:
        p.inputs['Transmission Weight'].default_value = extra['transmission']
        p.inputs['IOR'].default_value = 1.5
    if 'emit' in extra:
        p.inputs['Emission Color'].default_value = hex_rgba(extra['emit'])
        p.inputs['Emission Strength'].default_value = 1.0
    return m


# ------------------------------------------------------------------ geometría (bmesh, coords three)

# Detalle por nivel (lo fija el armado de cada LOD): segmentos de chanfle en piezas grandes / chicas.
# tiers: (dimensión mínima desde la que aplica, segmentos)
DET = {'tiers': [(0.08, 2), (0.015, 1)], 'bolts': True}


def set_detail(lod):
    DET.update({0: {'tiers': [(0.15, 2), (0.015, 1)], 'bolts': True},
                1: {'tiers': [(0.04, 1)], 'bolts': False},
                2: {'tiers': [], 'bolts': False}}[lod])


class Piece:
    """Malla bmesh + material; `bevel`: ancho de chanfle en m (0 = sin). Los segmentos los decide DET según el tamaño."""

    def __init__(self, bm, mat, bevel=0.0, segs=2, angle=30):
        self.bm = bm
        self.mat = mat
        if bevel > 0:
            xs = [v.co for v in bm.verts]
            dims = [max(c[i] for c in xs) - min(c[i] for c in xs) for i in range(3)] if xs else [0, 0, 0]
            n = next((k for (d, k) in DET['tiers'] if min(dims) >= d), 0)
            n = min(n, segs)
            if n > 0:
                bevel_sharp(bm, bevel, n, angle)

    def transform(self, m: Matrix):
        bmesh.ops.transform(self.bm, matrix=m, verts=self.bm.verts)
        return self

    def at(self, pos=(0, 0, 0), rot=(0, 0, 0), scale=None, order='XYZ'):
        m = Matrix.Translation(Vector(pos)) @ E3(rot, order)
        if scale:
            m = m @ Matrix.Diagonal((*scale, 1))
        return self.transform(m)

    def tris(self):
        return sum(len(f.verts) - 2 for f in self.bm.faces)


def E3(rot, order='XYZ'):
    """Rotación con la convención de three.js (Euler 'XYZ' = Rx·Ry·Rz; Blender usa el orden inverso)."""
    R = {'X': Matrix.Rotation(rot[0], 4, 'X'), 'Y': Matrix.Rotation(rot[1], 4, 'Y'), 'Z': Matrix.Rotation(rot[2], 4, 'Z')}
    return R[order[0]] @ R[order[1]] @ R[order[2]]


def M3(pos=(0, 0, 0), rot=(0, 0, 0), order='XYZ'):
    return Matrix.Translation(Vector(pos)) @ E3(rot, order)


def mirror_x(piece):
    bmesh.ops.transform(piece.bm, matrix=Matrix.Diagonal((-1, 1, 1, 1)), verts=piece.bm.verts)
    bmesh.ops.reverse_faces(piece.bm, faces=piece.bm.faces)
    return piece


def bevel_sharp(bm, width, segs=2, angle=30):
    bm.edges.ensure_lookup_table()
    lim = math.radians(angle)
    edges = [e for e in bm.edges if len(e.link_faces) == 2 and e.calc_face_angle(0) > lim]
    if not edges:
        return
    bmesh.ops.bevel(bm, geom=edges, offset=width, offset_type='OFFSET', segments=segs, profile=0.5, affect='EDGES', clamp_overlap=True)


def bm_box(w, h, d):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=(w, h, d), verts=bm.verts)
    return bm


def box(w, h, d, mat, pos=(0, 0, 0), rot=(0, 0, 0), bevel=0.004, segs=2):
    return Piece(bm_box(w, h, d), mat, bevel, segs).at(pos, rot)


def bm_cyl(r, length, segs=16, r2=None, caps=True):
    """Cilindro a lo largo de X, centrado."""
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=caps, cap_tris=False, segments=segs, radius1=r, radius2=r if r2 is None else r2, depth=length)
    bmesh.ops.rotate(bm, verts=bm.verts, cent=(0, 0, 0), matrix=Matrix.Rotation(math.radians(90), 3, 'Y'))
    return bm


def cyl(r, length, mat, pos=(0, 0, 0), rot=(0, 0, 0), segs=16, bevel=0.002, r2=None):
    # cilindros chicos: sin chanfle (las normales ponderadas ya suavizan el borde)
    return Piece(bm_cyl(r, length, segs, r2), mat, bevel if r >= 0.035 else 0.0, 2).at(pos, rot)


def bm_hex(size, length):
    return bm_cyl(size, length, 6)


def bolt(pos, rot, size=0.012, mat='galvanized'):
    """Bulón hexagonal con arandela (eje X local)."""
    if not DET['bolts']:
        return None
    bm = bm_cyl(size * 1.45, 0.003, 6)
    bmesh.ops.rotate(bm, verts=bm.verts, cent=(0, 0, 0), matrix=Matrix.Rotation(math.radians(30), 3, 'X'))
    bmesh.ops.translate(bm, vec=(0.0015, 0, 0), verts=bm.verts)
    head = bm_hex(size, size * 0.7)
    bmesh.ops.translate(head, vec=(0.003 + size * 0.35, 0, 0), verts=head.verts)
    _append(bm, head)
    return Piece(bm, mat).at(pos, rot)


def lathe(profile, segs, closed_ends=False):
    """Superficie de revolución alrededor de X: profile = [(x, r), ...]."""
    bm = bmesh.new()
    rings = []
    for (x, r) in profile:
        ring = []
        for i in range(segs):
            a = 2 * math.pi * i / segs
            ring.append(bm.verts.new((x, r * math.cos(a), r * math.sin(a))))
        rings.append(ring)
    for k in range(len(rings) - 1):
        a, b = rings[k], rings[k + 1]
        for i in range(segs):
            j = (i + 1) % segs
            try:
                bm.faces.new((a[i], a[j], b[j], b[i]))
            except ValueError:
                pass
    if closed_ends:
        for ring, flip in ((rings[0], True), (rings[-1], False)):
            if ring[0].co.length > 1e-6:
                try:
                    f = bm.faces.new(list(reversed(ring)) if flip else ring)
                except ValueError:
                    pass
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def _append(dst, src):
    """Copia la geometría de `src` dentro de `dst`."""
    me = bpy.data.meshes.new('tmp')
    src.to_mesh(me)
    dst.from_mesh(me)
    bpy.data.meshes.remove(me)
    src.free()


def curve_mesh(points, radius, sides=6, resolution=4, mat='hose', closed=False, smooth=True):
    """Tubo a lo largo de una curva Bézier suave (mangueras, cables, cadena): radio mínimo por los manejadores automáticos."""
    cu = bpy.data.curves.new('c', 'CURVE')
    cu.dimensions = '3D'
    cu.resolution_u = resolution
    cu.bevel_depth = radius
    cu.bevel_resolution = max(0, (sides - 4) // 2)
    cu.use_fill_caps = True
    sp = cu.splines.new('BEZIER' if smooth else 'POLY')
    if smooth:
        sp.bezier_points.add(len(points) - 1)
        for bp, p in zip(sp.bezier_points, points):
            bp.co = p
            bp.handle_left_type = bp.handle_right_type = 'AUTO'
    else:
        sp.points.add(len(points) - 1)
        for pt, p in zip(sp.points, points):
            pt.co = (*p, 1)
    sp.use_cyclic_u = closed
    ob = bpy.data.objects.new('c', cu)
    bpy.context.scene.collection.objects.link(ob)
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(ob.evaluated_get(dg))
    bpy.data.objects.remove(ob)
    bpy.data.curves.remove(cu)
    bm = bmesh.new()
    bm.from_mesh(me)
    bpy.data.meshes.remove(me)
    return Piece(bm, mat)


def sweep(points, r, sides=4, mat='hose'):
    """Tubo de sección poligonal barrido a lo largo de una polilínea (marcos con transporte paralelo)."""
    pts = [Vector(p) for p in points]
    bm = bmesh.new()
    rings = []
    prev_n = None
    for i, p in enumerate(pts):
        t = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized()
        if prev_n is None:
            a = Vector((0, 1, 0)) if abs(t.y) < 0.9 else Vector((1, 0, 0))
            n = (a - t * a.dot(t)).normalized()
        else:
            n = (prev_n - t * prev_n.dot(t)).normalized()
        prev_n = n
        b = t.cross(n)
        ring = []
        for k in range(sides):
            ang = 2 * math.pi * (k + 0.5) / sides
            ring.append(bm.verts.new(p + (n * math.cos(ang) + b * math.sin(ang)) * r))
        rings.append(ring)
    for i in range(len(rings) - 1):
        A, B = rings[i], rings[i + 1]
        for k in range(sides):
            j = (k + 1) % sides
            bm.faces.new((A[k], A[j], B[j], B[k]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return Piece(bm, mat)


def helix(radius, wire, turns, length, mat='paint_accent', per_turn=10, sides=4):
    """Resorte helicoidal real a lo largo de Y (de 0 a length), con espiras de asiento cerradas en los extremos."""
    pts = []
    n = int(turns * per_turn)
    for i in range(n + 1):
        t = i / n
        a = t * turns * 2 * math.pi
        # espiras de asiento: paso casi nulo en la primera y la última vuelta
        e = 1.0 / turns
        y = (t - e) / (1 - 2 * e) if e < t < 1 - e else (0.0 if t <= e else 1.0)
        y = y * (length - 4 * wire) + 2 * wire + (t * 2 * wire if t <= e else 0) - ((1 - t) * 2 * wire if t >= 1 - e else 0)
        pts.append((math.cos(a) * radius, y, math.sin(a) * radius))
    return sweep(pts, wire, sides, mat)


def bar_between(a, b, size, mat, square=True, bevel=0.003):
    a, b = Vector(a), Vector(b)
    d = b - a
    L = d.length
    bm = bm_box(size, size, L) if square else bm_cyl(size / 2, L, 8)
    if not square:
        bmesh.ops.rotate(bm, verts=bm.verts, cent=(0, 0, 0), matrix=Matrix.Rotation(math.radians(90), 3, 'Y'))  # X→Z
    p = Piece(bm, mat, bevel if square else 0.0, 2)
    q = Vector((0, 0, 1)).rotation_difference(d.normalized())
    m = Matrix.Translation((a + b) / 2) @ q.to_matrix().to_4x4()
    return p.transform(m)


def text_mesh(text, size, depth, mat='rubber', font=None, follow=None, align='CENTER'):
    """Texto en relieve (malla). `follow`: radio de una circunferencia para curvarlo (flanco de neumático)."""
    cu = bpy.data.curves.new('t', 'FONT')
    cu.body = text
    cu.size = size
    cu.extrude = depth / 2
    cu.align_x = align
    cu.resolution_u = 2
    ob = bpy.data.objects.new('t', cu)
    bpy.context.scene.collection.objects.link(ob)
    circ = None
    if follow:
        bc = bpy.data.curves.new('circ', 'CURVE')
        sp = bc.splines.new('BEZIER')
        sp.bezier_points.add(3)
        k = 0.5523 * follow
        pts = [(0, follow, 0), (follow, 0, 0), (0, -follow, 0), (-follow, 0, 0)]
        for bp, p in zip(sp.bezier_points, pts):
            bp.co = p
            bp.handle_left_type = bp.handle_right_type = 'AUTO'
        sp.use_cyclic_u = True
        circ = bpy.data.objects.new('circ', bc)
        bpy.context.scene.collection.objects.link(circ)
        cu.follow_curve = circ
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(ob.evaluated_get(dg))
    bpy.data.objects.remove(ob)
    if circ:
        bpy.data.objects.remove(circ)
    bm = bmesh.new()
    bm.from_mesh(me)
    bpy.data.meshes.remove(me)
    bmesh.ops.triangulate(bm, faces=bm.faces)
    return Piece(bm, mat)


# ------------------------------------------------------------------ módulos (objetos de Blender)

def build_object(name, pieces, pivot: Matrix = None):
    """Junta piezas (coords three) en un objeto de Blender con slots por material.
    `pivot`: transformación del nodo (coords three); la geometría queda relativa al pivote."""
    mats = []
    for p in pieces:
        if p.mat not in mats:
            mats.append(p.mat)
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    inv = pivot.inverted() if pivot else None
    for p in pieces:
        if inv:
            bmesh.ops.transform(p.bm, matrix=inv, verts=p.bm.verts)
        idx = mats.index(p.mat)
        for f in p.bm.faces:
            f.material_index = idx
        start = len(bm.faces)
        tmp = bpy.data.meshes.new('tmp')
        p.bm.to_mesh(tmp)
        bm.from_mesh(tmp)
        bpy.data.meshes.remove(tmp)
        p.bm.free()
    # three → blender
    bmesh.ops.transform(bm, matrix=TO_BL, verts=bm.verts)
    bm.to_mesh(me)
    bm.free()
    for m in mats:
        me.materials.append(material(m))
    for poly in me.polygons:
        poly.use_smooth = True
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    if pivot:
        ob.matrix_world = TO_BL @ pivot @ TO_BL_INV
    wn = ob.modifiers.new('wn', 'WEIGHTED_NORMAL')
    wn.mode = 'FACE_AREA'
    wn.keep_sharp = True
    wn.weight = 50
    return ob


def empty(name, pos=(0, 0, 0), rot=(0, 0, 0), matrix=None, parent=None, **props):
    ob = bpy.data.objects.new(name, None)
    bpy.context.scene.collection.objects.link(ob)
    m = matrix if matrix is not None else M3(pos, rot)
    ob.matrix_world = TO_BL @ m @ TO_BL_INV
    for k, v in props.items():
        ob[k] = v
    if parent:
        set_parent(ob, parent)
    return ob


def set_parent(child, parent):
    mw = child.matrix_world.copy()
    child.parent = parent
    child.matrix_parent_inverse = parent.matrix_world.inverted()
    child.matrix_world = mw


def tri_count(ob):
    dg = bpy.context.evaluated_depsgraph_get()
    me = ob.evaluated_get(dg).to_mesh()
    n = sum(len(p.vertices) - 2 for p in me.polygons)
    ob.evaluated_get(dg).to_mesh_clear()
    return n


def lod_copy(ob, ratio, suffix):
    """Copia decimada (colapso de aristas) para un LOD; conserva UVs y materiales."""
    c = ob.copy()
    c.data = ob.data.copy()
    c.name = ob.name.replace('_LOD0', '') + suffix
    bpy.context.scene.collection.objects.link(c)
    if ratio < 0.999:
        # el decimado va antes de las normales ponderadas
        c.modifiers.clear()
        d = c.modifiers.new('dec', 'DECIMATE')
        d.decimate_type = 'COLLAPSE'
        d.ratio = max(0.02, ratio)
        d.use_collapse_triangulate = True
        wn = c.modifiers.new('wn', 'WEIGHTED_NORMAL')
        wn.mode = 'FACE_AREA'
        wn.keep_sharp = True
    return c


# ------------------------------------------------------------------ UV y horneado de máscaras

def select_only(obs):
    if bpy.context.object and bpy.context.object.mode != 'OBJECT':
        bpy.ops.object.mode_set(mode='OBJECT')
    bpy.ops.object.select_all(action='DESELECT')
    for o in obs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = obs[0]


def uv_maps(obs, margin=0.006):
    """UV0 (proyección inteligente, para texturas que se repiten) y UV1 'AO' (atlas compartido de todo el grupo)."""
    for o in obs:
        if not o.data.uv_layers:
            o.data.uv_layers.new(name='UVMap')
        if 'AO' not in o.data.uv_layers:
            o.data.uv_layers.new(name='AO')
    # las calcomanías traen su UV0 (recuadro del atlas): se guarda y se restituye tras la proyección
    saved = {}
    for o in obs:
        di = [i for i, m in enumerate(o.data.materials) if m and m.name == 'decal']
        if di and 'UVMap' in o.data.uv_layers:
            uv = o.data.uv_layers['UVMap'].data
            keep = {}
            for poly in o.data.polygons:
                if poly.material_index in di:
                    for li in poly.loop_indices:
                        keep[li] = tuple(uv[li].uv)
            saved[o.name] = keep
    # UV0: proyección cúbica en metros (las texturas que se repiten tienen la misma escala en todas las piezas)
    select_only(obs)
    for o in obs:
        o.data.uv_layers.active = o.data.uv_layers['UVMap']
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.cube_project(cube_size=1.0, correct_aspect=True, clip_to_bounds=False, scale_to_bounds=False)
    bpy.ops.object.mode_set(mode='OBJECT')
    for o in obs:
        if o.name in saved:
            uv = o.data.uv_layers['UVMap'].data
            for li, v in saved[o.name].items():
                uv[li].uv = v
    # UV1: atlas común (edición multi-objeto)
    select_only(obs)
    for o in obs:
        o.data.uv_layers.active = o.data.uv_layers['AO']
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=margin, scale_to_bounds=True)
    bpy.ops.uv.pack_islands(margin=margin, rotate=True)
    bpy.ops.object.mode_set(mode='OBJECT')


def _emission_mat(name, build):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    for n in list(nt.nodes):
        nt.nodes.remove(n)
    out = nt.nodes.new('ShaderNodeOutputMaterial')
    em = nt.nodes.new('ShaderNodeEmission')
    nt.links.new(em.outputs[0], out.inputs[0])
    build(nt, em.inputs['Color'])
    return m


def _bake(obs, img, kind, clear=True):
    for o in obs:
        for slot in o.material_slots:
            nt = slot.material.node_tree
            n = nt.nodes.get('__bake__') or nt.nodes.new('ShaderNodeTexImage')
            n.name = '__bake__'
            n.image = img
            nt.nodes.active = n
    select_only(obs)
    for o in obs:
        o.data.uv_layers.active = o.data.uv_layers['AO']
    sc = bpy.context.scene
    sc.render.bake.margin = 6
    bpy.ops.object.bake(type=kind, use_clear=clear)


def bake_masks(obs, res, out_png, samples=24, ao_distance=0.35, ground_y=0.0, dirt_h=0.45, ao_passes=None):
    """
    Hornea la máscara RGBA del grupo en el UV 'AO':
      R = oclusión ambiental · G = desgaste de bordes (curvatura) · B = tierra/barro abajo (altura + ruido)
      A = polvo en superficies horizontales.
    `ground_y`: altura (coords three) del suelo respecto del origen del objeto montado (para la máscara de tierra).
    """
    import numpy as np
    sc = bpy.context.scene
    sc.world.light_settings.distance = ao_distance
    sc.cycles.samples = samples
    imgs = {}
    # R: AO
    imgs['ao'] = bpy.data.images.new('ao', res, res, float_buffer=False)
    imgs['ao'].colorspace_settings.name = 'Non-Color'
    # AO en pasadas: cada variante se hornea con sólo su configuración visible (las variantes alternativas
    # ocupan el mismo lugar y no deben ocluirse entre sí)
    passes = ao_passes or [(obs, None)]
    every = [o for o in bpy.context.scene.objects if o.type == 'MESH']
    for k, (sel, visible) in enumerate(passes):
        if visible is not None:
            for o in every:
                o.hide_render = o not in visible and o not in sel and not o.get('occluder')
        _bake(sel, imgs['ao'], 'AO', clear=(k == 0))
    for o in every:
        o.hide_render = False
    # para las máscaras: materiales de emisión temporales
    saved = {o.name: [s.material for s in o.material_slots] for o in obs}

    black = _emission_mat('bake_black', lambda nt, sock: setattr(sock, 'default_value', (0.0, 0.0, 0.0, 1.0)))

    def with_mat(m, kind_img):
        for o in obs:
            # piezas que giran (ruedas): sin tierra por altura (giraría con la rueda)
            mm = black if (kind_img is imgs.get('dirt') and o.get('noDirt')) else m
            for s in o.material_slots:
                s.material = mm
        _bake(obs, kind_img, 'EMIT')
        for o in obs:
            for s, orig in zip(o.material_slots, saved[o.name]):
                s.material = orig

    sc.cycles.samples = 1

    def curv(nt, sock):
        # desgaste de bordes: nodo Bevel de Cycles (normal redondeada a 6 mm) contra la normal real. No depende de
        # la densidad de vértices (la "pointiness" se derramaba en caras largas con pocos vértices)
        bev = nt.nodes.new('ShaderNodeBevel')
        bev.samples = 8
        bev.inputs['Radius'].default_value = 0.006
        g = nt.nodes.new('ShaderNodeNewGeometry')
        dot = nt.nodes.new('ShaderNodeVectorMath')
        dot.operation = 'DOT_PRODUCT'
        nt.links.new(bev.outputs[0], dot.inputs[0])
        nt.links.new(g.outputs['Normal'], dot.inputs[1])
        ramp = nt.nodes.new('ShaderNodeMapRange')
        ramp.inputs['From Min'].default_value = 0.995
        ramp.inputs['From Max'].default_value = 0.93
        nt.links.new(dot.outputs['Value'], ramp.inputs['Value'])
        noise = nt.nodes.new('ShaderNodeTexNoise')
        noise.inputs['Scale'].default_value = 45
        mr2 = nt.nodes.new('ShaderNodeMapRange')
        mr2.inputs['From Min'].default_value = 0.35
        mr2.inputs['From Max'].default_value = 0.65
        nt.links.new(noise.outputs['Fac'], mr2.inputs['Value'])
        mul = nt.nodes.new('ShaderNodeMath')
        mul.operation = 'MULTIPLY'
        nt.links.new(ramp.outputs[0], mul.inputs[0])
        nt.links.new(mr2.outputs[0], mul.inputs[1])
        nt.links.new(mul.outputs[0], sock)

    def dirt(nt, sock):
        g = nt.nodes.new('ShaderNodeNewGeometry')
        sep = nt.nodes.new('ShaderNodeSeparateXYZ')
        nt.links.new(g.outputs['Position'], sep.inputs[0])
        # altura three = Z de Blender
        ramp = nt.nodes.new('ShaderNodeMapRange')
        ramp.inputs['From Min'].default_value = ground_y + dirt_h
        ramp.inputs['From Max'].default_value = ground_y
        nt.links.new(sep.outputs['Z'], ramp.inputs['Value'])
        noise = nt.nodes.new('ShaderNodeTexNoise')
        noise.inputs['Scale'].default_value = 9
        noise.inputs['Detail'].default_value = 6
        ramp2 = nt.nodes.new('ShaderNodeMapRange')
        ramp2.inputs['From Min'].default_value = 0.35
        ramp2.inputs['From Max'].default_value = 0.7
        nt.links.new(noise.outputs['Fac'], ramp2.inputs['Value'])
        mul = nt.nodes.new('ShaderNodeMath')
        mul.operation = 'MULTIPLY'
        nt.links.new(ramp.outputs[0], mul.inputs[0])
        nt.links.new(ramp2.outputs[0], mul.inputs[1])
        nt.links.new(mul.outputs[0], sock)

    def dust(nt, sock):
        g = nt.nodes.new('ShaderNodeNewGeometry')
        sep = nt.nodes.new('ShaderNodeSeparateXYZ')
        nt.links.new(g.outputs['Normal'], sep.inputs[0])
        ramp = nt.nodes.new('ShaderNodeMapRange')
        ramp.inputs['From Min'].default_value = 0.55
        ramp.inputs['From Max'].default_value = 0.95
        nt.links.new(sep.outputs['Z'], ramp.inputs['Value'])
        noise = nt.nodes.new('ShaderNodeTexNoise')
        noise.inputs['Scale'].default_value = 14
        mul = nt.nodes.new('ShaderNodeMath')
        mul.operation = 'MULTIPLY'
        nt.links.new(ramp.outputs[0], mul.inputs[0])
        nt.links.new(noise.outputs['Fac'], mul.inputs[1])
        nt.links.new(mul.outputs[0], sock)

    for key, builder in (('wear', curv), ('dirt', dirt), ('dust', dust)):
        imgs[key] = bpy.data.images.new(key, res, res, float_buffer=False)
        imgs[key].colorspace_settings.name = 'Non-Color'
        with_mat(_emission_mat('bake_' + key, builder), imgs[key])
    # limpiar nodos de horneado
    for o in obs:
        for s in o.material_slots:
            n = s.material.node_tree.nodes.get('__bake__')
            if n:
                s.material.node_tree.nodes.remove(n)
    ch = [np.array(imgs[k].pixels[:], dtype=np.float32).reshape(res, res, 4)[:, :, 0] for k in ('ao', 'wear', 'dirt', 'dust')]
    rgba = np.stack(ch, axis=-1)
    out = bpy.data.images.new('mask', res, res, alpha=True)
    out.colorspace_settings.name = 'Non-Color'
    out.pixels = np.clip(rgba, 0, 1).ravel().tolist()
    out.filepath_raw = out_png
    out.file_format = 'PNG'
    out.save()
    for im in imgs.values():
        bpy.data.images.remove(im)
    bpy.data.images.remove(out)
    for o in obs:
        o.data.uv_layers.active = o.data.uv_layers['UVMap']


def transfer_masks(obs, lod, glb0, png0, png_out):
    """
    Máscara de un LOD bajo heredada del LOD0: para cada pieza se proyecta la máscara horneada del LOD0 (misma
    pieza, mismo lugar) sobre el UV 'AO' del LOD bajo con un horneado "selected to active". Así la oclusión, el
    desgaste y la tierra coinciden entre niveles de detalle (no se re-hornean sobre geometría simplificada).
    Las piezas sin par en el LOD0 conservan su horneado propio.
    """
    import numpy as np
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=glb0)
    src = {o.name: o for o in bpy.data.objects if o not in before and o.type == 'MESH'}
    for o in src.values():
        if len(o.data.uv_layers) > 1:
            o.data.uv_layers[1].name = 'AO0'
        o.hide_render = False
    img0 = bpy.data.images.load(png0)
    img0.colorspace_settings.name = 'Non-Color'
    # canales empaquetados: el alfa (polvo) no debe multiplicar al color (AO, desgaste, tierra)
    img0.alpha_mode = 'CHANNEL_PACKED'

    def emit(name, alpha):
        m = bpy.data.materials.new(name)
        m.use_nodes = True
        nt = m.node_tree
        for n in list(nt.nodes):
            nt.nodes.remove(n)
        out = nt.nodes.new('ShaderNodeOutputMaterial')
        em = nt.nodes.new('ShaderNodeEmission')
        tex = nt.nodes.new('ShaderNodeTexImage')
        tex.image = img0
        uv = nt.nodes.new('ShaderNodeUVMap')
        uv.uv_map = 'AO0'
        nt.links.new(uv.outputs[0], tex.inputs[0])
        nt.links.new(tex.outputs['Alpha' if alpha else 'Color'], em.inputs['Color'])
        nt.links.new(em.outputs[0], out.inputs[0])
        return m

    cur = bpy.data.images.load(png_out)
    cur.colorspace_settings.name = 'Non-Color'
    cur.alpha_mode = 'CHANNEL_PACKED'
    res = cur.size[0]
    base = np.array(cur.pixels[:], dtype=np.float32).reshape(res, res, 4)
    rgb = bpy.data.images.new('t_rgb', res, res, float_buffer=False)
    rgb.colorspace_settings.name = 'Non-Color'
    rgb.pixels = base.ravel().tolist()
    al = bpy.data.images.new('t_a', res, res, float_buffer=False)
    al.colorspace_settings.name = 'Non-Color'
    a4 = np.repeat(base[:, :, 3:4], 4, axis=2)
    a4[:, :, 3] = 1
    al.pixels = a4.ravel().tolist()
    sc = bpy.context.scene
    sc.cycles.samples = 1
    sc.render.bake.use_selected_to_active = True
    sc.render.bake.cage_extrusion = 0.03
    sc.render.bake.max_ray_distance = 0.12
    # sin margen: se hornea pieza por pieza sobre el mismo atlas y el margen de una pisaba las islas vecinas ya
    # horneadas (en el LOD2 el atlas es de media resolución y las islas quedan a pocos píxeles); los texeles fuera
    # de las islas conservan el margen del horneado propio
    margin0 = sc.render.bake.margin
    sc.render.bake.margin = 0
    pairs = []
    for t in obs:
        s0 = src.get(t.name.replace(f'__LOD{lod}', '__LOD0'))
        if s0 is not None and t.data.polygons:
            pairs.append((t, s0))
    m_rgb, m_a = emit('xfer_rgb', False), emit('xfer_a', True)
    for img, mat in ((rgb, m_rgb), (al, m_a)):
        for t, s0 in pairs:
            for slot in s0.material_slots:
                slot.material = mat
            if not s0.material_slots:
                s0.data.materials.append(mat)
            for slot in t.material_slots:
                nt = slot.material.node_tree
                n = nt.nodes.get('__bake__') or nt.nodes.new('ShaderNodeTexImage')
                n.name = '__bake__'
                n.image = img
                nt.nodes.active = n
            select_only([s0, t])
            bpy.context.view_layer.objects.active = t
            t.data.uv_layers.active = t.data.uv_layers['AO']
            bpy.ops.object.bake(type='EMIT', use_clear=False, use_selected_to_active=True)
    sc.render.bake.use_selected_to_active = False
    sc.render.bake.margin = margin0
    for t in obs:
        for slot in t.material_slots:
            n = slot.material.node_tree.nodes.get('__bake__')
            if n:
                slot.material.node_tree.nodes.remove(n)
        t.data.uv_layers.active = t.data.uv_layers['UVMap']
    px_rgb = np.array(rgb.pixels[:], dtype=np.float32).reshape(res, res, 4)
    px_a = np.array(al.pixels[:], dtype=np.float32).reshape(res, res, 4)
    out = np.concatenate([px_rgb[:, :, :3], px_a[:, :, :1]], axis=2)
    if os.environ.get('XFER_DEBUG'):
        ch = np.abs(out - base).max(axis=2) > 0.004
        print(f'[xfer] px cambiados {ch.mean():.3f} · src {len(src)} · pares {len(pairs)} · '
              f'sin par {[t.name for t in obs if t not in [p[0] for p in pairs]][:12]} · src {sorted(src)[:12]}')
        m = ch
        print('[xfer] medias base', base[m].mean(axis=0).round(3), 'out', out[m].mean(axis=0).round(3))
    cur.pixels = np.clip(out, 0, 1).ravel().tolist()
    cur.filepath_raw = png_out
    cur.file_format = 'PNG'
    cur.save()
    for o in src.values():
        bpy.data.objects.remove(o)
    for im in (img0, rgb, al, cur):
        bpy.data.images.remove(im)
    return len(pairs)


def export_glb(obs, path):
    select_only(obs)
    for o in obs:
        if o.type == 'MESH' and 'UVMap' in o.data.uv_layers:
            o.data.uv_layers.active = o.data.uv_layers['UVMap']
    bpy.ops.export_scene.gltf(
        filepath=path, export_format='GLB', use_selection=True, export_apply=True, export_texcoords=True,
        export_normals=True, export_yup=True, export_extras=True, export_materials='EXPORT', export_image_format='NONE',
    )
