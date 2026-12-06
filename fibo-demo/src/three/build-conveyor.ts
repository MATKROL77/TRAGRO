// Cinta de descarga: bastidor, banda, rodillos, embudos y apoyo (cilindro hidráulico o pata fija).
// La cinta gira alrededor del inicio; el apoyo se recalcula sin asignaciones en cada frame del tween.
import { BoxGeometry, CylinderGeometry, Group, Mesh, Quaternion, Vector3, type Material, type Object3D } from 'three';
import type { FiboConfig } from '../config/types';
import { funnelGeometry, Kit, mat4 } from './kit';
import type { MaterialLib } from './materials';
import type { ConveyorPlan } from './plan';
import type { TierSettings } from './quality';

const UP = new Vector3(0, 1, 0);
const _a = new Vector3();
const _b = new Vector3();
const _d = new Vector3();
const _q = new Quaternion();

function place(mesh: Object3D, a: Vector3, b: Vector3) {
  _d.subVectors(b, a);
  const len = _d.length();
  mesh.position.addVectors(a, b).multiplyScalar(0.5);
  _q.setFromUnitVectors(UP, _d.divideScalar(len || 1));
  mesh.quaternion.copy(_q);
  mesh.scale.set(1, len, 1);
}

export interface ConveyorRig {
  root: Group;
  setAngle(angle: number): void;
  /** Ángulo actual (para el tween). */
  angle: number;
  beltLength: number;
}

