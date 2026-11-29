"""
Importador CAD → biblioteca GLB de la marca (mismo formato que el generador paramétrico).

  python cad_import.py --in cliente.step --spec specs/cliente.json --out models/gen/<marca> [--mapping specs/<marca>.mapping.json]

1. Lee STEP o IGES con OCP (OpenCascade) con nombres, colores y ubicaciones del ensamble (XCAF).
2. Tesela cada pieza con tolerancia según su tamaño (deflexión lineal 0,2 % de la diagonal, 0,05–10 mm).
3. Limpieza: fusiona vértices, quita piezas ocultas (bulones internos, piezas tapadas) con rayos desde una esfera
   de cámaras alrededor del ensamble, simplifica al presupuesto, normales ponderadas, UV automático + horneado.
4. Asignación: archivo de mapeo (patrones por nombre); si no existe se sugiere solo por nombre, tamaño y
   repetición (la pieza repetida N veces a lo largo del bastidor es el cuerpo de siembra) y se escribe para revisar.
5. Materiales por nombre o por color (contra los colores de la marca), con el mismo horneado de máscaras.
6. Exporta row_unit / tanks / frame en los mismos GLB que usa el configurador (+ meta.json para el manifest).
"""
import sys
import os
import re
import json
import math
import time
import argparse
from collections import defaultdict

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '..', 'generator'))

import bpy  # noqa: E402
import bmesh  # noqa: E402
from mathutils import Vector, Matrix  # noqa: E402
from mathutils.bvhtree import BVHTree  # noqa: E402
from gen import core  # noqa: E402

from OCP.STEPCAFControl import STEPCAFControl_Reader  # noqa: E402
from OCP.IGESCAFControl import IGESCAFControl_Reader  # noqa: E402
from OCP.XCAFDoc import XCAFDoc_DocumentTool, XCAFDoc_ColorType  # noqa: E402
from OCP.TDocStd import TDocStd_Document  # noqa: E402
from OCP.TCollection import TCollection_ExtendedString  # noqa: E402
from OCP.TDF import TDF_Label  # noqa: E402
try:
    from OCP.TDF import TDF_LabelSequence  # noqa: E402
except ImportError:  # OCP 7.8+: secuencias en OCP.collections
    from OCP.collections import Sequence_TDF_Label as TDF_LabelSequence  # noqa: E402
from OCP.TDataStd import TDataStd_Name  # noqa: E402
from OCP.Quantity import Quantity_Color  # noqa: E402
from OCP.TopLoc import TopLoc_Location  # noqa: E402
from OCP.BRepMesh import BRepMesh_IncrementalMesh  # noqa: E402
from OCP.TopExp import TopExp_Explorer  # noqa: E402
from OCP.TopAbs import TopAbs_FACE, TopAbs_REVERSED  # noqa: E402
from OCP.TopoDS import TopoDS  # noqa: E402
from OCP.BRep import BRep_Tool  # noqa: E402
from OCP.Bnd import Bnd_Box  # noqa: E402
from OCP.BRepBndLib import BRepBndLib  # noqa: E402


def log(*a):
    print('[cad]', *a, flush=True)


# ------------------------------------------------------------------ 1. lectura (XCAF)

