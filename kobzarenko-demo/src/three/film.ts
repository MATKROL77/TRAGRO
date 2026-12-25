// Director del video de la configuración: dibuja cualquier instante del guion (core/film.ts) en la escena prestada.
// Cada paso construye el remolque "antes" y "después" con las piezas separadas (Kit.part) y mueve solo lo que cambia:
// las ruedas salen y entran con el remolque en gatos, la caja crece, el equipo llega por atrás, la lona se desenrolla.
// Los tiempos se piden en orden creciente; el video no depende de la velocidad del equipo.
import { Group, InstancedMesh, Matrix4, Mesh, PerspectiveCamera, Vector3, type BufferAttribute, type Object3D } from 'three';
import type { Selection } from '../config/types';
import { FILM, filmSteps, filmTimeline, spanAt, type FilmSpan, type FilmStep, type FilmStepId } from '../core/film';
import { buildShaft } from './build-tractor';
import { buildTrailer, type TrailerRig } from './build-trailer';
import { Kit } from './kit';
import { computePlan, type Plan } from './plan';
import type { SceneLoan } from './scene';

/** Rectángulo libre del cuadro (0–1 desde arriba a la izquierda): ahí entra lo que se muestra. */
export interface FilmRect { x0: number; y0: number; x1: number; y1: number }
export interface FilmLook { step: FilmRect; outro: FilmRect }
/** Lo que el texto del cuadro necesita saber: tramo, avance dentro de él y dónde cae en pantalla lo que se agrega (0–1). */
export interface FilmFrame { span: FilmSpan; at: number; pin: { x: number; y: number; k: number } | null }

const clamp01 = (n: number) => Math.min(1, Math.max(0, n));
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const ease = (t: number) => { const k = clamp01(t); return k * k * k * (k * (6 * k - 15) + 10); };
const out = (t: number) => 1 - (1 - clamp01(t)) ** 3;
/** Avance suavizado entre dos momentos. */
const ramp = (t: number, a: number, b: number) => ease((t - a) / (b - a));
const DEG = Math.PI / 180;
/** Cuánto suben los ejes sobre los gatos (m). */
const JACK = 0.17;

interface Shot { target: Vector3; az: number; el: number; dist: number; drift: number; from: number;
  /** Vueltas largas: encuadre a lo largo del recorrido, para que la máquina llene el cuadro desde cada ángulo. */
  path?: { target: Vector3; dist: number }[]; span?: number }
interface Built {
  plan: Plan; rig: TrailerRig; shaft: Group | null;
  /** Gira alrededor del ojal: levantar los ejes con el remolque enganchado. */
  pivot: Group; inner: Group;
  part(name: string): Group | null;
  wheels: { mesh: InstancedMesh; base: Matrix4[] }[];
}

const box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): Vector3[] => {
  const o: Vector3[] = [];
  for (const x of [x0, x1]) for (const y of [y0, y1]) for (const z of [z0, z1]) o.push(new Vector3(x, y, z));
  return o;
};
const dirFrom = (az: number, el: number) => new Vector3(Math.cos(el * DEG) * Math.cos(az * DEG), Math.sin(el * DEG), Math.cos(el * DEG) * Math.sin(az * DEG));

/** Encuadre: punto de mira y distancia con los que esos puntos llenan el rectángulo, mirando desde az/el. */
export function fitShot(pts: Vector3[], az: number, el: number, rect: FilmRect, fov: number, aspect: number, fill = 0.94): { target: Vector3; dist: number } {
  const cam = new PerspectiveCamera(fov, aspect, 0.1, 500), dir = dirFrom(az, el), v = new Vector3();
  const target = new Vector3();
  for (const p of pts) target.addScaledVector(p, 1 / pts.length);
  const cx = rect.x0 + rect.x1 - 1, cy = 1 - rect.y0 - rect.y1, hw = rect.x1 - rect.x0, hh = rect.y1 - rect.y0;
  let dist = 20;
  for (let pass = 0; pass < 14; pass++) {
    cam.position.copy(target).addScaledVector(dir, dist);
    cam.lookAt(target);
    cam.updateMatrixWorld();
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity, near = Infinity;
    for (const p of pts) {
      near = Math.min(near, v.copy(p).sub(cam.position).dot(dir) * -1);
      v.copy(p).project(cam);
      x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y);
    }
    if (near < 0.5) { dist *= 1.6; continue; }
    const hH = dist * Math.tan((fov * DEG) / 2), right = new Vector3().setFromMatrixColumn(cam.matrixWorld, 0), up = new Vector3().setFromMatrixColumn(cam.matrixWorld, 1);
    target.addScaledVector(right, ((x0 + x1) / 2 - cx) * hH * aspect).addScaledVector(up, ((y0 + y1) / 2 - cy) * hH);
    dist *= Math.min(1.6, Math.max(0.6, Math.max((x1 - x0) / 2 / hw, (y1 - y0) / 2 / hh) / fill));
  }
  return { target, dist };
}

