import { describe, expect, it } from 'vitest';
import { CONFIG } from '../src/config';
import { normalize } from '../src/core/rules';
import { cementInlet, fillPipe, frameColumns, lateralOffset, mixerDrive, screwAxis, screwSupport, segDist, siloFrame, siloLadder, washHose } from '../src/three/pipes';
import { computePlan } from '../src/three/plan';

const MODELS = CONFIG.models.map((m) => m.id);
const CLEAR = 0.02;
const cases: [string, ReturnType<typeof computePlan>][] = [];
for (const model of MODELS) for (const silo of ['30', '57']) for (const extras of [false, true]) {
  const sel = normalize(CONFIG, { model, silo_size: silo, inliner_config: '10x8', ...(extras ? { big_bag_silo: true, generator: true, additive_pumps: 4, extra_water_storage: true, vibrators: 8 } : {}) }).selection;
  cases.push([`${model} silo ${silo}${extras ? ' + opcionales' : ''}`, computePlan(CONFIG, sel)]);
}

describe('cañerías: no atraviesan estructura', () => {
  it('el tornillo de cemento pasa libre entre patas y riostras del silo (≥ radios + 2 cm)', () => {
    for (const [name, plan] of cases) {
      const sc = screwAxis(CONFIG, plan), fr = siloFrame(CONFIG, plan);
      for (const m of [...fr.legs, ...fr.braces]) expect(segDist(sc.seg.a, sc.seg.b, m.a, m.b), name).toBeGreaterThanOrEqual(sc.seg.r + m.r + CLEAR);
      // el vano abierto conserva el travesaño superior; los demás, la cruz completa
      expect(fr.braces.length, name).toBe(fr.legs.length * 3 - 2);
    }
  });

  it('la boca del tornillo queda bajo la válvula del cono, sin hueco', () => {
    for (const [name, plan] of cases) {
      const sc = screwAxis(CONFIG, plan);
      const top = sc.at(0)[1] + sc.radius;
      expect(sc.at(0)[0], name).toBeCloseTo(plan.silo.x);
      expect(sc.at(0)[2], name).toBeCloseTo(plan.silo.z);
      expect(top, name).toBeLessThan(plan.silo.variant.cone_tip_y);
      expect(plan.silo.variant.cone_tip_y - top, name).toBeLessThan(0.3);
    }
  });

  it('uniones del tornillo: el motorreductor no pisa el motor del mezclador y el poste de apoyo cae en la losa, fuera de planta y cinta', () => {
    for (const [name, plan] of cases) {
      const sc = screwAxis(CONFIG, plan), md = mixerDrive(CONFIG, plan), sp = screwSupport(CONFIG, plan), fr = siloFrame(CONFIG, plan);
      expect(segDist(sc.seg.a, sc.seg.b, md.a, md.b), name).toBeGreaterThanOrEqual(sc.radius + md.r + CLEAR);
      // la bajada cae dentro de la tapa del mezclador
      const drop = sc.at(1);
      expect(Math.hypot(drop[0], drop[2]) + sc.radius * 1.75, name).toBeLessThan(plan.model.geometry_3d.mixer_drum_diameter / 2);
      // poste: bajo el tubo, fuera del ancho de la planta, lejos de la cinta y de patas y riostras del silo
      expect(sp.base[1], name).toBe(0);
      expect(sp.base[0], name).toBeGreaterThan(plan.mixerSection.w / 2 + 0.2);
      expect(Math.abs(sp.base[2] - plan.conveyor.inlet.z), name).toBeGreaterThan(plan.conveyor.frameWidth / 2 + 0.1);
      for (const m of [...fr.legs, ...fr.braces]) expect(segDist(sp.seg.a, sp.seg.b, m.a, m.b), name).toBeGreaterThanOrEqual(sp.seg.r + m.r + CLEAR);
    }
  });

  it('el tornillo está centrado por construcción: eje bajo la boca del silo, sobre la entrada del mezclador y sobre el poste (≤ 1 cm)', () => {
    for (const [name, plan] of cases) {
      const [ix, iz] = cementInlet(CONFIG, plan), sp = screwSupport(CONFIG, plan), sc = screwAxis(CONFIG, plan);
      expect(lateralOffset(CONFIG, plan, plan.silo.x, plan.silo.z), name).toBeLessThanOrEqual(0.01);
      expect(lateralOffset(CONFIG, plan, ix, iz), name).toBeLessThanOrEqual(0.01);
      expect(lateralOffset(CONFIG, plan, sp.base[0], sp.base[2]), name).toBeLessThanOrEqual(0.01);
      // la descarga del tubo (t = 1) cae en la entrada de cemento, y el poste toca el tubo por abajo
      expect(Math.hypot(sc.at(1)[0] - ix, sc.at(1)[2] - iz), name).toBeLessThanOrEqual(0.01);
      expect(sp.top[0], name).toBeCloseTo(sp.base[0]);
      expect(sp.top[2], name).toBeCloseTo(sp.base[2]);
      // la cola del tubo es corta: no más de ≈1 diámetro más allá de la boca de carga
      expect(Math.hypot(sc.seg.a[0] - plan.silo.x, sc.seg.a[2] - plan.silo.z), name).toBeLessThanOrEqual(0.15 + sc.radius * 2 + 0.02);
    }
  });

  it('la carga neumática del silo no toca riostras, otras patas ni la escalera, y termina en un acople a 1,0–1,2 m', () => {
    for (const [name, plan] of cases) {
      const fp = fillPipe(CONFIG, plan), fr = siloFrame(CONFIG, plan), ld = siloLadder(CONFIG, plan);
      expect(fp.coupling[1], name).toBeGreaterThanOrEqual(1.0);
      expect(fp.coupling[1], name).toBeLessThanOrEqual(1.2);
      // el acople apunta hacia afuera del silo
      expect(Math.hypot(fp.coupling[0] - plan.silo.x, fp.coupling[2] - plan.silo.z), name).toBeGreaterThan(plan.silo.variant.diameter / 2);
      const own = fr.legs[fp.legIndex];
      for (const sg of fp.segs) {
        for (const b of fr.braces) expect(segDist(sg.a, sg.b, b.a, b.b), name).toBeGreaterThanOrEqual(sg.r + b.r + CLEAR);
        for (const l of fr.legs) if (l !== own) expect(segDist(sg.a, sg.b, l.a, l.b), name).toBeGreaterThanOrEqual(sg.r + l.r + CLEAR);
        // los dos tramos de la escalera con su jaula: el inferior va de la losa al descanso; el superior, del descanso al techo
        const v = plan.silo.variant, top = v.roof_y + 1.1, rest = Math.round(v.roof_y * 5) / 10;
        for (const [a, y0, y1] of [[ld.a1, 0, rest + 1.1], [ld.a2, rest, top]] as [number, number, number][]) {
          const cx = plan.silo.x + Math.cos(a) * (ld.lr + ld.cageOut), cz = plan.silo.z + Math.sin(a) * (ld.lr + ld.cageOut);
          expect(segDist(sg.a, sg.b, [cx, y0, cz], [cx, y1, cz]), name).toBeGreaterThanOrEqual(sg.r + ld.cageR + CLEAR);
        }
      }
      // corre pegada a su pata (abrazaderas), sin meterse en ella
      const down = fp.segs[fp.segs.length - 2];
      const d = segDist(down.a, down.b, own.a, own.b);
      expect(d, name).toBeGreaterThanOrEqual(down.r + own.r + 0.01);
      expect(d, name).toBeLessThan(0.4);
    }
  });

  it('la manguera de lavado no atraviesa columnas, cruz ni postes, y va apoyada en la losa', () => {
    for (const [name, plan] of cases) {
      const wh = washHose(CONFIG, plan), cols = frameColumns(CONFIG, plan);
      for (const sg of wh.segs) for (const c of cols) expect(segDist(sg.a, sg.b, c.a, c.b), name).toBeGreaterThanOrEqual(sg.r + c.r + CLEAR);
      const floor = wh.pts.filter((p) => Math.abs(p[1] - wh.radius) < 1e-9);
      expect(floor.length, name).toBeGreaterThanOrEqual(4);
      for (const p of wh.pts) expect(p[1], name).toBeGreaterThanOrEqual(wh.radius - 1e-9);
      // termina dentro del tanque, bajo el borde
      const end = wh.pts[wh.pts.length - 1], t = plan.tank;
      expect(Math.abs(end[0] - t.x), name).toBeLessThanOrEqual(t.sizeX / 2);
      expect(Math.abs(end[2] - t.z), name).toBeLessThanOrEqual(t.sizeZ / 2);
      expect(end[1], name).toBeLessThan(CONFIG.parts.recycling_tank.height.value);
    }
  });
});
