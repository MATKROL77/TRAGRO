"""
Bastidor y piezas fijas (coordenadas three del chasis de src/machines/seeder/SeederModel.ts) + ruedas.

El tubo porta-herramientas se exporta como un tramo de 1 m a lo largo de X (perfil constante: se escala en X sin
deformar chanfles ni cordones de soldadura) más las tapas de los extremos; el largo de cada sección lo pone el
configurador según surcos y espaciado.
"""
import math
from mathutils import Vector, Matrix
from .core import box, cyl, bolt, bar_between, curve_mesh, text_mesh, mirror_x, Piece, bm_box, M3
from .shapes import S, rounded_box, tire, spoked_rim, annulus_plate, hose

PI = math.pi


def V(x, y, z):
    return Vector((x, y, z))


def _add(L, x):
    if x is not None:
        L.append(x)


def decal_quad(w, h, cell, pos, rot=(0, 0, 0)):
    """Calcomanía: rectángulo con UV al recuadro `cell` = (u0, v0, u1, v1) del atlas (origen arriba a la izquierda)."""
    import bmesh
    bm = bmesh.new()
    vs = [bm.verts.new(p) for p in ((-w / 2, -h / 2, 0), (w / 2, -h / 2, 0), (w / 2, h / 2, 0), (-w / 2, h / 2, 0))]
    f = bm.faces.new(vs)
    uv = bm.loops.layers.uv.new('UVMap')
    u0, v0, u1, v1 = cell
    for loop, (u, v) in zip(f.loops, ((u0, v1), (u1, v1), (u1, v0), (u0, v0))):
        loop[uv].uv = (u, 1 - v)
    p = Piece(bm, 'decal')
    p.decal = True
    return p.at(pos, rot)


# ------------------------------------------------------------------ tubo

def tube_segment(spec, q):
    t = spec['frame']['tube']
    s = t['sizeM']
    p = Piece(bm_box(1.0, s, s), 'paint_main')
    # chanfle redondeado sólo en las aristas longitudinales (radio 8 mm, 3 segmentos)
    import bmesh
    bm = p.bm
    bm.edges.ensure_lookup_table()
    edges = [e for e in bm.edges if abs((e.verts[0].co - e.verts[1].co).normalized().x) > 0.99]
    bmesh.ops.bevel(bm, geom=edges, offset=t['bevelMm'] / 1000, offset_type='OFFSET', segments=S(3, q, 1) if q > 0.3 else 1, profile=0.5, affect='EDGES')
    # quitar las tapas (las tapas de los extremos son piezas aparte)
    for f in [f for f in bm.faces if abs(f.normal.x) > 0.99]:
        bm.faces.remove(f)
    pieces = [p]
    # cordón de soldadura longitudinal (costura del tubo) en la arista inferior trasera
    if q > 0.3:
        seam = Piece(__import__('gen.core', fromlist=['bm_cyl']).bm_cyl(0.0032, 1.0, 5), 'paint_main')
        seam.at((0, -s / 2 + 0.006, -s / 2 + 0.006))
        pieces.append(seam)
    return pieces


def tube_end(spec, q):
    t = spec['frame']['tube']
    s = t['sizeM']
    P = [box(0.014, s + 0.016, s + 0.016, 'paint_main', (0.007, 0, 0), bevel=0.004)]
    # cordón de soldadura perimetral (tapa soldada al tubo)
    h = s / 2 + 0.002
    pts = [(-0.002, h, -h), (-0.002, h, h), (-0.002, -h, h), (-0.002, -h, -h)]
    P.append(curve_mesh(pts, 0.004, sides=S(6, q, 4), resolution=S(3, q, 1), mat='paint_main', closed=True))
    return P


# ------------------------------------------------------------------ lanza, enganche y pata

