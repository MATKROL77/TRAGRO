import { describe, expect, it } from 'vitest';
import config from '../src/config/kobzarenko-config.json';
import type { KzConfig, Selection } from '../src/config/types';
import { FILM_ORDER, filmSteps, filmTimeline, spanAt } from '../src/core/film';
import { normalize } from '../src/core/rules';
import { stepText } from '../src/ui/video';
import { fitShot } from '../src/three/film';
import { PerspectiveCamera, Vector3 } from 'three';

const cfg = config as unknown as KzConfig;
const sel = (o: Partial<Selection>) => normalize(cfg, o).selection;
const full = sel({ model: 'TZP-39', suspension: 'hydraulic', steering_axle: true, tyres: '650_50_r22_5', extensions: true, rear_unit: 'reloading_auger', cover: 'platform' });

describe('guion del video', () => {
  it('sin agregados: solo el modelo de serie y el cierre', () => {
    const { base, steps } = filmSteps(cfg, sel({ model: 'TZP-22' }));
    expect(base.model).toBe('TZP-22');
    expect(steps).toEqual([]);
    expect(filmTimeline(steps).spans.map((s) => s.kind)).toEqual(['intro', 'outro']);
  });
  it('muestra cada opción elegida una vez, en el orden de armado, y termina en lo elegido', () => {
    const { base, steps } = filmSteps(cfg, full);
    expect(steps.map((s) => s.id)).toEqual([...FILM_ORDER]);
    expect(steps[0].before).toEqual(base);
    steps.slice(1).forEach((s, i) => expect(s.before).toEqual(steps[i].after));
    expect(steps[steps.length - 1].after).toEqual(full);
  });
  it('toda opción del configurador tiene su paso', () => {
    expect(cfg.options.map((o) => o.id).filter((id) => id !== 'model').sort()).toEqual([...FILM_ORDER].sort());
  });
  it('el remolque sube y baja una sola vez aunque se cambien varias cosas del tren rodante', () => {
    const { steps } = filmSteps(cfg, full);
    expect(steps.filter((s) => s.lift).map((s) => s.id)).toEqual(['suspension']);
    expect(steps.filter((s) => s.lower).map((s) => s.id)).toEqual(['tyres']);
    const one = filmSteps(cfg, sel({ model: 'TZP-27', steering_axle: true })).steps;
    expect(one[0]).toMatchObject({ lift: true, lower: true, sweep: true });
  });
  it('en todos los modelos y equipos el último paso es exactamente la configuración', () => {
    for (const m of cfg.models) for (const v of cfg.options.find((o) => o.id === 'rear_unit')!.values!) {
      const s = sel({ model: m.id, rear_unit: v.id, extensions: true }), { steps } = filmSteps(cfg, s);
      expect(steps[steps.length - 1].after).toEqual(s);
      for (const q of steps) { const x = stepText(cfg, q); expect(x.title).not.toMatch(/^options\.|\{/); expect(x.note).not.toMatch(/^options\.|\{/); }
    }
  });
  it('línea de tiempo continua', () => {
    const { spans, duration } = filmTimeline(filmSteps(cfg, full).steps);
    spans.slice(1).forEach((s, i) => expect(s.start).toBeCloseTo(spans[i].end));
    expect(spanAt(spans, duration + 1).kind).toBe('outro');
    expect(duration).toBeLessThan(60);
  });
  it('el encuadre deja todo dentro del rectángulo libre, en vertical y apaisado', () => {
    const pts: Vector3[] = [];
    for (const x of [-7, 5]) for (const y of [0, 4]) for (const z of [-1.3, 1.3]) pts.push(new Vector3(x, y, z));
    for (const [asp, rect] of [[16 / 9, { x0: 0.04, x1: 0.96, y0: 0.12, y1: 0.7 }], [9 / 16, { x0: 0.04, x1: 0.96, y0: 0.14, y1: 0.6 }]] as const) for (const az of [-150, -90, -40]) {
      const s = fitShot(pts, az, 12, rect, 36, asp), cam = new PerspectiveCamera(36, asp, 0.1, 500), a = az * Math.PI / 180, e = 12 * Math.PI / 180;
      cam.position.copy(s.target).add(new Vector3(Math.cos(e) * Math.cos(a), Math.sin(e), Math.cos(e) * Math.sin(a)).multiplyScalar(s.dist));
      cam.lookAt(s.target); cam.updateMatrixWorld();
      for (const p of pts) {
        const v = p.clone().project(cam), x = (v.x + 1) / 2, y = (1 - v.y) / 2;
        expect(x).toBeGreaterThan(rect.x0 - 0.01); expect(x).toBeLessThan(rect.x1 + 0.01);
        expect(y).toBeGreaterThan(rect.y0 - 0.01); expect(y).toBeLessThan(rect.y1 + 0.01);
      }
    }
  });
});
