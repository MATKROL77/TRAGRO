// "See it in action": anclajes, línea de tiempo y montón (puros) y ciclo de vida de la secuencia con una escena falsa.
import { describe, expect, it, vi } from 'vitest';
import { Scene, Texture, Vector3, type Mesh } from 'three';
import { CONFIG } from '../src/config';
import type { Selection } from '../src/config/types';
import { normalize } from '../src/core/rules';
import { batchVolume, buildTimeline, computeAnchors, pileHeight, pileVolume, sampleTimeline, solvePile, type BedSpec } from '../src/three/action-plan';
import type { ActionEvent } from '../src/three/action-types';
import { computePlan } from '../src/three/plan';
import { TIERS } from '../src/three/quality';

vi.mock('../src/three/textures', () => ({ noiseTexture: () => new Texture() }));
const { ActionSequence } = await import('../src/three/action');

const TRUCK_BED: BedSpec = { floorY: 0.95, halfW: 0.99, halfL: 1.59, sideH: 0.4 };
const PICKUP_BED: BedSpec = { floorY: 0.62, halfW: 0.775, halfL: 1.55, sideH: 0.33 };
const pick = (o: Partial<Selection>) => normalize(CONFIG, { ...CONFIG.defaults, ...o } as Selection).selection;
const SPEED = CONFIG.parts.conveyor.belt_speed_ms.value;

/** Los 8 modelos × tipos y largos de cinta × alturas de salida. */
function* cases() {
  for (const m of CONFIG.models) for (const [type, ct] of Object.entries(CONFIG.parts.conveyor.types)) for (const len of [ct.lengths[0], ct.lengths[ct.lengths.length - 1]]) {
    for (const h of ct.outlet_height_range ? [ct.outlet_height_range[0], 2.2, ct.outlet_height_range[1]] : [2.2, 3, 4.6]) {
      const sel = pick({ model: m.id, conveyor_type: type, conveyor_length: len });
      yield { name: `${m.id} ${type} ${len} m @ ${h}`, sel: pick({ ...sel, discharge_height: h }) };
    }
  }
}

describe('See it in action: plan', () => {
  it('el volumen sale de la capacidad neta del mezclador', () => {
    for (const m of CONFIG.models) expect(batchVolume(computePlan(CONFIG, pick({ model: m.id })))).toBeCloseTo(m.mixer.net_l / 1000, 6);
  });

  it('anclajes y tiempos válidos en todos los modelos, cintas y alturas', () => {
    let n = 0;
    for (const c of cases()) {
      const plan = computePlan(CONFIG, c.sel);
      for (const bed of [TRUCK_BED, PICKUP_BED]) {
        const a = computeAnchors(CONFIG, plan, plan.conveyor.angle, bed);
        const tl = buildTimeline(a, SPEED);
        // la manga cae dentro de la caja y la caja está bajo el fin de la cinta
        expect(Math.abs(a.sock.x - a.bed.x), c.name).toBeLessThan(bed.halfW);
        expect(a.sock.z, c.name).toBeCloseTo(a.bed.z, 6);
        expect(a.bed.x, c.name).toBeCloseTo(plan.vehicle.x, 6);
        expect(a.sock.mouthY, c.name).toBeLessThan(a.sock.topY);
        expect(a.loadStart, c.name).toBeLessThan(a.beltLength / 2);
        // 10–14 s, etapas en orden
        expect(tl.end, c.name).toBeGreaterThanOrEqual(10);
        expect(tl.end, c.name).toBeLessThanOrEqual(14);
        expect([tl.mix, tl.conv, tl.disch, tl.fin, tl.end], c.name).toEqual([...[tl.mix, tl.conv, tl.disch, tl.fin, tl.end]].sort((x, y) => x - y));
        expect(tl.gateClose, c.name).toBeGreaterThan(tl.conv);
        // el llenado no retrocede, arranca en 0 y termina en 1; nada es NaN
        let prev = 0;
        for (let t = 0; t <= tl.end + 0.01; t += 0.05) {
          const f = sampleTimeline(tl, a, t, 1);
          expect(Number.isFinite(f.fill + f.travel + f.loadFrom + f.loadTo + f.push), `${c.name} t=${t}`).toBe(true);
          expect(f.fill, `${c.name} t=${t}`).toBeGreaterThanOrEqual(prev - 1e-9);
          if (t < tl.disch) { expect(f.fill).toBe(0); expect(f.stream).toBeNull(); }
          if (t < tl.conv) expect(f.loadTo).toBeLessThanOrEqual(f.loadFrom);
          prev = f.fill;
        }
        expect(sampleTimeline(tl, a, tl.end, 1).fill).toBe(1);
        expect(sampleTimeline(tl, a, tl.end, 1).phase).toBe('done');
        n++;
      }
    }
    expect(n).toBeGreaterThan(100);
  });

  it('el montón conserva el volumen, no supera las barandas ni llega a la boca de la manga', () => {
    for (const bed of [TRUCK_BED, PICKUP_BED]) for (const v of [0.05, 0.4, 0.8, 1.2, 1.47]) for (const ax of [0, 0.25]) {
      const maxH = 0.5;
      const s = solvePile(bed, v, ax, 0, maxH);
      const capacity = 4 * bed.halfW * bed.halfL * (bed.sideH - 0.05);
      expect(s.H).toBeLessThanOrEqual(maxH + 1e-9);
      expect(pileHeight(s, bed.halfW - ax, 0)).toBeLessThanOrEqual(bed.sideH);
      if (v < capacity * 0.8) expect(pileVolume(bed, s, ax, 0, 64, 96) / v).toBeGreaterThan(0.93);
      expect(pileVolume(bed, s, ax, 0, 64, 96) / v).toBeLessThan(1.07);
    }
    expect(solvePile(TRUCK_BED, 0, 0, 0, 1).H).toBe(0);
  });
});

