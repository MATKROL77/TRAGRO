"""
Cuerpo de siembra modular. Coordenadas locales del surco (las mismas que src/machines/seeder/rowUnit.ts):
x = 0 en el surco, y desde el suelo, z = 0 en el porta-herramientas, +z adelante.

Cada módulo devuelve una lista de nodos:
  {'suffix': 'static' | 'spinL' | ..., 'pieces': [...], 'explode': (x,y,z), 'pivot': Matrix | None, 'radius': R | None}
Los nodos 'spin*' giran sobre el eje X de su pivote con el avance (radio de rodadura `radius`).
"""
import math
from mathutils import Matrix, Vector
from .core import box, cyl, bolt, bar_between, curve_mesh, M3, mirror_x, Piece, bm_cyl
from .shapes import (S, rounded_box, frustum, disc, tire, spoked_rim, sprocket, chain_along, bellows,
                     spring_between, hose, annulus_plate, hull)

PI = math.pi


def _add(L, x):
    if x is not None:
        L.append(x)


def V(x, y, z):
    return Vector((x, y, z))


def node(suffix, pieces, explode=(0, 0, 0), pivot=None, radius=None):
    return {'suffix': suffix, 'pieces': [p for p in pieces if p is not None], 'explode': tuple(explode), 'pivot': pivot, 'radius': radius}


class RU:
    def __init__(self, spec):
        r = spec['rowUnit']
        self.by = spec['frame']['tube']['centerHeightM']
        self.bar = spec['frame']['tube']['sizeM']
        self.cR = r['coulter']['diameterM'] / 2
        self.cP = V(0, self.cR - 0.045, 0.4)
        self.dR = r['discs']['diameterM'] / 2
        self.dOff = r['discs']['offsetM']
        self.dY = self.dR - 0.05
        self.dZ = -0.5
        self.gR = r['gaugeWheels']['diameterM'] / 2
        self.gW = r['gaugeWheels']['widthM']
        self.gX = r['gaugeWheels']['xM']
        self.gZ = -0.56
        self.kR = r['closing']['diameterM'] / 2
        self.kZ = -1.3
        self.kA = math.radians(r['closing'].get('vAngleDeg', 22))
        self.mp = V(0.0, 0.7, -0.84)
        self.tubeExit = V(0, 0.05, -0.64)
        h = r['hopper']
        self.hw, self.hd = h['widthM'], h['depthM']
        self.hopperL = h['capacitiesL']


# ------------------------------------------------------------------ módulos

def linkage(u: RU, q):
    by = u.by
    P = []
    # placa de montaje sobre la cara trasera del tubo + 2 bulones en U alrededor del tubo
    P.append(box(0.2, 0.34, 0.016, 'paint_main', (0, by - 0.02, -0.098), bevel=0.003))
    hb = u.bar / 2
    for x in (-0.065, 0.065):
        pts = [(x, by + hb + 0.012, -0.125), (x, by + hb + 0.012, hb - 0.01), (x, by + hb - 0.02, hb + 0.012),
               (x, by - hb + 0.02, hb + 0.012), (x, by - hb - 0.012, hb - 0.01), (x, by - hb - 0.012, -0.125)]
        P.append(curve_mesh(pts, 0.008, sides=S(6, q, 4), resolution=2, mat='galvanized'))
    # orejas traseras y paralelogramo (4 barras con bujes y pernos)
    for s in (-1, 1):
        P.append(box(0.012, 0.32, 0.12, 'paint_main', (s * 0.06, by - 0.05, -0.16), bevel=0.003))
        P.append(box(0.012, 0.3, 0.1, 'paint_main', (s * 0.06, by - 0.07, -0.6), bevel=0.003))
        for (y0, y1) in ((by + 0.05, by + 0.0), (by - 0.13, by - 0.18)):
            a, b = V(s * 0.075, y0, -0.17), V(s * 0.075, y1, -0.6)
            P.append(bar_between(a, b, 0.026, 'paint_main', bevel=0.003))
            P.append(cyl(0.021, 0.034, 'paint_main', (a.x, a.y, a.z), segs=S(8, q, 6)))
    for (y, z) in ((by + 0.05, -0.17), (by - 0.13, -0.17), (by + 0.0, -0.6), (by - 0.18, -0.6)):
        P.append(cyl(0.011, 0.19, 'chrome', (0, y, z), segs=S(8, q, 6), bevel=0.0))
        if q >= 0.6:
            _add(P, bolt((0.095, y, z), (0, 0, 0), 0.013))
            P.append(cyl(0.004, 0.022, 'galvanized', (-0.1, y, z), segs=6, bevel=0))  # pasador
    P.append(box(0.16, 0.26, 0.014, 'paint_main', (0, by - 0.08, -0.61), bevel=0.003))
    return [node('static', P, (0, 0.1, 0.1))]


