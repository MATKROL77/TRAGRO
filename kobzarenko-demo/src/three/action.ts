// "See it in action": la descarga por empuje en dos etapas, contada por planos. Abre el portón (o la compuerta),
// la pared delantera y la mitad delantera del piso empujan la carga hasta la mitad, la pared sola la lleva hasta
// el fondo, y todo vuelve. La carga sale por atrás y forma una pila, cae en la caja de un camión (sinfín y cinta
// recargadora) o queda esparcida en una franja (esparcidores).
// La matemática está en action-plan.ts; acá están las mallas y la cámara.
import { BoxGeometry, BufferGeometry, Color, Float32BufferAttribute, Group, IcosahedronGeometry, InstancedMesh, Matrix4, Mesh, OctahedronGeometry, Vector3, type MeshStandardMaterial, type Object3D, type Scene } from 'three';
import type { KzConfig } from '../config/types';
import type { CameraPreset } from '../config/visual';
import { buildTimeline, clearElevation, fanHalfAt, fanReach, hash, particleAt, pileCentreX, pileScale, poseAt, receiverFill, receiverX, shotAt, smooth, travelAt, type ActionPose, type Shot, type Timeline } from './action-plan';
import type { ActionApi, ActionEvent, ActionPhase, ActionState } from './action-types';
import { GROUND_Y } from './build-field';
import { buildReceiver } from './build-receiver';
import * as wheels from './build-wheels';
import type { TrailerRig } from './build-trailer';
import { EQUIP_LAYER, type ShadowRegion } from './contact-shadow';
import type { EnvLib } from './env-materials';
import type { MaterialLib } from './materials';
import { pileProfile, type Plan } from './plan';
import type { TierSettings } from './quality';

type Insets = { top: number; right: number; bottom: number; left: number };
export interface CamState { pos: Vector3; target: Vector3; preset: string | null; insets?: Insets; subject?: Vector3[]; free?: Insets }
interface Pose { pos: Vector3; target: Vector3; free?: Insets }

export interface ActionHost {
  cfg: KzConfig;
  scene: Scene;
  plan(): Plan;
  rig(): TrailerRig | null;
  lib(): MaterialLib;
  env(): EnvLib;
  tier(): TierSettings;
  reduced(): boolean;
  portrait(): boolean;
  requestRender(): void;
  shadowsDirty(): void;
  /** Cambió lo que la secuencia agrega al piso (apareció o se fue el vehículo receptor o la pila). */
  extentChanged(): void;
  compile(o: Object3D): Promise<void>;
  getCamera(): CamState;
  /** Vuela a una pose; `preset` es el nombre de la vista que queda activa (null: ninguna). `insets`: rectángulo libre con el que se guardó la pose (solo al volver). */
  flyTo(pos: Vector3, target: Vector3, preset: string | null, insets?: Insets): void;
  /** Pose y sujeto actuales de una vista con nombre. */
  returnView(preset: string): { pos: Vector3; target: Vector3; subject: Vector3[]; insets: Insets };
  /**
   * Pose de cámara que encuadra esos puntos desde un azimut y una elevación. `free`: rectángulo libre a usar; sin él
   * elige, entre las alternativas de la interfaz, el que deja el sujeto más grande (con `loose`, más chico: para un
   * primer plano, así entra más de la máquina alrededor) y lo devuelve en la pose.
   */
  frame(pts: Vector3[], azDeg: number, elDeg: number, fill: number, free?: Insets, loose?: boolean): Pose;
  /** Hasta dónde puede ir la cámara hacia +Z a esa altura (el alambrado del campo). */
  cameraMaxZ(y: number): number;
  /** Pone la cámara en una pose exacta (plano de la secuencia). */
  setCamera(pos: Vector3, target: Vector3): void;
  /** Sujeto del plano actual y el rectángulo libre en el que se encuadró (para la prueba de encuadre). */
  subject(pts: Vector3[], free?: Insets): void;
  /** El usuario está moviendo la cámara ahora mismo. */
  interacting(): boolean;
  /** El tractor está a la vista. */
  tractor(): boolean;
  /** Avance del conjunto (m): el equipo queda en el origen y el suelo corre hacia atrás. `ease`: vuelve de a poco. */
  travel(meters: number, ease?: boolean): void;
  emit(e: ActionEvent): void;
}

interface Parts {
  root: Group; load: Mesh; pile: Mesh | null; fan: Mesh | null; lumps: InstancedMesh; count: number;
  receiver: Group | null; fill: Mesh | null;
  /** Material desparramado al pie de la pila: [ángulo, radio relativo, tamaño, giro]. */
  scatter: InstancedMesh | null; spots: number[][];
  /** Franja esparcida: densidad de cada vértice ya cubierto y su posición sobre el suelo. */
  fanBase: Float32Array | null;
  /** Carga en la caja: alto de reposo y posición a lo largo (0 pared, 1 fondo) de cada vértice de arriba (−1: los de abajo). */
  loadTop: Float32Array; loadU: Float32Array;
  /** Remolachas sobre la pila: [x, y, z] en el domo unitario, tamaño y dos giros; y la escala con la que se ubicaron. */
  beets: InstancedMesh | null; beetSpots: number[][]; beetK: number;
  /** Remolachas sobre la carga de la caja: [u, z (−1 a 1), tamaño, dos giros], y el alto de reposo de la carga en (u, z). */
  boxBeets: InstancedMesh | null; boxSpots: number[][]; loadH: (u: number, z: number) => number; loadHz: number;
}

/**
 * Material en el aire según la carga: radio mayor respecto de `action.lump` (con 0,1 m: picado 3 cm, grano 2 cm,
 * estiércol 4 cm —nada pasa de 8 cm— y remolachas de unos 10 cm), cuántos hay respecto de `action.particles` y
 * cuánto varía el tono de uno a otro. `min`: tamaño del más chico respecto del más grande.
 */
const LUMPS = {
  silage: { size: 0.3, min: 0.38, count: 8, tone: [0.8, 1.22] },
  grain: { size: 0.2, min: 0.5, count: 3, tone: [0.9, 1.15] },
  manure: { size: 0.4, min: 0.38, count: 8, tone: [0.62, 1.2] },
  beet: { size: 1, min: 0.7, count: 1.2, tone: [0.95, 1.4] },
};
/** Talud con el que la carga se desmorona en el borde del piso al abrir el portón, y el labio que queda en el borde (m). */
const SLUMP = { slope: 0.8, lip: 0.1 };

