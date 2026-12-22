// Nada se atraviesa: cajas envolventes de las piezas en todas las combinaciones de modelo, equipo trasero,
// cubiertas, suplementos, lona, suspensión, eje direccional y tractor.
import { describe, expect, it } from 'vitest';
import raw from '../src/config/kobzarenko-config.json';
import type { KzConfig, Selection } from '../src/config/types';
import { collisionBoxes, collisions, computePlan } from '../src/three/plan';

const cfg = raw as unknown as KzConfig;
const UNITS = ['tailgate', 'reloading_auger', 'manure_spreader', 'manure_spreader_discs', 'beet_clamp', 'beet_reloader'];
const COVERS = ['none', 'guides', 'platform'];

describe('choques entre piezas', () => {
  it('ninguna combinación tiene piezas superpuestas', () => {
    let n = 0;
    const bad: string[] = [];
    for (const m of cfg.models) for (const unit of UNITS) for (const tyres of Object.keys(cfg.shared.tyres)) for (const extensions of [false, true]) for (const cover of COVERS) {
      for (const special of [false, true]) {
        const sel: Selection = { ...cfg.defaults, model: m.id, rear_unit: unit, tyres, extensions, cover, suspension: special && m.id === 'TZP-39' ? 'hydraulic' : 'leaf', steering_axle: special };
        const plan = computePlan(cfg, sel);
        for (const tractor of [true, false]) {
          const hit = collisions(collisionBoxes(cfg, plan, tractor));
          n++;
          if (hit.length) bad.push(`${m.id} ${unit} ${tyres} ext:${extensions} ${cover} tractor:${tractor}: ${hit.join(', ')}`);
        }
      }
    }
    expect(n).toBe(7 * 6 * 5 * 2 * 3 * 2 * 2);
    expect(bad.slice(0, 10)).toEqual([]);
  });

  it('detecta una superposición real y no marca el contacto', () => {
    const box = (name: string, x0: number, x1: number) => ({ name, xMin: x0, xMax: x1, yMin: 0, yMax: 1, zMin: 0, zMax: 1 });
    expect(collisions([box('a', 0, 1), box('b', 0.9, 2)])).toHaveLength(1);
    expect(collisions([box('a', 0, 1), box('b', 1, 2)])).toEqual([]);
  });

  it('todas las piezas apoyan sobre el piso o más arriba y las ruedas tocan el piso', () => {
    for (const m of cfg.models) {
      const plan = computePlan(cfg, { ...cfg.defaults, model: m.id });
      const boxes = collisionBoxes(cfg, plan, true);
      for (const b of boxes) expect(b.yMin, b.name).toBeGreaterThanOrEqual(-1e-9);
      const wheels = boxes.filter((b) => b.name.startsWith('wheel:'));
      expect(wheels).toHaveLength(m.axles * 2);
      for (const w of wheels) expect(w.yMin).toBeCloseTo(0, 6);
    }
  });
});