def body(u: RU, q):
    P = []
    P.append(rounded_box(0.13, 0.3, 0.46, 0.02, 'paint_main', (0, 0.48, -0.78), segs=S(3, q, 1)))
    # nervaduras de fundición
    for s in (-1, 1):
        for z in (-0.64, -0.92):
            P.append(box(0.01, 0.26, 0.014, 'paint_main', (s * 0.068, 0.48, z), bevel=0.003))
        P.append(box(0.01, 0.014, 0.42, 'paint_main', (s * 0.068, 0.4, -0.78), bevel=0.003))
    P.append(rounded_box(0.075, 0.34, 0.15, 0.015, 'paint_main', (0, 0.32, -0.5), segs=S(3, q, 1)))
    P.append(box(0.11, 0.06, 0.18, 'cast_iron', (0, 0.34, -0.98), bevel=0.004))
    # regulación de profundidad: manija en T y peine con muescas
    P.append(bar_between(V(0, 0.38, -1.02), V(0, 0.68, -1.06), 0.022, 'metal_bare', square=False))
    P.append(cyl(0.016, 0.16, 'paint_accent', (0, 0.69, -1.065), segs=S(12, q, 6)))
    P.append(box(0.012, 0.12, 0.1, 'cast_iron', (0.05, 0.44, -1.02), bevel=0.002))
    if q >= 0.45:
        for k in range(5):
            P.append(box(0.014, 0.008, 0.012, 'cast_iron', (0.05, 0.39 + k * 0.024, -0.965), bevel=0))
    # raspador interior entre discos
    P.append(box(0.012, 0.16, 0.06, 'metal_bare', (0, 0.2, -0.55), (0.3, 0, 0), bevel=0.002))
    if q >= 0.6:
        for s in (-1, 1):
            for (y, z) in ((0.56, -0.64),):
                _add(P, bolt((s * 0.066, y, z), (0, 0 if s > 0 else PI, 0), 0.011))
    return [node('static', P)]


def _hub(x_side, r, L, q, bolts=0):
    P = [cyl(r, L, 'cast_iron', (x_side * L / 2, 0, 0), segs=S(12, q, 6), bevel=0.0)]
    P.append(cyl(r * 0.62, 0.016, 'paint_dark', (x_side * (L + 0.008), 0, 0), segs=S(10, q, 6), bevel=0.003))  # tapa del rodamiento
    if q >= 0.6:
        for i in range(bolts):
            a = 2 * PI * i / bolts
            _add(P, bolt((x_side * L, r * 0.78 * math.cos(a), r * 0.78 * math.sin(a)), (0, 0 if x_side > 0 else PI, 0), 0.006))
    return P


