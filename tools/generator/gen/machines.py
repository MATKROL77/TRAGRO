"""
Piezas de las máquinas nuevas (cabezal, pulverizadora, tolva, mixer) para el generador de Blender.

Mismo contrato que la sembradora: coordenadas three (X lateral, Y arriba, Z adelante), metros, materiales del
contrato (paint_main, paint_accent, paint_dark, metal_bare, galvanized, rubber, hose, plastic, glass…).
Cada máquina es un grupo de piezas a un tamaño de referencia; el configurador las instancia, repite y escala
según la configuración (surcos, botalón, capacidad, volumen). Cada función devuelve una lista de nodos:
  (nombre, piezas, pivote | None, props)
`pivote` (Matrix) = origen del nodo (piezas que giran); `props` se exporta como extras del nodo.
"""
import math
import bmesh
from mathutils import Matrix, Vector
from .core import Piece, box, cyl, bolt, bar_between, sweep, helix, lathe, curve_mesh
from .shapes import S, rounded_box, frustum, hull, tire, spoked_rim, chain_along, sprocket, hose, spring_between

PI = math.pi
V = Vector


def _p(lst, x):
    if x is not None:
        lst.append(x)


def rot_x_to_y(p):
    """Pieza construida a lo largo de X → a lo largo de Y (lathe y cilindros del core giran sobre X)."""
    return p.transform(Matrix.Rotation(PI / 2, 4, 'Z'))


def rot_x_to_z(p):
    return p.transform(Matrix.Rotation(-PI / 2, 4, 'Y'))


def rect_shell(loops, t, mat_out, mat_in, cuts=6):
    """
    Pared abierta arriba con espesor: `loops` = [(ancho, largo, y), …] de arriba hacia abajo (rectángulos
    centrados); afuera `mat_out`, adentro `mat_in` (inset `t`), borde superior cerrado y fondo cerrado.
    """
    out_bm = bmesh.new()
    in_bm = bmesh.new()

    def ring(bm, w, d, y):
        return [bm.verts.new(c) for c in ((-w / 2, y, -d / 2), (w / 2, y, -d / 2), (w / 2, y, d / 2), (-w / 2, y, d / 2))]

    ro = [ring(out_bm, w, d, y) for (w, d, y) in loops]
    ri = [ring(in_bm, max(0.05, w - 2 * t), max(0.05, d - 2 * t), y + (t if k == len(loops) - 1 else 0)) for k, (w, d, y) in enumerate(loops)]
    for rings, bm in ((ro, out_bm), (ri, in_bm)):
        for k in range(len(rings) - 1):
            a, b = rings[k], rings[k + 1]
            for i in range(4):
                j = (i + 1) % 4
                bm.faces.new((a[i], b[i], b[j], a[j]))
        bm.faces.new(list(reversed(rings[-1])))
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    # adentro: mismas caras, mirando hacia el interior de la tolva
    bmesh.ops.reverse_faces(in_bm, faces=in_bm.faces)
    # paredes subdivididas: la "curvatura" que hornea el desgaste es por vértice; con caras enormes el desgaste
    # de las esquinas se extendía a toda la chapa (se veía plateada)
    # borde superior (labio) en el material de afuera
    top_o, top_i = ro[0], [out_bm.verts.new(v.co) for v in ri[0]]
    for i in range(4):
        j = (i + 1) % 4
        f = out_bm.faces.new((top_o[i], top_o[j], top_i[j], top_i[i]))
        f.normal_update()
        if f.normal.y < 0:
            f.normal_flip()
    for bm in (out_bm, in_bm):
        bmesh.ops.subdivide_edges(bm, edges=list(bm.edges), cuts=cuts, use_grid_fill=True)
    return [Piece(out_bm, mat_out), Piece(in_bm, mat_in)]


def lathe_y(profile, segs, mat, inward=False):
    """Superficie de revolución alrededor de Y: profile = [(y, r), …]. `inward`: caras hacia el eje (paredes
    vistas desde adentro, p. ej. el interior de la batea)."""
    p = rot_x_to_y(Piece(lathe(profile, segs), mat))
    if inward:
        bmesh.ops.recalc_face_normals(p.bm, faces=p.bm.faces)
        bmesh.ops.reverse_faces(p.bm, faces=p.bm.faces)
    return p