def read_cad(path):
    doc = TDocStd_Document(TCollection_ExtendedString('cad'))
    ext = path.lower().rsplit('.', 1)[-1]
    reader = STEPCAFControl_Reader() if ext in ('step', 'stp') else IGESCAFControl_Reader()
    reader.SetNameMode(True)
    reader.SetColorMode(True)
    if reader.ReadFile(path) != 1:  # IFSelect_RetDone
        raise SystemExit(f'No se pudo leer {path}')
    reader.Transfer(doc)
    st = XCAFDoc_DocumentTool.ShapeTool_s(doc.Main())
    ct = XCAFDoc_DocumentTool.ColorTool_s(doc.Main())
    parts = []

    def name_of(label):
        attr = TDataStd_Name()
        if label.FindAttribute(TDataStd_Name.GetID_s(), attr):
            return attr.Get().ToExtString()
        return ''

    def color_of(label, shape):
        c = Quantity_Color()
        for kind in (XCAFDoc_ColorType.XCAFDoc_ColorSurf, XCAFDoc_ColorType.XCAFDoc_ColorGen):
            from OCP.XCAFDoc import XCAFDoc_ColorTool
            if XCAFDoc_ColorTool.GetColor_s(label, kind, c) or (shape is not None and not shape.IsNull() and ct.GetColor(shape, kind, c)):
                from OCP.Quantity import Quantity_TypeOfColor
                r, g, b = c.Values(Quantity_TypeOfColor.Quantity_TOC_sRGB)  # Quantity_Color guarda lineal
                return (r, g, b)
        return None

    def walk(label, loc, inherited_name, inherited_color):
        nm = name_of(label) or inherited_name
        if st.IsAssembly_s(label):
            comps = TDF_LabelSequence()
            st.GetComponents_s(label, comps, False)
            for i in range(1, comps.Length() + 1):
                comp = comps.Value(i)
                ref = TDF_Label()
                cl = st.GetLocation_s(comp)
                if st.GetReferredShape_s(comp, ref):
                    walk(ref, loc.Multiplied(cl), name_of(comp) or name_of(ref) or nm, color_of(comp, st.GetShape_s(comp)) or inherited_color)
            return
        shape = st.GetShape_s(label)
        if shape.IsNull():
            return
        col = color_of(label, shape) or inherited_color
        parts.append({'name': nm or f'pieza_{len(parts)}', 'shape': shape.Moved(loc), 'color': col})

    roots = TDF_LabelSequence()
    st.GetFreeShapes(roots)
    for i in range(1, roots.Length() + 1):
        walk(roots.Value(i), TopLoc_Location(), '', None)
    return parts


# ------------------------------------------------------------------ 2. teselado

def tessellate(part, unit):
    box = Bnd_Box()
    BRepBndLib.Add_s(part['shape'], box)
    pmin, pmax = box.CornerMin(), box.CornerMax()
    xmin, ymin, zmin, xmax, ymax, zmax = pmin.X(), pmin.Y(), pmin.Z(), pmax.X(), pmax.Y(), pmax.Z()
    diag = math.dist((xmin, ymin, zmin), (xmax, ymax, zmax))
    defl = min(10.0, max(0.05, diag * 0.002)) / 1000 / unit  # en unidades del archivo
    BRepMesh_IncrementalMesh(part['shape'], defl, False, 0.35, True)
    verts, tris = [], []
    exp = TopExp_Explorer(part['shape'], TopAbs_FACE)
    while exp.More():
        face = (TopoDS.Face_s if hasattr(TopoDS, "Face_s") else TopoDS.Face)(exp.Current())
        loc = TopLoc_Location()
        tri = BRep_Tool.Triangulation_s(face, loc)
        if tri is not None:
            tr = loc.Transformation()
            base = len(verts)
            for i in range(1, tri.NbNodes() + 1):
                p = tri.Node(i).Transformed(tr)
                verts.append((p.X() * unit, p.Y() * unit, p.Z() * unit))
            rev = face.Orientation() == TopAbs_REVERSED
            for i in range(1, tri.NbTriangles() + 1):
                a, b, c = tri.Triangle(i).Get()
                tris.append((base + a - 1, base + c - 1, base + b - 1) if rev else (base + a - 1, base + b - 1, base + c - 1))
        exp.Next()
    part['verts'] = verts
    part['tris'] = tris
    return part


AXES = {'X': (1, 0, 0), 'Y': (0, 1, 0), 'Z': (0, 0, 1), '-X': (-1, 0, 0), '-Y': (0, -1, 0), '-Z': (0, 0, -1)}