function fakeHost(opts: { reduced?: boolean } = {}) {
  const scene = new Scene();
  const plan = computePlan(CONFIG, pick({}));
  const events: ActionEvent[] = [];
  const calls = { render: 0, fly: 0, vehicle: 0, setCamera: 0 };
  const host = {
    cfg: CONFIG, scene,
    plan: () => plan, rigAngle: () => plan.conveyor.angle, tier: () => TIERS.high, bed: () => TRUCK_BED, conveyor: () => null,
    reduced: () => !!opts.reduced, aspect: () => 1.6,
    requestRender: () => { calls.render++; }, shadowsDirty: () => undefined, beltMap: () => null,
    compile: async () => undefined,
    getCamera: () => ({ pos: new Vector3(20, 8, -20), target: new Vector3(4, 1, 0), preset: 'overview' }),
    setCamera: () => { calls.setCamera++; },
    flyTo: () => { calls.fly++; },
    frame: (pts: Vector3[]) => ({ pos: pts[0].clone().add(new Vector3(10, 5, -5)), target: pts[0].clone() }),
    vehicleChanged: () => { calls.vehicle++; },
    emit: (e: ActionEvent) => { events.push(e); },
  };
  return { scene, host, events, calls, seq: new ActionSequence(host) };
}

/** Corre la secuencia con un reloj falso de 60 fps; devuelve los frames pedidos. */
function run(seq: InstanceType<typeof ActionSequence>, until = Infinity): number {
  let now = 1000, frames = 0;
  while (seq.tick(now) && seq.time < until && frames < 5000) { now += 1000 / 60; frames++; }
  return frames;
}

