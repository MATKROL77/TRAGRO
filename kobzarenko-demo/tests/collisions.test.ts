// Nada se atraviesa: cajas envolventes de las piezas en todas las combinaciones de modelo, equipo trasero,
// cubiertas, suplementos, lona, suspensión, eje direccional y tractor.
import { describe, expect, it } from 'vitest';
import raw from '../src/config/kobzarenko-config.json';
import type { KzConfig, Selection } from '../src/config/types';
import { collisionBoxes, collisions, computePlan } from '../src/three/plan';
import { accumulatorBank, augerSupport, conveyorFrame, drawbarBeam, forcedSteerAxles, hoodLamps, ladderAt, parkedShaft, spreaderDrive } from '../src/three/build-boxes';

const cfg = raw as unknown as KzConfig;
const UNITS = ['tailgate', 'reloading_auger', 'manure_spreader', 'manure_spreader_discs', 'beet_clamp', 'beet_reloader'];
const COVERS = ['none', 'guides', 'platform'];

describe('choques entre piezas', () => {
  it('ninguna combinación tiene piezas superpuestas', () => {
    let n = 0;
    const bad: string[] = [];
    for (const m of cfg.models) for (const unit of UNITS) for (const tyres of Object.keys(cfg.shared.tyres)) for (const extensions of [false, true]) for (const cover of COVERS) {
      for (const special of [false, true]) {
        const sel: Selection = { ...cfg.defaults, model: m.id, rear_unit: unit, tyres, extensions, cover, suspension: special && m.id === 'TZP-39' ? 'hydraulic' : 'leaf', steering_axle: special, shaft_set: special };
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

  it('las piezas agregadas tienen su caja en las combinaciones donde se dibujan', () => {
    const names = (sel: Partial<Selection>, tractor = true) => collisionBoxes(cfg, computePlan(cfg, { ...cfg.defaults, ...sel } as Selection), tractor).map((b) => b.name);
    const has = (list: string[], prefix: string) => list.some((n) => n.startsWith(prefix));
    for (const m of cfg.models) {
      const base = names({ model: m.id });
      expect(has(base, 'ladder'), m.id).toBe(true);
      expect(has(base, 'tractor:linkage'), m.id).toBe(true);
      expect(has(names({ model: m.id }, false), 'tractor:'), m.id).toBe(false);
      const auger = names({ model: m.id, rear_unit: 'reloading_auger' });
      for (const k of ['auger:leg:a', 'auger:leg:b', 'auger:ram', 'auger:stay']) expect(has(auger, k), `${m.id} ${k}`).toBe(true);
      // juego de cardanes: en reposo sobre la lanza solo cuando no hay tractor
      expect(has(names({ model: m.id, shaft_set: true }, false), 'shaft:parked'), m.id).toBe(true);
      expect(has(names({ model: m.id, shaft_set: true }, true), 'shaft:parked'), m.id).toBe(false);
      expect(has(names({ model: m.id }, false), 'shaft:'), m.id).toBe(false);
      const spr = names({ model: m.id, rear_unit: 'manure_spreader' });
      for (const k of ['spreader:chaincase', 'spreader:gearbox', 'spreader:shaft']) expect(has(spr, k), `${m.id} ${k}`).toBe(true);
      const discs = names({ model: m.id, rear_unit: 'manure_spreader_discs' });
      for (const k of ['spreader:shaft', 'discs:beam']) expect(has(discs, k), `${m.id} ${k}`).toBe(true);
      for (const unit of ['beet_clamp', 'beet_reloader']) {
        const cv = names({ model: m.id, rear_unit: unit });
        for (const k of ['conveyor:crossbar', 'conveyor:post:L', 'conveyor:arm:R', 'conveyor:ram:L', 'conveyor:stay:R']) expect(has(cv, k), `${m.id} ${unit} ${k}`).toBe(true);
        expect(has(cv, 'conveyor:kingpost'), `${m.id} ${unit}`).toBe(unit === 'beet_reloader');
      }
    }
    const hyd = names({ model: 'TZP-39', suspension: 'hydraulic', steering_axle: true });
    for (const k of ['hyd:bank:L', 'hyd:bank:R', 'steer:master', 'steer:accumulators', 'steer:ball', 'steer:rod', 'steer:unit', 'steer:pipes', 'steer:slave:0', 'steer:slave:1']) expect(has(hyd, k), k).toBe(true);
    expect(has(names({ model: 'TZP-39' }), 'hyd:')).toBe(false);
    expect(has(names({ model: 'TZP-22', steering_axle: true }), 'steer:')).toBe(false);
  });

  it('los acumuladores entran entre el último eje y la barra de luces con cualquier cubierta', () => {
    for (const tyres of Object.keys(cfg.shared.tyres)) {
      const p = computePlan(cfg, { ...cfg.defaults, model: 'TZP-39', suspension: 'hydraulic', tyres });
      const a = accumulatorBank(cfg, p), last = p.axles[p.axles.length - 1].x;
      expect(a.x1, tyres).toBeLessThan(last - p.tyre.r);
      expect(a.x0, tyres).toBeGreaterThan(p.body.x0 + 0.14);
    }
  });

  it('el mando de los equipos pasa por donde hay lugar', () => {
    const T = cfg.visual_details.trailer;
    for (const m of cfg.models) for (const tyres of Object.keys(cfg.shared.tyres)) {
      const tag = `${m.id} ${tyres}`;
      // sinfín: la cuna, el cilindro y el tensor toman el caño ya fuera de la tolva
      const pa = computePlan(cfg, { ...cfg.defaults, model: m.id, tyres, rear_unit: 'reloading_auger' });
      const au = augerSupport(pa);
      expect(au.kw, tag).toBeGreaterThan(0);
      expect(au.kw, tag).toBeLessThan(1);
      for (const k of [au.kRam, au.kCradle, au.kStay]) expect(k, tag).toBeGreaterThan(au.kw);
      // esparcidores: el árbol va por debajo de la barra de luces y por encima del paragolpes
      const ps = computePlan(cfg, { ...cfg.defaults, model: m.id, tyres, rear_unit: 'manure_spreader_discs' });
      const d = spreaderDrive(cfg, ps);
      expect(d.gby + 0.06, tag).toBeLessThan(ps.lightBarY - T.light_bar_h / 2);
      expect(d.gby - 0.06, tag).toBeGreaterThan(T.bumper_y + T.bumper_h / 2);
      // con discos las luces van en la capota: por encima de los discos y dentro del ancho de la caja
      const hl = hoodLamps(cfg, ps);
      expect(hl.y - 0.1, tag).toBeGreaterThan(ps.rear.outlet.y + 0.3);
      expect(hl.zCluster + 0.19, tag).toBeLessThanOrEqual(ps.body.halfOut);
      expect(hl.x, tag).toBeLessThan(ps.body.x0);
      // cintas: el bastidor pasa entre el paragolpes y la barra de luces
      const pc = computePlan(cfg, { ...cfg.defaults, model: m.id, tyres, rear_unit: 'beet_clamp' });
      const f = conveyorFrame(cfg, pc);
      expect(f.fy - 0.05, tag).toBeGreaterThan(T.bumper_y + T.bumper_h / 2);
      expect(f.fy + 0.05, tag).toBeLessThan(pc.lightBarY - T.light_bar_h / 2);
    }
  });

  it('la dirección forzada entra en la zona de ejes con cualquier cubierta', () => {
    const T = cfg.visual_details.trailer;
    for (const tyres of Object.keys(cfg.shared.tyres)) for (const suspension of ['leaf', 'hydraulic']) {
      const p = computePlan(cfg, { ...cfg.defaults, model: 'TZP-39', tyres, suspension, steering_axle: true });
      expect(p.forcedSteer, tyres).toBe(true);
      const f = forcedSteerAxles(cfg, p), tag = `${tyres} ${suspension}`;
      // 1.º y 3.º eje direccionales, girados en contrafase
      expect(f.steered.map((a) => Math.sign(a.steer)), tag).toEqual([1, -1]);
      // la unidad de centrado queda entre el primer guardabarros y la caja de herramientas, sin tocar el piso
      expect(f.ux - f.uw / 2, tag).toBeGreaterThan(p.axles[0].x + p.tyre.r + p.fender.gap + T.fender_t);
      expect(f.ux + f.uw / 2, tag).toBeLessThan(p.toolbox.xMin);
      expect(f.uy0, tag).toBeGreaterThan(0.45);
      // los caños corren por fuera del larguero y por dentro de las ruedas
      expect(-f.pipeZ, tag).toBeGreaterThan(T.rail_z + T.rail_w / 2);
      expect(-f.pipeZ + 0.03, tag).toBeLessThan(p.wheelZ - p.tyre.w / 2);
      // los cilindros esclavos caben entre los pivotes y no arrastran por el piso
      expect(f.zz, tag).toBeGreaterThan(0.45);
      expect(f.sy - 0.06, tag).toBeGreaterThan(0.4);
    }
    // en los demás modelos «Steering axle» hace direccional el último eje, sin kit de dirección forzada
    for (const m of cfg.models.filter((q) => q.id !== 'TZP-39')) {
      const p = computePlan(cfg, { ...cfg.defaults, model: m.id, steering_axle: true });
      expect(p.forcedSteer, m.id).toBe(false);
      expect(p.axles.map((a) => a.steer !== 0), m.id).toEqual(p.axles.map((_, i) => i === p.axles.length - 1));
    }
  });

  it('sin tractor el cardán descansa sobre la lanza, antes del ojo de enganche', () => {
    for (const m of cfg.models) {
      const p = computePlan(cfg, { ...cfg.defaults, model: m.id, shaft_set: true });
      const s = parkedShaft(cfg, p), db = drawbarBeam(cfg, p);
      expect(s.e[0], m.id).toBeLessThan(p.drawbar.eyeX - 0.1);
      expect(s.e[0] - s.a[0], m.id).toBeGreaterThan(0.6);
      // la horquilla apoya en la chapa de cierre de la punta de la lanza y el cardán queda por encima
      expect(Math.abs(s.cx - (db.tipX - 0.3)), m.id).toBeLessThan(0.31);
      expect(s.cy - 0.12, m.id).toBeGreaterThan(s.baseY);
    }
  });

  it('con plataforma la escalera llega al piso de rejilla por delante y libra el pie de apoyo', () => {
    for (const m of cfg.models) {
      const p = computePlan(cfg, { ...cfg.defaults, model: m.id, cover: 'platform' });
      const l = ladderAt(cfg, p), T = cfg.visual_details.trailer;
      expect(l.x).toBeGreaterThan(p.body.x1 + T.platform_depth);
      expect(l.y1).toBeGreaterThan(l.deckY + 0.9);
      expect(Math.abs(l.z) + l.w / 2).toBeLessThanOrEqual(p.body.halfIn + 1e-9);
      const stand = collisionBoxes(cfg, p, true).find((b) => b.name === 'stand')!;
      expect(l.z + l.w / 2).toBeLessThanOrEqual(stand.zMin + 0.02);
    }
  });
});
