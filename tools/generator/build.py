"""
Generador paramétrico de máquinas (Blender sin interfaz).

  python build.py --spec specs/umbral-ux.json --out models/gen/umbral [--only row_unit,tanks] [--lods 0,1,2]

(o `blender -b -P build.py -- --spec …`). Determinista: semilla fija del spec, sin aleatoriedad fuera de ella.
Por cada grupo y nivel de detalle escribe `<grupo>.lod<k>.glb` (geometría + 2 UV), `<grupo>.lod<k>.mask.png`
(R = AO, G = desgaste de bordes, B = tierra, A = polvo, en el UV 'AO') y `<grupo>.meta.json` (nodos, módulos,
anclajes, triángulos). El post-proceso en Node (scripts/models-build.mjs) comprime y arma el manifest.
"""
import sys
import os
import json
import math
import time
import argparse

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)

import bpy  # noqa: E402
from mathutils import Matrix  # noqa: E402
from gen import core, rowunit, tanks, frame, tractor, machines  # noqa: E402
from gen.core import build_object, empty, set_parent, tri_count, M3  # noqa: E402

QS = {0: 0.8, 1: 0.45, 2: 0.18}
ROW_Q = {0: 0.7, 1: 0.45, 2: 0.18}


def argv():
    a = sys.argv
    if '--' in a:
        a = a[a.index('--') + 1:]
    else:
        a = a[1:]
    p = argparse.ArgumentParser()
    p.add_argument('--spec', required=True)
    p.add_argument('--out', required=True)
    p.add_argument('--only', default='')
    p.add_argument('--lods', default='0,1,2')
    p.add_argument('--decals', default='')
    p.add_argument('--fast', action='store_true', help='horneado rápido (pruebas)')
    p.add_argument('--machine', default='', help='máquina nueva (header, sprayer, cart, mixer): genera <máquina>_parts')
    return p.parse_args(a)


def log(*x):
    print('[gen]', *x, flush=True)


def decimate(obs, ratio):
    for o in obs:
        if o.type != 'MESH' or ratio >= 0.999:
            continue
        o.modifiers.clear()
        d = o.modifiers.new('dec', 'DECIMATE')
        d.decimate_type = 'COLLAPSE'
        d.ratio = max(0.05, ratio)
        d.use_collapse_triangulate = True
        wn = o.modifiers.new('wn', 'WEIGHTED_NORMAL')
        wn.mode = 'FACE_AREA'
        wn.keep_sharp = True
        wn.weight = 50


def occluder_ground(y=0.0, size=30):
    p = core.box(size, 0.02, size, 'paint_dark', (0, y - 0.01, 0), bevel=0)
    ob = build_object('__ground', [p])
    ob['occluder'] = 1
    ob.modifiers.clear()
    return ob


def occluder_bar(spec):
    t = spec['frame']['tube']
    p = core.box(3.0, t['sizeM'], t['sizeM'], 'paint_main', (0, t['centerHeightM'], 0), bevel=0)
    ob = build_object('__bar', [p])
    ob['occluder'] = 1
    ob.modifiers.clear()
    return ob


def remove_occluders():
    for o in list(bpy.context.scene.objects):
        if o.get('occluder'):
            bpy.data.objects.remove(o)


def finish(meshes, roots, out_dir, name, lod, res, spec, fast, ground_y=0.0, passes=None, dirt_h=0.45):
    t0 = time.time()
    core.uv_maps(meshes)
    b = spec.get('bake', {})
    png = os.path.join(out_dir, f'{name}.lod{lod}.mask.png')
    core.bake_masks(meshes, res, png, samples=4 if fast else b.get('aoSamples', 24),
                    ground_y=ground_y, ao_passes=passes, dirt_h=dirt_h)
    remove_occluders()
    # LOD1/LOD2: la máscara se hereda del LOD0 (misma oclusión, desgaste y tierra al cambiar de nivel)
    glb0 = os.path.join(out_dir, f'{name}.lod0.glb')
    png0 = os.path.join(out_dir, f'{name}.lod0.mask.png')
    if lod > 0 and os.path.exists(glb0) and os.path.exists(png0):
        n = core.transfer_masks(meshes, lod, glb0, png0, png)
        log(f'{name} LOD{lod}: máscara heredada del LOD0 en {n} piezas')
        with open(os.path.join(out_dir, f'{name}.lod{lod}.transfer'), 'w') as f:
            f.write(str(n))
    core.export_glb(roots + meshes, os.path.join(out_dir, f'{name}.lod{lod}.glb'))
    log(f'{name} LOD{lod}: {sum(tri_count(m) for m in meshes)} tri · {time.time() - t0:.1f}s')


