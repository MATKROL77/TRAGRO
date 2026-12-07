import { describe, expect, it } from 'vitest';
import { CONFIG } from '../src/config';
import { normalize } from '../src/core/rules';
import { yardRect } from '../src/three/build-yard';
import { computePlan } from '../src/three/plan';
import { ENV, overlaps, surroundingsLayout, yardOf, type Rect } from '../src/three/surroundings-plan';

const MODELS = CONFIG.models.map((m) => m.id);
const FULL = { generator: true, big_bag_silo: true, additive_pumps: 4, recycled_water_pump: true, ph_neutraliser: true, extra_water_storage: true, inliner_config: '10x8' };

/** Todas las combinaciones que mueven los límites del predio: opcionales de sitio, canaleta, silo, largo y altura de cinta. */
function plans(model: string) {
  const out = [];
  for (const full of [false, true]) for (const chute of [false, true]) for (const silo of ['30', '57']) for (const length of [6, 10, 14]) for (const height of [1.4, 2.2, 4.6]) {
    const sel = normalize(CONFIG, { model, telescopic_chute: chute, ...(full ? FULL : {}), silo_size: silo, conveyor_length: length, discharge_height: height }).selection;
    out.push(computePlan(CONFIG, sel));
  }
  return out;
}
const inside = (a: Rect, b: Rect) => a.x0 >= b.x0 && a.x1 <= b.x1 && a.z0 >= b.z0 && a.z1 <= b.z1;

describe('entorno del predio', () => {
  it('usa el mismo rectángulo de patio que build-yard', () => {
    for (const model of MODELS) for (const p of plans(model)) expect(yardOf(p)).toEqual(yardRect(p));
  });

  for (const model of MODELS) {
    it(`${model}: nada del entorno pisa el predio, el carril empalma con las dos calles y lo alto queda fuera del alcance de la cámara`, () => {
      for (const p of plans(model)) {
        const L = surroundingsLayout(p);
        const Y = L.yard;
        const yard: Rect = { x0: Y.xMin, x1: Y.xMax, z0: Y.zMin, z1: Y.zMax };
        const tag = `${model} patio ${Object.values(Y).map((v) => v.toFixed(1)).join(' ')}`;
        // el predio entra en la manzana (entre las calles y el galpón del corralón)
        expect(inside(yard, { x0: ENV.west + 6, x1: L.roads.e.x0 - 6, z0: L.roads.s.z1 + 6, z1: L.roads.n.z0 - 6 }), tag).toBe(true);
        expect(inside(yard, { x0: ENV.envelope.xMin, x1: ENV.envelope.xMax, z0: ENV.envelope.zMin, z1: ENV.envelope.zMax }), `${tag}: fuera de la envolvente`).toBe(true);
        // ningún volumen toca el predio (planta, playón, carril y cerco quedan adentro), con 1 m de margen
        const hits = L.solids.filter((s) => overlaps(s, yard, 1)).map((s) => s.name);
        expect(hits, tag).toEqual([]);
        // las salidas del carril: del borde del predio a cada calle, centradas en el carril y tan anchas como él
        const ln = p.lane;
        expect(L.driveways).toHaveLength(2);
        const [n, s] = L.driveways;
        expect(n.z0).toBeCloseTo(Y.zMax); expect(n.z1).toBeCloseTo(L.roads.n.z0);
        expect(s.z1).toBeCloseTo(Y.zMin); expect(s.z0).toBeCloseTo(L.roads.s.z1);
        for (const d of L.driveways) {
          expect(d.x0).toBeLessThanOrEqual(ln.x - ln.width / 2 - 1.5);
          expect(d.x1).toBeGreaterThanOrEqual(ln.x + ln.width / 2 + 1.5);
          expect(d.z1 - d.z0).toBeGreaterThan(5);
          // nada (ni cordones, ni canteros, ni postes) sobre la salida
          expect(L.solids.filter((o) => overlaps(o, d)).map((o) => o.name), `${tag}: salida obstruida`).toEqual([]);
        }
        // dentro del alcance de la cámara solo hay cosas bajas, postes delgados, y los boxes y autos (que se desvanecen de cerca)
        for (const o of L.solids) {
          if (!overlaps(o, L.reach)) continue;
          if (o.kind === 'pole' || o.kind === 'bay' || o.kind === 'car') continue;
          expect(o.h, `${tag}: ${o.name} (${o.kind}) alto dentro del alcance`).toBeLessThanOrEqual(ENV.lowMax);
        }
        // boxes de áridos: del lado −X, separados del cerco
        for (const w of L.bays.walls) expect(w.x1).toBeLessThanOrEqual(Y.xMin - 8);
      }
    });
  }

  it('los volúmenes fijos no se superponen entre sí ni con las calles', () => {
    const L = surroundingsLayout(computePlan(CONFIG, normalize(CONFIG, {}).selection));
    const big = L.solids.filter((s) => s.kind === 'shed' || s.kind === 'office');
    expect(big.length).toBeGreaterThan(40);
    for (let i = 0; i < big.length; i++) for (let j = i + 1; j < big.length; j++) expect(overlaps(big[i], big[j]), `${big[i].name} × ${big[j].name}`).toBe(false);
    const roads = Object.values(L.roads);
    for (const s of L.solids) if (s.kind !== 'tree') for (const r of roads) expect(overlaps(s, r), `${s.name} sobre la calzada`).toBe(false);
    // de los árboles cuenta el tronco (la copa puede asomar sobre la calle)
    for (const t of L.trees) for (const r of roads) expect(t.x > r.x0 - 1 && t.x < r.x1 + 1 && t.z > r.z0 - 1 && t.z < r.z1 + 1, 'tronco sobre la calzada').toBe(false);
    // los árboles no atraviesan galpones
    for (const t of L.trees) for (const b of big) expect(t.x > b.x0 && t.x < b.x1 && t.z > b.z0 && t.z < b.z1, `árbol en ${b.name}`).toBe(false);
  });

  it('la distribución fija no cambia con el modelo (los galpones no saltan al configurar)', () => {
    const a = surroundingsLayout(computePlan(CONFIG, normalize(CONFIG, { model: MODELS[0] }).selection));
    const b = surroundingsLayout(computePlan(CONFIG, normalize(CONFIG, { model: MODELS[MODELS.length - 1], ...FULL }).selection));
    expect(a.sheds).toEqual(b.sheds);
    expect(a.trees).toEqual(b.trees);
    expect(a.roads).toEqual(b.roads);
  });
});
