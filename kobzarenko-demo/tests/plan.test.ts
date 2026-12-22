// Plan geométrico del semirremolque: medidas publicadas, ejes, cubiertas, suplementos y equipos traseros.
import { describe, expect, it } from 'vitest';
import raw from '../src/config/kobzarenko-config.json';
import type { KzConfig, Selection } from '../src/config/types';
import { pileHeightAt } from '../src/three/action-plan';
import { computePlan, pileVolume, solvePile, tractorScale } from '../src/three/plan';

const cfg = raw as unknown as KzConfig;
const sel = (o: Selection = {}): Selection => ({ ...cfg.defaults, ...o });
const UNITS = ['tailgate', 'reloading_auger', 'manure_spreader', 'manure_spreader_discs', 'beet_clamp', 'beet_reloader'];
const TOL = 0.02;

describe('plan del remolque', () => {
  for (const m of cfg.models) {
    it(`${m.id}: largo, ancho y alto de la configuración base = publicados (±2 %)`, () => {
      const p = computePlan(cfg, sel({ model: m.id }));
      expect(Math.abs(p.dims.length - m.length_m) / m.length_m).toBeLessThan(TOL);
      expect(Math.abs(p.dims.width - m.width_m) / m.width_m).toBeLessThan(TOL);
      expect(Math.abs(p.dims.height - m.height_m) / m.height_m).toBeLessThan(TOL);
      expect(p.dims.bodyLength).toBeCloseTo(m.body.length_m, 6);
      // la caja mide lo publicado por dentro
      expect(p.body.x1 - p.body.x0).toBeCloseTo(m.body.length_m, 6);
      expect(2 * p.body.halfIn).toBeCloseTo(m.body.width_m, 6);
      expect(p.body.rimY - p.body.floorY).toBeCloseTo(m.body.height_m, 6);
      // el ojal queda adelante de la caja y el portón no sobresale más que el voladizo declarado
      expect(p.drawbar.eyeX).toBeGreaterThan(p.body.x1 + 0.8);
      expect(p.drawbar.eyeX - p.rearMost).toBeCloseTo(m.length_m, 2);
    });

    it(`${m.id}: ejes con la separación publicada, bajo la caja y sin pisarse`, () => {
      const p = computePlan(cfg, sel({ model: m.id }));
      expect(p.axles).toHaveLength(m.axles);
      for (let i = 1; i < p.axles.length; i++) expect(Math.abs(p.axles[i].x - p.axles[i - 1].x)).toBeCloseTo(m.axle_spacing_m.value, 6);
      for (const a of p.axles) {
        expect(a.x - p.tyre.r).toBeGreaterThan(p.body.x0);
        expect(a.x + p.tyre.r).toBeLessThan(p.body.x1);
      }
      expect(m.axle_spacing_m.value).toBeGreaterThan(2 * p.tyre.r);
      // la cubierta entra debajo de la caja
      expect(2 * p.tyre.r).toBeLessThan(p.body.floorY);
    });
  }

  it('los suplementos suman 0,38 m de alto y el volumen publicado', () => {
    for (const m of cfg.models) {
      const a = computePlan(cfg, sel({ model: m.id })), b = computePlan(cfg, sel({ model: m.id, extensions: true }));
      expect(b.dims.height - a.dims.height).toBeCloseTo(cfg.shared.extensions_height_m.value, 6);
      expect(b.body.topY - a.body.topY).toBeCloseTo(cfg.shared.extensions_height_m.value, 6);
      expect(a.volume).toBe(m.volume_m3);
      expect(b.volume).toBe(m.volume_ext_m3);
    }
  });

  it('cada cubierta usa su diámetro y su ancho; las más grandes levantan el remolque', () => {
    for (const [id, t] of Object.entries(cfg.shared.tyres)) {
      for (const m of cfg.models) {
        const p = computePlan(cfg, sel({ model: m.id, tyres: id }));
        expect(p.tyre.r).toBeCloseTo(t.diameter_m / 2, 6);
        expect(p.tyre.w).toBeCloseTo(t.width_m, 6);
        expect(p.tyre.rim).toBeLessThan(p.tyre.r);
        const std = cfg.shared.tyres[String(cfg.defaults.tyres)];
        expect(p.lift).toBeCloseTo(t.diameter_m - std.diameter_m, 6);
        expect(p.dims.height).toBeCloseTo(m.height_m + p.lift, 6);
        expect(2 * p.tyre.r).toBeLessThan(p.body.floorY - 0.02);
        expect(m.axle_spacing_m.value).toBeGreaterThan(2 * p.tyre.r + 0.05);
      }
    }
  });

  it('ejes direccionales: de serie en TZP-39 (primero y último); con la opción, el último', () => {
    const p39 = computePlan(cfg, sel({ model: 'TZP-39' }));
    expect(p39.axles.map((a) => a.steer !== 0)).toEqual([true, false, true]);
    // giran en sentidos opuestos (el remolque sigue la huella del tractor)
    expect(Math.sign(p39.axles[0].steer)).toBe(-Math.sign(p39.axles[2].steer));
    const p35 = computePlan(cfg, sel({ model: 'TZP-35-3' }));
    expect(p35.axles.some((a) => a.steer !== 0)).toBe(false);
    const p35s = computePlan(cfg, sel({ model: 'TZP-35-3', steering_axle: true }));
    expect(p35s.axles.map((a) => a.steer !== 0)).toEqual([false, false, true]);
    expect(computePlan(cfg, sel({ model: 'TZP-39', suspension: 'hydraulic' })).hydraulic).toBe(true);
    expect(p39.hydraulic).toBe(false);
  });

  it('equipos traseros con las medidas publicadas', () => {
    const S = cfg.shared;
    for (const m of cfg.models) {
      const auger = computePlan(cfg, sel({ model: m.id, rear_unit: 'reloading_auger' })).rear;
      const [base, tip] = auger.path;
      expect(Math.hypot(tip.x - base.x, tip.y - base.y, tip.z - base.z)).toBeLessThanOrEqual(S.auger.length + 1e-6);
      // descarga al costado: la boca queda a más de 1 m del flanco, y el cordón de grano no toca las ruedas
      const pa = computePlan(cfg, sel({ model: m.id, rear_unit: 'reloading_auger' }));
      expect(Math.abs(auger.outlet.z) - pa.dims.width / 2).toBeGreaterThan(1);
      expect(Math.abs(auger.pile.z) - auger.pile.rz).toBeGreaterThan(pa.dims.width / 2);
      expect(Math.sign(auger.pile.z)).toBe(Math.sign(auger.outlet.z));
      expect(pileVolume(auger.pile)).toBeCloseTo(pa.volume, 3);
      expect(auger.outlet.y).toBeLessThanOrEqual(S.auger.unloading_height + 1e-6);
      expect(auger.outlet.y).toBeGreaterThan(S.auger.unloading_height - 1.2);
      const clamp = computePlan(cfg, sel({ model: m.id, rear_unit: 'beet_clamp' })).rear;
      expect(clamp.path).toHaveLength(2);
      expect(clamp.outlet.y).toBeGreaterThanOrEqual(S.beet_conveyor.clamp_height);
      expect(clamp.pile.h).toBeLessThanOrEqual(S.beet_conveyor.clamp_height + 1e-6);
      const rel = computePlan(cfg, sel({ model: m.id, rear_unit: 'beet_reloader' })).rear;
      expect(rel.path).toHaveLength(3);
      expect(rel.outlet.y).toBeLessThanOrEqual(S.beet_conveyor.reloader_height + 0.5);
      expect(Math.hypot(rel.path[2].x - rel.path[1].x, rel.path[2].y - rel.path[1].y)).toBeCloseTo(S.beet_conveyor.reloader_nose, 1);
      const sp = computePlan(cfg, sel({ model: m.id, rear_unit: 'manure_spreader' })).rear;
      const spd = computePlan(cfg, sel({ model: m.id, rear_unit: 'manure_spreader_discs' })).rear;
      expect(sp.drop).toBe('fan');
      expect(2 * sp.fan.halfWidth).toBeCloseTo(S.spreading_width_m.standard, 6);
      expect(2 * spd.fan.halfWidth).toBeCloseTo(S.spreading_width_m.max, 6);
    }
    for (const u of UNITS) expect(computePlan(cfg, sel({ rear_unit: u })).unit).toBe(u);
  });

  it('la pila de la descarga tiene el volumen de la caja y no supera el alto máximo', () => {
    const A = cfg.visual_details.action, T = cfg.visual_details.trailer;
    for (const m of cfg.models) for (const ext of [false, true]) {
      const p = computePlan(cfg, sel({ model: m.id, extensions: ext }));
      expect(pileVolume(p.rear.pile)).toBeCloseTo(p.volume, 3);
      expect(p.rear.pile.h).toBeLessThanOrEqual(A.pile_max_h + 1e-9);
      // queda detrás del remolque: el borde apenas entra bajo el voladizo y no llega al paragolpes
      expect(p.rear.pile.x).toBeLessThan(p.rear.rearX);
      expect(pileHeightAt(p, 1, p.body.x0, 0)).toBeLessThan(T.bumper_y - T.bumper_h / 2);
    }
    const s = solvePile(10, 0.6, 1.2, 9);
    expect(s.h / s.rz).toBeCloseTo(0.6, 6);
    expect(pileVolume(s)).toBeCloseTo(10, 6);
  });

  it('el tractor queda enganchado al ojal, adelante del remolque', () => {
    const TR = cfg.visual_details.tractor;
    for (const m of cfg.models) {
      const p = computePlan(cfg, sel({ model: m.id }));
      const k = p.tractor.scale;
      expect(p.tractor.x - TR.hitch_back * k).toBeCloseTo(p.drawbar.eyeX, 6);
      // la rueda trasera del tractor no toca el frente de la caja, ni los cilindros ni la plataforma con su escalera
      expect(p.tractor.x - (TR.rear_tyre_d / 2) * k).toBeGreaterThan(p.body.x1 + cfg.visual_details.trailer.platform_depth + 0.4);
      expect(p.fullBox.xMax).toBeGreaterThan(p.trailerBox.xMax);
    }
  });

  it('el porte del tractor sigue la potencia recomendada de cada modelo', () => {
    const scale = (id: string) => computePlan(cfg, sel({ model: id })).tractor.scale;
    expect(scale('TZP-22')).toBeLessThan(scale('TZP-27'));
    expect(scale('TZP-27')).toBe(scale('TZP-35-3'));
    expect(scale('TZP-35')).toBeLessThan(scale('TZP-39'));
    expect(scale('TZP-39')).toBe(1);
    expect(scale('TZP-46')).toBeGreaterThan(1);
    for (const m of cfg.models) {
      const p = computePlan(cfg, sel({ model: m.id }));
      expect(p.tractor.height).toBeCloseTo(cfg.visual_details.tractor.roof_y * p.tractor.scale, 6);
      expect(tractorScale(m)).toBe(p.tractor.scale);
    }
    // la escena reutiliza el tractor por su posición: dos portes distintos no pueden caer en la misma
    const seen = new Map<string, number>();
    for (const m of cfg.models) for (const tyres of Object.keys(cfg.shared.tyres)) {
      const p = computePlan(cfg, sel({ model: m.id, tyres })), key = p.tractor.x.toFixed(2);
      if (seen.has(key)) expect(seen.get(key), `${m.id} ${key}`).toBe(p.tractor.scale);
      seen.set(key, p.tractor.scale);
    }
  });

  it('dirección forzada: solo con la opción en un modelo que ya trae ejes direccionales', () => {
    expect(computePlan(cfg, sel({ model: 'TZP-39' })).forcedSteer).toBe(false);
    const on = computePlan(cfg, sel({ model: 'TZP-39', steering_axle: true }));
    expect(on.forcedSteer).toBe(true);
    expect(on.axles.map((a) => a.steer !== 0)).toEqual([true, false, true]);
    // el ángulo cambia apenas para que la escena redibuje el remolque al marcar la opción
    expect(on.axles[0].steer).not.toBe(computePlan(cfg, sel({ model: 'TZP-39' })).axles[0].steer);
    expect(computePlan(cfg, sel({ model: 'TZP-35-3', steering_axle: true })).forcedSteer).toBe(false);
  });
});