def coulter(u: RU, q, kind):
    by, cp, R = u.by, u.cP, u.cR
    if kind == 'turbo':
        d = disc(R, 0.005, 0.045, 'metal_disc', q, wave_n=20, wave_a=0.0035, segs=40 if q > 0.6 else None, rings=1)
    else:
        d = disc(R, 0.005, 0.045, 'metal_disc', q, wave_n=10, wave_a=0.011, segs=40 if q > 0.6 else None, rings=1)
    spin = [d] + _hub(1, 0.05, 0.035, q, 3) + _hub(-1, 0.05, 0.035, q)
    for p in spin:
        p.transform(Matrix.Translation(cp))
    st = []
    for s in (-1, 1):
        st.append(bar_between(V(s * 0.045, cp.y, cp.z), V(s * 0.045, by + 0.05, 0.16), 0.018, 'paint_main', bevel=0.003))
    st.append(rounded_box(0.12, 0.08, 0.12, 0.01, 'paint_main', (0, by + 0.06, 0.15), segs=S(2, q, 1)))
    st.append(cyl(0.012, 0.12, 'metal_bare', (cp.x, cp.y, cp.z), segs=S(10, q, 6)))
    if q >= 0.6:
        for s in (-1, 1):
            _add(st, bolt((s * 0.062, cp.y, cp.z), (0, 0 if s > 0 else PI, 0), 0.012))
    return [node('static', st, (0, 0, 0.4)), node('spin', spin, (0, 0, 0.4), M3(cp), R)]


def coulter_spring(u: RU, q):
    by = u.by
    a, b = V(0, by + 0.1, 0.13), V(0, by - 0.11, 0.37)
    P = [spring_between(a, b, 0.032, 0.0065, 4.5, 'paint_accent', q), bar_between(a, b, 0.016, 'metal_bare', square=False)]
    return [node('static', P, (0, 0.15, 0.45))]


def fert_inline(u: RU, q):
    by = u.by
    P = [hose([(0, by + 0.2, 0.08), (0, by - 0.1, 0.1), (0, 0.25, 0.17), (0, 0.05, 0.19)], 0.019, 'plastic', q),
         box(0.014, 0.16, 0.07, 'metal_bare', (0, 0.08, 0.2), (0.25, 0, 0), bevel=0.003)]
    return [node('static', P, (0, 0.12, 0.22))]


def fert_side(u: RU, q):
    by = u.by
    fR = 0.19
    fp = V(0.075, fR - 0.04, 0.06)
    piv = M3(fp, (0, 0.12, 0))
    spin = [disc(fR, 0.005, 0.04, 'metal_disc', q, dish=0.012, segs=28 if q > 0.6 else None, rings=1)] + _hub(1, 0.045, 0.03, q)
    for p in spin:
        p.transform(piv)
    st = [bar_between(V(0.11, fp.y, fp.z), V(0.11, by - 0.06, -0.02), 0.018, 'paint_main', bevel=0.003),
          hose([(0.1, by + 0.15, -0.04), (0.1, 0.4, -0.06), (0.095, 0.08, -0.1)], 0.017, 'plastic', q),
          spring_between(V(0.11, by - 0.04, 0.04), V(0.11, by - 0.24, 0.13), 0.028, 0.006, 3, 'paint_accent', q)]
    return [node('static', st, (0.32, 0, 0.1)), node('spin', spin, (0.32, 0, 0.1), piv, fR)]


def discs(u: RU, q):
    out = []
    for s, suf in ((-1, 'spinL'), (1, 'spinR')):
        pos = V(s * u.dOff, u.dY, u.dZ + (-u.dOff if s > 0 else 0))
        piv = M3(pos, (0, -s * 0.09, -s * 0.05), 'YXZ')
        P = [disc(u.dR, 0.0045, 0.04, 'metal_disc', q, dish=-s * 0.006, segs=28 if q > 0.6 else None, rings=1)] + _hub(s, 0.045, 0.03, q)
        for p in P:
            p.transform(piv)
        out.append(node(suf, P, (s * 0.22, -0.02, 0), piv, u.dR))
    return out


