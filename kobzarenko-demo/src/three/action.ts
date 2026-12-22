// "See it in action": ciclo corto de una carga. La mezcla sale por la cola de la cinta, viaja sobre la banda,
// cae por la manga y forma un montón en la caja del vehículo. Geometría propia (cinta de mezcla, chorro y montón)
// con un único material de hormigón fresco; nada depende de las mallas de la planta: las posiciones salen del plan
// (action-plan.ts). La escena sigue dibujando a demanda: tick() pide frames solo mientras la secuencia corre.
import { BufferAttribute, BufferGeometry, Color, DoubleSide, Group, Mesh, MeshStandardMaterial, Vector3, type Object3D, type Scene, type Texture } from 'three';
import type { FiboConfig } from '../config/types';
import {
  batchVolume, buildTimeline, computeAnchors, noise2, pileHeight, sampleTimeline, smooth, solvePile, SOCK,
  type ActionAnchors, type ActionFrame, type BedSpec, type ConveyorPoints, type PileShape, type Timeline,
} from './action-plan';
import type { ActionApi, ActionEvent, ActionPhase, ActionState } from './action-types';
import type { Plan } from './plan';
import type { TierSettings } from './quality';
import { noiseTexture } from './textures';

/** Lo que la secuencia necesita de la escena (lo implementa FiboScene). */
export interface ActionHost {
  readonly cfg: FiboConfig;
  readonly scene: Scene;
  plan(): Plan;
  /** Ángulo actual de la cinta (rad). */
  rigAngle(): number;
  tier(): TierSettings;
  /** Caja de carga del vehículo que está en escena. */
  bed(): BedSpec;
  /** Anclajes exportados por la cinta para su ángulo actual (null si todavía no hay cinta). */
  conveyor(): ConveyorPoints | null;
  reduced(): boolean;
  aspect(): number;
  requestRender(): void;
  shadowsDirty(): void;
  beltMap(): Texture | null;
  compile(o: Object3D): Promise<void>;
  getCamera(): { pos: Vector3; target: Vector3; preset: string | null };
  setCamera(pos: Vector3, target: Vector3): void;
  flyTo(pos: Vector3, target: Vector3, preset: string | null): void;
  /** Encuadra los puntos desde una dirección (azimut y elevación en grados). */
  frame(pts: Vector3[], azDeg: number, elDeg: number, fill: number): { pos: Vector3; target: Vector3 };
  /** El vehículo tiene que mostrarse u ocultarse otra vez (cambió `needsVehicle`). */
  vehicleChanged(): void;
  emit(e: ActionEvent): void;
}

/** Hormigón fresco: gris húmedo con brillo (color de escena, no dato del producto). */
const CONCRETE = { color: '#85867d', roughness: 0.4, bump: 1.1 };
/** Entrada de cámara (s). */
const CAM_IN = 1.3;
const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

function grid(nx: number, nz: number, flip = false): { geom: BufferGeometry; pos: Float32Array; uv: Float32Array } {
  const pos = new Float32Array(nx * nz * 3), uv = new Float32Array(nx * nz * 2);
  const idx: number[] = [];
  for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const a = j * nx + i, b = a + 1, c = a + nx, d = c + 1;
    if (flip) idx.push(a, b, c, b, d, c); else idx.push(a, c, b, b, c, d);
  }
  const geom = new BufferGeometry();
  geom.setAttribute('position', new BufferAttribute(pos, 3));
  geom.setAttribute('uv', new BufferAttribute(uv, 2));
  geom.setIndex(idx);
  return { geom, pos, uv };
}

function touch(g: BufferGeometry): void {
  g.attributes.position.needsUpdate = true;
  g.attributes.uv.needsUpdate = true;
  g.computeVertexNormals();
  g.computeBoundingSphere();
}

