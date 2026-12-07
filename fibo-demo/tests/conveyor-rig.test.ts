import { describe, expect, it } from 'vitest';
import { Box3, Mesh, MeshBasicMaterial, Vector3, type Object3D } from 'three';
import { CONFIG } from '../src/config';
import { normalize } from '../src/core/rules';
import { buildConveyor } from '../src/three/build-conveyor';
import type { MaterialLib } from '../src/three/materials';
import { computePlan, conveyorAngle, PIVOT_CLEARANCE } from '../src/three/plan';
import { TIERS } from '../src/three/quality';

// biblioteca de materiales mínima: el armado solo usa lib.m[clave]
const mat = new MeshBasicMaterial();
const lib = { m: new Proxy({}, { get: () => mat }) } as unknown as MaterialLib;
const HEIGHTS = [1.4, 2.2, 3.0, 3.6, 4.6];

describe('rig de la cinta pivotante', () => {
  it('el giro es alrededor del eje vertical por la cola: apoyos en la losa, caballetes sin inclinar y cabezal a la misma altura, para todo t', () => {
    for (const model of ['F1200', 'FS1800', 'FP2200']) for (const type of ['hydraulic_1000', 'fixed_1000']) for (const length of [6, 10, 14]) for (const height of HEIGHTS) {
      const sel = normalize(CONFIG, { model, pivoting_conveyor: true, conveyor_type: type, conveyor_length: length, discharge_height: height }).selection;
      const plan = computePlan(CONFIG, sel), c = plan.conveyor;
      if (!c.pivotFeasible) continue;
      const name = `${model} ${type} ${length} m @ ${c.outletY} m`;
      const rig = buildConveyor(CONFIG, c, lib, TIERS.low);
      const swing = rig.root.getObjectByName('conveyor:swing')!, dyn = rig.root.getObjectByName('conveyor:dyn')!;
      rig.setPivot(0);
      const head0 = rig.anchors().head, tail0 = rig.anchors().tail;
      for (let k = 0; k <= 8; k++) {
        rig.setPivot(k / 8);
        rig.root.updateMatrixWorld(true);
        // eje de giro = Y del mundo: el grupo que gira no tiene inclinación
        const up = new Vector3(0, 1, 0).transformDirection(swing.matrixWorld);
        expect(up.y, name).toBeCloseTo(1, 6);
        // todo lo que no se inclina con la banda (caballetes, patín, placas, manga) queda sobre la losa: nada bajo y = 0,
        // y el punto más bajo de los apoyos toca la losa (±1 cm)
        let minY = Infinity;
        dyn.traverse((o: Object3D) => { const m = o as Mesh; if (m.isMesh && m.visible) minY = Math.min(minY, new Box3().setFromObject(m).min.y); });
        expect(minY, `${name} t=${k / 8}`).toBeGreaterThanOrEqual(-0.01);
        expect(minY, `${name} t=${k / 8}`).toBeLessThanOrEqual(0.01);
        const a = rig.anchors();
        expect(a.head[1], name).toBeCloseTo(head0[1], 6);
        // la cola no se mueve de la vertical del pivote (está a 0,6 m del eje: gira sobre sí misma) y el cabezal
        // conserva su distancia al eje
        expect(Math.hypot(a.tail[0] - c.inlet.x, a.tail[2] - c.inlet.z), name).toBeCloseTo(Math.hypot(tail0[0] - c.inlet.x, tail0[2] - c.inlet.z), 6);
        expect(Math.hypot(a.head[0] - c.inlet.x, a.head[2] - c.inlet.z), name).toBeCloseTo(Math.hypot(head0[0] - c.inlet.x, head0[2] - c.inlet.z), 6);
      }
      // en t = 1 el cabezal queda sobre el punto 2 del plan
      const a = rig.anchors();
      expect(a.head[0], name).toBeCloseTo(c.inlet.x + c.planLength * Math.cos(c.pivotAngle), 2);
      expect(a.head[2], name).toBeCloseTo(c.inlet.z - c.planLength * Math.sin(c.pivotAngle), 2);
    }
  });

  it('pivotLift: subida a esa altura, la manga pasa sobre el vehículo de referencia con margen; si es null, no hay altura alcanzable', () => {
    const veh = CONFIG.parts.site.reference_vehicle;
    for (const model of ['F1200', 'FS1800', 'FP1200']) for (const type of ['hydraulic_1000', 'fixed_1000']) for (const length of [6, 10, 14]) for (const height of HEIGHTS) {
      const sel = normalize(CONFIG, { model, pivoting_conveyor: true, conveyor_type: type, conveyor_length: length, discharge_height: height }).selection;
      const c = computePlan(CONFIG, sel).conveyor;
      if (!c.pivotFeasible) { expect(c.pivotLift).toBeNull(); continue; }
      const name = `${model} ${type} ${length} m @ ${c.outletY} m`;
      const rig = buildConveyor(CONFIG, c, lib, TIERS.low);
      if (c.pivotLift === null) {
        // a la altura actual la manga no pasa sobre el vehículo y la cinta no puede subir lo necesario
        expect(rig.anchors().sockBottom[1], name).toBeLessThan(veh.h + PIVOT_CLEARANCE);
        continue;
      }
      expect(c.pivotLift, name).toBeGreaterThanOrEqual(c.outletY);
      rig.setAngle(conveyorAngle(c.length, c.inlet.y, c.pivotLift));
      for (let k = 0; k <= 8; k++) {
        rig.setPivot(k / 8);
        expect(rig.anchors().sockBottom[1], `${name} t=${k / 8}`).toBeGreaterThanOrEqual(veh.h + PIVOT_CLEARANCE - 0.005);
      }
    }
  });
});