def gauge(u: RU, q):
    out = []
    R, W = u.gR, u.gW
    for s, suf in ((-1, 'spinL'), (1, 'spinR')):
        gp = V(s * u.gX, R, u.gZ)
        rim = spoked_rim(R - 0.045, W * 0.9, 'paint_rim', q, spokes=5, hub_r=0.032, dish=0.012)
        if s < 0:
            mirror_x(rim)
        P = [tire(R, W, R - 0.045, 'rubber', q, squareness=0.55, grooves=2), rim]
        P.append(cyl(0.03, 0.035, 'cast_iron', (-s * 0.0175, 0, 0), segs=S(12, q, 6), bevel=0.0))
        for p in P:
            p.transform(Matrix.Translation(gp))
        out.append(node(suf, P, (s * 0.5, 0, 0), M3(gp), R))
        arm = [bar_between(V(s * 0.075, R, u.gZ), V(s * 0.07, 0.42, -0.76), 0.022, 'cast_iron', bevel=0.004),
               cyl(0.014, 0.05, 'metal_bare', (s * 0.07, R, u.gZ), segs=S(10, q, 6))]
        out.append(node('static' + suf[-1], arm, (s * 0.42, 0, 0)))
    return out


def _meter_housing(u: RU, q, mat):
    mp = u.mp
    P = [cyl(0.15, 0.1, mat, (mp.x, mp.y, mp.z), segs=S(28, q, 12), bevel=0.006),
         cyl(0.155, 0.02, 'paint_accent', (mp.x + 0.055, mp.y, mp.z), segs=S(28, q, 12), bevel=0.0)]
    if q >= 0.45:
        for i in range(6):
            a = 2 * PI * i / 6
            P.append(box(0.008, 0.07, 0.01, mat, (mp.x + 0.054, mp.y + 0.09 * math.cos(a), mp.z + 0.09 * math.sin(a)), (a, 0, 0), bevel=0.0))
    if q >= 0.6:
        for i in range(2):
            a = PI * i + 0.4
            _add(P, bolt((mp.x + 0.065, mp.y + 0.135 * math.cos(a), mp.z + 0.135 * math.sin(a)), (0, 0, 0), 0.007))
    # boca de descarga hacia el tubo de bajada
    P.append(cyl(0.024, 0.06, mat, (mp.x, mp.y - 0.15, mp.z + 0.02), (0, 0, PI / 2), segs=S(14, q, 6)))
    return P


