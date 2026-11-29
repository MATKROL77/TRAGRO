"""
STEP de prueba para el importador CAD: el cuerpo de siembra del propio generador (configuración base) como
sub-ensamble repetido 4 veces a 0,70 m sobre un tubo porta-herramientas, con nombres y colores de pieza como
los de un CAD real y dos bulones internos (ocultos dentro del cuerpo) que la limpieza debe quitar.

  python make_test_step.py --glb models/gen/umbral/row_unit.lod1.glb --out tools/cad-import/test/sembradora-4s.step

Unidades mm, Z arriba, la máquina mira a -Y (como Blender). Las caras son triangulares (BREP facetado).
"""
import sys
import os
import argparse
import bpy
from mathutils import Matrix

from OCP.STEPCAFControl import STEPCAFControl_Writer
from OCP.STEPControl import STEPControl_AsIs
from OCP.XCAFDoc import XCAFDoc_DocumentTool, XCAFDoc_ColorType
from OCP.TDocStd import TDocStd_Document
from OCP.TCollection import TCollection_ExtendedString
from OCP.TDataStd import TDataStd_Name
from OCP.Quantity import Quantity_Color, Quantity_TypeOfColor
from OCP.gp import gp_Pnt, gp_Trsf, gp_Vec
from OCP.TopLoc import TopLoc_Location
from OCP.BRepBuilderAPI import BRepBuilderAPI_MakePolygon, BRepBuilderAPI_MakeFace, BRepBuilderAPI_Sewing
from OCP.BRep import BRep_Builder
from OCP.TopoDS import TopoDS_Compound
from OCP.BRepPrimAPI import BRepPrimAPI_MakeBox, BRepPrimAPI_MakeCylinder
from OCP.gp import gp_Ax2, gp_Dir
from OCP.Interface import Interface_Static
from OCP.TopAbs import TopAbs_SHELL, TopAbs_FACE

BASE = ['linkage', 'body', 'coulter_spring', 'seed_tube', 'discs', 'gauge', 'coulter_turbo', 'meter_chain', 'closing_rubber', 'hopper_ind_60', 'downforce_spring']
NAMES = {
    'linkage': 'PARALELOGRAMO 4 BARRAS', 'body': 'CUERPO FUNDICION', 'coulter_spring': 'RESORTE CUCHILLA', 'seed_tube': 'TUBO BAJADA SEMILLA',
    'discs': 'DISCO DOBLE 15in', 'gauge': 'RUEDA LIMITADORA', 'coulter_turbo': 'CUCHILLA TURBO 17in', 'meter_chain': 'DOSIFICADOR CADENA',
    'closing_rubber': 'RUEDA TAPADORA', 'hopper_ind_60': 'MINI TOLVA 60L PLASTICA', 'downforce_spring': 'RESORTE PRESION',
}
MAT_SUFFIX = {'rubber': 'GOMA', 'galvanized': 'BULON', 'chrome': 'PERNO CROMADO', 'metal_disc': 'DISCO', 'hose': 'MANGUERA', 'cast_iron': 'FUNDICION', 'glass': 'VISOR', 'plastic_hopper': 'PLASTICO'}


def color(mat):
    p = mat.node_tree.nodes.get('Principled BSDF')
    c = p.inputs['Base Color'].default_value
    # Blender guarda lineal → sRGB (como lo exporta un CAD)
    srgb = [((x * 12.92) if x <= 0.0031308 else (1.055 * x ** (1 / 2.4) - 0.055)) for x in c[:3]]
    return srgb


def faces_compound(tris):
    """Triángulos → cáscara cosida (un compuesto de caras sueltas pierde el color al escribir el STEP)."""
    sew = BRepBuilderAPI_Sewing(0.01)
    n = 0
    for (p1, p2, p3) in tris:
        try:
            poly = BRepBuilderAPI_MakePolygon(gp_Pnt(*p1), gp_Pnt(*p2), gp_Pnt(*p3), True)
            f = BRepBuilderAPI_MakeFace(poly.Wire(), True)
            if f.IsDone():
                sew.Add(f.Face())
                n += 1
        except Exception:
            pass
    sew.Perform()
    res = sew.SewedShape()
    if res.ShapeType() == TopAbs_SHELL:
        return res
    # varias cáscaras o caras sueltas: una sola cáscara con todas las caras (así el color se escribe)
    from OCP.TopExp import TopExp_Explorer
    from OCP.TopoDS import TopoDS_Shell
    b = BRep_Builder()
    shell = TopoDS_Shell()
    b.MakeShell(shell)
    e = TopExp_Explorer(res, TopAbs_FACE)
    while e.More():
        b.Add(shell, e.Current())
        e.Next()
    return shell


