// Autoverificación del oráculo contra pricing.checks del JSON + enumeración completa.
import { selfCheck, price, MODELS, CFG, valueAllowed, optionApplies, Tally } from './r2-lib.mjs';
const t = new Tally('00-oraculo');
for (const c of selfCheck()) t.ok(c.ok, `check JSON: ${c.name}`, c);
// Enumeración completa de combinaciones válidas (para conocer el universo)
let combos = 0, min = Infinity, max = 0;
const opt = (id) => CFG.options.find((o) => o.id === id);
for (const model of MODELS) {
  for (const ru of opt('rear_unit').values.map((v) => v.id).filter((v) => valueAllowed('rear_unit', v, model)))
    for (const ss of [false, true])
      for (const ex of [false, true])
        for (const cv of opt('cover').values.map((v) => v.id))
          for (const ty of opt('tyres').values.map((v) => v.id).filter((v) => valueAllowed('tyres', v, model)))
            for (const su of optionApplies('suspension', model) ? ['leaf', 'hydraulic'] : ['leaf'])
              for (const st of optionApplies('steering_axle', model) ? [false, true] : [false]) {
                const p = price({ model, rear_unit: ru, shaft_set: ss, extensions: ex, cover: cv, tyres: ty, suspension: su, steering_axle: st });
                combos++; min = Math.min(min, p.total); max = Math.max(max, p.total);
              }
}
t.note('combinaciones válidas (contando shaft_set forzado como duplicado)', { combos, min, max });
t.save();