def wheel_set(R, W, q, side, rim_mat='paint_accent', lugs=True):
    """Rueda (eje X, origen en el eje): cubierta con tacos, llanta calada, maza y bulones; `side` +1 = afuera en +X."""
    rim_r = R * 0.56
    n = max(14, int(2 * PI * R / 0.11))
    P = [tire(R, W, rim_r, 'rubber', q, squareness=0.7, lugs=(n if q > 0.3 else max(10, n // 2)) if lugs else 0, lug_h=0.028 if R < 0.6 else 0.05, chevron=0.45, lug_w=0.035 if R < 0.6 else 0.06)]
    P.append(spoked_rim(rim_r, W * 0.8, rim_mat, q, spokes=6 if R < 0.6 else 8, hub_r=0.07 if R < 0.6 else 0.12, dish=W * 0.1))
    hub = 0.07 if R < 0.6 else 0.12
    P.append(cyl(hub * 0.75, 0.06, 'paint_dark', (W * 0.1 + 0.02, 0, 0), segs=S(18, q, 8), bevel=0.004))
    P.append(cyl(hub * 0.4, 0.03, 'metal_bare', (W * 0.1 + 0.065, 0, 0), segs=S(14, q, 6), bevel=0.003))
    if q > 0.3:
        for i in range(8):
            a = 2 * PI * i / 8
            P.append(cyl(0.011, 0.025, 'metal_bare', (W * 0.1 + 0.012, hub * 0.85 * math.cos(a), hub * 0.85 * math.sin(a)), segs=6))
    if side < 0:
        for p in P:
            p.transform(Matrix.Diagonal((-1, 1, 1, 1)))
            bmesh.ops.reverse_faces(p.bm, faces=p.bm.faces)
    return P


# ====================================================================== CABEZAL

HD = {'snoutRefW': 0.355, 'deckLen': 1.05}


def header_nodes(spec, q):
    """Cabezal: cuerpo de surco, rolos, picador, puntones (maíz/girasol), extremos, pared y sinfín por metro."""
    N = []
    # --- cuerpo de surco (origen: centro del surco, y = piso del cabezal, z = 0 en la pared trasera)
    P = []
    L = HD['deckLen']
    P.append(box(0.26, 0.05, L, 'paint_dark', (0, 0.32, 0.75 + L / 2), bevel=0.008))
    for s in (-1, 1):
        # chapas despojadoras (regulables) con ranuras
        P.append(box(0.085, 0.012, L * 0.96, 'metal_bare', (s * 0.062, 0.358, 0.75 + L / 2), bevel=0.003))
        # guías de las cadenas y cadenas recolectoras con dedos
        P.append(box(0.03, 0.05, L, 'paint_dark', (s * 0.135, 0.38, 0.76 + L / 2), bevel=0.004))
        pts = [V((s * 0.105, 0.405, 0.78)), V((s * 0.105, 0.405, 0.75 + L)), V((s * 0.105, 0.37, 0.75 + L)), V((s * 0.105, 0.37, 0.78))]
        P.append(chain_along(pts, 0.032 if q > 0.5 else 0.06, 'metal_bare', q, plate=(0.003, 0.012, 0.018)))
        nlug = S(12, q, 4)
        for k in range(nlug):
            z = 0.82 + k * (L - 0.1) / max(1, nlug - 1)
            P.append(box(0.06, 0.03, 0.016, 'galvanized', (s * 0.09, 0.425, z), (0, s * 0.35, 0), bevel=0.003))
        # piñones delanteros y traseros de la cadena
        for z in (0.8, 0.72 + L):
            sp = sprocket(0.045, S(9, q, 5), 0.014, 'metal_bare', q)
            sp.transform(Matrix.Rotation(PI / 2, 4, 'Z')).at((s * 0.105, 0.39, z))
            P.append(sp)
    # caja de engranajes del surco y eje de mando
    P.append(rounded_box(0.17, 0.17, 0.2, 0.025, 'paint_dark', (0, 0.5, 0.66), segs=S(2, q, 1)))
    P.append(cyl(0.035, 0.05, 'cast_iron', (0, 0.5, 0.66), segs=S(14, q, 6)))
    if q >= 0.6:
        for s in (-1, 1):
            for z in (0.6, 0.72):
                _p(P, bolt((s * 0.087, 0.55, z), (0, 0 if s > 0 else PI, 0), 0.007))
    N.append(('hd_row_unit', P, None, {}))
    # --- rolos espigadores (púas) y rolos con cuchillas
    for kind in ('spiked', 'knife'):
        P = []
        for s in (-1, 1):
            r = cyl(0.045, 0.9, 'metal_bare', (0, 0, 0), segs=S(14, q, 6))
            rot_x_to_z(r).at((s * 0.046, 0.2, 1.25))
            P.append(r)
            # punta cónica de entrada
            tip = cyl(0.045, 0.12, 'metal_bare', segs=S(14, q, 6), r2=0.012)
            rot_x_to_z(tip).at((s * 0.046, 0.2, 1.76))
            P.append(tip)
            if kind == 'spiked':
                nz = S(9, q, 4)
                for k in range(nz):
                    for a in (0, 2 * PI / 3, 4 * PI / 3):
                        aa = a + k * 0.6
                        P.append(box(0.012, 0.05, 0.012, 'metal_bare', (s * 0.046 + math.cos(aa) * 0.055, 0.2 + math.sin(aa) * 0.055, 0.86 + k * 0.1), (aa, 0, 0), bevel=0.0))
            else:
                for a in range(S(4, q, 3)):
                    aa = a * PI / 2
                    P.append(box(0.008, 0.11, 0.86, 'chrome', (s * 0.046, 0.2, 1.25), (0, 0, aa), bevel=0.002))
        N.append((f'hd_rolls_{kind}', P, None, {}))
    # --- picador bajo el surco (carcasa + cuchilla)
    P = [rounded_box(0.2, 0.12, 0.2, 0.02, 'paint_dark', (0, 0.2, 0.62), segs=S(2, q, 1)),
         cyl(0.028, 0.08, 'cast_iron', (0, 0.12, 0.62), (0, 0, PI / 2), segs=S(12, q, 6)),
         box(0.46, 0.014, 0.07, 'metal_bare', (0, 0.08, 0.62), bevel=0.002)]
    for s in (-1, 1):
        P.append(box(0.06, 0.03, 0.07, 'metal_bare', (s * 0.21, 0.09, 0.62), (0, 0, s * 0.3), bevel=0.002))
    N.append(('hd_chopper', P, None, {}))
    # --- puntones de chapa con pliegues: maíz (largos, afinados) y girasol (bajos) + bandeja
    for kind in ('maize', 'sunflower'):
        P = [_snout(HD['snoutRefW'], 0.22 if kind == 'sunflower' else 0.4, 1.4 if kind == 'sunflower' else 1.78, 0.02 if kind == 'sunflower' else 0.22, q, flat=kind == 'sunflower').at((0, 0.34, 0.56))]
        # bisagra del puntón (se levanta para limpiar)
        P.append(cyl(0.012, 0.16, 'galvanized', (0, 0.62, 0.6), segs=S(10, q, 6)))
        if kind == 'sunflower':
            tray = rounded_box(HD['snoutRefW'] + 0.1, 0.02, 1.15, 0.008, 'galvanized', segs=1)
            tray.at((0, 0.24, 2.15), (0.16, 0, 0))
            P.append(tray)
            for s in (-1, 1):
                P.append(box(0.018, 0.1, 1.0, 'galvanized', (s * (HD['snoutRefW'] / 2 + 0.04), 0.3, 2.1), (0.16, 0, 0), bevel=0.003))
        N.append((f'hd_snout_{kind}', P, None, {'refW': HD['snoutRefW']}))
    # --- extremos (puntón alto con chapa lateral nervada)
    for s, sid in ((-1, 'L'), (1, 'R')):
        P = [_snout(0.4, 0.66, 1.86, 0.26, q).at((0, 0.34, 0.55))]
        side = hull([(s * 0.2 + dx, y, z) for dx in (0, s * 0.025) for (y, z) in ((0.3, 0.05), (1.2, 0.05), (1.18, 0.8), (0.75, 1.9), (0.3, 1.9))], 'paint_main', 0.008)
        P.append(side)
        for k, z in enumerate((0.35, 0.75, 1.15)):
            P.append(box(0.012, 0.6 - k * 0.12, 0.04, 'paint_main', (s * 0.235, 0.7 - k * 0.04, z), bevel=0.003))
        N.append((f'hd_divider_{sid}', P, None, {}))
    # --- pared trasera + batea + caño superior, 1 m de ancho (se repite / estira en X)
    P = [box(1.0, 0.86, 0.07, 'paint_main', (0, 0.72, 0.035), bevel=0.01),
         cyl(0.055, 1.0, 'paint_main', (0, 1.18, 0.06), segs=S(16, q, 8)),
         box(1.0, 0.06, 0.16, 'paint_accent', (0, 1.11, 0.1), bevel=0.008),
         box(1.0, 0.04, 0.5, 'paint_main', (0, 0.3, 0.92), bevel=0.006)]
    pan = Piece(lathe([(-0.5, 0.36), (0.5, 0.36)], S(24, q, 10)), 'paint_dark')
    # media batea: se borran las caras de arriba (la mitad superior del cilindro)
    bmesh.ops.delete(pan.bm, geom=[f for f in pan.bm.faces if (f.calc_center_median().y > 0.0 and f.calc_center_median().z > -0.1) or f.calc_center_median().y > 0.3], context='FACES')
    bmesh.ops.recalc_face_normals(pan.bm, faces=pan.bm.faces)
    bmesh.ops.reverse_faces(pan.bm, faces=pan.bm.faces)
    pan.at((0, 0.62, 0.48))
    P.append(pan)
    for x in (-0.25, 0.25):
        P.append(box(0.04, 0.7, 0.03, 'paint_main', (x, 0.7, 0.005), bevel=0.004))
    N.append(('hd_wall_1m', P, None, {'refW': 1.0}))
    # --- sinfín transversal por metro (izquierda y derecha: aletas que convergen al centro)
    for hand, sid in ((1, 'R'), (-1, 'L')):
        tube = cyl(0.14, 1.0, 'galvanized', segs=S(18, q, 8))
        fl = helix(0.29, 0.012, 1.0 / 0.55, 1.0, 'galvanized', per_turn=S(18, q, 6), sides=S(4, q, 3))
        # la hélice del core va por Y: girarla a X; mano izquierda = espejo
        fl.transform(Matrix.Rotation(-PI / 2, 4, 'Z')).at((-0.5, 0, 0))
        if hand < 0:
            fl.transform(Matrix.Diagonal((1, 1, -1, 1)))
            bmesh.ops.reverse_faces(fl.bm, faces=fl.bm.faces)
        N.append((f'hd_auger_1m_{sid}', [tube, fl], Matrix.Translation((0, 0.62, 0.48)), {'spin': 0.3, 'refW': 1.0}))
    # --- caja principal y cardán
    P = [rounded_box(0.32, 0.3, 0.26, 0.04, 'paint_dark', (0, 0.95, -0.12), segs=S(2, q, 1)),
         cyl(0.04, 0.6, 'metal_bare', (0, 0.95, -0.45), (0, PI / 2, 0), segs=S(12, q, 6)),
         cyl(0.07, 0.3, 'paint_accent', (0, 0.95, -0.6), (0, PI / 2, 0), segs=S(16, q, 8))]
    N.append(('hd_main_drive', P, None, {}))
    # --- rueda del carro porta-cabezal
    for s, sid in ((-1, 'L'), (1, 'R')):
        N.append((f'hd_trailer_wheel_{sid}', wheel_set(0.38, 0.2, q, s), None, {'radius': 0.38}))
    return N


def _snout(w, h, length, drop, q, flat=False):
    """Puntón de chapa: sección poligonal con dos pliegues (arista central y hombros) que se afina a la punta."""
    nu = S(14, q, 5)
    prof = [(1.0, 0.0), (0.96, 0.45), (0.55, 0.88), (0.0, 1.0), (-0.55, 0.88), (-0.96, 0.45), (-1.0, 0.0)]
    bm = bmesh.new()
    rings = []
    for i in range(nu + 1):
        u = i / nu
        taper = (1 - u) ** (0.35 if flat else 0.62)
        ww = (w / 2) * max(0.03, taper)
        hh = h * max(0.03, ((1 - u) ** 0.8) * (0.75 if flat else 1.0))
        z = u * length
        y0 = -drop * u * u
        rings.append([bm.verts.new((px * ww, y0 + py * hh, z)) for (px, py) in prof])
    for k in range(len(rings) - 1):
        a, b = rings[k], rings[k + 1]
        for i in range(len(prof) - 1):
            bm.faces.new((a[i], a[i + 1], b[i + 1], b[i]))
    # tapa trasera (cierra la sección contra el cuerpo)
    bm.faces.new(list(reversed(rings[0])))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    p = Piece(bm, 'paint_accent', 0.006, 2, angle=20)
    return p


# ====================================================================== PULVERIZADORA

SP = {'tankW': 1.6, 'tankH': 1.34, 'tankL': 1.9}


def sprayer_nodes(spec, q):
    N = []
    W, H, L = SP['tankW'], SP['tankH'], SP['tankL']
    # --- tanque rotomoldeado (origen: centro de la base), con nervaduras moldeadas, tapa a rosca, canasto y nivel
    P = [rounded_box(W, H, L, min(W, H) * 0.34, 'poly_white', (0, H / 2, 0), segs=S(6, q, 2))]
    for k in range(S(4, q, 2)):
        y = H * (0.25 + 0.17 * k)
        rib = rounded_box(W + 0.03, 0.045, L + 0.03, min(W, H) * 0.3, 'poly_white', (0, y, 0), segs=S(4, q, 1))
        P.append(rib)
    P.append(lathe_y([(0, 0.27), (0.05, 0.27), (0.07, 0.24), (0.11, 0.24), (0.12, 0.0)], S(32, q, 10), 'paint_dark').at((0, H - 0.02, L * 0.2)))
    for k in range(S(12, q, 4)):
        a = 2 * PI * k / S(12, q, 4)
        P.append(box(0.04, 0.05, 0.02, 'paint_dark', (0.25 * math.cos(a), H + 0.06, L * 0.2 + 0.25 * math.sin(a)), (0, -a, 0), bevel=0.003))
    # indicador de nivel: tubo transparente con escala y flotante
    P.append(cyl(0.02, H * 0.8, 'glass', (W / 2 + 0.03, H * 0.48, L * 0.38), (0, 0, PI / 2), segs=S(10, q, 6)))
    for k in range(S(8, q, 3)):
        P.append(box(0.012, 0.006, 0.05, 'paint_dark', (W / 2 + 0.06, H * 0.15 + k * H * 0.09, L * 0.38), bevel=0.0))
    P.append(cyl(0.025, 0.04, 'paint_accent', (W / 2 + 0.03, H * 0.55, L * 0.38), (0, 0, PI / 2), segs=S(10, q, 6)))
    # cinchas de sujeción
    for z in (-L * 0.3, L * 0.3):
        P.append(sweep([(-W / 2 - 0.01, 0.1, z), (-W / 2 - 0.01, H * 0.7, z), (-W * 0.3, H + 0.01, z), (W * 0.3, H + 0.01, z), (W / 2 + 0.01, H * 0.7, z), (W / 2 + 0.01, 0.1, z)], 0.012, 4, 'paint_dark'))
    N.append(('sp_tank', P, None, {'refW': W, 'refH': H, 'refL': L}))
    # --- tanque de agua limpia y lavamanos con canilla
    N.append(('sp_rinse_tank', [rounded_box(1.3, 0.46, 0.5, 0.13, 'poly_white', (0, 0.23, 0), segs=S(4, q, 1)),
                                lathe_y([(0, 0.08), (0.04, 0.08), (0.05, 0.0)], S(16, q, 8), 'paint_dark').at((0.35, 0.46, 0))], None, {}))
    N.append(('sp_handwash', [rounded_box(0.28, 0.36, 0.24, 0.06, 'poly_white', (0, 0.18, 0), segs=S(3, q, 1)),
                              cyl(0.015, 0.1, 'chrome', (0.06, -0.05, 0.08), (0, 0, PI / 2), segs=8),
                              box(0.1, 0.02, 0.04, 'paint_accent', (0.06, -0.1, 0.1), bevel=0.004),
                              box(0.05, 0.03, 0.05, 'plastic', (0.06, 0.38, 0), bevel=0.005)], None, {}))
    # --- bomba de membranas, filtros y colector de válvulas de sección
    P = [cyl(0.15, 0.3, 'paint_accent', segs=S(20, q, 8), bevel=0.01),
         cyl(0.11, 0.42, 'cast_iron', (0, 0, 0), segs=S(18, q, 8))]
    for a in (0, PI / 2, PI, 3 * PI / 2):
        P.append(lathe_y([(0, 0.07), (0.07, 0.075), (0.09, 0.0)], S(14, q, 6), 'paint_dark').at((0, 0.12 * math.cos(a), 0.12 * math.sin(a))))
    P.append(cyl(0.05, 0.2, 'metal_bare', (0.3, 0, 0), segs=S(12, q, 6)))
    N.append(('sp_pump', P, None, {}))
    P = [cyl(0.07, 0.3, 'plastic', (0, 0.15, 0), (0, 0, PI / 2), segs=S(18, q, 8)),
         cyl(0.075, 0.06, 'paint_accent', (0, 0.31, 0), (0, 0, PI / 2), segs=S(18, q, 8)),
         cyl(0.035, 0.06, 'glass', (0, 0.05, 0), (0, 0, PI / 2), segs=S(12, q, 6))]
    N.append(('sp_filter', P, None, {}))
    P = [box(0.12, 0.14, 0.12, 'paint_dark', (0, 0.07, 0), bevel=0.01), cyl(0.03, 0.06, 'paint_accent', (0, 0.17, 0), (0, 0, PI / 2), segs=S(10, q, 6)),
         cyl(0.018, 0.2, 'metal_bare', (0, 0.05, 0), segs=8)]
    N.append(('sp_valve', P, None, {}))
    # --- tramo de botalón reticulado de 1 m (se estira en X): cordón inferior con caño de pulverización,
    #     cordón superior, montantes y diagonales, soportes del caño
    T = 0.42
    P = [box(1.0, 0.07, 0.07, 'paint_main', (0.5, 0.06, 0), bevel=0.006),
         box(1.0, 0.055, 0.055, 'paint_main', (0.5, T, 0), bevel=0.005),
         cyl(0.016, 1.0, 'galvanized', (0.5, -0.02, -0.05), segs=S(10, q, 6))]
    for x in (0.0, 0.5):
        P.append(bar_between((x, 0.06, 0), (x, T, 0), 0.03, 'paint_main'))
        P.append(bar_between((x, 0.06, 0), (x + 0.5, T, 0), 0.026, 'paint_main'))
        P.append(box(0.04, 0.08, 0.06, 'paint_dark', (x + 0.25, 0.0, -0.035), bevel=0.004))
    N.append(('sp_truss_1m', P, None, {'refW': 1.0, 'refTop': T}))
    # --- portapicos (triple, antigoteo, pastilla de color) sobre el caño
    P = [cyl(0.02, 0.05, 'galvanized', (0, -0.02, -0.05), segs=S(10, q, 6)),
         cyl(0.016, 0.08, 'paint_dark', (0, -0.07, -0.05), (0, 0, PI / 2), segs=S(10, q, 6)),
         cyl(0.022, 0.03, 'plastic', (0, -0.04, -0.05), (0, 0, PI / 2), segs=S(10, q, 6))]
    for a in (0, 2 * PI / 3, 4 * PI / 3):
        P.append(cyl(0.008, 0.035, 'paint_accent', (0.022 * math.cos(a), -0.115, -0.05 + 0.022 * math.sin(a)), (0, 0, PI / 2), segs=6))
    P.append(cyl(0.006, 0.02, 'paint_accent', (0, -0.125, -0.05), (0, 0, PI / 2), segs=6))
    N.append(('sp_nozzle', P, None, {}))
    # --- bisagra del botalón (nudillo, perno, cilindro de plegado)
    P = [box(0.12, 0.5, 0.14, 'paint_main', (0, 0.25, 0), bevel=0.01), cyl(0.03, 0.56, 'galvanized', (0, 0.25, 0), (0, 0, PI / 2), segs=S(12, q, 6)),
         bar_between((-0.5, 0.35, -0.08), (-0.05, 0.4, -0.08), 0.06, 'paint_dark', square=False),
         bar_between((-0.05, 0.4, -0.08), (0.12, 0.42, -0.08), 0.03, 'chrome', square=False)]
    N.append(('sp_hinge', P, None, {}))
    # --- marcador de espuma, antena GPS
    N.append(('sp_foam', [cyl(0.2, 0.62, 'poly_white', (0, 0.31, 0), (0, 0, PI / 2), segs=S(20, q, 8)), box(0.3, 0.2, 0.25, 'paint_dark', (0, -0.1, 0), bevel=0.02)], None, {}))
    N.append(('sp_gps', [lathe_y([(0, 0.14), (0.03, 0.14), (0.08, 0.11), (0.12, 0.0)], S(24, q, 8), 'plastic'), cyl(0.15, 0.03, 'paint_dark', (0, -0.01, 0), (0, 0, PI / 2), segs=S(24, q, 8))], None, {}))
    for s, sid in ((-1, 'L'), (1, 'R')):
        N.append((f'sp_wheel_{sid}', wheel_set(0.82, 0.34, q, s), None, {'radius': 0.82}))
    return N


# ====================================================================== TOLVA

CT = {'w': 2.75, 'h': 2.28, 'l': 6.87, 'vert': 0.55, 'baseY': 1.25}


def cart_nodes(spec, q):
    N = []
    w, h, l, vert = CT['w'], CT['h'], CT['l'], CT['vert']
    top = h
    # --- tolva de chapa (origen: centro, y = 0 en la base del fondo); parte recta + V, nervaduras
    P = rect_shell([(w, l, top), (w, l, top - vert), (0.5, l * 0.9, 0.0)], 0.02, 'paint_main', 'paint_dark', cuts=S(8, q, 2))
    nr = S(7, q, 3)
    for s in (-1, 1):
        for k in range(nr):
            z = -l / 2 + 0.45 + k * (l - 0.9) / max(1, nr - 1)
            P.append(box(0.05, vert, 0.08, 'paint_main', (s * (w / 2 + 0.025), top - vert / 2, z), bevel=0.006))
            P.append(bar_between((s * (w / 2 + 0.02), top - vert, z), (s * 0.27, 0.05, z * 0.92), 0.05, 'paint_main'))
        # angular de borde y franja
        P.append(box(0.08, 0.08, l + 0.06, 'paint_accent', (s * (w / 2 + 0.02), top + 0.02, 0), bevel=0.008))
        P.append(box(0.02, 0.16, l * 0.98, 'paint_accent', (s * (w / 2 + 0.012), top - 0.22, 0), bevel=0.004))
    for s in (-1, 1):
        P.append(box(w + 0.06, 0.08, 0.08, 'paint_accent', (0, top + 0.02, s * (l / 2 + 0.02)), bevel=0.008))
    N.append(('ct_hopper', P, None, {'refW': w, 'refH': h, 'refL': l, 'vert': vert}))
    # --- compuertas de vaciado (abajo) con volante
    P = [box(0.36, 0.24, 0.42, 'paint_dark', (0, -0.1, 0), bevel=0.01), cyl(0.12, 0.03, 'paint_accent', (0.24, -0.1, 0), segs=S(16, q, 8)),
         bar_between((0.24, -0.1, 0), (0.18, -0.1, 0), 0.03, 'metal_bare', square=False)]
    for z in (-0.12, 0.12):
        P.append(box(0.3, 0.02, 0.16, 'galvanized', (0, -0.23, z), bevel=0.003))
    N.append(('ct_gate', P, None, {}))
    # --- tubo del sinfín por metro (a lo largo de Y, radio de referencia 16")
    r0 = 16 * 0.0254 / 2 + 0.02
    P = [cyl(r0, 1.0, 'paint_main', (0, 0.5, 0), (0, 0, PI / 2), segs=S(24, q, 10)),
         cyl(r0 * 1.12, 0.04, 'paint_main', (0, 0.02, 0), (0, 0, PI / 2), segs=S(24, q, 10)),
         cyl(r0 * 1.12, 0.04, 'paint_main', (0, 0.98, 0), (0, 0, PI / 2), segs=S(24, q, 10))]
    N.append(('ct_auger_1m', P, None, {'refR': r0, 'refLen': 1.0}))
    # --- boca de descarga con deflector y cilindro
    P = [cyl(r0 * 1.1, 0.3, 'paint_accent', (0, -0.15, 0), (0, 0, PI / 2), segs=S(20, q, 8)),
         hull([(x, y, z) for x in (-r0 * 1.2, r0 * 1.2) for (y, z) in ((-0.3, -r0), (-0.62, -r0 * 0.4), (-0.62, r0 * 1.3), (-0.3, r0 * 1.1))], 'paint_accent', 0.008),
         box(r0 * 2.6, 0.04, r0 * 2.6, 'paint_dark', (0, -0.66, 0), bevel=0.006),
         bar_between((r0 * 1.3, -0.05, 0), (r0 * 1.3, -0.45, r0), 0.035, 'chrome', square=False)]
    N.append(('ct_spout', P, None, {'refR': r0}))
    # --- bisagra del sinfín con reductor
    N.append(('ct_auger_hinge', [cyl(r0 * 1.3, 0.16, 'paint_accent', (0, 0, 0), (0, 0, PI / 2), segs=S(20, q, 8)),
                                 rounded_box(0.3, 0.26, 0.3, 0.03, 'paint_dark', (0, -0.18, -r0 - 0.12), segs=S(2, q, 1)),
                                 cyl(0.035, 0.36, 'galvanized', (0, 0, 0), segs=S(12, q, 6))], None, {'refR': r0}))
    # --- tren rodante: balancín tándem con elásticos y eje simple con elástico
    P = [box(0.16, 0.2, 2.2, 'paint_main', (0, 0, 0), bevel=0.012), cyl(0.06, 0.3, 'galvanized', (0, 0.05, 0), segs=S(14, q, 6))]
    for z in (-0.85, 0.85):
        P.append(box(0.18, 0.16, 0.24, 'paint_dark', (0, -0.04, z), bevel=0.01))
    for k in range(S(6, q, 3)):
        P.append(box(0.1, 0.018, 1.6 - k * 0.2, 'metal_bare', (0, 0.12 + k * 0.02, 0), bevel=0.002))
    P.append(box(0.12, 0.06, 0.1, 'paint_dark', (0, 0.26, 0), bevel=0.006))
    N.append(('ct_walking_beam', P, None, {}))
    P = []
    for k in range(S(6, q, 3)):
        P.append(box(0.1, 0.018, 1.1 - k * 0.14, 'metal_bare', (0, -k * 0.02, 0), bevel=0.002))
    for z in (-0.55, 0.55):
        P.append(box(0.12, 0.16, 0.08, 'paint_dark', (0, 0.06, z), bevel=0.006))
    P.append(box(0.14, 0.08, 0.14, 'paint_dark', (0, -0.14, 0), bevel=0.006))
    N.append(('ct_leaf_spring', P, None, {}))
    # --- indicador de la balanza
    N.append(('ct_scale_display', [box(0.34, 0.24, 0.08, 'paint_dark', (0, 0, 0), bevel=0.02), box(0.26, 0.15, 0.01, 'glass', (0, 0.01, 0.045), bevel=0.002),
                                   box(0.05, 0.03, 0.015, 'paint_accent', (-0.1, -0.09, 0.045), bevel=0.003), box(0.05, 0.03, 0.015, 'light_amber', (0.1, -0.09, 0.045), bevel=0.003)], None, {}))
    for s, sid in ((-1, 'L'), (1, 'R')):
        N.append((f'ct_wheel_{sid}', wheel_set(0.95, 0.6, q, s), None, {'radius': 0.95}))
    return N


# ====================================================================== MIXER

MX = {'D': 2.47, 'r': 0.75, 'h': 2.37}


def mixer_nodes(spec, q):
    N = []
    D, r, h = MX['D'], MX['r'], MX['h']
    rT, rB = D / 2, D * r / 2
    seg = S(48, q, 14)
    # --- batea troncocónica de chapa reforzada (origen: centro del fondo): afuera pintada, adentro oscura,
    #     aros de refuerzo, nervaduras verticales, labio superior y fondo
    P = [lathe_y([(0, rB), (h, rT)], seg, 'paint_main'),
         lathe_y([(0.01, rB * 0.985), (h, rT * 0.985)], seg, 'paint_dark', inward=True),
         lathe_y([(h - 0.01, rT), (h + 0.05, rT + 0.035), (h + 0.06, rT * 0.985)], seg, 'paint_accent'),
         lathe_y([(0.0, 0.0), (0.0, rB)], seg, 'paint_dark')]
    for t in (0.3, 0.62):
        rr = rB + (rT - rB) * t
        P.append(lathe_y([(h * t - 0.04, rr + 0.002), (h * t, rr + 0.03), (h * t + 0.04, rr + 0.002)], seg, 'paint_main'))
    nrib = S(12, q, 6)
    for k in range(nrib):
        a = 2 * PI * k / nrib
        P.append(bar_between((math.cos(a) * (rB + 0.015), 0.05, math.sin(a) * (rB + 0.015)), (math.cos(a) * (rT + 0.015), h - 0.05, math.sin(a) * (rT + 0.015)), 0.04, 'paint_main'))
    # contracuchillas regulables
    for a in (0.4, 2.6, 4.4):
        rr = rB + (rT - rB) * 0.35
        P.append(box(0.05, 0.24, 0.12, 'chrome', (math.cos(a) * rr * 0.97, h * 0.35, math.sin(a) * rr * 0.97), (0, -a, 0), bevel=0.004))
    N.append(('mx_tub', P, None, {'refD': D, 'refH': h, 'ratio': r}))
    # --- tornillo vertical: cono central + aleta helicoidal ancha + cuchillas (gira sobre Y)
    hA = h * 0.92
    P = [lathe_y([(0, 0.17), (hA * 0.6, 0.12), (hA, 0.07), (hA + 0.08, 0.0)], S(20, q, 8), 'paint_accent')]
    turns = 2.2
    nseg = S(int(turns * 36), q, 16)
    bm = bmesh.new()
    prev = None
    for i in range(nseg + 1):
        t = i / nseg
        a = t * turns * 2 * PI
        y = t * hA * 0.95
        ro = rB * 0.92 + (rT * 0.32 - rB * 0.92) * t
        ri = 0.15 * (1 - t * 0.6)
        vi = bm.verts.new((math.cos(a) * ri, y, math.sin(a) * ri))
        vo = bm.verts.new((math.cos(a) * ro, y + 0.02, math.sin(a) * ro))
        vit = bm.verts.new((math.cos(a) * ri, y + 0.018, math.sin(a) * ri))
        vot = bm.verts.new((math.cos(a) * ro, y + 0.038, math.sin(a) * ro))
        cur = (vi, vo, vit, vot)
        if prev:
            pi, po, pit, pot = prev
            bm.faces.new((pi, po, vo, vi))
            bm.faces.new((pit, vit, vot, pot))
            bm.faces.new((po, pot, vot, vo))
        prev = cur
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    P.append(Piece(bm, 'paint_main'))
    nk = S(6, q, 3)
    for k in range(nk):
        t = (k + 0.5) / nk * 0.75
        a = t * turns * 2 * PI
        ro = rB * 0.92 + (rT * 0.32 - rB * 0.92) * t
        P.append(box(0.22, 0.026, 0.08, 'chrome', (math.cos(a) * ro, t * hA * 0.95 + 0.04, math.sin(a) * ro), (0, -a, 0.2), bevel=0.003))
    N.append(('mx_screw', P, Matrix.Identity(4), {'spin': 1.0, 'refD': D, 'refH': h}))
    # --- balanza: indicador con display sobre mástil
    N.append(('mx_scale_display', [box(0.36, 0.26, 0.09, 'paint_dark', (0, 0, 0), bevel=0.02), box(0.28, 0.16, 0.01, 'glass', (0, 0.015, 0.05), bevel=0.002),
                                   box(0.06, 0.03, 0.015, 'light_amber', (0.11, -0.095, 0.05), bevel=0.003), box(0.06, 0.03, 0.015, 'paint_accent', (-0.11, -0.095, 0.05), bevel=0.003),
                                   cyl(0.025, 0.12, 'paint_dark', (0, -0.18, 0), (0, 0, PI / 2), segs=8)], None, {}))
    # --- puerta de descarga (con marco y cilindro) y cinta transversal
    N.append(('mx_door', [box(0.04, 0.56, 1.0, 'paint_accent', (0, 0.28, 0), bevel=0.008),
                          box(0.06, 0.04, 1.12, 'paint_dark', (0.0, 0.6, 0), bevel=0.006),
                          bar_between((0.04, 0.62, 0.3), (0.04, 0.95, 0.3), 0.05, 'paint_dark', square=False),
                          bar_between((0.04, 0.5, 0.3), (0.04, 0.68, 0.3), 0.025, 'chrome', square=False)], None, {}))
    P = [box(1.4, 0.05, 0.6, 'rubber', (-0.3, 0.08, 0), bevel=0.006)]
    for s in (-1, 1):
        P.append(box(1.5, 0.16, 0.05, 'paint_main', (-0.3, 0.1, s * 0.33), bevel=0.006))
    for x in (-1.0, 0.4):
        P.append(cyl(0.065, 0.62, 'metal_bare', (x, 0.08, 0), (0, PI / 2, 0), segs=S(14, q, 6)))
    P.append(cyl(0.08, 0.12, 'paint_dark', (0.4, 0.08, 0.38), (0, PI / 2, 0), segs=S(14, q, 6)))
    N.append(('mx_belt', P, None, {}))
    # --- cardán con protecciones
    P = [cyl(0.03, 1.6, 'metal_bare', (0, 0, 0), (0, PI / 2, 0), segs=S(10, q, 6)),
         cyl(0.06, 0.7, 'paint_accent', (0, 0, -0.35), (0, PI / 2, 0), segs=S(14, q, 6)),
         cyl(0.065, 0.7, 'paint_accent', (0, 0, 0.4), (0, PI / 2, 0), segs=S(14, q, 6))]
    for z in (-0.8, 0.8):
        P.append(box(0.12, 0.12, 0.08, 'metal_bare', (0, 0, z), bevel=0.01))
    N.append(('mx_cardan', P, None, {'refLen': 1.6}))
    for s, sid in ((-1, 'L'), (1, 'R')):
        N.append((f'mx_wheel_{sid}', wheel_set(0.55, 0.3, q, s), None, {'radius': 0.55}))
    return N


MACHINES = {'header': header_nodes, 'sprayer': sprayer_nodes, 'cart': cart_nodes, 'mixer': mixer_nodes}