def meter(u: RU, q, kind):
    by, mp = u.by, u.mp
    mat = 'cast_iron' if kind in ('chain', 'shaft') else 'plastic'
    P = _meter_housing(u, q, mat)
    ex = (0.38, 0.2, 0)
    if kind == 'pneumatic':
        P.append(hose([(-0.06, mp.y + 0.02, mp.z), (-0.12, mp.y + 0.08, mp.z + 0.05), (-0.1, by + 0.16, -0.25), (-0.06, by + 0.13, -0.05)], 0.018, 'hose', q))
        P.append(cyl(0.03, 0.03, 'plastic', (-0.065, mp.y + 0.02, mp.z), segs=S(14, q, 6)))
        P.append(cyl(0.02, 0.03, 'paint_accent', (0.08, mp.y, mp.z), segs=S(12, q, 6)))  # perilla del enrasador
    elif kind == 'electric':
        mpos = (mp.x + 0.12, mp.y + 0.03, mp.z + 0.05)
        P.append(cyl(0.042, 0.12, 'metal_bare', mpos, segs=S(20, q, 8), bevel=0.004))
        if q >= 0.45:
            for k in range(3):
                P.append(cyl(0.046, 0.006, 'metal_bare', (mpos[0] - 0.03 + k * 0.03, mpos[1], mpos[2]), segs=S(20, q, 8), bevel=0))
        P.append(cyl(0.044, 0.015, 'galvanized', (mp.x + 0.185, mpos[1], mpos[2]), segs=S(20, q, 8)))
        P.append(box(0.03, 0.025, 0.035, 'plastic', (mp.x + 0.12, mpos[1] + 0.05, mpos[2]), bevel=0.003))  # conector
        P.append(hose([(mp.x + 0.12, mp.y + 0.095, mp.z + 0.05), (0.1, by + 0.1, -0.35), (0.08, by + 0.12, -0.08)], 0.006, 'cable', q))
        ex = (0.45, 0.2, 0)
    else:
        P.append(sprocket(0.075, S(22, q, 10), 0.012, 'metal_bare', q).at((-0.07, mp.y, mp.z)))
        P.append(cyl(0.012, 0.3, 'metal_bare', (-0.12, mp.y, mp.z), segs=6, bevel=0.001))  # eje hexagonal
        if kind == 'chain':
            low = V(-0.08, by - 0.03, -0.39)
            P.append(sprocket(0.05, S(15, q, 8), 0.012, 'metal_bare', q).at(tuple(low)))
            if q >= 0.45:
                loop = [(-0.08, mp.y + 0.077, mp.z), (-0.08, mp.y + 0.05, mp.z + 0.06), (-0.08, low.y + 0.05, low.z + 0.01),
                        (-0.08, low.y, low.z + 0.052), (-0.08, low.y - 0.05, low.z), (-0.08, mp.y - 0.06, mp.z + 0.05), (-0.08, mp.y - 0.077, mp.z)]
                P.append(chain_along(loop, 0.045, 'cast_iron', q))
            else:
                P.append(hose([(-0.08, mp.y + 0.075, mp.z), (-0.08, by + 0.02, -0.4), (-0.08, by - 0.08, -0.38), (-0.08, mp.y - 0.075, mp.z)], 0.005, 'cast_iron', q))
        else:
            P.append(box(0.06, 0.08, 0.08, 'cast_iron', (-0.16, mp.y, mp.z), bevel=0.006))  # caja reductora
    return [node('static', P, ex)]


def hopper_ind(u: RU, q, liters):
    mp = u.mp
    w, d = u.hw, u.hd
    h = max(0.3, liters / 1000 / (w * d))
    bottom = mp.y + 0.2
    P = [frustum(w - 0.01, d - 0.01, 0.14, 0.16, 0.12, 'plastic_hopper', (0, bottom, mp.z), bevel=0.012, segs=S(2, q, 1)),
         rounded_box(w, h, d, 0.03, 'plastic_hopper', (0, bottom + h / 2, mp.z), segs=S(3, q, 1))]
    # visor de nivel (ventana translúcida) y escala
    P.append(box(0.004, h * 0.7, 0.04, 'glass', (w / 2 + 0.001, bottom + h * 0.48, mp.z + d * 0.25), bevel=0.001))
    lid = [rounded_box(w + 0.02, 0.035, d + 0.02, 0.012, 'plastic', (0, bottom + h + 0.012, mp.z - 0.005), segs=S(2, q, 1))]
    if q >= 0.45:
        for x in (-w * 0.3, w * 0.3):  # bisagras
            lid.append(cyl(0.009, 0.05, 'galvanized', (x, bottom + h + 0.006, mp.z - d / 2 - 0.012), segs=S(10, q, 6)))
        # traba de goma al frente
        lid.append(box(0.05, 0.015, 0.014, 'plastic', (0, bottom + h - 0.06, mp.z + d / 2 + 0.006), bevel=0.003))
    return [node('static', P, (0, 0.5, 0)), node('lid', lid, (0, 0.62, 0))]


def hopper_mini(u: RU, q):
    mp = u.mp
    P = [rounded_box(0.16, 0.16, 0.18, 0.02, 'plastic', (0, mp.y + 0.2, mp.z), segs=S(2, q, 1)),
         frustum(0.16, 0.18, 0.08, 0.08, 0.08, 'plastic', (0, mp.y + 0.12, mp.z), bevel=0.008),
         cyl(0.026, 0.05, 'plastic', (0, mp.y + 0.3, mp.z + 0.02), (0, 0, PI / 2), segs=S(14, q, 6))]
    return [node('static', P, (0, 0.4, 0))]


