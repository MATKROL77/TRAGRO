"""
Tractor genérico propio, SIN marca (180–250 HP): capó, cabina con parantes y vidrios, luces, escape,
contrapesos, guardabarros, enganche de tres puntos y barra de tiro. Origen = centro del eje trasero en el
suelo; mira a +Z. Las ruedas son objetos aparte con el origen en su eje (giran sobre X).
"""
import math
import bmesh
from mathutils import Vector, Matrix
from .core import box, cyl, bolt, bar_between, curve_mesh, Piece, M3
from .shapes import S, rounded_box, hull, hose
from .frame import wheel

PI = math.pi


def V(x, y, z):
    return Vector((x, y, z))


def _add(L, x):
    if x is not None:
        L.append(x)


def arc_shell(r0, r1, width, a0, a1, mat, q, x0=0.0):
    """Guardabarros: sector de anillo con espesor (eje X) entre los ángulos a0..a1 (0 = +Z, sube hacia +Y)."""
    n = S(28, q, 8)
    bm = bmesh.new()
    rings = []
    for (r, x) in ((r1, -width / 2), (r1, width / 2), (r0, width / 2), (r0, -width / 2)):
        ring = []
        for i in range(n + 1):
            a = a0 + (a1 - a0) * i / n
            ring.append(bm.verts.new((x0 + x, r * math.sin(a), r * math.cos(a))))
        rings.append(ring)
    for k in range(4):
        A, B = rings[k], rings[(k + 1) % 4]
        for i in range(n):
            bm.faces.new((A[i], A[i + 1], B[i + 1], B[i]))
    for idx in (0, n):
        bm.faces.new([rings[k][idx] for k in range(4)])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return Piece(bm, mat, 0.008, 2)


