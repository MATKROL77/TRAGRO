"""
Tolva central de semilla y tanque de fertilizante (coordenadas three, origen = base de la parte prismática,
en el centro; la tolva inferior baja hasta y = -hopperH). Se modelan a un tamaño de referencia (W0 × H0) y el
configurador los deforma por zonas (ver manifest `deform`): los bordes y radios no se estiran.

Cada nodo lleva `deform`: 'full' (se deforma), 'y' (sólo se estira en alto; en X se traslada) o 'none' (rígido,
sólo se reubica su origen).
"""
import math
from mathutils import Vector
from .core import box, cyl, bolt, bar_between, curve_mesh
from .shapes import S, rounded_box, frustum, hose

W0 = 1.6
H0 = 0.9
MARGIN_X = 0.18  # zona rígida de cada borde lateral
BAND_Y = (0.14, H0 - 0.16)  # franja que se estira en alto


def _add(L, x):
    if x is not None:
        L.append(x)


def tank_nodes(spec, q, kind):
    t = spec['tanks']
    D = t['depthM']
    hH = t['hopperHeightM']
    r = t['cornerRadiusM']
    W, H = W0, H0
    full, ydef, rigid = [], [], []
    full.append(rounded_box(W, H, D, r, 'paint_main', (0, H / 2, 0), segs=S(3, q, 1)))
    full.append(frustum(W - 0.02, D - 0.02, 0.32, 0.3, hH, 'paint_main', (0, 0.0, 0), bevel=0.02, segs=S(2, q, 1)))
    # pestaña de unión cuerpo/tolva con bulones
    full.append(box(W + 0.03, 0.03, D + 0.03, 'paint_main', (0, 0.0, 0), bevel=0.006))
    if q >= 0.6:
        for i in range(7):
            x = -W / 2 + 0.1 + i * (W - 0.2) / 6
            _add(rigid, bolt((x, 0.02, D / 2 + 0.016), (0, -math.pi / 2, 0), 0.008))
    # tapa: rectangular con bisagra (semilla) o dos bocas redondas a rosca (fertilizante)
    if kind == 'seed':
        full.append(rounded_box(W * 0.86, 0.05, D * 0.8, 0.02, 'paint_accent', (0, H + 0.02, -0.02), segs=S(2, q, 1)))
        full.append(rounded_box(W * 0.86 + 0.04, 0.02, D * 0.8 + 0.04, 0.008, 'rubber', (0, H + 0.002, -0.02), segs=1))
        for x in (-W * 0.3, W * 0.3):
            rigid.append(cyl(0.016, 0.12, 'galvanized', (x, H + 0.03, -D * 0.42), segs=S(12, q, 6)))
            rigid.append(box(0.11, 0.008, 0.08, 'galvanized', (x, H + 0.05, -D * 0.36), bevel=0.002))
        rigid.append(bar_between(Vector((-0.15, H + 0.08, D * 0.36)), Vector((0.15, H + 0.08, D * 0.36)), 0.024, 'metal_bare', square=False))
        for x in (-0.15, 0.15):
            rigid.append(bar_between(Vector((x, H + 0.045, D * 0.36)), Vector((x, H + 0.085, D * 0.36)), 0.02, 'metal_bare', square=False))
        # traba de goma al frente
        rigid.append(box(0.06, 0.1, 0.012, 'rubber', (0, H - 0.03, D / 2 + 0.008), bevel=0.003))
    else:
        for x in (-W * 0.25, W * 0.25):
            rigid.append(cyl(0.2, 0.05, 'paint_accent', (x, H + 0.025, 0), (0, 0, math.pi / 2), segs=S(32, q, 10), bevel=0.006))
            rigid.append(cyl(0.21, 0.02, 'rubber', (x, H + 0.005, 0), (0, 0, math.pi / 2), segs=S(32, q, 10)))
            for k in range(6):
                a = k * math.pi / 3
                rigid.append(box(0.03, 0.04, 0.05, 'paint_accent', (x + 0.2 * math.cos(a), H + 0.03, 0.2 * math.sin(a)), (0, -a, 0), bevel=0.004))
            rigid.append(box(0.22, 0.04, 0.04, 'paint_accent', (x, H + 0.07, 0), bevel=0.008))
    # refuerzos verticales en frente y dorso
    for dx in (-0.33, 0.33):
        for zs in (1, -1):
            ydef.append(box(0.05, H * 0.92, 0.025, 'paint_main', (dx * W, H / 2, zs * (D / 2 + 0.012)), bevel=0.005))
    # visor de nivel (ventana real con marco) cerca del borde derecho
    full.append(box(0.08, H * 0.66, 0.012, 'paint_dark', (W / 2 - 0.12, H * 0.5, D / 2 + 0.008), bevel=0.003))
    full.append(box(0.05, H * 0.6, 0.006, 'glass', (W / 2 - 0.12, H * 0.5, D / 2 + 0.016), bevel=0.0015))
    # salida inferior y dosificador de la tolva (rígido)
    rigid.append(box(0.36, 0.14, 0.34, 'cast_iron', (0, -hH - 0.07, 0), bevel=0.012))
    rigid.append(cyl(0.05, 0.1, 'cast_iron', (0, -hH - 0.15, 0), (0, 0, math.pi / 2), segs=S(14, q, 6)))
    for sx in (-1, 1):
        rigid.append(box(0.02, 0.1, 0.3, 'paint_dark', (sx * 0.19, -hH - 0.06, 0), bevel=0.003))
        if q >= 0.6:
            for z in (-0.1, 0.1):
                _add(rigid, bolt((sx * 0.2, -hH - 0.05, z), (0, 0 if sx > 0 else math.pi, 0), 0.008))
    # chapa de advertencia (calcomanía del atlas) en el costado
    name = 'hopper_central' if kind == 'seed' else 'fert_tank'
    return name, [('body', full, 'full'), ('ribs', ydef, 'y'), ('hardware', [p for p in rigid if p is not None], 'none')]


def deform_meta():
    return {'refWidthM': W0, 'refHeightM': H0, 'marginXM': MARGIN_X, 'bandYM': list(BAND_Y)}
