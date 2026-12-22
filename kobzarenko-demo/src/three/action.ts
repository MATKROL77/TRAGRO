// "See it in action": la descarga por empuje en dos etapas. Abre el portón (o la compuerta), la pared delantera
// y la mitad delantera del piso empujan la carga hasta la mitad, la pared sola la lleva hasta el fondo, y todo
// vuelve. La carga sale por atrás y forma una pila (o sale por el sinfín, los batidores o la cinta).
// La matemática está en action-plan.ts; acá están las mallas y el manejo de la cámara.
import { BoxGeometry, BufferGeometry, Float32BufferAttribute, Group, IcosahedronGeometry, InstancedMesh, Matrix4, Mesh, Vector3, type MeshStandardMaterial, type Object3D, type Scene } from 'three';
import type { KzConfig } from '../config/types';
import { buildTimeline, hash, particleAt, pileScale, poseAt, smooth, type ActionPose, type Timeline } from './action-plan';
import type { ActionApi, ActionEvent, ActionPhase, ActionState } from './action-types';
import { GROUND_Y } from './build-field';
import type { TrailerRig } from './build-trailer';
import type { MaterialLib } from './materials';
import { pileProfile, type Plan } from './plan';
import type { TierSettings } from './quality';

export interface ActionHost {
  cfg: KzConfig;
  scene: Scene;
  plan(): Plan;
  rig(): TrailerRig | null;
  lib(): MaterialLib;
  tier(): TierSettings;
  reduced(): boolean;
  portrait(): boolean;
  requestRender(): void;
  shadowsDirty(): void;
  compile(o: Object3D): Promise<void>;
  getCamera(): { pos: Vector3; target: Vector3; preset: string | null };
  /** Vuela a una pose; `preset` es el nombre de la vista que queda activa (null: ninguna). */
  flyTo(pos: Vector3, target: Vector3, preset: string | null): void;
  /** Pose de cámara que encuadra esos puntos desde un azimut y una elevación. */
  frame(pts: Vector3[], azDeg: number, elDeg: number, fill: number): { pos: Vector3; target: Vector3 };
  emit(e: ActionEvent): void;
}