def seed_tube(u: RU, q):
    mp = u.mp
    P = [hose([(0, mp.y - 0.16, mp.z + 0.02), (0, 0.4, -0.72), (0, 0.2, -0.66), tuple(u.tubeExit)], 0.016, 'plastic', q),
         box(0.04, 0.055, 0.035, 'plastic', (0, 0.38, -0.715), (0.35, 0, 0), bevel=0.004)]  # sensor de semillas
    return [node('static', P, (-0.3, 0, 0))]


def firmer(u: RU, q):
    t = hose([(0, 0.3, -0.64), (0, 0.15, -0.72), (0, 0.04, -0.8), (0, 0.015, -0.86)], 0.011, 'paint_accent', q)
    t.transform(Matrix.Diagonal((1.6, 1, 1, 1)))
    P = [t, box(0.03, 0.015, 0.07, 'plastic', (0, 0.012, -0.87), bevel=0.004)]
    return [node('static', P, (0, -0.05, -0.2))]


def _closing_frame(u: RU, q):
    kR, kz = u.kR, u.kZ
    P = []
    for s in (-1, 1):
        P.append(bar_between(V(s * 0.085, kR * 0.95 + 0.02, kz), V(s * 0.06, 0.4, -0.98), 0.018, 'paint_main', bevel=0.003))
        P.append(cyl(0.012, 0.04, 'metal_bare', (s * 0.085, kR * 0.95, kz), segs=S(10, q, 6)))
    a = V(0, 0.56, -1.02)
    b = a + V(0, -0.857, -0.516) * 0.24
    P.append(spring_between(a, b, 0.022, 0.005, 4, 'paint_accent', q))
    P.append(bar_between(a, b, 0.012, 'metal_bare', square=False))
    P.append(box(0.05, 0.03, 0.06, 'cast_iron', tuple(b + V(0, -0.02, 0)), bevel=0.003))
    return P


def closing(u: RU, q, kind):
    kR, kz = u.kR, u.kZ
    out = [node('static', _closing_frame(u, q), (0, 0.05, -0.3))]
    for s, suf in ((-1, 'spinL'), (1, 'spinR')):
        kp = V(s * 0.065, kR * 0.95, kz)
        piv = M3(kp, (0, 0, s * u.kA))
        if kind == 'rubber':
            rim = spoked_rim(kR - 0.035, 0.045, 'paint_rim', q, spokes=0, hub_r=0.025)
            P = [tire(kR, 0.05, kR - 0.035, 'rubber', q, squareness=0.8), rim]
        elif kind == 'castiron':
            P = [annulus_plate(0.025, kR - 0.01, 0.012, 'cast_iron', q, windows=5 if q > 0.3 else 0, win_r=(0.045, kR - 0.03), win_frac=0.5, segs=S(15, q, 10)).at((-0.006, 0, 0)),
                 tire(kR, 0.05, kR - 0.02, 'cast_iron', q, squareness=0.95)]
        else:
            P = [cyl(0.03, 0.04, 'metal_bare', (0, 0, 0), segs=S(14, q, 6)), annulus_plate(0.02, 0.06, 0.008, 'metal_bare', q).at((-0.004, 0, 0))]
            n = 8
            for i in range(n):
                a = 2 * PI * i / n
                # púa curvada: lámina afinada hacia la punta
                pts = []
                for t, w in ((0.0, 0.014), (1.0, 0.002)):
                    r = 0.055 + (kR - 0.055) * t
                    aa = a - 0.25 * t * t
                    for sx in (-0.004, 0.004):
                        for dw in (-w, w):
                            pts.append((sx, r * math.cos(aa) - dw * math.sin(aa), r * math.sin(aa) + dw * math.cos(aa)))
                P.append(hull(pts, 'metal_bare', bevel=0.0))
        P += _hub(-s, 0.024, 0.03, q)
        for p in P:
            p.transform(piv)
        out.append(node(suf, P, (s * 0.25, 0, -0.35), piv, kR))
    return out