describe('See it in action: secuencia', () => {
  it('corre las etapas en orden, pide frames solo mientras dura y deja el montón', () => {
    const { seq, scene, events, calls } = fakeHost();
    expect(seq.state).toBe('idle');
    expect(seq.needsVehicle).toBe(false);
    expect(seq.tick(0)).toBe(false);
    seq.play();
    expect(seq.state).toBe('playing');
    expect(seq.needsVehicle).toBe(true);
    const frames = run(seq);
    expect(frames).toBeGreaterThan(seq.duration * 55);
    expect(frames).toBeLessThan(seq.duration * 62);
    expect(seq.state).toBe('done');
    expect(events.map((e) => e.phase)).toEqual(['batching', 'mixing', 'conveying', 'discharging', 'finishing', 'done']);
    expect(events.every((e) => e.volumeM3 === 0.8 && !e.reduced)).toBe(true);
    // en reposo: ni un frame más
    const before = calls.render;
    for (let i = 0; i < 100; i++) expect(seq.tick(1e6 + i * 16)).toBe(false);
    expect(calls.render).toBe(before);
    expect(calls.fly).toBe(1); // la cámara vuelve a donde estaba
    // queda el montón, con altura y sin NaN
    const pile = scene.getObjectByName('action')!.children[0] as Mesh;
    expect(pile.visible).toBe(true);
    const pos = pile.geometry.attributes.position.array as Float32Array;
    expect(pos.every((v) => Number.isFinite(v))).toBe(true);
    expect(Math.max(...Array.from(pos).filter((_, i) => i % 3 === 1))).toBeGreaterThan(0.2);
    // el chorro y la carga de la banda ya no se ven
    expect(scene.getObjectByName('action')!.children.slice(2).every((o) => !o.visible)).toBe(true);
  });

  it('se cancela en cualquier etapa sin dejar objetos ni recursos', () => {
    for (const until of [0.5, 3, 6, 9, 12]) {
      const { seq, scene, events, calls } = fakeHost();
      seq.play();
      run(seq, until);
      const root = scene.getObjectByName('action')!;
      const disposed: string[] = [];
      root.traverse((o) => { const m = o as Mesh; if (m.isMesh) { m.geometry.addEventListener('dispose', () => disposed.push('g')); } });
      const mat = (root.children[0] as Mesh).material as unknown as { addEventListener(t: string, f: () => void): void; map: Texture };
      mat.addEventListener('dispose', () => disposed.push('m'));
      mat.map.addEventListener('dispose', () => disposed.push('t'));
      seq.stop();
      expect(seq.state).toBe('idle');
      expect(scene.children.length).toBe(0);
      expect(disposed.filter((d) => d === 'g').length).toBe(5);
      expect(disposed).toContain('m');
      expect(disposed).toContain('t');
      expect(events[events.length - 1]).toMatchObject({ state: 'idle', phase: 'idle' });
      expect(calls.fly).toBe(1);
      expect(seq.tick(5e5)).toBe(false);
      expect(seq.needsVehicle).toBe(false);
    }
  });

  it('elegir otra vista corta la secuencia sin devolver la cámara; mover la cámara tampoco la devuelve al final', () => {
    const a = fakeHost();
    a.seq.play(); run(a.seq, 4); a.seq.stop('camera');
    expect(a.calls.fly).toBe(0);
    const b = fakeHost();
    b.seq.play(); run(b.seq, 4);
    const n = b.calls.setCamera;
    b.seq.releaseCamera();
    run(b.seq);
    expect(b.seq.state).toBe('done');
    expect(b.calls.setCamera).toBe(n);
    expect(b.calls.fly).toBe(0);
  });

  it('un cambio en la escena corta la secuencia; el montón solo se quita si cambió la configuración', () => {
    const { seq, scene } = fakeHost();
    seq.play(); run(seq, 5);
    seq.sceneChanged(false);
    expect(seq.state).toBe('idle');
    seq.play(); run(seq);
    seq.sceneChanged(false);
    expect(seq.state).toBe('done');
    seq.sceneChanged(true);
    expect(seq.state).toBe('idle');
    expect(scene.children.length).toBe(0);
  });

  it('con movimiento reducido muestra el estado final sin animar', () => {
    const { seq, scene, events, calls } = fakeHost({ reduced: true });
    seq.play();
    expect(seq.state).toBe('done');
    expect(events).toEqual([{ state: 'done', phase: 'done', volumeM3: 0.8, reduced: true }]);
    expect(seq.tick(1000)).toBe(false);
    expect((scene.getObjectByName('action')!.children[0] as Mesh).visible).toBe(true);
    expect(calls.fly).toBe(0);
    seq.stop();
    expect(scene.children.length).toBe(0);
  });

  it('volver a correrla reemplaza el montón (un solo grupo en escena) y seek congela la secuencia', () => {
    const { seq, scene } = fakeHost();
    seq.play(); run(seq);
    seq.play();
    expect(scene.children.length).toBe(1);
    expect(seq.state).toBe('playing');
    seq.seek(8);
    expect(seq.time).toBe(8);
    expect(seq.tick(1e5)).toBe(false);
    expect(seq.time).toBe(8);
    seq.seek(999);
    expect(seq.state).toBe('done');
    seq.dispose();
    expect(scene.children.length).toBe(0);
  });
});