/** Deforma en altura lo que está sobre el borde original: la caja, el frente y el portón crecen juntos con los suplementos. */
class Grow {
  private readonly items: { mesh: Mesh; attr: BufferAttribute; base: Float32Array; world: Float32Array; inv: Matrix4 }[] = [];
  constructor(root: Object3D, private readonly y0: number, private readonly h: number) {
    root.updateMatrixWorld(true);
    const inv = root.matrixWorld.clone().invert(), v = new Vector3();
    root.traverse((o) => {
      const mesh = o as Mesh;
      if (!mesh.isMesh || (o as InstancedMesh).isInstancedMesh) return;
      const m = inv.clone().multiply(mesh.matrixWorld), attr = mesh.geometry.attributes.position as BufferAttribute;
      const world = new Float32Array(attr.count * 3);
      let top = -Infinity;
      for (let i = 0; i < attr.count; i++) { v.fromBufferAttribute(attr, i).applyMatrix4(m); v.toArray(world, i * 3); top = Math.max(top, v.y); }
      if (top > y0 + 0.001) this.items.push({ mesh, attr, base: (attr.array as Float32Array).slice(), world, inv: m.invert() });
    });
  }
  set(k: number): void {
    const v = new Vector3(), y0 = this.y0, cut = this.h * (1 - k);
    for (const it of this.items) {
      const a = it.attr.array as Float32Array;
      if (k >= 1) a.set(it.base);
      else for (let i = 0; i < it.attr.count; i++) {
        const y = it.world[i * 3 + 1];
        if (y <= y0) continue;
        v.set(it.world[i * 3], y - y0 > this.h ? y - cut : y0 + (y - y0) * k, it.world[i * 3 + 2]).applyMatrix4(it.inv);
        v.toArray(a, i * 3);
      }
      it.attr.needsUpdate = true;
    }
  }
}

export class Film {
  readonly steps: FilmStep[];
  readonly spans: FilmSpan[];
  readonly duration: number;
  private cur: Built;
  private next: Built | null = null;
  private entered = -1;
  private grow: Grow | null = null;
  private readonly jacks: Group;
  private readonly shots: Shot[] = [];
  private frames = 0;
  private wheelsOut = false;
  /** Sombra de apoyo: sin mapas de sombra también dibuja la del sol, que se nota si se atrasa. */
  private readonly bakeEvery: number;
  private readonly m = new Matrix4();
  private readonly q = new Matrix4();

  constructor(private readonly loan: SceneLoan, sel: Selection, private readonly look: FilmLook) {
    this.bakeEvery = loan.tier.shadows ? 5 : 1;
    const { base, steps } = filmSteps(loan.cfg, sel);
    this.steps = steps;
    const tl = filmTimeline(steps);
    this.spans = tl.spans; this.duration = tl.duration;
    this.cur = this.build(base);
    this.place(this.cur, 0, 0);
    loan.setPlan(this.cur.plan);
    this.jacks = this.buildJacks();
    const finals = steps.length ? steps[steps.length - 1].after : base;
    this.planShots(this.cur.plan, computePlan(loan.cfg, finals));
  }

  // ---------- Piezas ----------