/** Montón en la caja: campo de alturas sobre el piso interior, con grumos; fuera del pie queda bajo el piso. */
class Pile {
  readonly mesh: Mesh;
  private readonly g: ReturnType<typeof grid>;
  constructor(mat: MeshStandardMaterial, private readonly nx: number, private readonly nz: number) {
    this.g = grid(nx, nz);
    this.mesh = new Mesh(this.g.geom, mat);
    this.mesh.frustumCulled = false;
  }
  update(a: ActionAnchors, s: PileShape, ax: number, az: number): void {
    const { nx, nz } = this, { pos, uv } = this.g, b = a.bed;
    this.mesh.position.set(b.x, b.floorY, b.z);
    this.mesh.visible = s.H > 0.004;
    if (!this.mesh.visible) return;
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const x = -b.halfW + (2 * b.halfW * i) / (nx - 1), z = -b.halfL + (2 * b.halfL * j) / (nz - 1);
      const h = pileHeight(s, x - ax, z - az);
      const k = (j * nx + i) * 3;
      // grumos: relieve grande que crece con el montón + grano fino; el pie se hunde bajo el piso (borde limpio)
      const lump = (noise2(x * 2.2 + 7, z * 2.2) - 0.5) * 0.075 * Math.min(1, h / 0.14) + (noise2(x * 7, z * 7 + 3) - 0.5) * 0.014 * Math.min(1, h / 0.05);
      pos[k] = x; pos[k + 1] = h > 0.003 ? Math.max(0.004, h + lump) : -0.03; pos[k + 2] = z;
      const q = (j * nx + i) * 2;
      uv[q] = x * 0.9; uv[q + 1] = z * 0.9;
    }
    touch(this.g.geom);
  }
}

/** Mezcla sobre la banda: cinta con sección de lomo que sigue la artesa; los grumos viajan con la banda. */
class BeltLoad {
  readonly group = new Group();
  private readonly mesh: Mesh;
  private readonly g: ReturnType<typeof grid>;
  private static readonly K = 7;
  constructor(mat: MeshStandardMaterial, private readonly n: number) {
    this.g = grid(BeltLoad.K, n, true);
    this.mesh = new Mesh(this.g.geom, mat);
    this.mesh.frustumCulled = false;
    this.group.add(this.mesh);
  }
  update(a: ActionAnchors, f: ActionFrame): void {
    this.group.position.set(a.inlet.x, a.inlet.y, a.inlet.z);
    this.group.rotation.z = a.angle;
    this.mesh.visible = f.loadTo > f.loadFrom + 0.02;
    if (!this.mesh.visible) return;
    const { n } = this, K = BeltLoad.K, { pos, uv } = this.g;
    const L = a.beltLength, bw = a.beltWidth;
    const c = bw * 0.22, wl = bw * 0.37, tan = Math.tan((SOCK.troughDeg * Math.PI) / 180), tr = Math.min(0.7, L * 0.12);
    const hmax = 0.105 * bw;
    for (let j = 0; j < n; j++) {
      const x = (L * j) / (n - 1);
      const m = smooth((x - f.loadFrom) / 0.35) * smooth((f.loadTo - x) / 0.45);
      const trough = smooth(x / tr) * smooth((L - x) / tr);
      const wob = 0.72 + 0.56 * noise2((x - f.travel) * 2.4, 1.5);
      for (let i = 0; i < K; i++) {
        const u = (i / (K - 1)) * 2 - 1, z = u * wl * (0.55 + 0.45 * m);
        const belt = trough * Math.max(0, Math.abs(z) - c) * tan;
        const lens = hmax * m * wob * (1 - u * u) ** 0.8 * (0.85 + 0.3 * noise2((x - f.travel) * 6, u * 2.2 + 9));
        const k = (j * K + i) * 3;
        pos[k] = x; pos[k + 1] = m > 0.01 ? belt + lens + 0.004 : -0.012; pos[k + 2] = z;
        const q = (j * K + i) * 2;
        uv[q] = (x - f.travel) * 0.9; uv[q + 1] = z * 0.9;
      }
    }
    touch(this.g.geom);
  }
}