def drawbar(spec, q):
    by = spec['frame']['tube']['centerHeightM']
    hz = spec['models'][0]['hitch']['workDrawbarM']
    hy = spec['models'][0]['hitch']['hitchHeightM']
    piv = 0.36
    P = []
    for sx in (-1, 1):
        P.append(bar_between(V(sx * piv, by - 0.02, 0.12), V(sx * 0.12, 0.62, hz - 0.45), 0.08, 'paint_main', bevel=0.006))
        P.append(box(0.26, 0.3, 0.025, 'paint_main', (sx * piv, by, 0.105), bevel=0.004))
        # cartelas soldadas
        P.append(box(0.012, 0.16, 0.16, 'paint_main', (sx * piv + sx * 0.05, by - 0.08, 0.19), (0.6, 0, 0), bevel=0.002))
        if q >= 0.6:
            for dy in (-0.09, 0.09):
                for dx in (-0.08, 0.08):
                    _add(P, bolt((sx * piv + dx, by + dy, 0.12), (0, -PI / 2, 0), 0.016))
    P.append(bar_between(V(-0.27, 0.7, 1.2), V(0.27, 0.7, 1.2), 0.05, 'paint_main', bevel=0.004))
    P.append(bar_between(V(0, 0.62, hz - 0.5), V(0, 0.58, hz - 0.1), 0.08, 'paint_main', bevel=0.006))
    P.append(rounded_box(0.28, 0.11, 0.36, 0.015, 'paint_main', (0, 0.6, hz - 0.4), segs=S(2, q, 1)))
    # ojo de enganche: arandela gruesa + perno
    P.append(annulus_plate(0.035, 0.085, 0.045, 'cast_iron', q).at((0, hy - 0.0225, hz), (0, 0, PI / 2)))
    P.append(box(0.1, 0.045, 0.14, 'cast_iron', (0, hy, hz - 0.12), bevel=0.006))
    # cadena de seguridad
    P.append(curve_mesh([(-0.05, hy, hz - 0.15), (0, hy - 0.06, hz), (0.05, hy, hz + 0.15)], 0.007, sides=4, resolution=S(6, q, 2), mat='galvanized'))
    # pata de apoyo con manivela
    jx, jz = 0.32, hz - 0.75
    P.append(box(0.08, 0.6, 0.08, 'paint_accent', (jx, 0.42, jz), bevel=0.006))
    P.append(cyl(0.028, 0.35, 'chrome', (jx, 0.17, jz), (0, 0, PI / 2), segs=S(14, q, 8)))
    P.append(box(0.2, 0.02, 0.2, 'paint_dark', (jx, 0.01, jz), bevel=0.004))
    P.append(box(0.1, 0.1, 0.012, 'paint_accent', (jx, 0.62, jz - 0.046), bevel=0.003))  # placa de fijación
    P.append(curve_mesh([(jx, 0.74, jz), (jx + 0.08, 0.75, jz), (jx + 0.12, 0.7, jz), (jx + 0.16, 0.7, jz)], 0.008, sides=4, resolution=S(4, q, 1), mat='metal_bare'))
    P.append(cyl(0.016, 0.08, 'plastic', (jx + 0.16, 0.66, jz), (0, 0, PI / 2), segs=S(10, q, 6)))
    if q >= 0.6:
        _add(P, bolt((jx + 0.03, 0.62, jz - 0.05), (0, PI / 2, 0), 0.01))
    return P


def cylinder_parts(r, barrel_len, q):
    """Cilindro hidráulico: camisa (origen en el ojo, eje +Y) y vástago de largo 1 (se escala en Y)."""
    B = [cyl(r, barrel_len, 'paint_dark', (0, barrel_len / 2, 0), (0, 0, PI / 2), segs=S(20, q, 8), bevel=0.003),
         cyl(r * 1.18, 0.05, 'paint_dark', (0, 0.025, 0), (0, 0, PI / 2), segs=S(20, q, 8), bevel=0.004),
         cyl(r * 1.18, 0.05, 'paint_dark', (0, barrel_len - 0.025, 0), (0, 0, PI / 2), segs=S(20, q, 8), bevel=0.004),
         # ojo de anclaje (horquilla)
         annulus_plate(0.012, 0.03, 0.03, 'paint_dark', q).at((-0.015, -0.025, 0))]
    for y in (barrel_len * 0.15, barrel_len * 0.85):
        B.append(cyl(r * 0.32, r * 1.4, 'galvanized', (r * 0.9, y, 0), segs=S(8, q, 6)))  # lumbreras
        B.append(hose([(r * 1.5, y, 0), (r * 1.9, y + 0.04, 0.02), (r * 2.1, y + 0.12, 0.04)], 0.008, 'hose', q))
    R = [cyl(r * 0.48, 1.0, 'chrome', (0, 0.5, 0), (0, 0, PI / 2), segs=S(16, q, 8), bevel=0.0)]
    return B, R