interface Parts { root: Group; load: Mesh; pile: Mesh | null; fan: Mesh | null; lumps: InstancedMesh; count: number }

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
  private ret: { pos: Vector3; target: Vector3; preset: string | null } | null = null;
  private readonly m4 = new Matrix4();

  constructor(private readonly host: ActionHost) { this.tl = buildTimeline(host.cfg); }

  get playing(): boolean { return this.state === 'playing'; }
  get time(): number { return this.t; }
  get duration(): number { return this.tl.end; }
  /** Para pruebas: alto actual de la pila (m). */
  get pileHeight(): number { return this.parts?.pile ? this.parts.pile.scale.y : 0; }

  toggle(): void { if (this.playing) this.stop(); else this.play(); }

  play(): void {
    const h = this.host;
    if (!h.rig()) return;
    // se vuelve a correr desde el final: la cámara regresa a donde estaba antes de la primera vez
    const keepRet = this.state !== 'idle' && this.camOwned ? this.ret : null;
    this.clear();
    this.ret = keepRet ?? h.getCamera();
    this.plan = h.plan();
    this.volume = this.plan.volume;
    this.build();
    this.t = 0;
    this.lastNow = 0;
    this.paused = false;
    this.state = 'playing';
    if (h.reduced()) {
      // movimiento reducido: estado final directo, sin animación ni vuelo de cámara
      this.t = this.tl.end;
      this.state = 'done';
      this.phase = 'done';
      this.apply();
      h.shadowsDirty();
      this.emit(true);
      h.requestRender();
      return;
    }
    this.camOwned = true;
    const pose = this.cameraPose();
    h.flyTo(pose.pos, pose.target, null);
    this.camOwned = true; // flyTo no suelta la cámara
    this.phase = 'opening';
    this.apply();
    this.emit();
    void h.compile(this.parts!.root).catch(() => undefined).then(() => h.requestRender());
    h.requestRender();
  }

  /** Corta la secuencia o quita la pila. reason 'camera': el usuario eligió otra vista (la cámara no vuelve). */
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
    if (this.host.reduced() || !this.parts) return;
    this.state = 'playing';
    this.paused = true;
    this.t = Math.min(this.tl.end, Math.max(0, t));
    if (this.t >= this.tl.end) this.state = 'done';
    this.apply();
    this.host.shadowsDirty();
    this.host.requestRender();
  }

  /** La escena cambió: una secuencia en curso se corta; la pila se quita si cambió la configuración. */
  sceneChanged(configChanged: boolean): void {
    if (this.state === 'playing' || (this.state === 'done' && configChanged)) this.stop();
  }

  /** El usuario movió la cámara o eligió una vista: la secuencia deja de manejarla (y no la devuelve al terminar). */
  releaseCamera(): void { this.camOwned = false; }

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
    if (dt < 1) this.t += dt; // un hueco largo (pestaña oculta) no cuenta
    this.host.rig()?.run(Math.min(dt, 0.1), this.speed());
    if (this.t >= this.tl.end) {
      this.t = this.tl.end;
      this.state = 'done';
      this.apply();
      this.host.shadowsDirty();
      const back = this.camOwned ? this.ret : null;
      if (back) this.host.flyTo(back.pos, back.target, back.preset);
      this.camOwned = false;
      this.emit();
      return false;
    }
    this.apply();
    this.host.shadowsDirty();
    return true;
  }

  dispose(): void { this.removeParts(); }

  // ---------- interno ----------

  private pose(): ActionPose { return poseAt(this.tl, this.t); }
  /** Cuánto giran batidores, discos y banda: arrancan al abrir y paran al volver. */
  private speed(): number { const p = this.pose(); return p.phase === 'opening' ? p.open : p.phase === 'returning' ? p.open : p.phase === 'done' ? 0 : 1; }

  private emit(reduced = false): void { this.host.emit({ state: this.state, phase: this.phase, volumeM3: this.volume, reduced }); }

  private clear(): void {
    this.removeParts();
    this.host.rig()?.setPose(0, 0, 0);
    this.state = 'idle';
    this.phase = 'idle';
    this.t = 0;
    this.host.shadowsDirty();
  }

  private removeParts(): void {
    const p = this.parts;
    if (!p) return;
    p.root.removeFromParent();
    p.root.traverse((o) => { const m = o as Mesh; if (m.isMesh) m.geometry.dispose(); if ((o as InstancedMesh).isInstancedMesh) (o as InstancedMesh).dispose(); });
    this.parts = null;
  }

  /** Vista de la secuencia: de atrás y de arriba, con la caja y la zona de descarga. */
  private cameraPose(): { pos: Vector3; target: Vector3 } {
    const p = this.plan, b = p.body, r = p.rear, C = this.host.cfg.visual_details.camera.presets.action;
    const portrait = this.host.portrait();
    const back = r.drop === 'fan' ? r.outlet.x - Math.min(7, r.fan.length * 0.5) : Math.min(r.rearX, r.pile.x - r.pile.rx * 0.75);
    const half = r.drop === 'fan' ? Math.min(4.5, r.fan.halfWidth * 0.5) : Math.max(b.halfOut, r.pile.rz * 0.8);
    const front = portrait ? b.midX : b.x1;
    const pts: Vector3[] = [];
    // la pila puede quedar al costado (sinfín): el encuadre cubre la máquina y la pila
    const zc = r.drop === 'fan' ? 0 : r.pile.z;
    for (const x of [back, front]) for (const z of [Math.min(-b.halfOut, zc - half), Math.max(b.halfOut, zc + half)]) pts.push(new Vector3(x, 0, z));
    for (const x of [b.x0, front]) for (const z of [-b.halfOut, b.halfOut]) pts.push(new Vector3(x, b.topY, z));
    pts.push(new Vector3(r.outlet.x, r.topY, r.outlet.z));
    return this.host.frame(pts, portrait ? C.az_portrait : C.az, portrait ? C.el_portrait : C.el, C.fill);
  }

  private build(): void {
    const h = this.host, p = this.plan, b = p.body, r = p.rear, lib = h.lib(), tier = h.tier();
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
    for (let i = 0; i < pos.count; i++) {
      if (pos.getY(i) < 0.5) continue;
      const u = -pos.getX(i), z = pos.getZ(i) / hz;
      const bump = (Math.sin(u * 31 + z * 3.3) + Math.sin(u * 17 - z * 5.1) * 0.6) * 0.035;
      // hacia el fondo la carga cae en talud contra el portón
      const end = smooth((1 - u) * 7);
      pos.setY(i, (fill + crown * (1 - z * z) + bump) * (0.55 + 0.45 * end));
    }
    g.computeVertexNormals();
    const load = new Mesh(g, lib.m.load);
    load.castShadow = sh; load.receiveShadow = sh;
    load.name = 'action:load';
    load.position.y = b.floorY + 0.03;
    root.add(load);

    let pile: Mesh | null = null, fan: Mesh | null = null;
    if (r.drop === 'pile') {
      // pila: domo unitario (radio 1, alto 1) que se escala a la forma final
      const rings = 10, sect = tier.tier === 'low' ? 24 : 48, pp: number[] = [0, 1, 0], uv: number[] = [0.5, 0.5], idx: number[] = [];
      for (let i = 1; i <= rings; i++) for (let k = 0; k < sect; k++) {
        const u = i / rings, a = (k / sect) * Math.PI * 2;
        const wob = 1 + Math.sin(k * 0.9) * 0.03 * u + Math.sin(k * 0.37 + 1) * 0.04 * u, n = i < rings ? (hash(i * 31 + k, 8) - 0.5) * 0.07 : 0;
        pp.push(Math.cos(a) * u * wob, Math.max(0, pileProfile(u) + n), Math.sin(a) * u * wob);
        uv.push(0.5 + Math.cos(a) * u * 2.2, 0.5 + Math.sin(a) * u * 2.2);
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
      pile.position.set(r.pile.x, GROUND_Y, r.pile.z);
      root.add(pile);
    } else {
      // abanico esparcido: sector plano detrás del equipo
      const nu = 12, nv = 10, fp: number[] = [], fuv: number[] = [], fi: number[] = [];
      for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
        const u = (i / nu) * 2 - 1, v = j / nv;
        fp.push(r.outlet.x - 0.6 - v * r.fan.length, GROUND_Y + 0.012, u * (1.2 + (r.fan.halfWidth - 1.2) * Math.sqrt(v)));
        fuv.push(i / nu, v);
      }
      for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i; fi.push(a, a + 1, a + nu + 1, a + 1, a + nu + 2, a + nu + 1); }
      const fg = new BufferGeometry();
      fg.setAttribute('position', new Float32BufferAttribute(fp, 3));
      fg.setAttribute('uv', new Float32BufferAttribute(fuv, 2));
      fg.setIndex(fi);
      fg.computeVertexNormals();
      fan = new Mesh(fg, lib.m.fan);
      fan.receiveShadow = sh;
      fan.renderOrder = -3;
      fan.userData.noAO = true;
      fan.name = 'action:fan';
      root.add(fan);
    }

    const count = Math.round(A.particles * (tier.tier === 'low' ? 0.5 : 1));
    const size = A.lump * (r.load === 'beet' ? 1.2 : r.load === 'grain' ? 0.45 : 0.6);
    const lumps = new InstancedMesh(new IcosahedronGeometry(size, 0), lib.m.load, count);
    lumps.castShadow = false;
    lumps.frustumCulled = false;
    lumps.name = 'action:lumps';
    root.add(lumps);

    h.scene.add(root);
    this.parts = { root, load, pile, fan, lumps, count };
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
    parts.load.scale.set(Math.max(0.01, wallFace - b.x0 - 0.02), left > 0.12 ? 1 : 0.35 + 0.65 * (left / 0.12), 1);

    const k = pileScale(pose.unloaded);
    if (parts.pile) {
      const s = p.rear.pile;
      parts.pile.visible = k > 0.02;
      parts.pile.scale.set(s.rx * k, Math.max(0.001, s.h * k), s.rz * k);
    }
    if (parts.fan) (parts.fan.material as MeshStandardMaterial).opacity = 0.9 * smooth(pose.unloaded * 1.4);

    // material en el aire
    const cfg = this.host.cfg, m = this.m4;
    for (let i = 0; i < parts.count; i++) {
      const cycle = 0.9 + hash(i, 5) * 0.9, tau = ((this.t / cycle + hash(i, 4)) % 1);
      const on = pose.flow > hash(i, 6) * 0.98;
      const q = on ? particleAt(cfg, p, i, tau, k) : null;
      if (!q) { m.makeScale(0, 0, 0); m.setPosition(0, -5, 0); }
      else { const s = 0.6 + hash(i, 9) * 0.8; m.makeRotationX(i).scale(new Vector3(s, s * 0.8, s)); m.setPosition(q.x, q.y, q.z); }
      parts.lumps.setMatrixAt(i, m);
    }
    parts.lumps.instanceMatrix.needsUpdate = true;
  }
}