/** Chorro que cae de la manga: tubo irregular cuyos grumos bajan con la caída. Sirve también para los goteos. */
class Stream {
  readonly mesh: Mesh;
  private readonly g: ReturnType<typeof grid>;
  private static readonly I = 11;
  constructor(mat: MeshStandardMaterial, private readonly rings: number, private readonly seed: number) {
    this.g = grid(Stream.I, rings, true);
    this.mesh = new Mesh(this.g.geom, mat);
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
  }
  /** top/bottom: metros bajo la boca; anchored: el extremo superior sigue dentro de la manga; landed: toca el montón. */
  update(a: ActionAnchors, s: { top: number; bottom: number; flow: number } | null, t: number, anchored: boolean, landed: boolean): void {
    this.mesh.visible = !!s && s.bottom - s.top > 0.02;
    if (!s || !this.mesh.visible) return;
    const I = Stream.I, J = this.rings, { pos, uv } = this.g;
    const y0 = a.sock.mouthY - s.top + (anchored ? 0.14 : 0), y1 = a.sock.mouthY - s.bottom;
    const r0 = 0.135 * Math.sqrt(s.flow);
    for (let j = 0; j < J; j++) {
      const v = j / (J - 1), y = y0 + (y1 - y0) * v, d = a.sock.mouthY - y;
      // se afina al acelerar; extremos libres en punta; al tocar el montón se abre
      let r = r0 * (1 - 0.3 * Math.min(1, d / 1.6));
      if (!anchored) r *= 0.35 + 0.65 * smooth(v / 0.3);
      r *= landed ? 1 + 0.5 * smooth((v - 0.82) / 0.18) : 0.3 + 0.7 * smooth((1 - v) / 0.25);
      const sx = 0.012 * Math.sin(t * 7 + d * 3 + this.seed), sz = 0.012 * Math.cos(t * 5.3 + d * 2.4 + this.seed);
      for (let i = 0; i < I; i++) {
        const ang = (i / (I - 1)) * Math.PI * 2, ii = i % (I - 1);
        const rr = r * (0.72 + 0.56 * noise2(ii * 1.9 + this.seed, d * 3.2 - t * 9));
        const k = (j * I + i) * 3;
        pos[k] = a.sock.x + sx + Math.cos(ang) * rr; pos[k + 1] = y; pos[k + 2] = a.sock.z + sz + Math.sin(ang) * rr;
        const q = (j * I + i) * 2;
        uv[q] = (i / (I - 1)) * 0.7; uv[q + 1] = d * 0.9 - t * 3.5;
      }
    }
    touch(this.g.geom);
  }
}

interface Parts { root: Group; mat: MeshStandardMaterial; tex: Texture; pile: Pile; load: BeltLoad; stream: Stream; drips: Stream[] }

export class ActionSequence implements ActionApi {
  state: ActionState = 'idle';
  phase: ActionPhase = 'idle';
  private t = 0;
  private lastNow = 0;
  private paused = false;
  private parts: Parts | null = null;
  private a!: ActionAnchors;
  private tl!: Timeline;
  private table: PileShape[] = [];
  private bedKey = '';
  private apex = { x: 0, z: 0 };
  private volume = 0;
  private shape: PileShape = { H: 0, R: 0.05 };
  private beltBase = 0;
  private ticks = 0;
  /** La secuencia maneja la cámara (hasta que el usuario la mueva o elija otra vista). */
  private camOwned = false;
  private ret: { pos: Vector3; target: Vector3; preset: string | null } | null = null;
  private camFrom: { pos: Vector3; target: Vector3 } | null = null;
  private poseA: { pos: Vector3; target: Vector3 } | null = null;
  private poseB: { pos: Vector3; target: Vector3 } | null = null;
  private readonly v1 = new Vector3();
  private readonly v2 = new Vector3();
  private readonly v3 = new Vector3();

  constructor(private readonly host: ActionHost) {}

  get playing(): boolean { return this.state === 'playing'; }
  /** Mientras haya hormigón en escena el vehículo se muestra aunque el botón Vehicle esté apagado. */
  get needsVehicle(): boolean { return this.state !== 'idle'; }
  get time(): number { return this.t; }
  /** Alto del montón (m; 0 sin montón). */
  get heapHeight(): number { return this.state === 'idle' ? 0 : this.shape.H; }
  get duration(): number {
    if (this.state !== 'idle') return this.tl.end;
    const h = this.host;
    return buildTimeline(computeAnchors(h.cfg, h.plan(), h.rigAngle(), h.bed(), h.conveyor()), h.cfg.parts.conveyor.belt_speed_ms.value).end;
  }

