// Entorno del campo: plano determinista, nada alto cerca del equipo, y medios dentro del presupuesto.
import { describe, expect, it } from 'vitest';
import raw from '../src/config/kobzarenko-config.json';
import type { KzConfig } from '../src/config/types';
import { cameraMaxZAt, fencePull, fieldLayout, horizonLayout } from '../src/three/field-plan';
import { collisionBoxes, computePlan } from '../src/three/plan';
import { statSync } from 'node:fs';
import tiers from '../src/three/media-tiers.json';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';

const cfg = raw as unknown as KzConfig;
const F = cfg.visual_details.field;

describe('entorno', () => {
  it('el horizonte es determinista', () => {
    expect(horizonLayout(cfg)).toEqual(horizonLayout(cfg));
  });

  it('los árboles quedan entre la distancia mínima y el borde del campo', () => {
    const trees = horizonLayout(cfg);
    expect(trees.length).toBeGreaterThan(F.tree_count * 0.5);
    expect(trees.length).toBeLessThanOrEqual(F.tree_count);
    for (const t of trees) {
      const d = Math.hypot(t.x, t.z);
      expect(d).toBeGreaterThanOrEqual(F.tree_min);
      expect(d).toBeLessThan(F.radius);
      expect(t.h).toBeGreaterThan(2);
      expect(t.h).toBeLessThan(20);
    }
  });

  it('los medios de cada tier existen en public/ y no quedan referencias a medios borrados', () => {
    for (const tier of ['low', 'medium', 'high'] as const) {
      expect(tiers[tier].length).toBeGreaterThan(0);
      for (const f of tiers[tier]) {
        expect(existsSync(resolve(__dirname, '../public', `.${f}`)), f).toBe(true);
        expect(f).not.toMatch(/\.(glb|ktx2|wasm)$/);
      }
    }
  });

  it('el plano del campo es determinista y nada con altura queda cerca del equipo', () => {
    const L = fieldLayout(cfg);
    expect(fieldLayout(cfg)).toEqual(L);
    expect(L.bales.length).toBeGreaterThan(8);
    for (const b of L.bales) expect(Math.hypot(b.x, b.z)).toBeGreaterThanOrEqual(F.keep_out);
    for (const t of L.trees) expect(Math.hypot(t.x, t.z)).toBeGreaterThanOrEqual(F.keep_out);
    for (const s of L.silos) expect(Math.hypot(s.x, s.z) - s.r).toBeGreaterThan(F.keep_out);
    expect(Math.hypot(L.shed.x, L.shed.z) - L.shed.len / 2).toBeGreaterThan(F.keep_out);
    // galpón, silos y árboles cercanos quedan del otro lado del alambrado, que la cámara no cruza
    expect(L.shed.z - L.shed.depth).toBeGreaterThan(L.fenceZ);
    expect(L.cameraMaxZ).toBeLessThan(L.fenceZ);
    expect(L.fenceZ).toBeGreaterThan(L.trackZ + L.trackHalf);
    // la tranquera está sobre la línea del alambrado y los postes no caen dentro de ella
    expect(L.fence.gate.x1).toBeGreaterThan(L.fence.gate.x0);
    for (const x of L.fence.posts) expect(x <= L.fence.gate.x0 + 1e-6 || x >= L.fence.gate.x1 - 1e-6).toBe(true);
  });

  it('la cámara baja no cruza el alambrado; alta puede pasarlo solo si le queda casi debajo', () => {
    const L = fieldLayout(cfg), t = { y: 1, z: -3 };
    expect(cameraMaxZAt(L, 1.6)).toBe(L.cameraMaxZ);
    for (const y of [3, 5, 8, 15, 40]) {
      const past = cameraMaxZAt(L, y) - L.fenceZ;
      // más de 45° hacia abajo (alambrado de 1,3 m): fuera de cuadro
      if (past > 0) expect(Math.atan2(y - 1.3, past)).toBeGreaterThan(Math.PI / 4);
    }
    for (const c of [{ y: 1.5, z: 60 }, { y: 4, z: 40 }, { y: 7.7, z: 60 }, { y: 30, z: 90 }, { y: 7.7, z: 27.3 }, { y: 7, z: -40 }]) {
      const k = fencePull(L, c, t), q = { y: t.y + (c.y - t.y) * k, z: t.z + (c.z - t.z) * k };
      expect(q.z).toBeLessThanOrEqual(cameraMaxZAt(L, q.y) + 1e-6);
      expect(fencePull(L, q, t)).toBeCloseTo(1, 6);
    }
    // la llegada del TZP-46 con cotas a 1280×800 no se acerca (F-601)
    expect(fencePull(L, { y: 7.7, z: 27.3 }, t)).toBe(1);
  });

  it('el camino y el alambrado quedan fuera del equipo, la pila y el vehículo receptor en todos los modelos y equipos', () => {
    const L = fieldLayout(cfg);
    const UNITS = ['tailgate', 'reloading_auger', 'manure_spreader', 'manure_spreader_discs', 'beet_clamp', 'beet_reloader'];
    for (const m of cfg.models) for (const unit of UNITS) {
      const p = computePlan(cfg, { ...cfg.defaults, model: m.id, rear_unit: unit });
      const boxes = collisionBoxes(cfg, p, true);
      const zMax = Math.max(...boxes.map((b) => b.zMax)), zMin = Math.min(...boxes.map((b) => b.zMin));
      const xMin = Math.min(...boxes.map((b) => b.xMin), p.receiver ? p.receiver.reach.xMin : 0), xMax = Math.max(...boxes.map((b) => b.xMax));
      expect(zMax, `${m.id} ${unit}`).toBeLessThan(L.trackZ - L.trackHalf);
      expect(-zMin, `${m.id} ${unit}`).toBeLessThan(F.keep_out);
      expect(Math.max(-xMin, xMax), `${m.id} ${unit}`).toBeLessThan(F.keep_out);
    }
  });

  it('los medios de cada nivel entran en el presupuesto: 2,5 MB en bajo y 8 MB en medio y alto', () => {
    const size = (tier: 'low' | 'medium' | 'high') => tiers[tier].reduce((a, f) => a + statSync(resolve(__dirname, '../public', `.${f}`)).size, 0);
    expect(size('low')).toBeLessThanOrEqual(2.5e6);
    expect(size('medium')).toBeLessThanOrEqual(8e6);
    expect(size('high')).toBeLessThanOrEqual(8e6);
  });

  it('con el avance de los esparcidores ningún rollo, árbol ni silo queda en el recorrido ni bajo la franja', () => {
    const L = fieldLayout(cfg), D = cfg.visual_details.action.spread_travel;
    for (const unit of ['manure_spreader', 'manure_spreader_discs']) for (const m of cfg.models) {
      const p = computePlan(cfg, { ...cfg.defaults, model: m.id, rear_unit: unit });
      // el suelo corre hacia atrás D metros: en coordenadas del suelo el conjunto barre de su cola a su frente + D
      const x0 = p.rear.rearX - p.rear.fan.length, x1 = p.fullBox.xMax + D, half = Math.max(p.rear.fan.halfWidth, p.fullBox.zMax) + 2;
      for (const q of [...L.bales, ...L.trees, ...L.silos]) expect(q.x < x0 - 2 || q.x > x1 + 2 || Math.abs(q.z) > half, `${m.id} ${unit} (${q.x.toFixed(1)}, ${q.z.toFixed(1)})`).toBe(true);
      expect(L.trackZ - L.trackHalf).toBeGreaterThan(p.fullBox.zMax);
    }
  });
});
