"""
Formas paramétricas (bmesh, coordenadas three: X lateral, Y arriba, Z adelante). Ejes de giro sobre X.
Todas aceptan un factor de calidad `q` (1 = LOD0, ~0.45 = LOD1, ~0.18 = LOD2) que reduce segmentos.
"""
import math
import bmesh
from mathutils import Matrix, Vector
from .core import Piece, bm_box, bm_cyl, lathe, _append, curve_mesh, helix, bevel_sharp


def S(n, q, lo=3):
    return max(lo, int(round(n * q)))


def rounded_box(w, h, d, r, mat, pos=(0, 0, 0), rot=(0, 0, 0), segs=3):
    """Caja con radio grande (rotomoldeado, tanques): bisel de todas las aristas con `segs` segmentos."""
    bm = bm_box(w, h, d)
    bmesh.ops.bevel(bm, geom=list(bm.edges), offset=min(r, w / 2.05, h / 2.05, d / 2.05), offset_type='OFFSET', segments=segs, profile=0.5, affect='EDGES', clamp_overlap=True)
    return Piece(bm, mat).at(pos, rot)


def hull(points, mat, bevel=0.004, segs=2):
    bm = bmesh.new()
    vs = [bm.verts.new(p) for p in points]
    bmesh.ops.convex_hull(bm, input=vs)
    # quitar geometría interior que deja convex_hull
    for v in [v for v in bm.verts if not v.link_faces]:
        bm.verts.remove(v)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    # unir triángulos coplanares en caras (bisel más limpio)
    bmesh.ops.dissolve_limit(bm, angle_limit=math.radians(1), verts=bm.verts, edges=bm.edges)
    return Piece(bm, mat, bevel, segs)


def frustum(wt, dt, wb, db, h, mat, pos=(0, 0, 0), bevel=0.01, segs=2):
    """Tolva inferior: tronco de pirámide (arriba wt×dt en y=0, abajo wb×db en y=-h)."""
    pts = []
    for (w, d, y) in ((wt, dt, 0.0), (wb, db, -h)):
        for sx in (-1, 1):
            for sz in (-1, 1):
                pts.append((sx * w / 2, y, sz * d / 2))
    return hull(pts, mat, bevel, segs).at(pos)