  toggle(): void { if (this.playing) this.stop(); else this.play(); }

  play(): void {
    const h = this.host;
    // se vuelve a correr desde el final: la cámara regresa a donde estaba antes de la primera vez
    const keepRet = this.state !== 'idle' && this.camOwned ? this.ret : null;
    this.clear();
    this.ret = keepRet ?? h.getCamera();
    this.build();
    this.t = 0;
    this.lastNow = 0;
    this.paused = false;
    this.ticks = 0;
    this.state = 'playing';
    this.camOwned = true;
    this.camFrom = h.getCamera();
    this.beltBase = h.beltMap()?.offset.x ?? 0;
    h.vehicleChanged();
    if (h.reduced()) {
      // movimiento reducido: estado final directo, sin animación ni vuelo de cámara
      this.t = this.tl.end;
      this.state = 'done';
      this.phase = 'done';
      this.apply();
      if (this.poseB) h.setCamera(this.poseB.pos, this.poseB.target);
      h.shadowsDirty();
      this.emit(true);
      h.requestRender();
      return;
    }
    this.phase = 'batching';
    this.apply();
    this.emit();
    // los programas del material se compilan antes de que el hormigón aparezca (no hay tirón al abrir la compuerta)
    const root = this.parts!.root;
    void h.compile(root).catch(() => undefined).then(() => h.requestRender());
    h.requestRender();
  }

  /** Corta la secuencia o quita el montón. reason 'camera': el usuario eligió otra vista (la cámara no vuelve). */
  stop(reason: 'user' | 'camera' = 'user'): void {
    if (this.state === 'idle') return;
    const h = this.host;
    const back = this.camOwned && reason !== 'camera' ? this.ret : null;
    this.clear();
    this.emit();
    if (back) h.flyTo(back.pos, back.target, back.preset);
    h.requestRender();
  }

  seek(t: number): void {
    if (this.state === 'idle') this.play();
    if (this.host.reduced()) return;
    this.state = 'playing';
    this.paused = true;
    this.t = Math.min(this.tl.end, Math.max(0, t));
    if (this.t >= this.tl.end) { this.state = 'done'; this.apply(); this.setPhase('done'); this.host.shadowsDirty(); }
    this.host.requestRender();
  }

  /** La escena cambió: una secuencia en curso se corta; el montón se quita si cambió la configuración o el vehículo. */
  sceneChanged(configChanged: boolean): void {
    if (this.state === 'playing' || (this.state === 'done' && configChanged)) this.stop();
  }

  /** El usuario movió la cámara o eligió una vista: la secuencia deja de manejarla (y no la devuelve al terminar). */
  releaseCamera(): void { this.camOwned = false; }

  /** Cambió el tier: sombras según el tier nuevo. */
  refreshTier(): void {
    if (!this.parts) return;
    const sh = this.host.tier().shadows;
    this.parts.root.traverse((o) => { if ((o as Mesh).isMesh) { o.castShadow = sh; o.receiveShadow = sh; } });
  }

  /** Un paso de la secuencia; devuelve true mientras necesite frames. Lo llama el loop de la escena. */
  tick(now: number): boolean {
    if (this.state !== 'playing' || !this.parts) return false;
    if (!this.paused) {
      const dt = this.lastNow ? (now - this.lastNow) / 1000 : 0;
      this.lastNow = now;
      if (dt < 1) this.t += dt; // un hueco largo (pestaña oculta) no cuenta
    }
    this.apply();
    if (this.paused) return false;
    if (this.t >= this.tl.end) { this.finish(); return false; }
    return true;
  }

  dispose(): void { this.clear(); }

  // ---------- interno ----------

  private emit(reduced = false): void {
    this.host.emit({ state: this.state, phase: this.phase, volumeM3: this.volume || batchVolume(this.host.plan()), reduced });
  }