# ------------------------------------------------------------------ plegado

def fold_parts(spec, q, side):
    by = spec['frame']['tube']['centerHeightM']
    top = by + spec['frame']['tube']['sizeM'] / 2
    pv = top + spec['frame']['fold']['hingeRiseM']
    tower = [box(0.14, pv - top + 0.08, 0.16, 'paint_main', (side * 0.55, top + (pv - top) / 2, 0), bevel=0.006),
             bar_between(V(side * 0.55, pv - 0.05, 0), V(side * 0.05, top + 0.02, 0), 0.07, 'paint_main', bevel=0.005),
             box(0.2, 0.12, 0.2, 'paint_main', (side * 0.6, pv, 0), bevel=0.008),
             box(0.16, 0.16, 0.14, 'paint_main', (0, pv - 0.05, 0), bevel=0.008),
             box(0.24, 0.016, 0.22, 'paint_main', (side * 0.55, top + 0.008, 0), bevel=0.003)]
    if q >= 0.6:
        for dx in (-0.08, 0.08):
            for dz in (-0.08, 0.08):
                _add(tower, bolt((side * 0.55 + dx, top + 0.016, dz), (0, 0, PI / 2), 0.012))
    lug = [box(0.14, pv - top + 0.08, 0.16, 'paint_main', (0, top + (pv - top) / 2, 0), bevel=0.006),
           bar_between(V(0, top + 0.05, 0), V(side * 0.45, top + 0.02, 0), 0.06, 'paint_main', bevel=0.005),
           box(0.12, 0.3, 0.12, 'paint_main', (0, pv + 0.15, 0.1), bevel=0.006)]
    knuckle = []
    for dz in (-0.09, 0.09):
        knuckle.append(cyl(0.06, 0.06, 'paint_main', (0, pv, dz), (0, PI / 2, 0), segs=S(18, q, 8), bevel=0.004))
    knuckle.append(cyl(0.025, 0.3, 'chrome', (0, pv, 0), (0, PI / 2, 0), segs=S(12, q, 6)))
    if q >= 0.6:
        _add(knuckle, bolt((0, pv, 0.16), (0, -PI / 2, 0), 0.02))
    return tower, lug, knuckle


# ------------------------------------------------------------------ brazos de ruedas, extremos, escalera

def wheel_arm(spec, q, side):
    by = spec['frame']['tube']['centerHeightM']
    arm = [bar_between(V(side * -0.15, 0, 0), V(side * -0.15, 0, 0.7), 0.1, 'paint_main', bevel=0.006),
           cyl(0.035, 0.18, 'metal_bare', (side * -0.07, 0, 0.7), segs=S(14, q, 6)),
           cyl(0.055, 0.12, 'paint_main', (side * -0.15, 0, 0), segs=S(16, q, 8), bevel=0.004)]
    if q >= 0.6:
        _add(arm, bolt((side * -0.07 + side * 0.09, 0, 0.7), (0, 0 if side > 0 else PI, 0), 0.018))
    bracket = [rounded_box(0.12, 0.2, 0.22, 0.01, 'paint_main', (side * 0.95, by - 0.02, 0.26), segs=S(2, q, 1)),
               box(0.2, 0.016, 0.26, 'paint_main', (side * 0.95, by + 0.095, 0.2), bevel=0.003)]
    return arm, bracket


def end_kit(spec, q, side, cells):
    by = spec['frame']['tube']['centerHeightM']
    P = [box(0.04, 0.3, 0.3, 'paint_dark', (side * 0.03, by + 0.05, 0.02), bevel=0.005),
         decal_quad(0.28, 0.28, cells['reflective'], (side * 0.0505, by + 0.05, 0.02), (0, side * PI / 2, 0)),
         box(0.08, 0.06, 0.04, 'light_amber', (side * 0.02, by + 0.24, 0.12), bevel=0.01),
         box(0.08, 0.06, 0.04, 'light_red', (side * 0.02, by + 0.24, -0.1), bevel=0.01),
         bar_between(V(side * 0.02, by + 0.08, 0), V(side * 0.02, by + 0.22, 0), 0.024, 'metal_bare', square=False),
         box(0.1, 0.03, 0.26, 'paint_dark', (side * 0.02, by + 0.21, 0.01), bevel=0.004)]
    return P