def mask_res(spec, lod):
    base = spec.get('bake', {}).get('aoResolution', 1024)
    # LOD2 a la mitad (no a un cuarto): con 256 px las piezas finas (discos, resortes) perdían la oclusión
    # horneada y se veían más claras que en el LOD0
    return {0: base, 1: base // 2, 2: base // 2}[lod]


# ------------------------------------------------------------------ cuerpo de siembra

EXCLUSIVE = ['coulter', 'metering', 'closing', 'hopper', 'downforce', 'fert', 'firmer']
BASE = {'coulter': 'turbo', 'metering': 'chain', 'closing': 'rubber', 'hopper': 'individual', 'hopperL': 60,
        'downforce': 'spring', 'fert': 'none', 'firmer': True}


def row_unit(spec, out_dir, lods, fast):
    mods = rowunit.modules(spec)
    budget = spec['lod']['rowUnit']
    meta = {'modules': [], 'budget': budget, 'tris': {}}
    for lod in lods:
        core.reset(spec['seed'])
        core.set_detail(lod)
        q = ROW_Q[lod]
        roots, meshes = [], []
        per_mod = {}
        for (mname, group, fn, opts) in mods:
            root = empty(f'{mname}__LOD{lod}', group=group, options=json.dumps(opts))
            roots.append(root)
            obs = []
            for nd in fn(q):
                nm = f'{mname}__LOD{lod}__{nd["suffix"]}'
                if nd['radius']:
                    piv = empty(nm, matrix=nd['pivot'], parent=root, spin=nd['radius'], explode=list(nd['explode']))
                    roots.append(piv)
                    ob = build_object(nm + '__mesh', nd['pieces'], nd['pivot'])
                    ob['noDirt'] = 1
                    set_parent(ob, piv)
                else:
                    ob = build_object(nm, nd['pieces'])
                    ob['explode'] = list(nd['explode'])
                    set_parent(ob, root)
                obs.append(ob)
            meshes += obs
            per_mod[mname] = (obs, opts, group)
        # presupuesto: peor combinación de opciones visibles a la vez
        counts = {m: sum(tri_count(o) for o in obs) for m, (obs, _, _) in per_mod.items()}
        worst = worst_case(counts, per_mod)
        target = budget[lod] * (1.0 if lod == 0 else 0.97)
        # LOD0: sólo se simplifican las piezas de revolución (discos y ruedas); resortes, bulones y caños no
        # LOD1/2: no se deciman las piezas que giran (discos, ruedas): ya bajan segmentos con q, y el decimado
        # les dejaba normales que reflejaban el cielo (se veían plateadas)
        # tampoco las piezas chicas (tolvas, tapas, caños de ≤ 160 triángulos): ya son cajas mínimas y el decimado
        # las deformaba (tapas corridas, tolvas torcidas en el LOD2)
        cand = [o for o in meshes if lod > 0 and '__spin' not in o.name and tri_count(o) > 160]
        if lod == 0 and worst > target:
            log(f'AVISO row_unit LOD0: {worst} tri en el peor caso (presupuesto {budget[0]})')
        r = 1.0
        for it in range(6):
            if worst <= target or not cand:
                break
            if lod == 0:
                spin_w = worst_case({m: sum(tri_count(o) for o in obs if o in cand) for m, (obs, _, _) in per_mod.items()}, per_mod)
                r *= max(0.3, 1 - (worst - target) / max(1, spin_w))
            else:
                # piso 0,35: más abajo el decimado rompe la forma (y si no alcanza, se avisa y queda arriba del presupuesto)
                r = max(0.35, r * max(0.1, target / worst))
            decimate(cand, r)
            counts = {m: sum(tri_count(o) for o in obs) for m, (obs, _, _) in per_mod.items()}
            worst = worst_case(counts, per_mod)
            log(f'row_unit LOD{lod}: decimado {r:.2f} → {worst} tri en el peor caso')
            if lod > 0 and r <= 0.35:
                break
        if lod > 0 and worst > target:
            log(f'AVISO row_unit LOD{lod}: {worst} tri en el peor caso (presupuesto {budget[lod]})')
        meta['tris'][f'LOD{lod}'] = {'worstCase': worst, 'byModule': counts}
        if lod == lods[0]:
            meta['modules'] = [{'name': m, 'group': g, 'options': o} for (m, g, _, o) in mods]
        # AO por variante
        occ = [occluder_ground(0.0), occluder_bar(spec)]
        base_obs = [o for m, (obs, opts, _) in per_mod.items() if matches(opts, BASE) for o in obs]
        passes = [(base_obs, base_obs)]
        for m, (obs, opts, _) in per_mod.items():
            if matches(opts, BASE):
                continue
            keys = set(opts.keys())
            others = [o for mm, (oo, op2, _) in per_mod.items() if matches(op2, BASE) and not (set(op2.keys()) & keys) for o in oo]
            passes.append((obs, others + obs))
        finish(meshes, roots, out_dir, 'row_unit', lod, mask_res(spec, lod), spec, fast, ground_y=0.0, passes=passes, dirt_h=0.5)
    return meta


def matches(opts, cfg):
    return all(cfg.get(k) == v for k, v in opts.items())


def worst_case(counts, per_mod):
    groups = {}
    total = 0
    for m, (obs, opts, _) in per_mod.items():
        if not opts:
            total += counts[m]
        else:
            k = sorted(opts.keys())[0] if 'hopper' not in opts else 'hopper'
            groups[k] = max(groups.get(k, 0), counts[m])
    return total + sum(groups.values())


# ------------------------------------------------------------------ tanques

# tanques: el LOD2 con el detalle del LOD1 (biseles y paneles): con q = 0,18 quedaba una caja lisa sin los
# rebajes oscuros del LOD0 y se veía más clara al cambiar de nivel (son 2 piezas grandes, el costo es chico)
TANK_Q = {0: QS[0], 1: QS[1], 2: QS[1]}


def tanks_group(spec, out_dir, lods, fast):
    meta = {'nodes': [], 'deform': tanks.deform_meta(), 'tris': {}}
    for lod in lods:
        core.reset(spec['seed'])
        core.set_detail(min(lod, 1))
        q = TANK_Q[lod]
        roots, meshes, passes = [], [], []
        for kind in ('seed', 'fert'):
            name, parts = tanks.tank_nodes(spec, q, kind)
            root = empty(f'{name}__LOD{lod}', kind=kind)
            roots.append(root)
            obs = []
            for (suffix, pieces, mode) in parts:
                if not pieces:
                    continue
                if mode == 'none':
                    # piezas rígidas: un nodo por pieza con el origen en su centro (el configurador sólo lo reubica)
                    for k, pc in enumerate(pieces):
                        cs = [v.co for v in pc.bm.verts]
                        c = [(min(v[i] for v in cs) + max(v[i] for v in cs)) / 2 for i in range(3)]
                        ob = build_object(f'{name}__LOD{lod}__{suffix}{k}', [pc], Matrix.Translation(c))
                        ob['deform'] = mode
                        set_parent(ob, root)
                        obs.append(ob)
                    continue
                ob = build_object(f'{name}__LOD{lod}__{suffix}', pieces)
                ob['deform'] = mode
                set_parent(ob, root)
                obs.append(ob)
            meshes += obs
            passes.append((obs, obs))
            if lod == lods[0]:
                meta['nodes'].append({'name': name, 'kind': kind})
        meta['tris'][f'LOD{lod}'] = {o.name: tri_count(o) for o in meshes}
        finish(meshes, roots, out_dir, 'tanks', lod, mask_res(spec, lod), spec, fast, ground_y=-2.0, passes=passes, dirt_h=0.6)
    return meta


# ------------------------------------------------------------------ bastidor y ruedas

def frame_group(spec, out_dir, lods, fast, cells):
    meta = {'nodes': [], 'tris': {}}
    by = spec['frame']['tube']['centerHeightM']
    hyd = spec['frame']['hydraulics']
    for lod in lods:
        core.reset(spec['seed'])
        core.set_detail(lod)
        q = QS[lod]
        items = []  # (name, pieces, pivot/None)
        items.append(('frame_tube', frame.tube_segment(spec, q), None))
        items.append(('frame_tube_end', frame.tube_end(spec, q), None))
        items.append(('drawbar', frame.drawbar(spec, q), None))
        b, r = frame.cylinder_parts(hyd['barrelRadiusM'], 0.3, q)
        items.append(('cyl_fold_barrel', b, None))
        items.append(('cyl_fold_rod', r, None))
        b, r = frame.cylinder_parts(0.05, 0.4, q)
        items.append(('cyl_carriage_barrel', b, None))
        items.append(('cyl_carriage_rod', r, None))
        for side, sid in ((-1, 'L'), (1, 'R')):
            tw, lg, kn = frame.fold_parts(spec, q, side)
            items += [(f'fold_tower_{sid}', tw, None), (f'fold_lug_{sid}', lg, None), (f'fold_knuckle_{sid}', kn, None)]
            arm, br = frame.wheel_arm(spec, q, side)
            items += [(f'wheel_arm_{sid}', arm, None), (f'wheel_bracket_{sid}', br, None)]
            items.append((f'end_kit_{sid}', frame.end_kit(spec, q, side, cells), None))
        items.append(('ladder', frame.ladder(spec, q), None))
        items.append(('serial_plate', frame.serial_plate(spec, q, cells), None))
        # ruedas: origen en el eje
        wheel_items = []
        for kind, lst in (('transport', spec['wheels']['transport']), ('carriage', spec['wheels']['carriage'])):
            for w in lst:
                for side, sid in ((-1, 'L'), (1, 'R')):
                    nm = f'wheel_{kind}' + ('' if w['id'] == 'standard' else f'_{w["id"]}') + f'_{sid}'
                    P = frame.wheel(spec, q, w['radiusM'], w['widthM'], w.get('label'), side, rim_frac=0.55)
                    wheel_items.append((nm, P))
        meshes, roots, passes = [], [], []
        for (nm, P, _) in items:
            ob = build_object(f'{nm}__LOD{lod}', [p for p in P if p is not None])
            meshes.append(ob)
        frame_obs = list(meshes)
        passes.append((frame_obs, frame_obs))
        # ruedas: separadas en X para hornear (cada una sola) y luego devueltas al origen
        for k, (nm, P) in enumerate(wheel_items):
            ob = build_object(f'{nm}__LOD{lod}', P)
            ob['noDirt'] = 1
            meshes.append(ob)
            passes.append(([ob], [ob]))
        meta['tris'][f'LOD{lod}'] = {o.name: tri_count(o) for o in meshes}
        if lod == lods[0]:
            meta['nodes'] = [o.name.split('__')[0] for o in meshes]
        occluder_ground(0.0)
        finish(meshes, roots, out_dir, 'frame', lod, mask_res(spec, lod), spec, fast, ground_y=0.0, passes=passes, dirt_h=0.5)
    return meta


# ------------------------------------------------------------------ tractor

def tractor_group(spec, out_dir, lods, fast):
    budget = spec['lod']['tractor']
    meta = {'tris': {}, 'budget': budget}
    for lod in lods:
        core.reset(spec['seed'])
        core.set_detail(lod)
        q = {0: 1.0, 1: 0.45, 2: 0.18}[lod]
        root = empty(f'tractor__LOD{lod}')
        body = build_object(f'tractor_body__LOD{lod}', tractor.body_parts(spec, q))
        set_parent(body, root)
        meshes, roots = [body], [root]
        for (nm, P, piv) in tractor.wheels(spec, q):
            for p in P:
                p.transform(piv)
            # empty en el eje (lo que gira) + malla relativa a él (la cuantización sólo toca la malla)
            e = empty(f'{nm}__LOD{lod}', matrix=piv, parent=root, spin=spec['tractor']['rearTire' if 'R' in nm[-3:] and 'F' not in nm[-3:] else 'frontTire']['radiusM'])
            roots.append(e)
            ob = build_object(f'{nm}__LOD{lod}__mesh', P, piv)
            ob['noDirt'] = 1
            set_parent(ob, e)
            meshes.append(ob)
        hb = spec['tractor']['hitchBehindAxleM']
        hy = spec['models'][0]['hitch']['hitchHeightM']
        roots.append(empty(f'tractor_hitch__LOD{lod}', (0, hy, -hb), parent=root))
        total = sum(tri_count(o) for o in meshes)
        if total > budget[lod]:
            r = budget[lod] * 0.97 / total
            log(f'tractor LOD{lod}: {total} tri → decimado {r:.2f}')
            decimate(meshes, r)
            total = sum(tri_count(o) for o in meshes)
        meta['tris'][f'LOD{lod}'] = total
        occluder_ground(0.0)
        finish(meshes, roots, out_dir, 'tractor', lod, mask_res(spec, lod), spec, fast, ground_y=0.0, dirt_h=0.8)
    return meta


# ------------------------------------------------------------------ máquinas nuevas

def machine_group(spec, out_dir, lods, fast, machine):
    """Grupo de piezas de una máquina nueva: cada nodo se hornea solo (es una pieza de referencia que el
    configurador repite, escala y ubica según la configuración)."""
    fn = machines.MACHINES[machine]
    name = f'{machine}_parts'
    meta = {'nodes': [], 'tris': {}, 'machine': machine}
    for lod in lods:
        core.reset(spec['seed'])
        core.set_detail(lod)
        q = QS[lod]
        nodes = fn(spec, q)
        meshes, roots, passes = [], [], []
        for (nm, pieces, pivot, props) in nodes:
            pieces = [p for p in pieces if p is not None]
            if pivot is not None:
                for p in pieces:
                    p.transform(pivot)
                e = empty(f'{nm}__LOD{lod}', matrix=pivot, **props)
                roots.append(e)
                ob = build_object(f'{nm}__LOD{lod}__mesh', pieces, pivot)
                ob['noDirt'] = 1
                set_parent(ob, e)
            else:
                ob = build_object(f'{nm}__LOD{lod}', pieces)
                for k, v in props.items():
                    ob[k] = v
            meshes.append(ob)
            passes.append(([ob], [ob]))
        total = sum(tri_count(o) for o in meshes)
        meta['tris'][f'LOD{lod}'] = {'total': total, 'byNode': {o.name.split('__')[0]: tri_count(o) for o in meshes}}
        if lod == lods[0]:
            meta['nodes'] = [n[0] for n in nodes]
        log(f'{name} LOD{lod}: {total} tri en {len(nodes)} piezas')
        finish(meshes, roots, out_dir, name, lod, mask_res(spec, lod), spec, fast, ground_y=-0.6, passes=passes, dirt_h=0.35)
    return meta


def main():
    a = argv()
    spec = json.load(open(a.spec))
    os.makedirs(a.out, exist_ok=True)
    lods = [int(x) for x in a.lods.split(',')]
    only = set(a.only.split(',')) if a.only else None
    cells = json.load(open(a.decals))['cells'] if a.decals else json.load(open(os.path.join(a.out, 'decals.json')))['cells']
    metas = {}
    meta_path = os.path.join(a.out, 'meta.json')
    if os.path.exists(meta_path):
        metas = json.load(open(meta_path))
    t0 = time.time()
    if a.machine:
        metas[f'{a.machine}_parts'] = machine_group(spec, a.out, lods, a.fast, a.machine)
        json.dump(metas, open(meta_path, 'w'), indent=1)
        log(f'listo en {time.time() - t0:.0f}s')
        return
    if not only or 'row_unit' in only:
        metas['row_unit'] = row_unit(spec, a.out, lods, a.fast)
    if not only or 'tanks' in only:
        metas['tanks'] = tanks_group(spec, a.out, [l for l in lods if l != 1] or [0], a.fast)
    if not only or 'frame' in only:
        metas['frame'] = frame_group(spec, a.out, [l for l in lods if l != 1] or [0], a.fast, cells)
    if not only or 'tractor' in only:
        metas['tractor'] = tractor_group(spec, a.out, lods, a.fast)
    json.dump(metas, open(meta_path, 'w'), indent=1)
    log(f'listo en {time.time() - t0:.0f}s')


if __name__ == '__main__':
    main()