  private setPhase(p: ActionPhase): void {
    if (p === this.phase) return;
    this.phase = p;
    this.emit();
  }

  private finish(): void {
    const h = this.host;
    this.t = this.tl.end;
    this.state = 'done';
    this.setPhase('done');
    h.shadowsDirty();
    if (this.camOwned && this.ret) { h.flyTo(this.ret.pos, this.ret.target, this.ret.preset); this.camOwned = false; }
    h.requestRender();
  }

  private build(): void {
    const h = this.host, tier = h.tier(), low = tier.tier === 'low';
    const tex = noiseTexture(low ? 128 : 256, 77, { contrast: 0.7, speckles: 900, speckleSize: 1.5, blotches: 30 });
    const mat = new MeshStandardMaterial({ color: new Color(CONCRETE.color), roughness: CONCRETE.roughness, metalness: 0, map: tex, roughnessMap: tex, bumpMap: tex, bumpScale: CONCRETE.bump, side: DoubleSide });
    const root = new Group();
    root.name = 'action';
    const pile = new Pile(mat, low ? 17 : 29, low ? 27 : 45);
    this.readAnchors();
    const load = new BeltLoad(mat, Math.max(16, Math.min(low ? 36 : 72, Math.round(this.a.beltLength / (low ? 0.3 : 0.17)))));
    const stream = new Stream(mat, low ? 9 : 15, 1);
    const drips = [new Stream(mat, 5, 4), new Stream(mat, 5, 9)];
    root.add(pile.mesh, load.group, stream.mesh, ...drips.map((d) => d.mesh));
    this.parts = { root, mat, tex, pile, load, stream, drips };
    this.refreshTier();
    h.scene.add(root);
    this.framePoses();
  }

  private clear(): void {
    const p = this.parts;
    if (p) {
      this.host.scene.remove(p.root);
      p.root.traverse((o) => { if ((o as Mesh).isMesh) (o as Mesh).geometry.dispose(); });
      p.mat.dispose();
      p.tex.dispose();
      this.parts = null;
    }
    const was = this.state;
    this.state = 'idle';
    this.phase = 'idle';
    this.t = 0;
    this.paused = false;
    this.bedKey = '';
    this.shape = { H: 0, R: 0.05 };
    if (was !== 'idle') { this.host.vehicleChanged(); this.host.shadowsDirty(); }
  }

  /** Anclajes, línea de tiempo y tabla del montón; se rehacen si cambia la caja (p. ej. al cargarse el modelo del camión). */
  private readAnchors(): void {
    const h = this.host, bed = h.bed(), plan = h.plan(), angle = h.rigAngle();
    const key = [bed.floorY, bed.halfW, bed.halfL, bed.sideH, angle, plan.conveyor.length, plan.conveyor.inlet.x, plan.conveyor.inlet.z, plan.model.id].join();
    if (key === this.bedKey) return;
    this.bedKey = key;
    const a = this.a = computeAnchors(h.cfg, plan, angle, bed, h.conveyor());
    this.tl = buildTimeline(a, h.cfg.parts.conveyor.belt_speed_ms.value);
    this.volume = batchVolume(plan);
    const m = Math.min(0.3, bed.halfW * 0.4);
    this.apex = { x: Math.max(-bed.halfW + m, Math.min(bed.halfW - m, a.sock.x - a.bed.x)), z: 0 };
    // la cima no llega a la boca de la manga; con salidas muy bajas (manga dentro de la caja) el montón la rodea
    const maxH = Math.max(0.3, a.sock.mouthY - bed.floorY - 0.18);
    const N = 18;
    this.table = [];
    for (let i = 0; i <= N; i++) this.table.push(solvePile(bed, (this.volume * i) / N, this.apex.x, this.apex.z, maxH));
    if (this.parts) this.framePoses();
  }