def disc(R, t, hole, mat, q=1.0, dish=0.0, wave_n=0, wave_a=0.0, notch_n=0, edge=0.0015, segs=None, rings=2):
    """
    Disco de chapa con espesor real (eje X): concavidad `dish` (desplazamiento del borde en X),
    ondas axiales `wave_n`/`wave_a` (cuchilla ondulada o turbo) y muescas `notch_n` en el borde.
    El borde queda afilado: el espesor se reduce a `edge` en el último anillo (chanfle del filo).
    """
    segs = segs or S(40 if wave_n else (40 if R > 0.2 else 32), q, 12)
    if wave_n:
        segs = max(segs, wave_n * 2)
        segs = (segs // wave_n) * wave_n
    nr = rings
    radii = [hole + (R - hole) * (i / nr) for i in range(nr + 1)]
    bm = bmesh.new()
    front, back = [], []
    for k, r in enumerate(radii):
        rf, rb = [], []
        u = (r - hole) / (R - hole)
        th = t if k < nr else edge
        for i in range(segs):
            a = 2 * math.pi * i / segs
            rr = r
            if notch_n and k == nr:
                rr = r * (1 - 0.06 * max(0.0, math.cos(notch_n * a)) ** 8)
            off = dish * u * u
            if wave_n:
                off += wave_a * math.sin(wave_n * a) * min(1.0, u * 1.6) ** 2
            y, z = rr * math.cos(a), rr * math.sin(a)
            rf.append(bm.verts.new((off + th / 2, y, z)))
            rb.append(bm.verts.new((off - th / 2, y, z)))
        front.append(rf)
        back.append(rb)

    def ring(a, b, flip=False):
        for i in range(segs):
            j = (i + 1) % segs
            f = (a[i], a[j], b[j], b[i])
            bm.faces.new(tuple(reversed(f)) if flip else f)

    for k in range(nr):
        ring(front[k], front[k + 1])
        ring(back[k], back[k + 1], True)
    ring(front[-1], back[-1])
    ring(back[0], front[0])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return Piece(bm, mat)


def tire(R, W, rim_r, mat, q=1.0, squareness=0.6, lugs=0, lug_h=0.0, chevron=0.5, grooves=0, lug_w=0.035):
    """
    Neumático (eje X): carcasa por revolución con hombro redondeado; tacos en V modelados en geometría
    (`lugs` por lado, alternados medio paso) o ranuras circunferenciales (`grooves`).
    """
    segs = S(48 if R > 0.3 else 24, q, 12)
    base = R - lug_h
    hw = W / 2
    pe = 2 + 6 * squareness
    ns = S(12 if R > 0.3 else 6, q, 4)
    prof = []
    for i in range(ns + 1):
        th = math.pi * i / ns - math.pi / 2  # -90..90
        sn, cs = math.sin(th), max(0.0, math.cos(th))
        x = hw * math.copysign(abs(sn) ** (2 / pe), sn)
        r = rim_r + (base - rim_r) * cs ** (2 / pe)
        prof.append((x, r))
    bm = lathe(prof, segs)
    if grooves:
        for v in bm.verts:
            x = v.co.x
            for g in range(grooves):
                gx = -hw * 0.5 + hw * (g / max(1, grooves - 1)) if grooves > 1 else 0
                if abs(x - gx) < hw * 0.08:
                    v.co.y *= 0.985
                    v.co.z *= 0.985
    p = Piece(bm, mat)
    if lugs and lug_h > 0:
        lb = lug_bm(R, W, lug_h, lugs, chevron, q, lug_w)
        _append(p.bm, lb)
    return p


def tire_side_x(R, W, rim_r, r, lug_h=0.0, squareness=0.6):
    """x del flanco del neumático (perfil de `tire`) a la altura radial r."""
    base = R - lug_h
    pe = 2 + 6 * squareness
    c = max(0.0, min(1.0, (r - rim_r) / (base - rim_r))) ** (pe / 2)
    sn = math.sqrt(max(0.0, 1 - c * c))
    return W / 2 * sn ** (2 / pe)


def lug_bm(R, W, h, n, chevron, q, lug_w):
    """Tacos en V alternados: cada uno es una caja biselada inclinada `chevron` rad sobre la banda."""
    bm = bmesh.new()
    L = W * 0.44
    hb = h + 0.03  # el taco se hunde en la carcasa (sigue el hombro)
    for side in (-1, 1):
        for i in range(n):
            a = 2 * math.pi * (i + (0.5 if side > 0 else 0.0)) / n
            b = bm_box(L, hb, lug_w)
            if q > 0.4:
                bevel_sharp(b, min(0.006, h * 0.18), 1)
            # inclinar (V): girar alrededor del eje radial (Y local) antes de ubicar
            m = Matrix.Translation((side * W * 0.22, 0, 0)) @ Matrix.Rotation(side * chevron, 4, 'Y')
            bmesh.ops.transform(b, matrix=m, verts=b.verts)
            # ubicar sobre la banda: radio R - h/2, ángulo a alrededor de X
            m2 = Matrix.Rotation(a, 4, 'X') @ Matrix.Translation((0, R - hb / 2, 0))
            bmesh.ops.transform(b, matrix=m2, verts=b.verts)
            _append(bm, b)
    return bm


def annulus_plate(r0, r1, t, mat, q=1.0, windows=0, win_r=(0.0, 0.0), win_frac=0.5, segs=None):
    """Chapa anular (eje X, de x=0 a x=t) con `windows` ventanas pasantes entre los radios win_r."""
    segs = segs or S(32, q, 10)
    if windows:
        segs = max(windows * 2, (segs // windows) * windows)
    rings = sorted(set([r0, r1] + ([win_r[0], win_r[1]] if windows else [])))
    bm = bmesh.new()
    grid = []
    for r in rings:
        grid.append([bm.verts.new((0, r * math.cos(2 * math.pi * i / segs), r * math.sin(2 * math.pi * i / segs))) for i in range(segs)])
    faces = []
    per = segs // windows if windows else 1
    nwin = max(1, min(per - 1, int(round(per * win_frac)))) if windows else 0
    for k in range(len(rings) - 1):
        inwin = windows and rings[k] >= win_r[0] - 1e-9 and rings[k + 1] <= win_r[1] + 1e-9
        for i in range(segs):
            if inwin and (i % per) < nwin:
                continue
            j = (i + 1) % segs
            faces.append(bm.faces.new((grid[k][i], grid[k][j], grid[k + 1][j], grid[k + 1][i])))
    for v in [v for v in bm.verts if not v.link_faces]:
        bm.verts.remove(v)
    ext = bmesh.ops.extrude_face_region(bm, geom=faces)
    verts = [e for e in ext['geom'] if isinstance(e, bmesh.types.BMVert)]
    bmesh.ops.translate(bm, vec=(t, 0, 0), verts=verts)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return Piece(bm, mat, min(0.002, t * 0.3) if r1 > 0.25 else 0.0, 1)


def spoked_rim(r_out, width, mat, q=1.0, spokes=5, hub_r=0.035, flange=0.012, dish=0.0):
    """Llanta de acero: aro con pestañas (revolución) + centro calado con `spokes` ventanas reales."""
    segs = S(40 if r_out > 0.3 else 20, q, 10)
    hw = width / 2
    prof = [(-hw, r_out + flange), (-hw + 0.006, r_out), (hw - 0.006, r_out), (hw, r_out + flange)]
    if r_out > 0.3:
        prof = [(-hw, r_out + flange), (-hw + 0.004, r_out + flange * 0.6), (-hw + 0.008, r_out), (hw - 0.008, r_out), (hw - 0.004, r_out + flange * 0.6), (hw, r_out + flange)]
    if r_out > 0.3:
        # aro con espesor de chapa (se ve por dentro en las ruedas grandes)
        inner = [(x, r - 0.004) for (x, r) in reversed(prof)]
        bm = lathe(prof + inner + [prof[0]], segs)
    else:
        bm = lathe(prof, segs)  # ruedas chicas: la cubierta tapa el interior del aro
    p = Piece(bm, mat)
    if r_out <= 0.3:
        bmesh.ops.recalc_face_normals(p.bm, faces=p.bm.faces)
    plate = annulus_plate(hub_r, r_out - 0.002, 0.006, mat, q, segs=S(40 if r_out > 0.3 else 10, q, 10), windows=spokes if (q > 0.15 and spokes) else 0, win_r=(hub_r + (r_out - hub_r) * 0.3, hub_r + (r_out - hub_r) * 0.8), win_frac=0.55)
    plate.at((dish - 0.003, 0, 0))
    _append(p.bm, plate.bm)
    return p


def sprocket(R, teeth, t, mat, q=1.0):
    """Piñón dentado (eje X)."""
    bm = bmesh.new()
    n = teeth * 2
    ring_out, ring_in = [], []
    verts2d = []
    for i in range(n):
        a = 2 * math.pi * i / n
        r = R if i % 2 == 0 else R * 0.86
        verts2d.append((r * math.cos(a), r * math.sin(a)))
    f = []
    for (y, z) in verts2d:
        f.append(bm.verts.new((-t / 2, y, z)))
    face = bm.faces.new(f)
    ext = bmesh.ops.extrude_face_region(bm, geom=[face])
    vs = [e for e in ext['geom'] if isinstance(e, bmesh.types.BMVert)]
    bmesh.ops.translate(bm, vec=(t, 0, 0), verts=vs)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 4])
    return Piece(bm, mat)


def chain_along(points, pitch, mat, q=1.0, plate=(0.003, 0.011, 0.016)):
    """Cadena de rodillos: eslabones (placas) cada `pitch` a lo largo de una polilínea cerrada."""
    bm = bmesh.new()
    pts = [Vector(p) for p in points]
    segs = list(zip(pts, pts[1:] + pts[:1]))
    total = sum((b - a).length for a, b in segs)
    n = max(4, int(total / pitch))
    step = total / n
    d = 0.0
    k = 0
    for a, b in segs:
        L = (b - a).length
        dirv = (b - a).normalized()
        while d <= L and k < n:
            c = a + dirv * d
            box = bm_box(plate[0] * 4, plate[1], pitch * 0.95)
            q_ = Vector((0, 0, 1)).rotation_difference(dirv)
            bmesh.ops.transform(box, matrix=Matrix.Translation(c) @ q_.to_matrix().to_4x4(), verts=box.verts)
            _append(bm, box)
            d += step
            k += 1
        d -= L
    return Piece(bm, mat)


def bellows(r, h, mat, q=1.0, folds=2):
    """Fuelle neumático (eje Y, de 0 a h)."""
    n = S(6, q, 2) * folds
    prof = []
    for i in range(n + 1):
        t = i / n
        prof.append((t * h, r * (0.78 + 0.22 * abs(math.sin(math.pi * folds * t)))))
    bm = lathe(prof, S(28, q, 8))
    bmesh.ops.rotate(bm, verts=bm.verts, cent=(0, 0, 0), matrix=Matrix.Rotation(math.radians(90), 3, 'Z'))
    return Piece(bm, mat)


def spring_between(a, b, radius, wire, turns, mat, q=1.0):
    """Resorte helicoidal real entre dos puntos. En los LOD bajos sigue siendo una hélice (con menos lados y
    vueltas): un cilindro macizo del radio del resorte se veía como un caño del color de la pintura y la
    imagen "saltaba" al cargar el LOD0."""
    a, b = Vector(a), Vector(b)
    L = (b - a).length
    if q < 0.3:
        p = helix(radius, wire * 1.15, min(turns, 3), L, mat, per_turn=4, sides=3)
    elif q < 0.5:
        p = helix(radius, wire * 1.1, turns, L, mat, per_turn=5, sides=3)
    else:
        p = helix(radius, wire, turns, L, mat, per_turn=8, sides=4)
    rot = Vector((0, 1, 0)).rotation_difference((b - a).normalized())
    return p.transform(Matrix.Translation(a) @ rot.to_matrix().to_4x4())


def hose(points, r, mat='hose', q=1.0):
    return curve_mesh(points, r, sides=S(6, q, 4), resolution=S(4, q, 1), mat=mat)