/** Terrón suelto: achatado e irregular, de radio 1 en su eje mayor (20 caras; 8 con `coarse`). */
function clodGeometry(coarse: boolean): BufferGeometry {
  const g = coarse ? new OctahedronGeometry(1, 0) : new IcosahedronGeometry(1, 0), pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    // los vértices que coinciden se corren igual
    const j = 0.5 + 0.5 * hash(Math.round(x * 31 + y * 57 + z * 83), 41);
    pos.setXYZ(i, x * j, y * j * 0.5, z * j * 0.8);
  }
  g.computeVertexNormals();
  return g;
}
/** Remolacha: bulto redondeado y algo alargado (20 caras con normales suaves), de radio 1. */
function beetGeometry(): BufferGeometry {
  const g = new IcosahedronGeometry(1, 0), pos = g.attributes.position, nor = g.attributes.normal;
  for (let i = 0; i < pos.count; i++) nor.setXYZ(i, pos.getX(i), pos.getY(i), pos.getZ(i));
  return g.scale(1.3, 0.9, 1);
}
/** Punto del domo unitario de la pila (radio 1, alto 1) en el ángulo `a` y el radio relativo `u`. */
function pileDome(a: number, u: number): [number, number, number] {
  const ca = Math.cos(a), free = 1 - 0.85 * Math.max(0, ca);
  const wob = 1 + (Math.sin(a * 3 + 1.3) * 0.075 + Math.sin(a * 5 + 0.4) * 0.05 + Math.sin(a * 9 + 2.1) * 0.025) * u * free;
  const slump = 1 - 0.13 * Math.max(0, Math.sin(a * 2 + 0.7)) * Math.sin(Math.PI * Math.min(1, u));
  return [ca * u * wob, pileProfile(u) * slump * (0.97 + 0.03 * Math.cos(a * 2)), Math.sin(a) * u * wob];
}
/** Vistas del conjunto entero: al terminar se abren para que entre lo descargado. */
const WHOLE_VIEWS = new Set(["overview", "side", "rear", "top"]);
const HOME_FILL = 0.94;
/** Para no quedar detrás del alambrado, la vista de llegada sube de a 2° hasta esta elevación y después gira. */
const HOME_MAX_EL = 18, HOME_STEPS = 40;
/** Metros de franja esparcida (de largo y de semiancho como mucho) que entran en la vista de llegada y en el plano de la descarga. */
const HOME_STRIP = { len: 9, half: 6.5 };
const DROP_STRIP = { len: 5.5, half: 4.5 };
/** Con camión al costado: cuánto del acoplado tiene que quedar a la vista en el plano de la descarga y en la vista de llegada. */
const CLEAR_VIEW = 0.84;
/** Avance máximo de la secuencia por cuadro (s): normal y mientras se arrastra la cámara. */
const STEP_MAX = 1, STEP_DRAG = 0.08;

export class ActionSequence implements ActionApi {
  state: ActionState = 'idle';
  phase: ActionPhase = 'idle';
  private t = 0;
  private lastNow = 0;
  private paused = false;
  private parts: Parts | null = null;
  private tl: Timeline;
  private plan!: Plan;
  private volume = 0;
  /** La secuencia maneja la cámara (hasta que el usuario la mueva o elija otra vista). */
  private camOwned = false;
  /** La cámara quedó en la vista de llegada (abierta para que entre lo descargado) y el usuario no la tocó. */
  private atHome = false;
  private ret: CamState | null = null;
  private home: CamState | null = null;
  /** La vista de llegada quedó del otro costado (sinfín con el camión del lado de la cámara). */
  private farHome = false;
  private readonly m4 = new Matrix4();
  private readonly m4b = new Matrix4();
  private readonly clearCache = new Map<string, number>();
  private readonly shotFree = new Map<Shot, Insets>();
  private readonly v = new Vector3();

  constructor(private readonly host: ActionHost) { this.tl = buildTimeline(host.cfg); }

  get playing(): boolean { return this.state === 'playing'; }
  get time(): number { return this.t; }
  get duration(): number { return this.tl.end; }
  /** Para pruebas: alto actual de la pila (m). */
  get pileHeight(): number { return this.parts?.pile ? this.parts.pile.scale.y : 0; }
  /** La secuencia está llevando la cámara. */
  get ownsCamera(): boolean { return this.camOwned && this.state === 'playing'; }

  /** Lo que la secuencia agrega sobre el piso (pila, vehículo receptor), para las sombras y los límites de cámara. */
  extent(): ShadowRegion | null {
    if (this.state === 'idle' || !this.parts) return null;
    const p = this.plan;
    if (p.receiver) return p.receiver.reach;
    const s = p.rear.pile;
    if (p.rear.drop !== 'pile') return null;
    return { xMin: s.x - s.rx, xMax: s.x + s.rx, zMin: s.z - s.rz, zMax: s.z + s.rz, top: s.h };
  }

  toggle(): void { if (this.playing) this.stop(); else this.play(); }

  play(): void {
    const h = this.host;
    if (!h.rig()) return;
    // se vuelve a correr desde el final: la cámara regresa a donde estaba antes de la primera vez
    const keepRet = this.state !== 'idle' && (this.camOwned || this.atHome) ? this.ret : null;
    this.atHome = false;
    this.clear();
    this.ret = keepRet ?? h.getCamera();
    this.home = null;
    this.farHome = false;
    this.clearCache.clear();
    this.shotFree.clear();
    this.plan = h.plan();
    this.volume = this.plan.volume;
    this.build();
    this.t = 0;
    this.lastNow = 0;
    this.paused = false;
    this.state = 'playing';
    if (h.reduced()) {
      // movimiento reducido: estado final directo, sin animación; la cámara pasa de un corte a la vista de llegada
      this.t = this.tl.end;
      this.state = 'done';
      this.phase = 'done';
      this.apply();
      h.shadowsDirty();
      const hm = this.homeCam();
      if (hm !== this.ret) { this.goHome(hm); this.atHome = true; }
      this.emit(true);
      h.requestRender();
      return;
    }
    // ninguna vista queda activa mientras la secuencia lleva la cámara
    h.flyTo(this.ret.pos, this.ret.target, null);
    this.camOwned = true;
    this.phase = 'opening';
    this.apply();
    this.emit();
    void h.compile(this.parts!.root).catch(() => undefined).then(() => h.requestRender());
    h.requestRender();
  }