  private shapeAt(fill: number): PileShape {
    const N = this.table.length - 1, f = Math.min(1, Math.max(0, fill)) * N, i = Math.min(N - 1, Math.floor(f)), k = f - i;
    const p = this.table[i], q = this.table[i + 1];
    // el primer tramo arranca con el radio del chorro (no desde un punto)
    const R0 = i === 0 ? Math.min(q.R, 0.16) : p.R;
    return { H: p.H + (q.H - p.H) * k, R: R0 + (q.R - R0) * (i === 0 ? Math.sqrt(k) : k) };
  }

  /** Encuadres: general (mezclador, cinta y caja) y de la descarga (cabezal, manga y caja). */
  private framePoses(): void {
    const h = this.host, a = this.a, plan = h.plan(), b = a.bed;
    // del lado opuesto al silo (y al kiosco): desde ahí se ven el tambor del mezclador, la cinta entera y la caja
    const side = plan.silo.z >= a.inlet.z ? -1 : 1, portrait = h.aspect() < 0.85;
    const P = (x: number, y: number, z: number) => new Vector3(x, y, z);
    const bedPts = (y0: number, y1: number) => [-1, 1].flatMap((sx) => [-1, 1].flatMap((sz) => [P(b.x + sx * b.halfW, y0, b.z + sz * b.halfL), P(b.x + sx * b.halfW, y1, b.z + sz * b.halfL)]));
    const general = [
      ...[-1, 1].flatMap((sx) => [-1, 1].flatMap((sz) => [P(a.mixer.x + sx * a.mixer.r, 0.3, a.mixer.z + sz * a.mixer.r), P(a.mixer.x + sx * a.mixer.r, a.mixer.topY + 0.5, a.mixer.z + sz * a.mixer.r)])),
      ...bedPts(0.2, b.floorY + b.sideH), P(a.sock.x + 0.6, a.sock.topY + 0.5, a.sock.z),
    ];
    const mid = 0.5;
    const close = [
      ...bedPts(0.4, b.floorY + b.sideH + 0.2), P(a.sock.x + 0.5, a.sock.topY + 0.55, a.sock.z),
      P(a.inlet.x + (a.head.x - a.inlet.x) * mid, a.inlet.y + (a.head.y - a.inlet.y) * mid + 0.3, a.inlet.z),
    ];
    this.poseA = h.frame(general, side * (portrait ? 12 : 24), portrait ? 28 : 24, 0.96);
    this.poseB = h.frame(close, side * (portrait ? 16 : 34), portrait ? 30 : 26, 0.96);
  }

  /** Lleva la escena al segundo actual. */
  private apply(): void {
    const p = this.parts;
    if (!p) return;
    this.readAnchors();
    const h = this.host, a = this.a, tl = this.tl, t = this.t;
    const topY = a.bed.floorY + this.shape.H;
    const f = sampleTimeline(tl, a, t, Math.max(0.1, a.sock.mouthY - topY + 0.04));
    this.shape = this.shapeAt(f.fill);
    p.pile.update(a, this.shape, this.apex.x, this.apex.z);
    p.load.update(a, f);
    const landed = !!f.stream && f.stream.bottom >= a.sock.mouthY - topY - 0.02;
    p.stream.update(a, f.stream, t, !!f.stream && f.stream.top <= 0, landed);
    p.drips.forEach((d, i) => d.update(a, f.drips[i] ?? null, t + i, false, false));
    const map = h.beltMap();
    if (map) map.offset.x = this.beltBase - f.travel / (h.cfg.visual_details.conveyor.pattern_period * 4);
    if (this.camOwned && this.camFrom && this.poseA && this.poseB) {
      const k = easeInOut(Math.min(1, t / CAM_IN));
      const pos = this.v1.lerpVectors(this.poseA.pos, this.poseB.pos, f.push), tg = this.v2.lerpVectors(this.poseA.target, this.poseB.target, f.push);
      h.setCamera(this.v3.lerpVectors(this.camFrom.pos, pos, k), tg.lerpVectors(this.camFrom.target, tg, k));
    }
    if (this.state === 'playing') this.setPhase(f.phase === 'done' ? 'finishing' : f.phase);
    // sombras: solo cuando hay hormigón moviéndose, y no en todos los frames
    if (t >= tl.conv && this.ticks++ % 3 === 0) h.shadowsDirty();
  }
}
