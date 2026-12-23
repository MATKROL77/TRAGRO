// "See it in action": línea de tiempo, pose de las partes móviles y material en el aire.
import { describe, expect, it } from 'vitest';
import raw from '../src/config/kobzarenko-config.json';
import type { KzConfig, Selection } from '../src/config/types';
import { buildTimeline, particleAt, pileCentreX, pileHeightAt, pileScale, poseAt, receiverFill, receiverX, shotAt } from '../src/three/action-plan';
import { collisionBoxes, collisions, computePlan } from '../src/three/plan';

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

  it('con el portón la pila nace al ras de la cola y crece hacia atrás, sin meterse debajo del voladizo', () => {
    for (const m of cfg.models) {
      const p = computePlan(cfg, { ...cfg.defaults, model: m.id, rear_unit: 'tailgate' });
      const s = p.rear.pile;
      for (const k of [0.2, 0.5, 0.8, 1]) {
        // el borde delantero queda fijo en la cola del remolque
        expect(pileCentreX(p, k) + s.rx * k, m.id).toBeCloseTo(s.x + s.rx, 9);
        expect(pileCentreX(p, k) + s.rx * k, m.id).toBeLessThanOrEqual(p.rear.rearX + 1e-9);
        expect(pileHeightAt(p, k, p.rear.rearX + 0.05, 0), m.id).toBe(0);
      }
    }
  });

  it('con sinfín y cargador de remolacha la carga cae en un vehículo receptor que no choca con nada; con los demás no hay vehículo', () => {
    for (const m of cfg.models) for (const unit of UNITS) {
      const sel: Selection = { ...cfg.defaults, model: m.id, rear_unit: unit };
      const p = computePlan(cfg, sel);
      const needs = unit === 'reloading_auger' || unit === 'beet_reloader';
      expect(!!p.receiver, `${m.id} ${unit}`).toBe(needs);
      if (!p.receiver) continue;
      const r = p.receiver, o = p.rear.outlet;
      // la boca queda sobre el interior de la caja y por encima del borde
      expect(Math.abs(o.x - r.x), `${m.id} ${unit}`).toBeLessThan(r.inner.hx);
      expect(Math.abs(o.z - r.z), `${m.id} ${unit}`).toBeLessThan(r.inner.hz);
      expect(o.y, `${m.id} ${unit}`).toBeGreaterThan(r.inner.topY);
      // sin pila en el piso; la caja se llena sin rebalsar
      expect(pileHeightAt(p, 1, p.rear.pile.x, p.rear.pile.z)).toBe(0);
      expect(receiverFill(p, 0)).toBeCloseTo(r.inner.floorY, 9);
      expect(receiverFill(p, 1)).toBeCloseTo(r.fillY, 9);
      expect(r.fillY).toBeLessThan(r.inner.topY);
      // entra desde atrás y queda estacionado antes de que empiece a caer la carga
      expect(receiverX(tl, p, 0)).toBeCloseTo(r.fromX, 9);
      expect(receiverX(tl, p, tl.t1)).toBeCloseTo(r.x, 9);
      expect(receiverX(tl, p, tl.end)).toBeCloseTo(r.x, 9);
      // ninguna caja del receptor se superpone con el remolque, el equipo ni el tractor
      const mine = collisions(collisionBoxes(cfg, p, true)).filter((c) => /receiver/.test(c));
      expect(mine, `${m.id} ${unit}`).toEqual([]);
      // el material termina dentro de la caja
      for (let i = 0; i < 60; i++) {
        const q = particleAt(cfg, p, i, 0.999, 0.7);
        if (!q) continue;
        expect(Math.abs(q.x - r.x), `${m.id} ${unit}`).toBeLessThanOrEqual(r.inner.hx + 0.05);
        expect(Math.abs(q.z - r.z), `${m.id} ${unit}`).toBeLessThanOrEqual(r.inner.hz + 0.05);
        expect(q.y, `${m.id} ${unit}`).toBeGreaterThanOrEqual(r.inner.floorY - 0.01);
      }
    }
  });

  it('con los esparcidores los terrones salen de los rotores, detrás del equipo', () => {
    for (const unit of ['manure_spreader', 'manure_spreader_discs']) {
      const p = computePlan(cfg, { ...cfg.defaults, model: 'TZP-39', rear_unit: unit });
      for (let i = 0; i < 80; i++) {
        const q = particleAt(cfg, p, i, 0, 0.7);
        if (!q) continue;
        expect(Math.abs(q.x - p.rear.outlet.x), unit).toBeLessThan(0.6);
        expect(Math.abs(q.z), unit).toBeLessThan(p.body.halfOut + 0.3);
      }
    }
  });

  it('los planos de cámara van en orden: apertura, empuje, descarga y vuelta a la vista de partida', () => {
    const fly = cfg.visual_details.action.camera_fly;
    expect(shotAt(tl, 0, fly)).toMatchObject({ from: 'home', to: 'open' });
    expect(shotAt(tl, tl.t1 - 0.05, fly)).toMatchObject({ from: 'open', to: 'open', mix: 0 });
    expect(shotAt(tl, (tl.t1 + tl.t2) / 2, fly)).toMatchObject({ from: 'push', to: 'push' });
    expect(shotAt(tl, tl.t3 - 0.05, fly)).toMatchObject({ from: 'drop', to: 'drop' });
    expect(shotAt(tl, tl.t4 + 0.01, fly)).toMatchObject({ from: 'drop', to: 'home' });
    // la vuelta termina antes del final: el último tramo ya es la vista de partida
    expect(shotAt(tl, tl.end - 0.2, fly)).toMatchObject({ from: 'home', to: 'home', mix: 0 });
    expect(fly * 1.6).toBeLessThan(tl.end - tl.t4);
    // la mezcla entre planos nunca retrocede dentro de un viaje
    let prev = -1, key = '';
    for (let t = 0; t <= tl.end; t += 0.05) {
      const s = shotAt(tl, t, fly), k = `${s.from}>${s.to}`;
      expect(s.mix).toBeGreaterThanOrEqual(0);
      expect(s.mix).toBeLessThanOrEqual(1);
      if (k === key && s.from !== s.to) expect(s.mix).toBeGreaterThanOrEqual(prev);
      prev = s.mix; key = k;
    }
    // duración total pedida: entre 15 y 25 s
    expect(tl.end).toBeGreaterThanOrEqual(15);
    expect(tl.end).toBeLessThanOrEqual(25);
  });
});