  /** Corta la secuencia o quita lo descargado. Si el usuario ya movió la cámara o eligió una vista, la cámara no vuelve. */
  stop(): void {
    if (this.state === 'idle') return;
    const h = this.host;
    const back = this.camOwned || this.atHome ? this.ret : null;
    this.camOwned = false;
    this.atHome = false;
    this.clear();
    this.emit();
    if (back) this.goHome(back);
    h.requestRender();
  }

  seek(t: number): void {
    if (this.state === 'idle') this.play();
    if (this.host.reduced() || !this.parts) return;
    this.state = 'playing';
    this.paused = true;
    this.t = Math.min(this.tl.end, Math.max(0, t));
    if (this.t >= this.tl.end) { this.finish(); this.host.requestRender(); return; }
    this.apply();
    this.host.shadowsDirty();
    this.host.requestRender();
  }

  /** Fin de la secuencia: todo en su lugar, la carga descargada a la vista y la cámara de vuelta en la vista de partida. */
  private finish(): void {
    this.t = this.tl.end;
    this.state = 'done';
    this.apply();
    this.host.shadowsDirty();
    // la cámara ya volvió a la vista de partida: queda activa con su rectángulo libre
    const back = this.camOwned && this.ret ? this.homeCam() : null;
    this.camOwned = false;
    this.atHome = !!back && back !== this.ret;
    if (back) this.goHome(back);
    this.emit();
  }

  /** La escena cambió: una secuencia en curso se corta; la pila se quita si cambió la configuración. */
  sceneChanged(configChanged: boolean): void {
    if (this.state === 'playing' || (this.state === 'done' && configChanged)) this.stop();
  }

  /** El usuario movió la cámara o eligió una vista: la secuencia deja de manejarla (y no la devuelve al terminar). */
  /** Cambió lo que entra en cuadro (las cotas) con la secuencia en curso: la vista de partida y la de llegada se recalculan. */
  viewChanged(): void {
    const ret = this.ret;
    if (this.state === 'idle' || !ret?.preset || !WHOLE_VIEWS.has(ret.preset)) return;
    const v = this.host.returnView(ret.preset);
    this.ret = { ...ret, pos: v.pos, target: v.target, subject: v.subject, insets: v.insets };
    this.home = null;
    this.farHome = false;
    this.host.requestRender();
  }

  releaseCamera(): void { this.camOwned = false; this.atHome = false; }

  /** Se reconstruyó el remolque (cambio de calidad): las mallas de la secuencia se rehacen con los materiales nuevos. */
  refreshTier(): void {
    if (this.state === 'idle') return;
    const t = this.t, state = this.state;
    this.removeParts();
    this.plan = this.host.plan();
    this.build();
    this.t = t;
    this.state = state;
    this.apply();
  }

  /** Un paso de la secuencia; devuelve true mientras necesite frames. Lo llama el loop de la escena. */
  tick(now: number): boolean {
    if (this.state !== 'playing' || !this.parts) return false;
    if (this.paused) return false;
    const dt = this.lastNow ? (now - this.lastNow) / 1000 : 0;
    this.lastNow = now;
    // paso acotado: un cuadro lento (o un gesto que traba la página) no se come la secuencia, y mientras el
    // usuario mueve la cámara nunca avanza más de lo que se ve; un hueco largo (pestaña oculta) casi no cuenta
    this.t += Math.min(dt, this.host.interacting() ? STEP_DRAG : STEP_MAX);
    this.host.rig()?.run(Math.min(dt, 0.1), this.speed());
    if (this.t >= this.tl.end) { this.finish(); return false; }
    this.apply();
    this.host.shadowsDirty();
    return true;
  }

  dispose(): void { this.removeParts(); }

  // ---------- interno ----------

  private pose(): ActionPose { return poseAt(this.tl, this.t); }
  /** Cuánto giran batidores, discos y banda: arrancan al abrir y paran al volver. */
  private speed(): number { const p = this.pose(); return p.phase === 'opening' ? p.open : p.phase === 'returning' ? p.open : p.phase === 'done' ? 0 : 1; }

  /** Texto de ui.action por ruta, o undefined si no está (los textos por unidad son opcionales). */
  private text(path: string[]): string | Record<string, unknown> | undefined {
    let cur: unknown = (this.host.cfg.ui as Record<string, unknown>).action;
    for (const k of path) cur = cur && typeof cur === 'object' ? (cur as Record<string, unknown>)[k] : undefined;
    return cur as string | Record<string, unknown> | undefined;
  }

  private emit(reduced = false): void {
    const unit = this.plan?.rear.unit, fillIn = (v: string) => v.replace('{volume}', String(this.volume));
    const cap = unit && this.phase !== 'idle' ? this.text(['units', unit, this.phase]) : undefined;
    const facts = unit && this.state !== 'idle' ? this.text(['facts', unit]) : undefined;
    this.host.emit({
      state: this.state, phase: this.phase, volumeM3: this.volume, reduced,
      caption: typeof cap === 'string' ? fillIn(cap) : undefined,
      facts: facts && typeof facts === 'object' ? Object.values(facts).filter((v): v is string => typeof v === 'string').slice(0, 3).map(fillIn) : undefined,
    });
  }

  private goHome(back: CamState): void {
    if (back.subject) this.host.subject(back.subject, back.free);
    this.host.flyTo(back.pos, back.target, back.preset, back.insets);
  }

  private clear(): void {
    const had = !!this.parts;
    this.removeParts();
    this.host.rig()?.setPose(0, 0, 0);
    // si el conjunto avanzó (esparcidores), vuelve a su lugar de a poco
    this.host.travel(0, true);
    this.state = 'idle';
    this.phase = 'idle';
    this.t = 0;
    this.host.shadowsDirty();
    if (had) this.host.extentChanged();
  }