def to_three(v, up, fwd):
    """CAD → three (Y arriba, la máquina mira a +Z, X = arriba × adelante). `up`/`fwd`: ejes del CAD (p. ej. 'Z', '-Y')."""
    U = Vector(AXES[up])
    F = Vector(AXES[fwd])
    L = U.cross(F)
    w = Vector(v)
    return (w.dot(L), w.dot(U), w.dot(F))


# ------------------------------------------------------------------ 3. firma, repetición y mapeo sugerido

RULES = [
    (r'(?i)tolva|hopper(?!_ind)|semilla', 'hopper_central', 'paint_main'),
    (r'(?i)fert', 'fert_tank', 'paint_main'),
    (r'(?i)rueda.?transp|wheel.?transp|neum[aá]tico.?transp', 'wheel_transport', 'rubber'),
    (r'(?i)tubo|bastidor|chasis|toolbar|frame|barra.?porta', 'frame', 'paint_main'),
    (r'(?i)lanza|drawbar|enganche|hitch', 'frame', 'paint_main'),
]
# nombres que mandan sobre el color (goma, cromo, bulonería, mangueras, vidrio, plástico de tolva)
MATERIAL_RULES = [
    (r'(?i)goma|rubber|neum|cubierta|tire|tyre', 'rubber'),
    (r'(?i)resorte|spring', 'paint_accent'),
    (r'(?i)croma|cromo|chrome|v[aá]stago|rod\b', 'chrome'),
    (r'(?i)bul[oó]n|tornillo|tuerca|arandela|bolt|nut|washer|perno|chaveta', 'galvanized'),
    (r'(?i)manguera|hose|tubo.?bajada|seed.?tube', 'hose'),
    (r'(?i)vidrio|glass|visor', 'glass'),
    (r'(?i)tolva.?ind|mini.?tolva|hopper.?ind|pl[aá]stic', 'plastic_hopper'),
]
# nombres que valen sólo si el color no es de la marca (una pieza de fundición pintada es pintura)
WEAK_RULES = [
    (r'(?i)disco|disc|cuchilla|coulter|blade', 'metal_disc'),
    (r'(?i)fundici|cast', 'cast_iron'),
    (r'(?i)llanta|rim', 'paint_rim'),
    (r'(?i)eje|axle|shaft|buje|bushing', 'metal_bare'),
]
SPIN_RE = r'(?i)disco|disc|cuchilla|coulter|rueda|wheel|tapadora|closing|limitadora|gauge'


def bbox(verts):
    xs, ys, zs = zip(*verts)
    return (min(xs), min(ys), min(zs)), (max(xs), max(ys), max(zs))


def signature(p):
    (a, b) = p['bbox']
    dims = sorted(round((b[i] - a[i]) * 1000) for i in range(3))
    return f"{dims[0]}x{dims[1]}x{dims[2]}|{round(len(p['tris']) / 10)}"


def hex_rgb(h):
    h = h.lstrip('#')
    return tuple(int(h[i:i + 2], 16) / 255 for i in (0, 2, 4))


def material_for(p, spec):
    for rx, m in MATERIAL_RULES:
        if re.search(rx, p['name']):
            return m, f'nombre ~ /{rx[4:]}/'
    c = p['color']
    weak = next(((m, f'nombre ~ /{rx[4:]}/') for rx, m in WEAK_RULES if re.search(rx, p['name'])), None)
    if c:
        cols = spec['brand']['colors']
        best, bd = None, 9
        for key, mat in (('main', 'paint_main'), ('accent', 'paint_accent'), ('dark', 'paint_dark')):
            if key in cols:
                r = hex_rgb(cols[key]['hex'])
                d = math.dist(r, c)
                if d < bd:
                    best, bd = mat, d
        if bd < 0.18:
            return best, f'color cercano a {best}'
        if weak:
            return weak
        lum = 0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2]
        sat = max(c) - min(c)
        if lum < 0.12:
            return 'rubber', 'color negro'
        if sat < 0.08 and lum > 0.45:
            return 'metal_bare', 'color gris claro / metálico'
        if sat < 0.08:
            return 'paint_dark', 'color gris oscuro'
        return 'paint_main', 'color de pintura'
    return weak or ('paint_main', 'sin nombre ni color: pintura principal')