export function buildConveyor(cfg: FiboConfig, plan: ConveyorPlan, lib: MaterialLib, tier: TierSettings): ConveyorRig {
  const V = cfg.visual_details.conveyor;
  const L = plan.length;
  const fw = plan.frameWidth, bw = plan.beltWidth;
  const depth = V.frame_depth;
  const kit = new Kit(lib, tier);

  // largueros laterales
  for (const s of [-1, 1]) {
    kit.box('convFrame', L, depth, 0.06, L / 2, -depth / 2 + 0.03, s * (fw / 2 - 0.03), 0.015);
    kit.box('convFrame', L, 0.03, 0.12, L / 2, 0.035, s * (fw / 2 - 0.06), 0.008);
  }
  // banda superior y retorno
  const beltGeom = new BoxGeometry(L, V.belt_thickness, bw);
  const uv = beltGeom.attributes.uv;
  const rep = L / V.pattern_period / 4;
  for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * rep);
  kit.add(beltGeom, 'belt', mat4(L / 2, 0.01, 0), { cast: true });
  kit.box('rubber', L - 0.3, V.belt_thickness, bw * 0.96, L / 2, -depth + 0.06, 0);
  // rodillos
  const n = Math.max(2, Math.floor(L / V.roller_spacing));
  const rollers = [];
  for (let i = 0; i <= n; i++) rollers.push(mat4(0.2 + (L - 0.4) * (i / n), -V.roller_d / 2 - 0.005, 0, Math.PI / 2, 0, 0));
  kit.inst(new CylinderGeometry(V.roller_d / 2, V.roller_d / 2, bw * 0.98, Math.max(8, Math.round(kit.segs / 2))), 'galv', rollers, { cast: false });
  // tambores de cabeza y cola
  kit.cyl('darkMetal', V.drum_d / 2, V.drum_d / 2, bw + 0.04, L, -V.drum_d / 2 + 0.02, 0, 'z');
  kit.cyl('darkMetal', V.drum_d / 2 * 0.85, V.drum_d / 2 * 0.85, bw + 0.04, 0.05, -V.drum_d / 2 + 0.02, 0, 'z');
  kit.cyl('motor', V.drum_d * 0.35, V.drum_d * 0.35, 0.3, L, -V.drum_d / 2 + 0.02, fw / 2 + 0.15, 'z');
  // travesaños inferiores
  const xs = [];
  for (let i = 0; i <= n; i += 2) xs.push(mat4(0.2 + (L - 0.4) * (i / n), -depth + 0.02, 0));
  kit.inst(new BoxGeometry(0.05, 0.05, fw), 'convFrame', xs, { cast: false });
  // embudo de entrada y de salida
  const fi = V.funnel_inlet, fo = V.funnel_outlet;
  kit.add(funnelGeometry(fi.w, fi.l, bw * 0.75, fi.l * 0.6, fi.h), 'paint', mat4(fi.l / 2 + 0.1, 0.05, 0, 0, Math.PI / 2, 0));
  // boca de descarga centrada en el fin de la cinta: cae sobre el centro de la caja de carga
  kit.add(funnelGeometry(fo.l, fo.w, fo.l * 0.6, fo.w * 0.6, fo.h), 'convFrame', mat4(L, -fo.h - 0.05, 0));
  // capota de cabeza
  kit.box('convFrame', 0.5, 0.25, fw, L - 0.1, 0.2, 0, 0.03);

  const tilt = kit.build('conveyor');
  tilt.traverse((o) => { o.matrixAutoUpdate = false; o.updateMatrix(); });
  tilt.matrixAutoUpdate = true;

  const root = new Group();
  root.name = 'conveyor';
  root.position.set(plan.inlet.x, plan.inlet.y, plan.inlet.z);
  root.add(tilt);

  // Apoyo dinámico
  const support = new Group();
  root.add(support);
  const sp = cfg.parts.conveyor.support_position_ratio.value;
  const inletY = plan.inlet.y;
  const mk = (geom: BoxGeometry | CylinderGeometry, mat: Material) => {
    const m = new Mesh(geom, mat);
    m.castShadow = tier.shadows;
    m.receiveShadow = tier.shadows;
    support.add(m);
    return m;
  };
  const cylSegs = Math.max(8, Math.round(tier.segments / 2));
  const hydraulic = plan.hydraulic;
  const parts = hydraulic
    ? [mk(new CylinderGeometry(V.cylinder_d / 2, V.cylinder_d / 2, 1, cylSegs), lib.m.paint), mk(new CylinderGeometry(V.rod_d / 2, V.rod_d / 2, 1, cylSegs), lib.m.galv)]
    : [mk(new BoxGeometry(V.leg_section, 1, V.leg_section), lib.m.paint), mk(new BoxGeometry(V.leg_section, 1, V.leg_section), lib.m.paint), mk(new BoxGeometry(V.leg_section * 0.6, 1, V.leg_section * 0.6), lib.m.paint)];
  const base = mk(new BoxGeometry(V.base_plate, 0.06, V.base_plate), lib.m.darkMetal);

  // Fantasma de la segunda posición (cinta pivotante)
  let ghostTilt: Group | null = null;
  if (plan.pivot) {
    const pivotGroup = new Group();
    // Ángulo negativo = giro hacia −Z visto desde arriba (lado libre de la planta). Ver NOTAS.md.
    pivotGroup.rotation.y = -(cfg.parts.conveyor.pivot_alt_angle_deg.value * Math.PI) / 180;
    ghostTilt = new Group();
    tilt.traverse((o) => {
      if ((o as Mesh).isMesh) {
        const c = (o as Mesh).clone();
        c.material = lib.m.ghost;
        c.castShadow = false;
        c.receiveShadow = false;
        c.userData.sharedGeometry = true;
        ghostTilt!.add(c);
      }
    });
    pivotGroup.add(ghostTilt);
    root.add(pivotGroup);
    // base giratoria visible en el inicio
    const ring = new Mesh(new CylinderGeometry(0.45, 0.5, 0.12, cylSegs), lib.m.darkMetal);
    ring.position.set(0, -inletY + 0.06, 0);
    support.add(ring);
  }

  const rig: ConveyorRig = {
    root,
    angle: plan.angle,
    beltLength: L,
    setAngle(angle: number) {
      rig.angle = angle;
      tilt.rotation.z = angle;
      if (ghostTilt) ghostTilt.rotation.z = angle;
      const c = Math.cos(angle), s = Math.sin(angle);
      const px = sp * L * c + depth * s;
      const py = sp * L * s - depth * c;
      if (hydraulic) {
        _a.set(px - 1.1, -inletY + 0.06, 0);
        _b.set(px, py, 0);
        _d.subVectors(_b, _a);
        const split = 0.58;
        const mx = _a.x + _d.x * split, my = _a.y + _d.y * split;
        _b.set(mx, my, 0);
        place(parts[0], _a, _b);
        _a.set(mx, my, 0);
        _b.set(px, py, 0);
        place(parts[1], _a, _b);
        base.position.set(px - 1.1, -inletY + 0.03, 0);
      } else {
        for (let i = 0; i < 2; i++) {
          const z = (i === 0 ? -1 : 1) * (fw / 2 - V.leg_section / 2);
          _a.set(px, -inletY, z);
          _b.set(px, py, z);
          place(parts[i], _a, _b);
        }
        _a.set(px, -inletY + 0.25, -(fw / 2 - V.leg_section / 2));
        _b.set(px, Math.max(-inletY + 0.3, py - 0.1), fw / 2 - V.leg_section / 2);
        place(parts[2], _a, _b);
        base.position.set(px, -inletY + 0.03, 0);
        base.scale.set(1, 1, fw / V.base_plate + 0.3);
      }
      support.visible = true;
    },
  };
  rig.setAngle(plan.angle);
  return rig;
}
