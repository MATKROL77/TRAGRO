// "See it in action": línea de tiempo, pose de las partes móviles y material en el aire.
import { describe, expect, it } from 'vitest';
import raw from '../src/config/kobzarenko-config.json';
import type { KzConfig, Selection } from '../src/config/types';
import { buildTimeline, particleAt, pileHeightAt, pileScale, poseAt } from '../src/three/action-plan';
import { computePlan } from '../src/three/plan';

const cfg = raw as unknown as KzConfig;
const tl = buildTimeline(cfg);
const UNITS = ['tailgate', 'reloading_auger', 'manure_spreader', 'manure_spreader_discs', 'beet_clamp', 'beet_reloader'];

describe('secuencia de descarga', () => {
  it('la línea de tiempo suma las duraciones de la configuración', () => {
    const A = cfg.visual_details.action;
    expect(tl.t1).toBe(A.opening);
    expect(tl.end).toBeCloseTo(A.opening + A.stage1 + A.stage2 + A.hold + A.returning, 9);
    expect(tl.t1).toBeLessThan(tl.t2);
    expect(tl.t2).toBeLessThan(tl.t3);
    expect(tl.t3).toBeLessThan(tl.t4);
    expect(tl.t4).toBeLessThan(tl.end);
  });

  it('las etapas van en orden: abre, etapa 1, etapa 2, vuelve, fin', () => {
    const seen: string[] = [];
    for (let t = 0; t <= tl.end + 0.01; t += 0.05) {
      const ph = poseAt(tl, t).phase;
      if (seen[seen.length - 1] !== ph) seen.push(ph);
    }
    expect(seen).toEqual(['opening', 'stage1', 'stage2', 'returning', 'done']);
  });

  it('primero abre el portón; la etapa 2 empieza cuando terminó la 1; la descarga nunca retrocede', () => {
    let prev = poseAt(tl, 0);
    expect(prev).toMatchObject({ open: 0, s1: 0, s2: 0, unloaded: 0 });
    for (let t = 0.02; t < tl.t4; t += 0.02) {
      const p = poseAt(tl, t);
      for (const v of [p.open, p.s1, p.s2, p.unloaded, p.flow]) { expect(v).toBeGreaterThanOrEqual(0); expect(v).toBeLessThanOrEqual(1); }
      if (p.s1 > 0) expect(p.open).toBe(1);
      if (p.s2 > 0) expect(p.s1).toBe(1);
      expect(p.s1).toBeGreaterThanOrEqual(prev.s1 - 1e-9);
      expect(p.s2).toBeGreaterThanOrEqual(prev.s2 - 1e-9);
      expect(p.unloaded).toBeGreaterThanOrEqual(prev.unloaded - 1e-9);
      prev = p;
    }
    // mitad de la carga al terminar la etapa 1, toda al terminar la 2
    expect(poseAt(tl, tl.t2 - 1e-6).unloaded).toBeCloseTo(0.5, 3);
    expect(poseAt(tl, tl.t3).unloaded).toBeCloseTo(1, 6);
    expect(poseAt(tl, tl.t4 - 1e-6).flow).toBeCloseTo(0, 3);
  });

  it('al volver, la pared y el piso regresan antes de que cierre el portón; al final todo queda como al principio', () => {
    const mid = poseAt(tl, tl.t4 + (tl.end - tl.t4) * 0.5);
    expect(mid.open).toBe(1);
    expect(mid.s1).toBeLessThan(0.5);
    const late = poseAt(tl, tl.end - 0.3);
    expect(late.s1).toBe(0);
    expect(late.open).toBeLessThan(0.3);
    expect(poseAt(tl, tl.end)).toMatchObject({ phase: 'done', open: 0, s1: 0, s2: 0, unloaded: 1, flow: 0 });
  });

  it('la pila crece con el volumen descargado', () => {
    expect(pileScale(0)).toBe(0);
    expect(pileScale(1)).toBe(1);
    expect(pileScale(0.5) ** 3).toBeCloseTo(0.5, 9);
    const p = computePlan(cfg, { ...cfg.defaults });
    expect(pileHeightAt(p, 1, p.rear.pile.x, p.rear.pile.z)).toBeCloseTo(p.rear.pile.h, 9);
    expect(pileHeightAt(p, 1, p.rear.pile.x + p.rear.pile.rx * 1.01, p.rear.pile.z)).toBe(0);
    expect(pileHeightAt(p, 0, p.rear.pile.x, p.rear.pile.z)).toBe(0);
  });

  it('el material en el aire sale por la descarga del equipo y nunca queda bajo el piso ni delante de la caja', () => {
    for (const m of cfg.models) for (const unit of UNITS) {
      const sel: Selection = { ...cfg.defaults, model: m.id, rear_unit: unit };
      const p = computePlan(cfg, sel);
      let alive = 0;
      for (let i = 0; i < 120; i++) for (const tau of [0, 0.1, 0.35, 0.6, 0.85, 0.99]) {
        const q = particleAt(cfg, p, i, tau, 0.7);
        if (!q) continue;
        alive++;
        expect(q.y, `${m.id} ${unit}`).toBeGreaterThanOrEqual(0);
        expect(q.x, `${m.id} ${unit}`).toBeLessThanOrEqual(p.body.x0 + 0.05);
        expect(Number.isFinite(q.x + q.y + q.z)).toBe(true);
        if (p.rear.drop === 'fan') expect(Math.abs(q.z)).toBeLessThanOrEqual(p.rear.fan.halfWidth * 1.5);
      }
      expect(alive).toBeGreaterThan(100);
    }
  });
});