  private build(sel: Selection): Built {
    const L = this.loan, plan = computePlan(L.cfg, sel), rig = buildTrailer(L.cfg, plan, L.lib, L.tier, true);
    rig.setHitched(L.view.show_vehicle);
    const pivot = new Group(), inner = new Group(), wheels: Built['wheels'] = [];
    pivot.position.set(plan.drawbar.eyeX, plan.drawbar.eyeY, 0);
    inner.position.set(-plan.drawbar.eyeX, -plan.drawbar.eyeY, 0);
    pivot.add(inner);
    inner.add(rig.root);
    const shaft = plan.shaft ? buildShaft(L.cfg, plan, L.lib, L.tier) : null;
    if (shaft) { shaft.visible = L.view.show_vehicle; inner.add(shaft); }
    rig.root.traverse((o) => { const w = o.userData.wheel as { base: Matrix4[] } | undefined; if (w) wheels.push({ mesh: o as InstancedMesh, base: w.base }); });
    // las ruedas se mueven: la esfera calculada en reposo las recortaría
    for (const w of wheels) w.mesh.frustumCulled = false;
    L.add(pivot);
    return { plan, rig, shaft, pivot, inner, wheels, part: (n) => (rig.root.getObjectByName(n === 'cover' ? 'cover' : `part:${n}`) as Group | undefined) ?? null };
  }

  /** Dos gatos por lado, delante y detrás de los ejes, del piso al larguero. */
  private buildJacks(): Group {
    const L = this.loan, p = this.cur.plan, g = new Group(), xs = p.axles.map((a) => a.x), z = L.cfg.visual_details.trailer.rail_z;
    for (const x of [Math.min(...xs) - p.tyre.r - 0.45, Math.max(...xs) + p.tyre.r + 0.45]) for (const s of [-1, 1]) {
      const k = new Kit(L.lib, L.tier), r = new Kit(L.lib, L.tier), one = new Group();
      k.box('frame', 0.34, 0.035, 0.34, 0, 0.018, 0, 0.01);
      k.cyl('frame', 0.085, 0.1, 0.5, 0, 0.27, 0);
      k.cyl('steel', 0.095, 0.095, 0.035, 0, 0.51, 0);
      r.cyl('chrome', 0.045, 0.045, 1, 0, -0.5, 0);
      r.box('steel', 0.16, 0.03, 0.16, 0, -0.015, 0, 0.008);
      const rod = r.build('rod');
      rod.name = 'rod';
      one.add(k.build('jack'), rod);
      one.position.set(x, 0, s * z);
      g.add(one);
    }
    g.visible = false;
    L.add(g);
    return g;
  }

  /** Altura de los ejes sobre su lugar (`lift`, girando en el ojal) y corrimiento de todo el remolque (`dy`). */
  private place(b: Built, lift: number, dy: number): void {
    const xs = b.plan.axles.map((a) => a.x), mid = (Math.min(...xs) + Math.max(...xs)) / 2;
    b.pivot.rotation.z = -Math.asin(lift / (b.plan.drawbar.eyeX - mid));
    b.pivot.position.y = b.plan.drawbar.eyeY + dy;
  }

  /** Gatos apoyados en el piso y bajo el larguero, a la altura que tenga el remolque. `k`: 0 guardados, 1 trabajando. */
  private setJacks(b: Built, k: number): void {
    this.jacks.visible = k > 0.01;
    if (!this.jacks.visible) return;
    b.pivot.updateMatrixWorld(true);
    const v = new Vector3();
    for (const j of this.jacks.children) {
      v.set(j.position.x, b.plan.chassis.bottom, j.position.z);
      b.inner.localToWorld(v);
      const rod = j.getObjectByName('rod')!;
      rod.position.y = lerp(0.56, v.y, clamp01(k * 1.4));
      j.scale.setScalar(clamp01(k * 3));
    }
  }