def suggest_mapping(parts, spec, source):
    """Mapa sugerido: repetición (cuerpo de siembra), nombre y tamaño. Se escribe para que el cliente lo revise."""
    groups = defaultdict(list)
    for i, p in enumerate(parts):
        groups[p['sig']].append(i)
    # firma repetida (≥3 veces) de piezas chicas con centros alineados a lo largo de X
    cand = []
    for sig, idx in groups.items():
        if len(idx) < 3:
            continue
        cs = sorted(parts[i]['center'][0] for i in idx)
        size = max(parts[idx[0]]['size'])
        if size > 2.0:
            continue
        gaps = [b - a for a, b in zip(cs, cs[1:])]
        spread = max(abs(parts[i]['center'][1] - parts[idx[0]]['center'][1]) + abs(parts[i]['center'][2] - parts[idx[0]]['center'][2]) for i in idx)
        if spread > 0.05:
            continue
        # piezas espejadas (izquierda/derecha) comparten firma: se agrupan en un ancla por cuerpo
        gaps = [b - a for a, b in zip(cs, cs[1:])]
        thr = max(gaps) * 0.5
        clusters = [[cs[0]]]
        for x, g in zip(cs[1:], gaps):
            if g < thr:
                clusters[-1].append(x)
            else:
                clusters.append([x])
        anchors = [sum(c) / len(c) for c in clusters]
        if len(anchors) < 3 or len(set(len(c) for c in clusters)) > 1:
            continue
        cand.append((len(anchors), size, sig, anchors))
    rows = None
    if cand:
        cand.sort(key=lambda c: (-c[0], -c[1]))
        n, _, sig, cs = cand[0]
        gaps = sorted(b - a for a, b in zip(cs, cs[1:]))
        spacing = gaps[len(gaps) // 2]
        rows = {'signature': sig, 'count': n, 'anchorsX': [round(x, 4) for x in cs], 'spacingM': round(spacing, 4)}
    out = []
    for i, p in enumerate(parts):
        target, reason = 'ignore', 'sin regla: se ignora (revisar)'
        if rows:
            near = min(rows['anchorsX'], key=lambda a: abs(a - p['center'][0]))
            if abs(near - p['center'][0]) < rows['spacingM'] * 0.5 and p['size'][0] < rows['spacingM'] * 1.2:
                target, reason = 'row_unit', f"parte de un cuerpo repetido {rows['count']} veces cada {rows['spacingM']} m"
                p['instance'] = rows['anchorsX'].index(near)
        if target == 'ignore':
            for rx, t, _ in RULES:
                if re.search(rx, p['name']):
                    target, reason = t, f'nombre ~ /{rx[4:]}/'
                    break
        if target == 'ignore' and p['size'][0] > 2.5 and p['size'][1] < 0.4:
            target, reason = 'frame', 'pieza larga a lo ancho (tubo porta-herramientas)'
        mat, mreason = material_for(p, spec)
        sx, sy, sz = p['size']
        disc_like = min(sy, sz) > 0.15 and abs(sy - sz) / max(sy, sz) < 0.12 and sx < 0.6 * max(sy, sz)
        spin = target == 'row_unit' and disc_like and bool(re.search(SPIN_RE, p['name'])) and not re.search(r'(?i)resorte|spring|brazo|arm', p['name'])
        out.append({'part': p['name'], 'index': i, 'target': target, 'material': mat, 'why': reason, 'materialWhy': mreason,
                    'spin': spin, 'sizeM': [round(v, 3) for v in p['size']], 'signature': p['sig']})
    # piezas coaxiales con una que gira (llanta, maza, tapa) giran con ella
    spinners = [(o, parts[o['index']]) for o in out if o['spin']]
    for o in out:
        if o['spin'] or o['target'] != 'row_unit':
            continue
        p = parts[o['index']]
        base = re.split(r'\s+-\s+', p['name'])[0]
        for so, sp in spinners:
            if re.split(r'\s+-\s+', sp['name'])[0] == base and abs(sp['center'][1] - p['center'][1]) < 0.03 and abs(sp['center'][2] - p['center'][2]) < 0.03 and abs(sp['center'][0] - p['center'][0]) < 0.1:
                o['spin'] = True
                o['why'] += ' · gira con ' + sp['name']
                break
    return {'source': os.path.basename(source), 'generatedAt': time.strftime('%Y-%m-%d %H:%M'), 'note': 'Sugerido automáticamente: revisá "target" (row_unit, hopper_central, fert_tank, wheel_transport, frame, ignore), "material" y "spin". Se usa tal cual en la próxima importación.',
            'rowUnit': rows, 'referenceInstance': 0, 'parts': out}


# ------------------------------------------------------------------ 4. Blender: mallas, ocultas, simplificado

def make_object(name, verts, tris, mat):
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    vs = [bm.verts.new(core.TO_BL @ Vector(v)) for v in verts]
    for t in tris:
        try:
            bm.faces.new((vs[t[0]], vs[t[1]], vs[t[2]]))
        except ValueError:
            pass
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    bm.to_mesh(me)
    bm.free()
    me.materials.append(core.material(mat))
    for poly in me.polygons:
        poly.use_smooth = True
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    return ob


def remove_hidden(objs, n_cams=96, samples=96):
    """Quita las piezas que no se ven desde ninguna cámara de una esfera alrededor del ensamble (bulones internos, piezas tapadas)."""
    dg = bpy.context.evaluated_depsgraph_get()
    allv, allp, owner = [], [], []
    for k, o in enumerate(objs):
        base = len(allv)
        allv += [o.matrix_world @ v.co for v in o.data.vertices]
        for poly in o.data.polygons:
            allp.append([base + i for i in poly.vertices])
            owner.append(k)
    tree = BVHTree.FromPolygons(allv, allp)
    lo = Vector((min(v.x for v in allv), min(v.y for v in allv), min(v.z for v in allv)))
    hi = Vector((max(v.x for v in allv), max(v.y for v in allv), max(v.z for v in allv)))
    c = (lo + hi) / 2
    R = (hi - lo).length * 1.5 + 1
    golden = math.pi * (3 - math.sqrt(5))
    cams = []
    for i in range(n_cams):
        y = 1 - 2 * (i + 0.5) / n_cams
        r = math.sqrt(1 - y * y)
        cams.append(c + Vector((math.cos(golden * i) * r, math.sin(golden * i) * r, y)) * R)
    hidden = []
    for k, o in enumerate(objs):
        polys = o.data.polygons
        step = max(1, len(polys) // samples)
        pts = [(o.matrix_world @ p.center, (o.matrix_world.to_3x3() @ p.normal).normalized()) for p in list(polys)[::step]]
        seen = False
        for (pt, nrm) in pts:
            for cam in cams:
                d = pt + nrm * 1e-4 - cam
                dist = d.length
                hit = tree.ray_cast(cam, d.normalized(), dist + 1e-3)
                if hit[0] is not None and (hit[0] - pt).length < 5e-3:
                    seen = True
                    break
                if hit[2] is not None and owner[hit[2]] == k:
                    seen = True
                    break
            if seen:
                break
        if not seen:
            hidden.append(o)
    return hidden


# ------------------------------------------------------------------ 5. exportación (mismo contrato que el generador)

def export_group(name, lod, roots, meshes, spec, out, ground_y=0.0):
    core.uv_maps(meshes)
    b = spec.get('bake', {})
    res = {0: b.get('aoResolution', 1024), 1: b.get('aoResolution', 1024) // 2, 2: b.get('aoResolution', 1024) // 4}[lod]
    core.bake_masks(meshes, res, os.path.join(out, f'{name}.lod{lod}.mask.png'), samples=b.get('aoSamples', 24), ground_y=ground_y)
    core.export_glb(roots + meshes, os.path.join(out, f'{name}.lod{lod}.glb'))


def decimate_to(meshes, budget):
    total = sum(len(o.data.polygons) for o in meshes)
    tris = sum(core.tri_count(o) for o in meshes)
    if tris <= budget:
        return tris
    r = budget / tris
    for o in meshes:
        o.modifiers.clear()
        d = o.modifiers.new('dec', 'DECIMATE')
        d.ratio = max(0.02, r)
        d.use_collapse_triangulate = True
        wn = o.modifiers.new('wn', 'WEIGHTED_NORMAL')
        wn.mode = 'FACE_AREA'
        wn.keep_sharp = True
    return sum(core.tri_count(o) for o in meshes)


def main():
    a = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
    ap = argparse.ArgumentParser()
    ap.add_argument('--in', dest='src', required=True)
    ap.add_argument('--spec', required=True)
    ap.add_argument('--out', required=True)
    ap.add_argument('--mapping', default='')
    ap.add_argument('--report', default='')
    args = ap.parse_args(a)
    spec = json.load(open(args.spec))
    cad = spec.get('cad', {})
    unit = {'mm': 0.001, 'cm': 0.01, 'm': 1.0, 'in': 0.0254}[cad.get('units', 'mm')]
    up, fwd = cad.get('up', 'Z'), cad.get('forward', 'Y')
    os.makedirs(args.out, exist_ok=True)
    t0 = time.time()
    raw = read_cad(args.src)
    log(f'{len(raw)} piezas leídas de {os.path.basename(args.src)}')
    parts = []
    for p in raw:
        tessellate(p, unit)
        if not p['tris']:
            continue
        p['verts'] = [to_three(v, up, fwd) for v in p['verts']]
        lo, hi = bbox(p['verts'])
        p['bbox'] = (lo, hi)
        p['size'] = [hi[i] - lo[i] for i in range(3)]
        p['center'] = [(hi[i] + lo[i]) / 2 for i in range(3)]
        p['sig'] = signature(p)
        parts.append(p)
    log(f'teselado: {sum(len(p["tris"]) for p in parts):,} triángulos · {time.time() - t0:.1f}s')

    mapping_path = args.mapping
    if mapping_path and os.path.exists(mapping_path):
        mapping = json.load(open(mapping_path))
        log(f'mapeo: {mapping_path} (revisado)')
    else:
        mapping = suggest_mapping(parts, spec, args.src)
        if mapping_path:
            json.dump(mapping, open(mapping_path, 'w'), indent=1, ensure_ascii=False)
            log(f'mapeo sugerido escrito en {mapping_path} — revisalo y volvé a correr si hace falta')
    by_index = {m['index']: m for m in mapping['parts']}
    rows = mapping.get('rowUnit')
    ref = mapping.get('referenceInstance', 0)
    for i, p in enumerate(parts):
        m = by_index.get(i, {})
        p['target'] = m.get('target', 'ignore')
        p['mat'] = m.get('material', 'paint_main')
        p['spin'] = m.get('spin', False)
        if rows and p['target'] == 'row_unit' and 'instance' not in p:
            near = min(rows['anchorsX'], key=lambda a_: abs(a_ - p['center'][0]))
            p['instance'] = rows['anchorsX'].index(near)

    # posición del porta-herramientas (si hay tubo mapeado a 'frame'): el cuerpo queda con z = 0 en el tubo y y desde el suelo
    ground = min(p['bbox'][0][1] for p in parts if p['target'] != 'ignore')
    tube = max((p for p in parts if p['target'] == 'frame'), key=lambda p: p['size'][0], default=None)
    offset = Vector((0, -ground, -(tube['center'][2] if tube else 0.0)))
    report = {'source': os.path.basename(args.src), 'parts': len(parts), 'hidden': [], 'groups': {}}
    meta = {}

    # ---------- cuerpo de siembra (instancia de referencia)
    ru = [p for p in parts if p['target'] == 'row_unit' and p.get('instance', 0) == ref]
    if ru and rows:
        ax = rows['anchorsX'][ref]
        budgets = spec['lod']['rowUnit']
        mod = 'cad_row_unit'
        meta['row_unit'] = {'modules': [{'name': mod, 'group': 'body', 'options': {}}], 'tris': {}, 'budget': budgets, 'spacingM': rows['spacingM'], 'source': 'cad'}
        hidden_idx = set()
        for lod in (0, 1, 2):
            core.reset(spec['seed'])
            objs = []
            for k, p in enumerate(ru):
                v = [(x - ax + offset.x, y + offset.y, z + offset.z) for (x, y, z) in p['verts']]
                ob = make_object(f'p{k}', v, p['tris'], p['mat'])
                ob['src'] = p['name']
                ob['spin'] = p['spin']
                objs.append(ob)
            if lod == 0:
                hid = remove_hidden(objs)
                hidden_idx = {objs.index(o) for o in hid}
                report['hidden'] = [o['src'] for o in hid]
                log(f'piezas ocultas quitadas: {len(hid)} ({", ".join(sorted(set(o["src"] for o in hid)))})')
            else:
                hid = [o for k, o in enumerate(objs) if k in hidden_idx]
            for o in hid:
                objs.remove(o)
                bpy.data.objects.remove(o)
            # agrupar: piezas que giran (pivote en su centro, eje X) y piezas fijas
            root = core.empty(f'{mod}__LOD{lod}', group='body', options='{}')
            roots, meshes = [root], []
            statics = [o for o in objs if not o['spin']]
            spins = [o for o in objs if o['spin']]
            # piezas que giran juntas (cubierta + llanta + maza): un pivote por grupo, en el centro de la mayor
            groups = {}
            for o in spins:
                groups.setdefault(re.split(r'\s+-\s+', o['src'])[0], []).append(o)

            def bb(o):
                ws = [o.matrix_world @ v.co for v in o.data.vertices]
                return Vector((min(w.x for w in ws), min(w.y for w in ws), min(w.z for w in ws))), Vector((max(w.x for w in ws), max(w.y for w in ws), max(w.z for w in ws)))
            for k, (base, objs_) in enumerate(groups.items()):
                big = max(objs_, key=lambda o: (bb(o)[1] - bb(o)[0]).length)
                lo, hi = bb(big)
                c = (lo + hi) / 2
                # radio de rodadura: mitad del mayor tamaño en el plano de la rueda (Y y Z de Blender)
                R = max(hi.z - lo.z, hi.y - lo.y) / 2
                c3 = core.TO_BL_INV @ c
                piv = core.empty(f'{mod}__LOD{lod}__spin{k}', (c3.x, c3.y, c3.z), parent=root, spin=round(R, 4), explode=[0, 0, 0])
                roots.append(piv)
                for j, o in enumerate(objs_):
                    o.data.transform(Matrix.Translation(-c))
                    o.matrix_world = Matrix.Translation(c)
                    o.name = f'{mod}__LOD{lod}__spin{k}__mesh{j}'
                    core.set_parent(o, piv)
                    meshes.append(o)
            for k, o in enumerate(statics):
                o.name = f'{mod}__LOD{lod}__static{k}'
                core.set_parent(o, root)
                meshes.append(o)
            for o in meshes:
                wn = o.modifiers.new('wn', 'WEIGHTED_NORMAL')
                wn.mode = 'FACE_AREA'
                wn.keep_sharp = True
            t = decimate_to(meshes, budgets[lod])
            meta['row_unit']['tris'][f'LOD{lod}'] = {'worstCase': t}
            core.bpy.ops.object.select_all(action='DESELECT')
            export_group('row_unit', lod, roots, meshes, spec, args.out)
            log(f'row_unit LOD{lod}: {t:,} tri ({len(meshes)} piezas)')
        report['groups']['row_unit'] = {'parts': len(ru) - len(report['hidden']), 'instances': rows['count'], 'spacingM': rows['spacingM']}

    # ---------- tolvas y ruedas
    for target, group in (('hopper_central', 'tanks'), ('fert_tank', 'tanks'), ('wheel_transport', 'frame')):
        ps = [p for p in parts if p['target'] == target]
        if not ps:
            continue
        lo = [min(p['bbox'][0][i] for p in ps) for i in range(3)]
        hi = [max(p['bbox'][1][i] for p in ps) for i in range(3)]
        c = [(lo[i] + hi[i]) / 2 for i in range(3)]
        meta.setdefault(group, {'nodes': [], 'tris': {}, 'source': 'cad'})
        report['groups'][target] = {'parts': len(ps), 'sizeM': [round(hi[i] - lo[i], 3) for i in range(3)]}
        if group == 'tanks':
            # origen en la base de la parte prismática (se toma el 30 % inferior como tolva)
            base_y = lo[1] + (hi[1] - lo[1]) * 0.3
            meta['tanks']['deform'] = {'refWidthM': hi[0] - lo[0], 'refHeightM': hi[1] - base_y, 'marginXM': 0.18, 'bandYM': [0.14, max(0.3, hi[1] - base_y - 0.16)]}
            org = (c[0], base_y, c[2])
        else:
            org = tuple(c)
        meta[group]['pending'] = meta[group].get('pending', []) + [(target, ps, org)]
    for group in ('tanks', 'frame'):
        if group not in meta or 'pending' not in meta[group]:
            continue
        pend = meta[group].pop('pending')
        for lod in ((0, 2)):
            core.reset(spec['seed'])
            roots, meshes = [], []
            for (target, ps, org) in pend:
                names = [target] if target != 'wheel_transport' else ['wheel_transport_R', 'wheel_transport_L']
                for nm in names:
                    root = core.empty(f'{nm}__LOD{lod}', kind='seed' if target == 'hopper_central' else 'fert')
                    roots.append(root)
                    sx = -1 if nm.endswith('_L') else 1
                    for k, p in enumerate(ps):
                        v = [(sx * (x - org[0]), y - org[1], z - org[2]) for (x, y, z) in p['verts']]
                        tris = p['tris'] if sx > 0 else [(t[0], t[2], t[1]) for t in p['tris']]
                        ob = make_object(f'{nm}__LOD{lod}__p{k}', v, tris, p['mat'])
                        ob['deform'] = 'full'
                        core.set_parent(ob, root)
                        meshes.append(ob)
                    if lod == 0:
                        meta[group]['nodes'].append(nm)
            for o in meshes:
                wn = o.modifiers.new('wn', 'WEIGHTED_NORMAL')
                wn.mode = 'FACE_AREA'
            t = decimate_to(meshes, spec['lod']['tank'] if group == 'tanks' else 20000 if lod == 0 else 4000)
            meta[group]['tris'][f'LOD{lod}'] = t
            export_group(group, lod, roots, meshes, spec, args.out, ground_y=-2.0 if group == 'tanks' else -0.4)
            log(f'{group} LOD{lod}: {t:,} tri')
    json.dump(meta, open(os.path.join(args.out, 'meta.json'), 'w'), indent=1)
    report['seconds'] = round(time.time() - t0, 1)
    if args.report:
        json.dump(report, open(args.report, 'w'), indent=1, ensure_ascii=False)
    log(f'listo en {time.time() - t0:.0f}s')


if __name__ == '__main__':
    main()