def main():
    a = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
    ap = argparse.ArgumentParser()
    ap.add_argument('--glb', required=True)
    ap.add_argument('--out', required=True)
    ap.add_argument('--rows', type=int, default=4)
    ap.add_argument('--spacing', type=float, default=0.70)
    args = ap.parse_args(a)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=args.glb)
    lod = args.glb.split('.lod')[1][0]
    parts = {}  # (nombre, material) → triángulos en mm
    for o in bpy.context.scene.objects:
        if o.type != 'MESH':
            continue
        mod = o.name.split('__LOD')[0]
        if mod not in BASE:
            continue
        me = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh()
        mw = o.matrix_world
        sub = o.name.split('__')[2] if o.name.count('__') >= 2 else 'static'
        for poly in me.polygons:
            mat = o.material_slots[poly.material_index].material
            base = NAMES[mod]
            if sub.startswith('spin'):
                base += ' DER' if sub.endswith('R') else ' IZQ' if sub.endswith('L') else ''
            suffix = MAT_SUFFIX.get(mat.name.split('.')[0])
            nm = f'{base} - {suffix}' if suffix and suffix not in base else base
            key = (nm, mat.name.split('.')[0])
            vs = [mw @ me.vertices[i].co for i in poly.vertices]
            for k in range(1, len(vs) - 1):
                parts.setdefault(key, {'tris': [], 'color': color(mat)})['tris'].append(tuple(tuple(c * 1000 for c in v) for v in (vs[0], vs[k], vs[k + 1])))
        o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh_clear()
    print(f'[step] {len(parts)} piezas en el cuerpo de siembra, {sum(len(p["tris"]) for p in parts.values())} triángulos')

    Interface_Static.SetCVal_s('write.step.unit', 'MM')
    Interface_Static.SetCVal_s('write.step.schema', 'AP214IS')
    doc = TDocStd_Document(TCollection_ExtendedString('test'))
    st = XCAFDoc_DocumentTool.ShapeTool_s(doc.Main())
    ct = XCAFDoc_DocumentTool.ColorTool_s(doc.Main())

    def add_part(shape, name, rgb):
        lab = st.AddShape(shape, False)
        TDataStd_Name.Set_s(lab, TCollection_ExtendedString(name))
        ct.SetColor(lab, Quantity_Color(rgb[0], rgb[1], rgb[2], Quantity_TypeOfColor.Quantity_TOC_sRGB), XCAFDoc_ColorType.XCAFDoc_ColorSurf)
        return lab

    # sub-ensamble del cuerpo de siembra
    ru = st.NewShape()
    TDataStd_Name.Set_s(ru, TCollection_ExtendedString('CUERPO DE SIEMBRA UX'))
    for (nm, _), p in parts.items():
        lab = add_part(faces_compound(p['tris']), nm, p['color'])
        st.AddComponent(ru, lab, TopLoc_Location())
    # dos bulones internos (dentro del cuerpo de fundición: no se ven desde afuera)
    for k, (x, y, z) in enumerate(((0, 780, 480), (0, 700, 520))):  # mm (Blender: x, -z, y)
        cyl = BRepPrimAPI_MakeCylinder(gp_Ax2(gp_Pnt(x - 20, y, z), gp_Dir(1, 0, 0)), 6, 40).Shape()
        lab = add_part(cyl, f'BULON INTERNO M12 #{k + 1}', (0.72, 0.74, 0.76))
        st.AddComponent(ru, lab, TopLoc_Location())
    st.UpdateAssemblies()
    # ensamble: tubo porta-herramientas + N cuerpos
    top = st.NewShape()
    TDataStd_Name.Set_s(top, TCollection_ExtendedString('SEMBRADORA PRUEBA 4 SURCOS'))
    L = (args.rows * args.spacing + 0.32) * 1000
    tube = BRepPrimAPI_MakeBox(gp_Pnt(-L / 2, -90, 690), L, 180, 180).Shape()
    tl = add_part(tube, 'TUBO PORTA HERRAMIENTAS 7in', (0.118, 0.302, 0.361))
    st.AddComponent(top, tl, TopLoc_Location())
    for i in range(args.rows):
        x = (i - (args.rows - 1) / 2) * args.spacing * 1000
        tr = gp_Trsf()
        tr.SetTranslation(gp_Vec(x, 0, 0))
        st.AddComponent(top, ru, TopLoc_Location(tr))
    st.UpdateAssemblies()
    os.makedirs(os.path.dirname(args.out), exist_ok=True)
    w = STEPCAFControl_Writer()
    w.SetNameMode(True)
    w.SetColorMode(True)
    w.Transfer(doc, STEPControl_AsIs)
    w.Write(args.out)
    print(f'[step] {args.out}: {os.path.getsize(args.out) / 1e6:.1f} MB · LOD{lod} del generador · {args.rows} cuerpos cada {args.spacing} m')


if __name__ == '__main__':
    main()