def downforce_spring(u: RU, q):
    by = u.by
    out = []
    for s, suf in ((-1, 'staticL'), (1, 'staticR')):
        a, b = V(s * 0.1, by + 0.08, -0.17), V(s * 0.1, by - 0.16, -0.55)
        P = [spring_between(a, b, 0.028, 0.0062, 4, 'paint_accent', q), bar_between(a, b, 0.014, 'metal_bare', square=False)]
        for c in (a, b):
            P.append(box(0.03, 0.03, 0.03, 'paint_dark', tuple(c), bevel=0.004))
        out.append(node(suf, P, (s * 0.12, 0.3, 0)))
    return out


def downforce_air(u: RU, q):
    by = u.by
    a, b = V(0, by + 0.12, -0.16), V(0, by - 0.12, -0.52)
    L = (a - b).length
    p0, p1 = b.lerp(a, 0.15), b.lerp(a, 0.86)
    bag = bellows(0.07, L * 0.7, 'rubber', q, folds=2)
    rot = Vector((0, 1, 0)).rotation_difference((a - b).normalized())
    bag.transform(Matrix.Translation(p0) @ rot.to_matrix().to_4x4())
    P = [bag]
    for c in (p0, p1):
        plate = Piece(bm_cyl(0.075, 0.014, S(20, q, 8)), 'metal_bare', 0.002)
        plate.transform(Matrix.Translation(c) @ rot.to_matrix().to_4x4() @ Matrix.Rotation(PI / 2, 4, 'Z'))
        P.append(plate)
    P.append(hose([tuple(a + V(0.05, 0.02, 0)), (0.09, by + 0.16, -0.1), (0.1, by + 0.12, 0.05)], 0.006, 'hose', q))
    return [node('static', P, (0, 0.32, 0))]


# ------------------------------------------------------------------ catálogo de módulos

def modules(spec):
    """(nombre, grupo del código, función(q) → nodos, opciones que lo activan)."""
    u = RU(spec)
    ru = spec['rowUnit']
    out = [
        ('linkage', 'linkage', lambda q: linkage(u, q), {}),
        ('body', 'body', lambda q: body(u, q), {}),
        ('coulter_spring', 'coulterSpring', lambda q: coulter_spring(u, q), {}),
        ('seed_tube', 'seedTube', lambda q: seed_tube(u, q), {}),
        ('discs', 'discs', lambda q: discs(u, q), {}),
        ('gauge', 'gauge', lambda q: gauge(u, q), {}),
        ('firmer', 'firmer', lambda q: firmer(u, q), {'firmer': True}),
        ('fert_inline', 'fertOpener', lambda q: fert_inline(u, q), {'fert': 'inline'}),
        ('fert_side', 'fertOpener', lambda q: fert_side(u, q), {'fert': 'side'}),
        ('hopper_mini', 'hopper', lambda q: hopper_mini(u, q), {'hopper': 'central'}),
        ('downforce_spring', 'downforce', lambda q: downforce_spring(u, q), {'downforce': 'spring'}),
        ('downforce_air', 'downforce', lambda q: downforce_air(u, q), {'downforce': 'pneumatic'}),
    ]
    for k in ru['coulter']['types']:
        out.append((f'coulter_{k}', 'coulter', (lambda kk: lambda q: coulter(u, q, kk))(k), {'coulter': k}))
    for k in ru['metering']:
        out.append((f'meter_{k}', 'meter', (lambda kk: lambda q: meter(u, q, kk))(k), {'metering': k}))
    for k in ru['closing']['types']:
        out.append((f'closing_{k}', 'closing', (lambda kk: lambda q: closing(u, q, kk))(k), {'closing': k}))
    for L in u.hopperL:
        out.append((f'hopper_ind_{L}', 'hopper', (lambda ll: lambda q: hopper_ind(u, q, ll))(L), {'hopper': 'individual', 'hopperL': L}))
    return out