  /** Ruedas: `k` 0 puestas, 1 afuera. Salen de a un eje, derecho hacia el costado, y se apartan. `turn`: giro de los direccionales. */
  private setWheels(b: Built, k: number, turn = 0): void {
    const n = b.plan.axles.length, c = new Vector3();
    for (const w of b.wheels) {
      w.mesh.visible = k < 0.999;
      w.base.forEach((base, i) => {
        const axle = Math.floor(i / 2), side = i % 2 === 0 ? 1 : -1;
        const u = clamp01(k * (1 + 0.18 * (n - 1)) - 0.18 * axle), dz = side * 1.25 * ease(u), s = Math.max(0.001, 1 - ease((u - 0.55) / 0.45));
        c.setFromMatrixPosition(base);
        this.m.makeScale(s, s, s).setPosition(c.x, c.y, c.z + dz);
        const st = b.plan.axles[axle].steer;
        if (turn && st) this.m.multiply(this.q.makeRotationY(turn * Math.sign(st)));
        this.m.multiply(this.q.makeTranslation(-c.x, -c.y, -c.z)).multiply(base);
        w.mesh.setMatrixAt(i, this.m);
      });
      w.mesh.instanceMatrix.needsUpdate = true;
    }
    const f = b.part('fenders');
    if (f) { const u = ease(k); f.visible = u < 0.999; f.position.set(0, 0.35 * u, 0); f.scale.setScalar(Math.max(0.001, 1 - u)); f.position.x = (b.plan.axles[0].x + b.plan.axles[n - 1].x) / 2 * u; f.position.y += b.plan.fender.top * u; }
  }

  // ---------- Pasos ----------

  private enter(i: number): void {
    if (i <= this.entered) return;
    this.settle();
    this.entered = i;
    const s = this.steps[i];
    if (!s) return;
    this.next = this.build(s.after);
    this.next.pivot.visible = false;
    if (s.id === 'extensions') this.grow = new Grow(this.next.rig.root, this.next.plan.body.rimY, this.next.plan.body.topY - this.next.plan.body.rimY);
  }

  /** Cierra el paso anterior: el remolque "después" queda en su lugar y el "antes" se libera. */
  private settle(): void {
    if (!this.next) return;
    this.grow?.set(1);
    this.grow = null;
    this.loan.remove(this.cur.pivot);
    this.cur = this.next;
    this.next = null;
    this.cur.pivot.visible = true;
    const keepUp = this.wheelsOut;
    this.place(this.cur, keepUp ? JACK : 0, 0);
    this.setWheels(this.cur, keepUp ? 1 : 0);
    this.setJacks(this.cur, keepUp ? 1 : 0);
  }

  /** Muestra uno de los dos remolques. */
  private show(after: boolean): Built {
    const n = this.next!, on = after ? n : this.cur;
    if (n.pivot.visible !== after) { this.cur.pivot.visible = !after; n.pivot.visible = after; this.loan.setPlan(on.plan); }
    return on;
  }