def body_parts(spec, q):
    t = spec['tractor']
    wb = t['wheelbaseM']
    RR, RF = t['rearTire']['radiusM'], t['frontTire']['radiusM']
    P = []
    B, D = 'tractor_body', 'paint_dark'
    # chasis / bloque motor
    P.append(rounded_box(0.7, 0.45, 3.4, 0.04, D, (0, 0.75, wb / 2 + 0.1), segs=S(2, q, 1)))
    P.append(box(0.62, 0.3, 1.4, D, (0, 1.05, wb - 0.45), bevel=0.02))
    for sx in (-1, 1):
        P.append(box(0.04, 0.18, 1.1, 'cast_iron', (sx * 0.33, 1.05, wb - 0.4), bevel=0.006))  # tapa de válvulas / bloque
    # capó: perfil lateral inclinado (casco convexo de los puntos) con radio grande
    prof = [(-1.15, -0.42), (1.12, -0.42), (1.18, 0.12), (1.12, 0.3), (0.95, 0.38), (0.85, 0.4), (-1.15, 0.44)]
    pts = []
    for (z, y) in prof:
        hw = 0.45 - 0.06 * max(0.0, (z + 1.15) / 2.33)
        for sx in (-1, 1):
            pts.append((sx * hw, 1.45 + y, wb - 0.35 + z))
    P.append(hull(pts, B, bevel=0.045, segs=3))
    # parrilla con lamas y faros
    P.append(box(0.82, 0.62, 0.05, D, (0, 1.4, wb + 0.84), bevel=0.02))
    for i in range(S(8, q, 3)):
        P.append(box(0.74, 0.02, 0.03, 'metal_bare', (0, 1.16 + i * 0.065, wb + 0.875), bevel=0.0))
    for x in (-0.28, 0.28):
        P.append(cyl(0.085, 0.05, D, (x, 1.62, wb + 0.86), (0, PI / 2, 0), segs=S(20, q, 8), bevel=0.006))
        P.append(cyl(0.075, 0.02, 'light_lens', (x, 1.62, wb + 0.89), (0, PI / 2, 0), segs=S(20, q, 8)))
    # rejillas laterales del capó
    for sx in (-1, 1):
        for i in range(5):
            P.append(box(0.02, 0.04, 0.9, D, (sx * 0.43, 1.28 + i * 0.07, wb - 0.1), bevel=0.004))
    # contrapesos delanteros: soporte + 8 placas con manija
    P.append(rounded_box(0.7, 0.5, 0.35, 0.04, D, (0, 1.0, wb + 1.0), segs=S(2, q, 1)))
    for i in range(6):
        P.append(rounded_box(0.9, 0.14, 0.32, 0.03, D, (0, 0.82 + i * 0.15, wb + 1.32), segs=S(2, q, 1)))
        P.append(box(0.3, 0.05, 0.05, D, (0, 0.82 + i * 0.15, wb + 1.5), bevel=0.01))
    P.append(cyl(0.02, 0.95, 'metal_bare', (0, 1.2, wb + 1.32), (0, 0, PI / 2), segs=S(10, q, 6)))
    # eje delantero (viga) y cilindros de dirección
    P.append(box(1.5, 0.16, 0.2, D, (0, RF, wb), bevel=0.02))
    for sx in (-1, 1):
        P.append(cyl(0.035, 0.45, 'chrome', (sx * 0.45, RF + 0.12, wb - 0.12), segs=S(12, q, 6)))
        P.append(cyl(0.16, 0.14, D, (sx * 0.72, RF, wb), segs=S(18, q, 8), bevel=0.01))
    # eje trasero (trompetas)
    for sx in (-1, 1):
        P.append(cyl(0.14, 0.62, D, (sx * 0.5, RR, 0), segs=S(20, q, 8), r2=0.1, bevel=0.01))
    P.append(rounded_box(0.9, 0.8, 0.9, 0.06, D, (0, RR + 0.05, 0.05), segs=S(2, q, 1)))  # caja de cambios
    # tanque de combustible y escalones
    P.append(rounded_box(0.35, 0.5, 0.9, 0.06, D, (-0.62, 1.0, 0.85), segs=S(3, q, 1)))
    P.append(cyl(0.05, 0.04, 'plastic', (-0.62, 1.27, 1.1), (0, 0, PI / 2), segs=S(12, q, 6)))
    for sx in (-1, 1):
        for y in (0.55, 0.9):
            P.append(box(0.3, 0.03, 0.22, 'metal_plate', (sx * 0.62, y, 0.65), bevel=0.004))
        P.append(bar_between(V(sx * 0.62, 0.5, 0.75), V(sx * 0.62, 1.3, 0.75), 0.03, D, square=False))
    # escape vertical con codo y protector
    ex = V(0.38, 1.85, wb - 0.95)
    P.append(curve_mesh([(ex.x, 1.6, ex.z + 0.25), (ex.x, 1.75, ex.z + 0.1), tuple(ex), (ex.x, 2.9, ex.z)], 0.06, sides=S(10, q, 6), resolution=S(4, q, 1), mat='metal_bare'))
    P.append(cyl(0.075, 0.6, D, (ex.x, 2.35, ex.z), (0, 0, PI / 2), segs=S(14, q, 6), bevel=0.004))
    P.append(cyl(0.065, 0.06, 'cast_iron', (ex.x, 2.93, ex.z), (0, 0, PI / 2 + 0.3), segs=S(12, q, 6)))
    # guardabarros traseros y delanteros
    for sx in (-1, 1):
        P.append(arc_shell(RR + 0.13, RR + 0.19, 0.72, -0.12 * PI, 0.62 * PI, B, q, x0=sx * 1.0).transform(Matrix.Translation((0, RR, 0))))
        P.append(box(0.4, 0.08, 0.5, D, (sx * 0.78, RR + 0.62, -0.1), bevel=0.01))
    P = [p for p in P if p is not None]
    for sx in (-1, 1):
        fe = arc_shell(RF + 0.08, RF + 0.11, 0.5, -0.25 * PI, 0.35 * PI, B, q, x0=sx * 0.95)
        fe.transform(Matrix.Translation((0, RF, wb)))
        P.append(fe)
        P.append(bar_between(V(sx * 0.95, RF + 0.1, wb), V(sx * 0.76, RF, wb), 0.04, D, square=False))
    # cabina
    cy, cz = 1.38, -0.05
    P.append(rounded_box(1.45, 0.25, 1.55, 0.05, D, (0, cy, cz), segs=S(2, q, 1)))
    for (x, z) in ((-0.72, -0.74), (0.72, -0.74), (-0.72, 0.74), (0.72, 0.74)):
        P.append(box(0.07, 1.4, 0.07, D, (x, cy + 0.82, cz + z), bevel=0.012))
    P.append(rounded_box(1.62, 0.12, 1.75, 0.05, B, (0, cy + 1.55, cz), segs=S(3, q, 1)))
    P.append(box(1.5, 0.04, 0.35, D, (0, cy + 1.5, cz + 0.95), bevel=0.01))
    for x in (-0.6, -0.2, 0.2, 0.6):
        P.append(box(0.14, 0.1, 0.08, D, (x, cy + 1.52, cz + 0.86), bevel=0.012))
        P.append(box(0.12, 0.08, 0.01, 'light_lens', (x, cy + 1.52, cz + 0.905), bevel=0.0))
    P.append(cyl(0.07, 0.1, 'light_amber', (0.55, cy + 1.66, cz - 0.6), (0, 0, PI / 2), segs=S(12, q, 6), r2=0.08))
    # vidrios físicos (paneles con espesor)
    P.append(box(0.008, 1.25, 1.4, 'glass', (0.725, cy + 0.85, cz), bevel=0.0))
    P.append(box(0.008, 1.25, 1.4, 'glass', (-0.725, cy + 0.85, cz), bevel=0.0))
    P.append(box(1.36, 1.3, 0.008, 'glass', (0, cy + 0.85, cz + 0.745), bevel=0.0))
    P.append(box(1.36, 1.3, 0.008, 'glass', (0, cy + 0.85, cz - 0.745), bevel=0.0))
    # interior: asiento, volante, consola
    P.append(rounded_box(0.5, 0.5, 0.45, 0.08, 'plastic', (0, cy + 0.4, cz - 0.25), segs=S(2, q, 1)))
    P.append(curve_mesh([(0.17 * math.cos(a), cy + 0.72 + 0.17 * math.sin(a) * 0.54, cz + 0.35 + 0.17 * math.sin(a) * 0.84) for a in [i * PI / 4 for i in range(8)]], 0.018, sides=S(6, q, 4), resolution=S(3, q, 1), mat=D, closed=True))
    P.append(rounded_box(0.5, 0.35, 0.25, 0.04, 'plastic', (0, cy + 0.32, cz + 0.5), segs=S(2, q, 1)))
    # espejos y manija
    for sx in (-1, 1):
        P.append(bar_between(V(sx * 0.72, cy + 1.2, cz + 0.7), V(sx * 1.15, cy + 1.25, cz + 0.8), 0.024, D, square=False))
        P.append(box(0.03, 0.22, 0.14, D, (sx * 1.17, cy + 1.22, cz + 0.8), bevel=0.008))
        P.append(box(0.012, 0.2, 0.12, 'chrome', (sx * 1.15, cy + 1.22, cz + 0.8), bevel=0.0))
    P.append(bar_between(V(0.735, cy + 0.75, cz + 0.2), V(0.735, cy + 0.75, cz + 0.4), 0.02, 'metal_bare', square=False))
    # luces traseras
    for sx in (-1, 1):
        P.append(box(0.2, 0.08, 0.04, 'light_red', (sx * 0.55, 1.2, -0.95), bevel=0.01))
    # enganche de tres puntos: brazos inferiores, tercer punto, brazos de levante y tensores
    for sx in (-1, 1):
        P.append(bar_between(V(sx * 0.32, 0.62, -0.42), V(sx * 0.42, 0.48, -1.12), 0.07, D, bevel=0.006))
        P.append(cyl(0.045, 0.06, 'cast_iron', (sx * 0.42, 0.48, -1.12), segs=S(12, q, 6)))
        P.append(bar_between(V(sx * 0.28, 1.3, -0.42), V(sx * 0.34, 1.2, -0.86), 0.06, D, bevel=0.005))
        P.append(bar_between(V(sx * 0.34, 1.2, -0.86), V(sx * 0.37, 0.56, -0.8), 0.035, 'metal_bare', square=False))
        P.append(cyl(0.05, 0.3, 'chrome', (sx * 0.2, 1.12, -0.5), (0.9, 0, PI / 2), segs=S(12, q, 6)))  # cilindros de levante
    P.append(bar_between(V(0, 1.2, -0.5), V(0, 0.98, -1.05), 0.06, D, square=False))
    P.append(cyl(0.04, 0.12, 'chrome', (0, 1.08, -0.78), (0.4, 0, PI / 2), segs=S(10, q, 6)))
    # toma de fuerza con protector
    P.append(cyl(0.035, 0.12, 'metal_bare', (0, 0.72, -0.62), (0, PI / 2, 0), segs=S(10, q, 6)))
    P = [p for p in P if p is not None]
    # barra de tiro con perno (enganche a 1,08 m del eje)
    hb = t['hitchBehindAxleM']
    hy = spec['models'][0]['hitch']['hitchHeightM']
    P.append(bar_between(V(0, hy, -0.2), V(0, hy, -hb + 0.04), 0.1, D, bevel=0.008))
    P.append(box(0.24, 0.05, 0.2, D, (0, hy, -hb + 0.08), bevel=0.008))
    P.append(cyl(0.022, 0.2, 'chrome', (0, hy, -hb), (0, 0, PI / 2), segs=S(10, q, 6)))
    # acoples hidráulicos y mangueras
    for k in range(4):
        P.append(cyl(0.02, 0.06, 'paint_accent' if k % 2 else 'cast_iron', (-0.3 + k * 0.2, 1.0, -0.98), (0, PI / 2, 0), segs=S(8, q, 6)))
    P.append(hose([(-0.2, 1.0, -0.8), (-0.15, 0.8, -1.05), (-0.1, 0.7, -1.15)], 0.012, 'hose', q))
    return P


def wheels(spec, q):
    t = spec['tractor']
    wb = t['wheelbaseM']
    r, f = t['rearTire'], t['frontTire']
    out = []
    for name, sd, x, z, tt in (('RL', -1, 1.0, 0.0, r), ('RR', 1, 1.0, 0.0, r), ('RL2', -1, 1.66, 0.0, r), ('RR2', 1, 1.66, 0.0, r),
                               ('FL', -1, 0.95, wb, f), ('FR', 1, 0.95, wb, f)):
        R, W = tt['radiusM'], tt['widthM']
        P = wheel(spec, q, R, W, tt['label'], sd, rim_frac=0.62 if R > 0.8 else 0.6, rim_mat='paint_rim', lugs_n=23 if R > 0.8 else 20, chevron=0.6)
        out.append((f'tractor_wheel_{name}', P, M3((sd * x, R, z))))
    return out