  private removeParts(): void {
    const p = this.parts;
    if (!p) return;
    p.root.removeFromParent();
    p.root.traverse((o) => { const m = o as Mesh; if (m.isMesh) m.geometry.dispose(); if ((o as InstancedMesh).isInstancedMesh) (o as InstancedMesh).dispose(); });
    this.parts = null;
  }

  // ---------- cámara: un plano por etapa ----------

  private box(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): Vector3[] {
    const out: Vector3[] = [];
    for (const x of [x0, x1]) for (const y of [y0, y1]) for (const z of [z0, z1]) out.push(new Vector3(x, y, z));
    return out;
  }

  /** El conjunto entero: remolque con su equipo trasero y, si está a la vista, el tractor. */
  private rigPts(): Vector3[] {
    const p = this.plan, b = p.body, r = p.rear, top = Math.max(b.topY, r.topY);
    const pts = this.box(r.rearX, b.x1, 0, top, -b.halfOut, b.halfOut);
    pts.push(new Vector3(p.drawbar.eyeX, p.drawbar.eyeY, 0));
    if (Math.abs(r.outlet.z) > b.halfOut) pts.push(new Vector3(r.outlet.x, r.topY, r.outlet.z));
    if (this.host.tractor()) pts.push(...this.box(p.tractor.x - 0.9 * p.tractor.scale, p.tractor.frontX, 0, p.tractor.height, -p.tractor.halfW, p.tractor.halfW));
    return pts;
  }

  /** Con camión al costado: sube la elevación hasta que el camión deja ver el acoplado. */
  private clearEl(az: number, el: number): number {
    const p = this.plan;
    if (!p.receiver || p.rear.unit !== 'reloading_auger') return el;
    const key = `${az.toFixed(1)},${el.toFixed(1)}`;
    let e = this.clearCache.get(key);
    if (e === undefined) this.clearCache.set(key, (e = clearElevation(p, az, el, CLEAR_VIEW)));
    return e;
  }

  /** Sujeto y dirección de cada plano. En la apertura y en la descarga entra el conjunto entero; el empuje es un primer plano. */
  private shot(name: Exclude<Shot, 'home'>): { pts: Vector3[]; c: CameraPreset } {
    const p = this.plan, b = p.body, r = p.rear, rc = p.receiver, S = this.host.cfg.visual_details.action.shots;
    const top = Math.max(b.topY, r.topY);
    if (name === 'push') {
      // de cerca, desde adelante y arriba, siguiendo a la pared: su espalda con los cilindros, el piso que
      // queda al descubierto y la carga que se va hacia el fondo
      const ps = this.pose(), A = this.host.cfg.visual_details.action;
      const wall = b.wallX - b.travel * (ps.s1 + ps.s2) / 2;
      // el frente de la caja no sale de cuadro: el plano se abre hacia atrás a medida que la pared avanza
      return { pts: this.box(Math.max(b.x0, wall - A.push_behind), b.x1, b.floorY, b.topY, -b.halfOut, b.halfOut), c: S.push };
    }
    const pts = this.rigPts();
    if (name === 'open') {
      // desde atrás, con la cola adelante: portón o compuerta; con vehículo receptor, también el lugar donde estaciona
      pts.push(new Vector3(r.rearX - 0.4, top + (r.unit === 'tailgate' ? 0.9 : 0.2), 0));
      if (rc) pts.push(...this.box(rc.reach.xMin + rc.inner.hx * 1.2, rc.reach.xMax, 0, rc.reach.top, rc.reach.zMin, rc.reach.zMax));
      return { pts, c: rc ? (r.unit === 'reloading_auger' ? S.drop_receiver_side : S.open_receiver) : S.open };
    }
    // descarga: el conjunto con lo que va dejando (de la franja esparcida, el arranque: sigue fuera de cuadro)
    pts.push(...this.unloadedPts(r.drop === 'fan' ? DROP_STRIP : undefined));
    if (rc) return { pts, c: r.unit === 'reloading_auger' ? S.drop_receiver_side : S.drop_receiver };
    return { pts, c: r.drop === 'fan' ? S.drop_fan : S.drop_pile };
  }

  /** Lo que queda descargado al terminar: la pila en el piso, el vehículo que recibió la carga o el arranque de la franja. */
  private unloadedPts(strip = HOME_STRIP): Vector3[] {
    const r = this.plan!.rear, rc = this.plan!.receiver;
    if (rc) return rc.boxes.flatMap((q) => this.box(q.xMin, q.xMax, 0, q.yMax, q.zMin, q.zMax));
    if (r.drop === 'pile') { const s = r.pile; return this.box(s.x - s.rx, s.x + s.rx, 0, s.h, s.z - s.rz, s.z + s.rz); }
    if (r.drop === 'fan') { const hw = Math.min(r.fan.halfWidth, strip.half); return this.box(r.outlet.x - strip.len, r.outlet.x, 0, 0.1, -hw, hw); }
    return [];
  }

  /**
   * Vista de llegada: la de partida, abierta lo justo para que también entre lo descargado (no queda cortado por el
   * borde). Con el camión al costado se levanta además lo necesario para que no tape el acoplado.
   */
  private homeCam(): CamState {
    if (this.home) return this.home;
    const ret = this.ret!, extra = WHOLE_VIEWS.has(ret.preset ?? '') && ret.subject ? this.unloadedPts() : [];
    if (!extra.length) return (this.home = ret);
    const d = ret.pos.clone().sub(ret.target).normalize(), deg = 180 / Math.PI;
    const subject = [...ret.subject!.map((q) => q.clone()), ...extra];
    let az = Math.atan2(d.z, d.x) * deg;
    // camión del sinfín del lado de la cámara: la llegada se mira desde el otro costado, con el acoplado adelante
    const rc = this.plan.receiver, far = !!rc && this.plan.rear.unit === 'reloading_auger' && d.z * rc.z > 0;
    if (far) az = -az;
    this.farHome = far;
    let el = this.clearEl(az, Math.asin(d.y) * deg), pose = this.host.frame(subject, az, el, HOME_FILL);
    // los conjuntos largos pedirían la cámara muy atrás del alambrado y el límite la acercaría, sin lugar para las cotas
    // ni para lo descargado: la toma sube (el camión se sigue viendo detrás) y, si no alcanza, gira hacia la punta
    const turn = Math.abs(az) > 90 ? 1 : -1;
    for (let n = 0; n < HOME_STEPS && az > 0 && pose.pos.z > this.host.cameraMaxZ(pose.pos.y) - 0.1; n++) {
      if (el < HOME_MAX_EL) el += 2; else az += turn * 2;
      pose = this.host.frame(subject, az, el, HOME_FILL);
    }
    return (this.home = { ...ret, preset: far ? null : ret.preset, pos: pose.pos, target: pose.target, subject, free: pose.free });
  }