def ladder(spec, q):
    py = spec['tanks']['platformY']
    bottom, run = 0.04, 0.62
    P = []
    for dx in (-0.2, 0.2):
        P.append(bar_between(V(dx, py + 0.02, 0), V(dx, bottom, -run), 0.045, 'paint_main', bevel=0.004))
        P.append(box(0.08, 0.02, 0.1, 'paint_dark', (dx, bottom, -run), bevel=0.004))
        P.append(curve_mesh([(dx * 1.15, py + 1.0, 0), (dx * 1.15, bottom + 0.95, -run - 0.05), (dx * 1.15, bottom + 0.35, -run - 0.07)], 0.015, sides=S(6, q, 4), resolution=S(3, q, 1), mat='paint_accent', smooth=False))
    for i in range(1, 7):
        t = i / 7
        P.append(box(0.4, 0.025, 0.11, 'metal_plate', (0, py + (bottom - py) * t, -run * t), bevel=0.003))
    return P


def serial_plate(spec, q, cells):
    return [box(0.16, 0.08, 0.004, 'galvanized', (0, 0, 0.002), bevel=0.001),
            decal_quad(0.15, 0.07, cells['serial'], (0, 0, 0.0045))]


# ------------------------------------------------------------------ ruedas

def wheel(spec, q, R, W, label, side, big_lugs=True, rim_frac=0.55, rim_mat='paint_accent', lugs_n=None, chevron=0.45):
    """Rueda de transporte/apoyo (eje X, origen en el eje). Tacos en V en geometría, llanta con agujeros y
    bulones, medida en el flanco exterior. `side` = +1: el lado de afuera mira a +X."""
    rim_r = R * rim_frac
    lug_h = 0.024 if R < 0.6 else 0.06
    n = lugs_n or max(16, int(2 * PI * R / 0.1))
    P = [tire(R, W, rim_r, 'rubber', q, squareness=0.7, lugs=(n if q > 0.3 else max(10, n // 2)), lug_h=lug_h, chevron=chevron, lug_w=0.03 if R < 0.6 else 0.07)]
    P.append(spoked_rim(rim_r, W * 0.82, rim_mat, q, spokes=6 if R < 0.6 else 8, hub_r=0.07 if R < 0.6 else 0.13, dish=W * 0.12))
    # maza y bulones de rueda
    hub_r = 0.07 if R < 0.6 else 0.13
    P.append(cyl(hub_r * 0.75, 0.06, 'paint_dark', (W * 0.12 + 0.02, 0, 0), segs=S(18, q, 8), bevel=0.004))
    P.append(cyl(hub_r * 0.4, 0.03, 'metal_bare', (W * 0.12 + 0.065, 0, 0), segs=S(14, q, 6), bevel=0.003))
    nb = 6 if R < 0.6 else 10
    if q > 0.3:
        for i in range(nb):
            a = 2 * PI * i / nb
            P.append(cyl(0.009 if R < 0.6 else 0.013, 0.025, 'metal_bare', (W * 0.12 + 0.012, hub_r * 0.85 * math.cos(a), hub_r * 0.85 * math.sin(a)), segs=6))
    # medida en el flanco (relieve), dos veces (opuestas); el lado izquierdo se genera aparte para que se lea bien
    if q >= 0.6 and label:
        from .shapes import tire_side_x
        rt = (R - lug_h + rim_r) / 2 + 0.01
        size = (R - lug_h - rim_r) * 0.22
        xs = tire_side_x(R, W, rim_r, rt, lug_h, 0.7) + 0.0004
        for flip in (0, PI):
            t = text_mesh(label, size, 0.003, 'rubber', follow=rt)
            if side > 0:
                t.transform(Matrix.Translation((xs, 0, 0)) @ Matrix.Rotation(PI / 2, 4, 'Y') @ Matrix.Rotation(flip, 4, 'Z'))
            else:
                t.transform(Matrix.Translation((-xs, 0, 0)) @ Matrix.Rotation(-PI / 2, 4, 'Y') @ Matrix.Rotation(flip, 4, 'Z'))
            P.append(t)
    if side < 0:
        n_txt = 2 if (q >= 0.6 and label) else 0
        for p in P[:len(P) - n_txt]:
            mirror_x(p)
    return P