  /** Dibuja el estado de un paso en su segundo `t`. Devuelve si algo se está moviendo. */
  private act(s: FilmStep, sp: FilmSpan, t: number, dt: number): boolean {
    const [w0, w1] = sp.work, w = clamp01((t - w0) / (w1 - w0)), a = this.cur, b = this.next!;
    if (s.id === 'tyres') {
      const cur = this.show(w >= 0.5), up = s.lift ? ramp(t, FILM.fly - 0.2, FILM.fly + 0.5) : 1, down = ramp(t, w1 + 0.85, w1 + FILM.liftDown);
      const wheels = w < 0.5 ? (s.lift ? clamp01((t - FILM.fly - 0.4) / (FILM.liftUp - 0.4)) : 1) : 1 - clamp01((t - w1) / 1.05);
      // con otro diámetro el remolque queda a otra altura: el cambio no se nota porque sigue en los gatos
      const dy = cur === b ? -(b.plan.body.floorY - a.plan.body.floorY) * (1 - down) : 0;
      this.place(cur, JACK * up * (1 - down), dy);
      this.setWheels(cur, wheels, this.turn(s, w1, t));
      this.setJacks(cur, up * (1 - down));
      this.wheelsOut = false;
      return true;
    }
    if (s.id === 'suspension' || s.id === 'steering_axle') {
      const half = s.id === 'suspension' ? 0.42 : 0, cur = this.show(w > half || (half === 0 && t >= w0));
      const up = s.lift ? ramp(t, FILM.fly - 0.2, FILM.fly + 0.5) : 1, down = s.lower ? ramp(t, w1 + 0.85, w1 + FILM.liftDown) : 0;
      this.place(cur, JACK * up * (1 - down), 0);
      this.setWheels(cur, t < w1 ? (s.lift ? clamp01((t - FILM.fly - 0.4) / (FILM.liftUp - 0.4)) : 1) : s.lower ? 1 - clamp01((t - w1) / 1.05) : 1, this.turn(s, w1, t));
      this.setJacks(cur, up * (1 - down));
      this.wheelsOut = !s.lower;
      if (s.id === 'suspension') {
        // las ballestas bajan y se retiran; los cilindros y brazos se extienden desde el larguero hasta los ejes
        const g = cur.part('susp'), k = cur === a ? 1 - ease(w / half) : ease((w - half) / (1 - half)), y = cur.plan.chassis.bottom + 0.1;
        if (g) { g.visible = k > 0.002; g.scale.y = Math.max(0.001, k); g.position.y = y * (1 - k) - (cur === a ? 0.25 * (1 - k) : 0); }
      } else {
        // la barra, los brazos y el cilindro entran de costado y calzan en el eje
        const k = out(w);
        for (const n of ['steer', 'forced']) { const g = cur.part(n); if (g && !(cur === b && a.part(n))) { g.visible = w > 0.001; g.position.z = -1.9 * (1 - k); g.scale.setScalar(Math.max(0.001, ease(w * 3))); } }
      }
      return true;
    }
    const cur = this.show(s.id === 'rear_unit' ? w > 0.27 : t >= w0 * 0.98);
    const body = cur.plan.body;
    switch (s.id) {
      case 'extensions': this.grow?.set(cur === b ? ease(w) : 0); break;
      case 'shaft_set': {
        const g = b.shaft!, k = out(w);
        g.position.z = -2.4 * (1 - k);
        g.position.y = 0.25 * (1 - ease(w));
        g.scale.setScalar(Math.max(0.001, ease(w * 4)));
        break;
      }
      case 'rear_unit': {
        // el portón se retira hacia atrás; el equipo llega por el mismo camino, calza y se lo ve trabajar
        const q = cur === a ? clamp01(w / 0.27) : clamp01((w - 0.27) / 0.4), far = cur === a ? q * q * q : (1 - q) ** 3;
        for (const g of [cur.part('rear'), cur.rig.rear.root]) if (g) { g.position.x = -11 * far; g.position.y = 0.5 * Math.min(1, far * 6); g.visible = !(cur === a && q >= 1); }
        if (w > 0.7 || t > w1) cur.rig.run(dt, ramp(w, 0.7, 0.8));
        break;
      }
      case 'cover': {
        // arcos (y plataforma) primero; después la lona se desenrolla desde el frente
        const platform = !!cur.part('platform'), k0 = platform ? ease(w / 0.3) : 1, k1 = ease((w - (platform ? 0.22 : 0)) / 0.28), k2 = ease((w - 0.45) / 0.55);
        const pl = cur.part('platform'), ar = cur.part('arches'), tarp = cur.part('cover');
        if (pl) { pl.visible = k0 > 0.002; pl.scale.x = Math.max(0.001, k0); pl.position.x = body.x1 * (1 - k0); }
        if (ar) { ar.visible = k1 > 0.002; ar.scale.y = Math.max(0.001, k1); ar.position.y = body.topY * (1 - k1); }
        if (tarp) { tarp.visible = k2 > 0.002; tarp.scale.x = Math.max(0.03, k2); }
        break;
      }
    }
    return t > FILM.fly * 0.5 && (t < w1 + 0.1 || s.id === 'rear_unit');
  }

  /** Giro de las ruedas direccionales después de bajar: a un lado, al otro y de vuelta a su lugar. */
  private turn(s: FilmStep, w1: number, t: number): number {
    if (!s.sweep) return 0;
    const u = clamp01((t - w1 - FILM.liftDown + 0.35) / FILM.sweep);
    return Math.sin(u * Math.PI * 2) * 0.24 * Math.sin(u * Math.PI) ** 0.5;
  }

  // ---------- Cámara ----------