  private shotPose(name: Shot, u: number): { pose: Pose; pts: Vector3[] | undefined } {
    if (name === 'home') {
      let hm = this.homeCam();
      // la llegada del otro costado vale para el final: la partida sale de donde está la cámara, sin cruzar
      if (this.farHome && this.t < this.tl.t4) hm = this.ret!;
      return { pose: { pos: hm.pos.clone(), target: hm.target.clone(), free: hm.free }, pts: hm.subject };
    }
    const { pts, c } = this.shot(name), portrait = this.host.portrait(), A = this.host.cfg.visual_details.action;
    const az = portrait ? c.az_portrait : c.az, el = portrait ? c.el_portrait : c.el;
    // el rectángulo libre de cada plano se elige una vez (no salta mientras el plano dura)
    const pose = this.host.frame(pts, az, name === 'push' ? el : this.clearEl(az, el), c.fill, this.shotFree.get(name), name === 'push');
    if (pose.free) this.shotFree.set(name, pose.free);
    // travelling lento hacia el sujeto
    pose.pos.sub(pose.target).multiplyScalar(1 + A.dolly * (1 - u)).add(pose.target);
    return { pose, pts };
  }

  private applyCamera(): void {
    if (!this.camOwned || !this.ret) return;
    const sm = shotAt(this.tl, this.t, this.host.cfg.visual_details.action.camera_fly);
    const a = this.shotPose(sm.from, sm.uFrom);
    let pos = a.pose.pos, target = a.pose.target, pts = a.pts, free = a.pose.free;
    if (sm.mix > 0) {
      const b = this.shotPose(sm.to, sm.uTo);
      // entre planos sube un poco: no roza la máquina
      const lift = Math.sin(Math.PI * sm.mix) * 0.12 * pos.distanceTo(b.pose.pos);
      pos = pos.lerp(b.pose.pos, sm.mix);
      pos.y += lift;
      target = target.lerp(b.pose.target, sm.mix);
      if (sm.mix > 0.5) { pts = b.pts; free = b.pose.free; }
    }
    this.host.setCamera(pos, target);
    if (pts) this.host.subject(pts, free);
  }

  // ---------- mallas ----------

