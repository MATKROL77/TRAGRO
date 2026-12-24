// "See it in action": línea de tiempo, pose de las partes móviles y material en el aire.
import { describe, expect, it } from 'vitest';
import raw from '../src/config/kobzarenko-config.json';
import type { KzConfig, Selection } from '../src/config/types';
import { buildTimeline, clearElevation, fanHalfAt, fanReach, particleAt, pileCentreX, pileHeightAt, pileScale, poseAt, receiverFill, receiverVisibility, receiverX, shotAt, travelAt } from '../src/three/action-plan';
import { HOTSPOT_IDS, hotspotAt, hotspotLayout } from '../src/three/hotspots';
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

  it('con los esparcidores el conjunto avanza durante la descarga y queda donde llegó; con los demás equipos no se mueve', () => {
    const D = cfg.visual_details.action.spread_travel;
    expect(D).toBeGreaterThan(5);
    for (const unit of UNITS) {
      const p = computePlan(cfg, { ...cfg.defaults, model: 'TZP-39', rear_unit: unit });
      const fan = p.rear.drop === 'fan';
      expect(fan, unit).toBe(unit.startsWith('manure_spreader'));
      let prev = 0;
      for (let t = 0; t <= tl.end + 0.01; t += 0.05) {
        const d = travelAt(tl, p, t, D);
        if (!fan) { expect(d, unit).toBe(0); continue; }
        if (t <= tl.t1) expect(d, unit).toBe(0);
        expect(d, unit).toBeGreaterThanOrEqual(prev);
        // paso parejo, sin tirones: nunca más del doble de la velocidad media
        expect(d - prev, unit).toBeLessThan((D / (tl.t3 - tl.t1)) * 0.05 * 2);
        prev = d;
      }
      if (fan) {
        expect(travelAt(tl, p, tl.t3, D)).toBeCloseTo(D, 6);
        expect(travelAt(tl, p, tl.end, D)).toBeCloseTo(D, 6);
        // a mitad de la descarga va por la mitad del recorrido
        expect(travelAt(tl, p, (tl.t1 + tl.t3) / 2, D)).toBeCloseTo(D / 2, 1);
      }
    }
  });

  it('cada unidad trasera tiene su leyenda por etapa y hasta 3 datos, con cifras que están en lo publicado', () => {
    const A = cfg.ui.action as unknown as { units: Record<string, Record<string, string>>; facts: Record<string, Record<string, string>> };
    const rear = cfg.options.find((o) => o.id === 'rear_unit')!;
    for (const unit of UNITS) {
      const cap = A.units[unit], facts = Object.values(A.facts[unit]);
      for (const ph of ['opening', 'stage1', 'stage2', 'returning', 'done']) expect(cap[ph], `${unit} ${ph}`).toMatch(/\S/);
      expect(facts.length, unit).toBeGreaterThan(0);
      expect(facts.length, unit).toBeLessThanOrEqual(3);
      // solo el portón estándar habla de portón
      if (unit !== 'tailgate') expect(Object.values(cap).join(' ').toLowerCase(), unit).not.toMatch(/tailgate|rear gate/);
      // toda cifra de los datos sale del detalle publicado de esa unidad
      const published = JSON.stringify((rear.values ?? []).find((v) => v.id === unit));
      for (const f of facts) for (const n of f.replace('{volume}', '').match(/\d+(?:\.\d+)?/g) ?? []) expect(published, `${unit}: ${f}`).toContain(n);
    }
  });

  it('los puntos de interés salen del plano: los cinco, sobre la máquina, visibles desde su costado y tapados desde el otro', () => {
    for (const m of cfg.models) for (const unit of UNITS) {
      const p = computePlan(cfg, { ...cfg.defaults, model: m.id, rear_unit: unit });
      const L = hotspotLayout(p), tag = `${m.id} ${unit}`;
      expect(L.map((h) => h.id)).toEqual([...HOTSPOT_IDS]);
      for (const h of L) for (const a of [h.at, ...(h.inner ? [h.inner.at] : []), ...(h.alt ? [h.alt.at] : [])]) {
        expect(a.x, tag).toBeGreaterThan(p.rear.rearX - 0.2);
        expect(a.x, tag).toBeLessThan(p.drawbar.eyeX);
        expect(a.y, tag).toBeGreaterThan(0);
        expect(a.y, tag).toBeLessThan(p.maxHeight + 0.2);
        expect(Math.abs(a.z), tag).toBeLessThanOrEqual(p.dims.width / 2 + 0.01);
      }
      const seen = (cam: { x: number; y: number; z: number }) => Object.fromEntries(L.map((h) => [h.id, !hotspotAt(p, h, cam).hidden]));
      // tres cuartos desde adelante, de un lado y del otro: los cinco (la unidad trasera, por su canto lateral)
      expect(seen({ x: 17, y: 5.5, z: -19 }), tag).toEqual({ front_wall: true, floor: true, rear_unit: true, drawbar: true, running_gear: true });
      expect(seen({ x: 17, y: 5.5, z: 19 }), tag).toEqual({ front_wall: true, floor: true, rear_unit: true, drawbar: true, running_gear: true });
      const rear = L.find((h) => h.id === 'rear_unit')!;
      expect(hotspotAt(p, rear, { x: 17, y: 5.5, z: -19 }).at.z, tag).toBeLessThan(0);
      expect(hotspotAt(p, rear, { x: 17, y: 5.5, z: 19 }).at.z, tag).toBeGreaterThan(0);
      // de frente no se ve la cola por ningún lado
      expect(seen({ x: p.drawbar.eyeX + 20, y: 3, z: 0 }), tag).toMatchObject({ rear_unit: false });
      // desde atrás: la cola sí; la lanza queda tapada por la caja
      expect(seen({ x: p.rear.rearX - 14, y: 4.5, z: -2.5 }), tag).toMatchObject({ rear_unit: true, drawbar: false });
      expect(seen({ x: p.rear.rearX - 12, y: 5, z: -9 }), tag).toMatchObject({ rear_unit: true, floor: true, running_gear: true, drawbar: false });
      // del otro costado los puntos laterales pasan a ese lado
      const floor = L.find((h) => h.id === 'floor')!;
      expect(hotspotAt(p, floor, { x: 10, y: 4, z: 18 }).at.z, tag).toBeGreaterThan(0);
      expect(hotspotAt(p, floor, { x: 10, y: 4, z: -18 }).at.z, tag).toBeLessThan(0);
      // parado adentro de la caja se ven el piso y la pared, y nada de lo de afuera
      const b = p.body;
      expect(seen({ x: b.x0 + 0.6, y: b.floorY + 1.5, z: -0.4 }), tag).toEqual({ front_wall: true, floor: true, rear_unit: false, drawbar: false, running_gear: false });
    }
  });

  it('esparcidores: el material sale de los rodillos o de los discos y cae dentro del ancho de trabajo publicado', () => {
    const R = cfg.visual_details.rear, width: Record<string, number> = {};
    for (const unit of ['manure_spreader', 'manure_spreader_discs']) for (const m of cfg.models) {
      const p = computePlan(cfg, { ...cfg.defaults, model: m.id, rear_unit: unit }), b = p.body, r = p.rear, tag = `${m.id} ${unit}`;
      const discs = unit.endsWith('discs');
      expect(r.fan.halfWidth * 2, tag).toBe(discs ? cfg.shared.spreading_width_m.max : cfg.shared.spreading_width_m.standard);
      let far = 0;
      for (let i = 0; i < 400; i++) {
        const q0 = particleAt(cfg, p, i, 0, 1)!;
        if (discs) {
          // del borde de un disco, por debajo del piso de la caja (no a la altura de la capota)
          expect(q0.y, tag).toBeLessThan(b.floorY - 0.2);
          expect(q0.y, tag).toBeGreaterThan(r.outlet.y);
          expect(Math.hypot(q0.x - r.outlet.x, Math.abs(q0.z) - R.disc_d * 0.53), tag).toBeCloseTo(R.disc_d / 2, 5);
        } else {
          // de entre los dos rodillos, detrás de la caja y por debajo de la capota
          expect(q0.y, tag).toBeGreaterThan(b.floorY - 0.15);
          expect(q0.y, tag).toBeLessThan(b.floorY + R.beater_d * 2 + 0.35);
          expect(q0.x, tag).toBeLessThan(b.x0 - 0.4);
          expect(q0.x, tag).toBeGreaterThan(r.rearX - 0.05);
          expect(Math.abs(q0.z), tag).toBeLessThan(b.halfIn);
        }
        // cae en parábola (sube y baja) y toca el suelo dentro de la franja
        let top = q0.y, last = q0;
        for (let tau = 0.02; tau < 1; tau += 0.02) { const q = particleAt(cfg, p, i, tau, 1); if (!q) break; top = Math.max(top, q.y); last = q; }
        expect(top, tag).toBeGreaterThan(q0.y);
        expect(last.y, tag).toBeLessThan(0.6);
        const sx = r.outlet.x - last.x;
        expect(sx, tag).toBeGreaterThan(0);
        expect(sx, tag).toBeLessThan(fanReach(p) + 2.5);
        expect(Math.abs(last.z), tag).toBeLessThanOrEqual(fanHalfAt(p, sx) + 0.05);
        far = Math.max(far, Math.abs(last.z));
      }
      // llega casi hasta el borde del ancho publicado
      expect(far, tag).toBeGreaterThan(r.fan.halfWidth * 0.8);
      width[unit] = far;
      // la franja: nace del ancho de la caja y de `fanReach` hacia atrás tiene el ancho de trabajo, parejo
      expect(fanHalfAt(p, 0), tag).toBeLessThan(b.halfIn);
      for (let sx = 0, prev = 0; sx < 30; sx += 0.5) { const h = fanHalfAt(p, sx); expect(h, tag).toBeGreaterThanOrEqual(prev); prev = h; }
      for (const sx of [fanReach(p), fanReach(p) + 5, 25]) expect(fanHalfAt(p, sx), tag).toBeCloseTo(r.fan.halfWidth, 6);
    }
    expect(width.manure_spreader_discs).toBeGreaterThan(width.manure_spreader + 2);
  });

  it('con camión el acoplado no queda tapado: el plano de la descarga y la vista de llegada lo muestran al menos en un 80 %, con el camión entero', () => {
    const rad = Math.PI / 180, P = cfg.visual_details.camera.presets, S = cfg.visual_details.action.shots;
    const camAt = (p: ReturnType<typeof computePlan>, az: number, el: number) => {
      const b = p.body, c = { x: (b.x0 + b.x1) / 2, y: 1.5, z: p.receiver!.z / 2 }, D = 40;
      return { x: c.x + Math.cos(el * rad) * Math.cos(az * rad) * D, y: c.y + Math.sin(el * rad) * D, z: c.z + Math.cos(el * rad) * Math.sin(az * rad) * D };
    };
    for (const m of cfg.models) {
      // sinfín: camión al costado, del lado de la cámara. La cámara sube lo necesario
      const pa = computePlan(cfg, { ...cfg.defaults, model: m.id, rear_unit: 'reloading_auger' });
      for (const [name, c] of [['overview', P.overview], ['rear', P.rear], ['side', P.side], ['drop', S.drop_receiver_side]] as const) for (const [az, el] of [[c.az, c.el], [c.az_portrait, c.el_portrait]]) {
        const tag = `${m.id} sinfín ${name} ${az}/${el}`;
        // sin subir, desde la vista de partida el camión tapa el acoplado
        if (name === 'rear') expect(receiverVisibility(pa, camAt(pa, az, el)).trailer, tag).toBeLessThan(0.6);
        const up = clearElevation(pa, az, el, 0.84);
        expect(up, tag).toBeGreaterThanOrEqual(el);
        expect(up, tag).toBeLessThan(66);
        const v = receiverVisibility(pa, camAt(pa, az, up));
        expect(v.trailer, tag).toBeGreaterThanOrEqual(0.8);
        expect(v.truck, tag).toBeGreaterThan(0.97);
      }
      // la boca del sinfín cae dentro de la caja del camión
      const rc = pa.receiver!, o = pa.rear.outlet;
      expect(Math.abs(o.x - rc.x), m.id).toBeLessThan(rc.inner.hx - 0.3);
      expect(Math.abs(o.z - rc.z), m.id).toBeLessThan(rc.inner.hz - 0.2);
      // cargador de remolacha: camión detrás, en línea; no tapa desde ninguna de las vistas
      const pr = computePlan(cfg, { ...cfg.defaults, model: m.id, rear_unit: 'beet_reloader' });
      for (const c of [P.overview, P.rear, P.side, S.drop_receiver]) {
        const v = receiverVisibility(pr, camAt(pr, c.az, c.el));
        expect(v.trailer, `${m.id} cargador ${c.az}/${c.el}`).toBeGreaterThanOrEqual(0.9);
        expect(clearElevation(pr, c.az, c.el, 0.84)).toBe(c.el);
      }
      // sin vehículo receptor no hay nada que despejar
      const pt = computePlan(cfg, { ...cfg.defaults, model: m.id, rear_unit: 'tailgate' });
      expect(clearElevation(pt, -58, 11, 0.84)).toBe(11);
    }
  });

  it('las tomas de apertura y descarga miran de costado desde atrás y dejan lugar para la leyenda', () => {
    const A = cfg.visual_details.action, S = A.shots;
    for (const name of ['open', 'open_receiver', 'drop_pile', 'drop_receiver', 'drop_receiver_side', 'drop_fan'] as const) for (const [az, el] of [[S[name].az, S[name].el], [S[name].az_portrait, S[name].el_portrait]]) {
      // del lado izquierdo (donde descargan el sinfín y miran las vistas), entre el costado y la cola
      expect(az, name).toBeLessThanOrEqual(-95);
      expect(az, name).toBeGreaterThanOrEqual(-160);
      expect(el, name).toBeGreaterThan(5);
      expect(el, name).toBeLessThan(45);
      expect(S[name].fill, name).toBeLessThanOrEqual(0.97);
    }
    expect(A.hud_reserve).toBeGreaterThanOrEqual(90);
    // el camión del sinfín estaciona más atrás que la boca y no pegado al remolque
    expect(cfg.visual_details.receiver.side_back).toBeGreaterThan(1);
    for (const m of cfg.models) {
      const p = computePlan(cfg, { ...cfg.defaults, model: m.id, rear_unit: 'reloading_auger' }), rc = p.receiver!;
      expect(p.rear.outlet.x - rc.x, m.id).toBeCloseTo(cfg.visual_details.receiver.side_back, 6);
      expect(Math.abs(rc.z) - rc.inner.hz, m.id).toBeGreaterThan(p.body.halfOut + 0.5);
    }
  });
});