  private planShots(p0: Plan, p1: Plan): void {
    const L = this.loan, fov = L.camera.fov, asp = L.camera.aspect, tall = asp < 1, V = L.cfg.visual_details;
    const whole = (p: Plan, tractor: number): Vector3[] => {
      const o = p.rear.outlet, pts = box(p.rearMost, p.trailerBox.xMax, 0, p.maxHeight, -p.dims.width / 2, p.dims.width / 2);
      pts.push(...box(o.x - 0.3, o.x + 0.3, o.y, o.y + 0.5, o.z - 0.3, o.z + 0.3));
      // el tractor entra solo en parte: lo que se vende es el remolque, y así se ve más grande
      if (L.view.show_vehicle && !tall && tractor) pts.push(...box(p.tractor.x, p.tractor.x + (p.tractor.frontX - p.tractor.x) * tractor, 0, p.tractor.height, -p.tractor.halfW, p.tractor.halfW));
      return pts;
    };
    const put = (pts: Vector3[], az: number, el: number, drift: number, from: number, rect: FilmRect, span = 0) => {
      const n = 16, path = span ? Array.from({ length: n + 1 }, (_, i) => fitShot(pts, az + drift * span * i / n, el, rect, fov, asp)) : undefined;
      this.shots.push({ ...(path?.[0] ?? fitShot(pts, az, el, rect, fov, asp)), az, el, drift, from, path, span });
    };
    put(whole(p0, 0.6), tall ? -152 : -58, tall ? 12 : 10, tall ? 4 : -7, 0, this.look.step, FILM.intro);
    for (const sp of this.spans) {
      if (sp.kind !== 'step') continue;
      const s = this.steps[sp.index], p = computePlan(L.cfg, s.after), b = p.body, xs = p.axles.map((a) => a.x), r = p.tyre.r, hz = p.dims.width / 2;
      const x0 = Math.min(...xs) - r - 0.35, x1 = Math.max(...xs) + r + 0.35;
      const go = (pts: Vector3[], az: number, el: number, drift: number) => put(pts, az, el, drift, sp.start, this.look.step);
      const by: Record<FilmStepId, () => void> = {
        suspension: () => go(box(x0 + 0.25, x1 - 0.25, 0.1, b.floorY - 0.1, -hz, -0.4), tall ? -118 : -108, 5, 2),
        // el eje direccional es el último: se mira desde atrás, bajo, donde se ven la barra y los cilindros
        steering_axle: () => go(box(Math.min(...xs) - 0.9, Math.min(...xs) + (tall ? 1.2 : 1.9), 0.05, b.floorY - 0.05, -hz, 0.5), -128, 6, 2.2),
        tyres: () => go(box(x0, x1, 0, b.floorY + 0.25, -hz - 0.7, 0), tall ? -126 : -112, 8, 2.2),
        extensions: () => go(box(b.x0, b.x0 + (b.x1 - b.x0) * (tall ? 0.75 : 0.62), 0, b.topY + 0.15, -hz, b.halfOut), tall ? -142 : -124, 13, 2),
        shaft_set: () => go(box(b.x1 - 0.2, L.view.show_vehicle ? p.tractor.x - 0.2 : p.drawbar.eyeX + 0.3, 0.3, b.floorY + 0.6, -1, 0.6), tall ? -58 : -72, 15, -2),
        rear_unit: () => {
          const o = p.rear.outlet;
          go([...box(p.rearMost, b.x0 + 1.4, 0, Math.max(b.topY, p.rear.topY), -hz, hz), ...box(o.x - 0.3, o.x + 0.3, o.y, o.y + 0.4, o.z - 0.3, o.z + 0.3)], tall ? -148 : -134, 12, 3);
        },
        cover: () => go(box(b.x0, p.trailerBox.xMax - 0.8, 1, b.topY + V.trailer.top_extra, -hz, hz), tall ? -38 : -56, 24, -2.5),
      };
      by[s.id]();
    }
    // cierre: vuelta por el costado, de la cola al frente (en vertical, de costado la máquina queda chica: solo desde atrás)
    const last = this.spans[this.spans.length - 1], a0 = tall ? -162 : -138, a1 = tall ? -126 : -52;
    put(whole(p1, tall ? 0 : 0.9), a0, tall ? 13 : 12, (a1 - a0) / FILM.outro, last.start, this.look.outro, FILM.outro);
  }