  private build(): void {
    const h = this.host, p = this.plan, b = p.body, r = p.rear, lib = h.lib(), env = h.env(), tier = h.tier();
    const V = h.cfg.visual_details, A = V.action, T = V.trailer;
    lib.setLoad(r.load);
    const root = new Group();
    root.name = 'action';
    const sh = tier.shadows;

    // carga dentro de la caja: bloque con el lomo abombado; x local de −1 (fondo) a 0 (pared corrediza)
    const crown = p.cover === 'none' ? T.load_crown : 0.03;
    const nx = 28, nz = 10, hz = b.halfIn - 0.02, fill = b.topY - b.floorY - (p.cover === 'none' ? 0.1 : 0.16);
    const g = new BoxGeometry(1, 1, 2 * hz, nx, 1, nz).translate(-0.5, 0.5, 0);
    const pos = g.attributes.position;
    const loadTop = new Float32Array(pos.count), loadU = new Float32Array(pos.count).fill(-1);
    for (let i = 0; i < pos.count; i++) {
      if (pos.getY(i) < 0.5) continue;
      const u = -pos.getX(i), z = pos.getZ(i) / hz;
      const bump = (Math.sin(u * 31 + z * 3.3) + Math.sin(u * 17 - z * 5.1) * 0.6) * 0.035;
      // hacia el fondo la carga cae en talud contra el portón
      const end = smooth((1 - u) * 7);
      loadTop[i] = (fill + crown * (1 - z * z) + bump) * (0.55 + 0.45 * end);
      loadU[i] = u;
      pos.setY(i, loadTop[i]);
    }
    g.computeVertexNormals();
    const load = new Mesh(g, lib.m.load);
    load.castShadow = sh; load.receiveShadow = sh;
    load.name = 'action:load';
    load.position.y = b.floorY + 0.03;
    root.add(load);

    let pile: Mesh | null = null, fan: Mesh | null = null, receiver: Group | null = null, fillMesh: Mesh | null = null;
    let fanBase: Float32Array | null = null;
    const rc = p.receiver;
    if (rc) {
      // camión receptor y la carga que se junta en su caja
      receiver = buildReceiver(h.cfg, env, tier);
      receiver.position.set(rc.fromX, 0, rc.z);
      receiver.rotation.y = rc.facing < 0 ? Math.PI : 0;
      receiver.traverse((o) => o.layers.enable(EQUIP_LAYER));
      root.add(receiver);
      const fx = 14, fz = 6, fg = new BoxGeometry(2 * rc.inner.hx, 1, 2 * rc.inner.hz, fx, 1, fz).translate(0, 0.5, 0);
      const fp = fg.attributes.position;
      for (let i = 0; i < fp.count; i++) {
        if (fp.getY(i) < 0.5) continue;
        const u = fp.getX(i) / rc.inner.hx, z = fp.getZ(i) / rc.inner.hz;
        // lomo en el medio, más bajo contra las paredes
        fp.setY(i, 0.72 + 0.28 * (1 - u * u) * (1 - z * z) + (hash(i, 7) - 0.5) * 0.05);
      }
      fg.computeVertexNormals();
      fillMesh = new Mesh(fg, lib.m.load);
      fillMesh.castShadow = sh; fillMesh.receiveShadow = sh;
      fillMesh.name = 'action:fill';
      fillMesh.position.set(rc.fromX, rc.inner.floorY + 0.01, rc.z);
      root.add(fillMesh);
    } else if (r.drop === 'pile') {
      // pila: domo unitario (radio 1, alto 1) que se escala a la forma final
      // talud irregular (lóbulos y derrumbes) y, alrededor, un faldón bajo de borde desparejo
      const rings = 11, sect = tier.tier === 'low' ? 28 : 56, pp: number[] = [0, 0.97, 0], uv: number[] = [0.5, 0.5], idx: number[] = [];
      for (let i = 1; i <= rings; i++) for (let k = 0; k < sect; k++) {
        const skirt = i === rings, u = skirt ? 1 : i / (rings - 1), a = (k / sect) * Math.PI * 2, ca = Math.cos(a);
        // hacia el remolque (cos > 0) el borde queda prolijo: no se mete bajo la cola
        const free = 1 - 0.85 * Math.max(0, ca);
        const lobes = Math.sin(a * 3 + 1.3) * 0.075 + Math.sin(a * 5 + 0.4) * 0.05 + Math.sin(a * 9 + 2.1) * 0.025;
        const wob = 1 + lobes * u * free + (skirt ? (0.1 + 0.16 * hash(k, 21)) * free : 0);
        const slump = 1 - 0.13 * Math.max(0, Math.sin(a * 2 + 0.7)) * Math.sin(Math.PI * Math.min(1, u));
        const n = (hash(i * 31 + k, 8) - 0.5) * (u < 1 ? 0.085 : 0.02);
        const y = skirt ? 0 : u >= 1 ? 0.012 + 0.03 * hash(k, 22) : Math.max(0.01, pileProfile(u) * slump * (0.97 + 0.03 * Math.cos(a * 2)) + n);
        pp.push(ca * u * wob, y, Math.sin(a) * u * wob);
        uv.push(0.5 + ca * u * wob * 2.2, 0.5 + Math.sin(a) * u * wob * 2.2);
      }
      for (let k = 0; k < sect; k++) idx.push(0, 1 + ((k + 1) % sect), 1 + k);
      for (let i = 1; i < rings; i++) for (let k = 0; k < sect; k++) {
        const a = 1 + (i - 1) * sect + k, bq = 1 + (i - 1) * sect + ((k + 1) % sect), c = a + sect, d = bq + sect;
        idx.push(a, bq, c, bq, d, c);
      }
      const pg = new BufferGeometry();
      pg.setAttribute('position', new Float32BufferAttribute(pp, 3));
      pg.setAttribute('uv', new Float32BufferAttribute(uv, 2));
      pg.setIndex(idx);
      pg.computeVertexNormals();
      pile = new Mesh(pg, lib.m.load);
      pile.castShadow = sh; pile.receiveShadow = sh;
      pile.name = 'action:pile';
      pile.position.set(r.pile.x, GROUND_Y + 0.02, r.pile.z);
      pile.layers.enable(EQUIP_LAYER);
      root.add(pile);
    } else {
      // franja esparcida, fija al suelo: va desde donde cayó el primer material hasta donde llega el equipo. Cada
      // cuadro se destapa lo que el abanico ya cubrió (alfa por vértice); el tono de cada vértice queda fijo
      const nu = 30, nv = 46, fp: number[] = [], fuv: number[] = [], fc: number[] = [], fi: number[] = [];
      const reach = fanReach(p), x1 = r.outlet.x - 0.3 + A.spread_travel, len = reach + 1.5 + A.spread_travel;
      for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
        const u = (i / nu) * 2 - 1, x = x1 - (j / nv) * len, z = u * r.fan.halfWidth;
        fp.push(x, GROUND_Y + 0.014, z);
        fuv.push(x / 4.5, z / 4.5);
        const tone = 0.82 + 0.3 * hash(j * 31 + i, 12);
        fc.push(tone, tone, tone, 0);
      }
      for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const q = j * (nu + 1) + i; fi.push(q, q + nu + 1, q + 1, q + 1, q + nu + 1, q + nu + 2); }
      const fg = new BufferGeometry();
      fg.setAttribute('position', new Float32BufferAttribute(fp, 3));
      fg.setAttribute('uv', new Float32BufferAttribute(fuv, 2));
      fg.setAttribute('color', new Float32BufferAttribute(fc, 4));
      fg.setIndex(fi);
      fg.computeVertexNormals();
      (env.m.spread as MeshStandardMaterial).color.set(V.colors.load_manure);
      fan = new Mesh(fg, env.m.spread);
      fan.receiveShadow = sh;
      fan.renderOrder = -3;
      fan.userData.noAO = true;
      fan.name = 'action:fan';
      fan.frustumCulled = false;
      (fan.material as MeshStandardMaterial).opacity = 0.94;
      fanBase = new Float32Array(fp);
      root.add(fan);
    }

    // material en el aire: suelto, chico, achatado e irregular (más cantidad cuanto más fino), con el tono variado
    const L = LUMPS[r.load], low = tier.tier === 'low';
    const count = Math.round(A.particles * L.count * (low ? 0.5 : 1));
    const lg = (r.load === 'beet' ? beetGeometry() : clodGeometry(low)).scale(A.lump * L.size, A.lump * L.size, A.lump * L.size);
    const tint = new Color(), tone = (i: number, c: number) => L.tone[0] + (L.tone[1] - L.tone[0]) * hash(i, c);
    const shade = (im: InstancedMesh) => {
      for (let i = 0; i < im.count; i++) { const t = tone(i, 51); im.setColorAt(i, tint.setRGB(t, t * (0.94 + 0.08 * hash(i, 52)), t * (0.86 + 0.14 * hash(i, 53)))); }
    };
    const lumps = new InstancedMesh(lg, lib.m.load, count);
    shade(lumps);
    lumps.castShadow = false;
    lumps.frustumCulled = false;
    lumps.userData.noAO = true;
    lumps.name = 'action:lumps';
    root.add(lumps);

    // pila de remolacha: hecha de los mismos bultos que caen de la cinta
    let beets: InstancedMesh | null = null;
    const beetSpots: number[][] = [];
    if ((pile || rc) && r.load === 'beet') {
      // sobre la pila (domo unitario) o sobre la carga de la caja del camión (−1 a 1 a lo largo y a lo ancho)
      const n = pile ? (low ? 1700 : 3400) : low ? 320 : 700;
      for (let i = 0; i < n; i++) {
        const [x, y, z] = pile ? pileDome(hash(i, 61) * Math.PI * 2, Math.sqrt(hash(i, 62)) * 1.02) : [hash(i, 61) * 2 - 1, 0, hash(i, 62) * 2 - 1];
        beetSpots.push([x, y, z, 0.7 + 0.45 * hash(i, 63), hash(i, 64) * 6.28, hash(i, 65) * 6.28]);
      }
      beets = new InstancedMesh(lg, lib.m.load, n);
      shade(beets);
      beets.castShadow = false; beets.receiveShadow = sh;
      beets.frustumCulled = false;
      beets.userData.noAO = true;
      beets.name = 'action:beets';
      beets.visible = false;
      root.add(beets);
    }
    // y sobre la carga de la caja (la misma remolacha adentro, en el aire y en la pila)
    let boxBeets: InstancedMesh | null = null;
    const boxSpots: number[][] = [];
    if (r.load === 'beet') {
      const n = Math.round((low ? 34 : 62) * (b.x1 - b.x0));
      for (let i = 0; i < n; i++) boxSpots.push([hash(i, 71), hash(i, 72) * 2 - 1, 0.7 + 0.45 * hash(i, 73), hash(i, 74) * 6.28, hash(i, 75) * 6.28]);
      boxBeets = new InstancedMesh(lg, lib.m.load, n);
      shade(boxBeets);
      boxBeets.castShadow = false; boxBeets.receiveShadow = sh;
      boxBeets.frustumCulled = false;
      boxBeets.userData.noAO = true;
      boxBeets.name = 'action:box-beets';
      root.add(boxBeets);
    }
    const loadH = (u: number, z: number) => (fill + crown * (1 - z * z)) * (0.55 + 0.45 * smooth((1 - u) * 7));

    h.scene.add(root);
    // material desparramado al pie de la pila (no del lado del remolque)
    let scatter: InstancedMesh | null = null;
    const spots: number[][] = [];
    if (pile) {
      const n = (low ? 70 : 150) * (r.load === 'beet' ? 1 : 3);
      for (let i = 0; spots.length < n && i < n * 3; i++) {
        const a = hash(i, 31) * Math.PI * 2;
        if (Math.cos(a) > 0.55) continue;
        spots.push([a, 0.96 + 0.42 * hash(i, 32) ** 2, r.load === 'beet' ? 0.75 + 0.4 * hash(i, 33) : 0.7 + 1.1 * hash(i, 33), hash(i, 34) * 6.28]);
      }
      scatter = new InstancedMesh(lg, lib.m.load, spots.length);
      shade(scatter);
      scatter.castShadow = false; scatter.receiveShadow = sh;
      scatter.frustumCulled = false;
      scatter.userData.noAO = true;
      scatter.name = 'action:scatter';
      scatter.count = 0;
      root.add(scatter);
    }
    this.parts = { root, load, pile, fan, lumps, count, receiver, fill: fillMesh, scatter, spots, fanBase, loadTop, loadU, beets, beetSpots, beetK: -1, boxBeets, boxSpots, loadH, loadHz: hz };
    h.extentChanged();
  }

  private apply(): void {
    const parts = this.parts, rig = this.host.rig();
    if (!parts || !rig) return;
    const p = this.plan, b = p.body, T = this.host.cfg.visual_details.trailer;
    const pose = this.pose();
    rig.setPose(pose.open, pose.s1, pose.s2);
    if (pose.phase !== this.phase) { this.phase = pose.phase; if (this.state !== 'done') this.emit(); }

    // carga: de la pared corrediza al fondo; al final queda un resto que se vacía
    const wallFace = b.wallX - T.wall_t - b.travel * (pose.s1 + pose.s2) / 2;
    const left = 1 - pose.unloaded;
    parts.load.visible = left > 0.004;
    parts.load.position.x = wallFace;
    const len = Math.max(0.01, wallFace - b.x0 - 0.02);
    parts.load.scale.set(len, left > 0.12 ? 1 : 0.35 + 0.65 * (left / 0.12), 1);
    if (parts.boxBeets) {
      const bt = parts.boxBeets, r0 = this.host.cfg.visual_details.action.lump * LUMPS.beet.size, sy = parts.load.scale.y;
      for (let i = 0; i < parts.boxSpots.length; i++) {
        const [u, z, size, ry, rx] = parts.boxSpots[i];
        this.m4.makeRotationY(ry).multiply(this.m4b.makeRotationX(rx)).scale(this.v.set(size, size, size));
        this.m4.setPosition(wallFace - u * len, parts.load.position.y + parts.loadH(u, z) * sy + r0 * size * 0.15, z * (parts.loadHz - r0));
        bt.setMatrixAt(i, this.m4);
      }
      bt.visible = parts.load.visible;
      bt.instanceMatrix.needsUpdate = true;
    }
    if (p.rear.unit === 'tailgate') {
      // portón abierto: la carga no sale como un bloque; se desmorona en talud hacia el borde del piso
      const lp = parts.load.geometry.attributes.position, top = parts.loadTop, lu = parts.loadU;
      for (let i = 0; i < lp.count; i++) {
        if (lu[i] < 0) continue;
        // talud desparejo a lo ancho, con lomos
        const z = lp.getZ(i), dx = (1 - lu[i]) * len;
        const cap = SLUMP.lip * (1 + 0.6 * Math.sin(z * 4.1 + 0.6)) + dx * SLUMP.slope * (1 + 0.16 * Math.sin(z * 2.3 + 1.1) + 0.1 * Math.sin(z * 5.2 + dx * 2.6)) + 0.05 * Math.sin(dx * 7.3 + z * 3.1);
        lp.setY(i, top[i] - Math.max(0, top[i] - cap) * pose.open);
      }
      lp.needsUpdate = true;
      parts.load.geometry.computeVertexNormals();
    }

    const k = pileScale(pose.unloaded);
    if (parts.pile) {
      const s = p.rear.pile, cx = pileCentreX(p, k);
      parts.pile.visible = k > 0.02;
      parts.pile.position.x = cx;
      parts.pile.scale.set(s.rx * k, Math.max(0.001, s.h * k), s.rz * k);
      if (parts.scatter) {
        // lo desparramado acompaña el borde de la pila y aparece de a poco
        const sc = parts.scatter, n = Math.round(parts.spots.length * smooth((k - 0.12) / 0.5));
        for (let i = 0; i < n; i++) {
          const [a, rho, size, rot] = parts.spots[i];
          this.m4.makeRotationY(rot).scale(this.v.set(size, size * 0.6, size)).setPosition(cx + Math.cos(a) * s.rx * k * rho, GROUND_Y + 0.02 * size, s.z + Math.sin(a) * s.rz * k * rho);
          sc.setMatrixAt(i, this.m4);
        }
        sc.count = n;
        sc.instanceMatrix.needsUpdate = true;
      }
      if (parts.beets && parts.beetK !== k) {
        // (con camión receptor las remolachas van sobre su carga: más abajo)
        // las remolachas siguen a la pila mientras crece (medio hundidas en ella)
        const bt = parts.beets, r0 = this.host.cfg.visual_details.action.lump * LUMPS.beet.size;
        for (let i = 0; i < parts.beetSpots.length; i++) {
          const [x, y, z, size, ry, rx] = parts.beetSpots[i];
          this.m4.makeRotationY(ry).multiply(this.m4b.makeRotationX(rx)).scale(this.v.set(size, size, size));
          this.m4.setPosition(cx + x * s.rx * k, GROUND_Y + 0.02 + Math.max(0, y * s.h * k - r0 * size * 0.25), s.z + z * s.rz * k);
          bt.setMatrixAt(i, this.m4);
        }
        bt.visible = k > 0.02;
        bt.instanceMatrix.needsUpdate = true;
        parts.beetK = k;
      }
    }
    // con los esparcidores el conjunto avanza: el suelo corre hacia atrás y la franja queda sobre él
    const A = this.host.cfg.visual_details.action, d = travelAt(this.tl, p, this.t, A.spread_travel);
    this.host.travel(d);
    if (parts.fan && parts.fanBase) {
      const base = parts.fanBase, col = parts.fan.geometry.attributes.color, reach = fanReach(p);
      const front = p.rear.outlet.x - 0.3 + d, amount = smooth(pose.unloaded * 9), tail = base[base.length - 3];
      for (let i = 0, n = base.length / 3; i < n; i++) {
        // distancia detrás de los rotores: se abre hasta el ancho de trabajo y de ahí queda una franja pareja,
        // con el borde difuso; carga más cuanto más material ya cayó ahí
        const sx = front - base[i * 3], az = Math.abs(base[i * 3 + 2]);
        let a = 0;
        if (sx > 0) {
          // bordes irregulares: el semiancho y el arranque varían de a tramos (ruido suave, fijo al suelo), el borde
          // se desvanece en un cuarto del ancho y el centro queda más cargado que los costados
          const wave = (v: number, seed: number) => { const q = Math.floor(v), fr = smooth(v - q); return hash(q, seed) * (1 - fr) + hash(q + 1, seed) * fr; };
          const bx = base[i * 3], bz = base[i * 3 + 2];
          const half = fanHalfAt(p, sx) * (0.88 + 0.14 * wave(bx / 2.3 + (bz > 0 ? 40 : 0), 5)), edge = Math.max(0.4, half * 0.26);
          const start = tail + 3.2 * wave(bz / 1.9, 9), dense = 1 - 0.3 * Math.min(1, az / half) ** 2;
          a = (1 - smooth((az - (half - edge)) / edge)) * smooth(sx / 1.2) * (0.35 + 0.65 * smooth(sx / reach)) * smooth((bx - start) / 2.5) * dense * amount;
        }
        // lo ya esparcido no se borra (al volver, la descarga no retrocede)
        if (a > col.getW(i)) col.setW(i, a);
      }
      col.needsUpdate = true;
      parts.fan.position.x = -d;
    }
    const rc = p.receiver;
    if (rc && parts.receiver && parts.fill) {
      const x = receiverX(this.tl, p, this.t);
      // las ruedas del camión giran mientras entra (si el modelo las ofrece sueltas)
      wheels.spinWheels?.(parts.receiver, (x - parts.receiver.position.x) * rc.facing);
      parts.receiver.position.x = x;
      parts.fill.position.x = x;
      parts.fill.visible = pose.unloaded > 0.004;
      const fh = Math.max(0.01, receiverFill(p, pose.unloaded) - rc.inner.floorY);
      parts.fill.scale.y = fh;
      if (parts.beets) {
        // remolachas sobre la carga de la caja: siguen su lomo mientras sube
        const bt = parts.beets, r0 = this.host.cfg.visual_details.action.lump * LUMPS.beet.size;
        for (let i = 0; i < parts.beetSpots.length; i++) {
          const [u, , w, size, ry, rx] = parts.beetSpots[i];
          this.m4.makeRotationY(ry).multiply(this.m4b.makeRotationX(rx)).scale(this.v.set(size, size, size));
          this.m4.setPosition(x + u * (rc.inner.hx - r0), rc.inner.floorY + 0.01 + fh * (0.72 + 0.28 * (1 - u * u) * (1 - w * w)) + r0 * size * 0.2, rc.z + w * (rc.inner.hz - r0));
          bt.setMatrixAt(i, this.m4);
        }
        bt.visible = parts.fill.visible && fh > r0;
        bt.instanceMatrix.needsUpdate = true;
      }
    }

    // material en el aire
    const cfg = this.host.cfg, m = this.m4, sc = this.v, lmin = LUMPS[p.rear.load].min;
    for (let i = 0; i < parts.count; i++) {
      const cycle = 0.9 + hash(i, 5) * 0.9, tau = ((this.t / cycle + hash(i, 4)) % 1);
      const on = pose.flow > hash(i, 6) * 0.98;
      const q = on ? particleAt(cfg, p, i, tau, k, pose.unloaded) : null;
      if (!q) { m.makeScale(0, 0, 0); m.setPosition(0, -5, 0); }
      else {
        // tamaño variable (los más grandes son pocos), dando vueltas sobre dos ejes
        const s = lmin + (1 - lmin) * hash(i, 9) ** 1.6;
        m.makeRotationY(i * 1.7 + tau * 3).multiply(this.m4b.makeRotationX(i + tau * 5)).scale(sc.set(s, s * (0.7 + 0.3 * hash(i, 10)), s * (0.75 + 0.25 * hash(i, 11))));
        m.setPosition(q.x, q.y, q.z);
      }
      parts.lumps.setMatrixAt(i, m);
    }
    parts.lumps.instanceMatrix.needsUpdate = true;
    this.applyCamera();
  }
}
