import { it } from 'vitest';
import raw from '../src/config/kobzarenko-config.json';
import type { KzConfig, Selection } from '../src/config/types';
import { collisionBoxes, collisions, computePlan } from '../src/three/plan';
const cfg = raw as unknown as KzConfig;
const UNITS = ['tailgate', 'reloading_auger', 'manure_spreader', 'manure_spreader_discs', 'beet_clamp', 'beet_reloader'];
it('resumen', () => {
  const sum = new Map<string, Set<string>>();
  let nb = 0;
  for (const m of cfg.models) for (const unit of UNITS) for (const tyres of Object.keys(cfg.shared.tyres)) for (const extensions of [false, true]) for (const cover of ['none', 'guides', 'platform']) for (const sp of [0, 1, 2, 3]) {
    const sel: Selection = { ...cfg.defaults, model: m.id, rear_unit: unit, tyres, extensions, cover, suspension: (sp & 1) && m.id === 'TZP-39' ? 'hydraulic' : 'leaf', steering_axle: !!(sp & 2) };
    const plan = computePlan(cfg, sel);
    for (const tr of [true, false]) {
      const bx = collisionBoxes(cfg, plan, tr); nb = Math.max(nb, bx.length);
      for (const h of collisions(bx)) {
        const key = h.replace(/:\d+(?= |$)/g, '').replace(/:\d+(\.\d+)?(?= |$)/g, '');
        if (!sum.has(key)) sum.set(key, new Set());
        sum.get(key)!.add(`${m.id}`);
      }
    }
  }
  console.log('max cajas', nb);
  for (const [k, v] of sum) console.log(k, '=>', v.size, [...v].join(' '));
});