  private aim(t: number): void {
    const n = this.spans.indexOf(spanAt(this.spans, t)), cam = this.loan.camera, pos = new Vector3(), target = new Vector3();
    const at = (s: Shot) => {
      const az = s.az + s.drift * (t - s.from);
      if (!s.path) return { az, target: s.target, dist: s.dist };
      const f = clamp01((t - s.from) / s.span!) * (s.path.length - 1), i = Math.min(s.path.length - 2, Math.floor(f)), p = s.path[i], q = s.path[i + 1];
      return { az, target: p.target.clone().lerp(q.target, f - i), dist: lerp(p.dist, q.dist, f - i) };
    };
    const b = this.shots[n], B = at(b);
    let az = B.az, el = b.el, dist = B.dist;
    target.copy(B.target);
    if (n > 0) {
      const a = this.shots[n - 1], k = ease((t - b.from) / (n === this.shots.length - 1 ? FILM.fly * 1.5 : FILM.fly));
      if (k < 1) {
        const A = at(a);
        target.lerpVectors(A.target, B.target, k);
        az = lerp(A.az, az, k); el = lerp(a.el, el, k); dist = A.dist * (dist / A.dist) ** k;
      }
    }
    pos.copy(target).addScaledVector(dirFrom(az, el), dist);
    this.loan.guard(pos, target);
    cam.position.copy(pos);
    cam.lookAt(target);
    cam.updateMatrixWorld();
  }

  /** Punto de la máquina donde va lo que se agrega (para marcarlo en el cuadro). */
  private anchor(s: FilmStep): Vector3 {
    const p = this.next?.plan ?? this.cur.plan, b = p.body, xs = p.axles.map((a) => a.x), T = this.loan.cfg.visual_details.trailer, mid = xs[Math.floor(xs.length / 2)];
    switch (s.id) {
      case 'suspension': return new Vector3(mid - 0.1, (p.tyre.r + p.chassis.bottom) / 2 + 0.08, -T.rail_z - 0.08);
      case 'steering_axle': return new Vector3(xs[xs.length - 1] - 0.3, p.tyre.r, -(p.wheelZ - p.tyre.w * 0.5 - 0.1));
      case 'tyres': return new Vector3(mid, p.tyre.r, -p.wheelZ - p.tyre.w / 2);
      case 'extensions': return new Vector3(b.x0 + (b.x1 - b.x0) * 0.3, (b.rimY + b.topY) / 2, -b.halfOut);
      case 'shaft_set': return new Vector3(b.x1 + 0.95, T.hitch_height + 0.45, -0.1);
      case 'rear_unit': return new Vector3(Math.max((b.x0 + p.rearMost) / 2, b.x0 - 0.7), Math.min(b.topY, p.rear.topY) * 0.6, -b.halfOut * 0.6);
      case 'cover': return new Vector3((b.x0 + b.x1) / 2, b.topY + T.top_extra * 0.7, -b.halfOut * 0.4);
    }
  }

  // ---------- Cuadro ----------

  /** Dibuja el instante `t` (los pedidos van en orden) en el lienzo de la escena. */
  render(t: number, dt: number): FilmFrame {
    const span = spanAt(this.spans, t), at = t - span.start;
    let moving = this.frames === 0, pin: FilmFrame['pin'] = null;
    if (span.kind === 'step') {
      this.enter(span.index);
      moving = this.act(this.steps[span.index], span, at, dt) || moving;
    } else if (span.kind === 'outro') {
      if (this.entered < span.index) { this.enter(span.index); this.loan.setPlan(this.cur.plan); moving = true; }
      if (this.steps.some((s) => s.id === 'rear_unit')) { this.cur.rig.run(dt, 1); moving = true; }
    }
    this.aim(t);
    const bake = this.frames === 0 || (moving && this.frames % this.bakeEvery === 0) || at < dt * 1.5 || (span.kind === 'step' && Math.abs(at - span.work[1] - 0.15) < dt);
    this.loan.render(moving, bake);
    if (span.kind === 'step') {
      const s = this.steps[span.index], seen = span.work[1] + (s.lower ? FILM.liftDown : 0) - (s.id === 'rear_unit' ? 2.2 : 0.3), v = this.anchor(s).project(this.loan.camera);
      const k = Math.min(ramp(at, seen, seen + 0.35), 1 - ramp(at, span.end - span.start - 0.3, span.end - span.start));
      if (k > 0) pin = { x: (v.x + 1) / 2, y: (1 - v.y) / 2, k };
    }
    this.frames++;
    return { span, at, pin };
  }

  dispose(): void {
    if (this.next) this.loan.remove(this.next.pivot);
    this.loan.remove(this.cur.pivot);
    this.loan.remove(this.jacks);
    this.loan.end();
  }
}
