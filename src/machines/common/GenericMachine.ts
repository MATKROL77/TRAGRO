/**
 * Base de los modelos procedurales de las máquinas nuevas (cabezal, pulverizadora, tolva, mixer).
 * Misma interfaz que usa el visor con la sembradora: raíz, anclas, pose (trabajo ↔ transporte), calcomanía,
 * enganche y caja para encuadrar. Las piezas estáticas se agrupan por material (pocas llamadas de dibujo).
 */
import * as THREE from 'three';
import type { Configuration } from '../../domain/types';
import type { MaterialSet } from '../../three/materials';
import { cylinderX, mergeAll, roundedBox, wheelSet, type WheelGeos } from '../seeder/parts';

export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const smooth = (t: number) => t * t * (3 - 2 * t);
export const clamp01 = (t: number) => Math.max(0, Math.min(1, t));
/** fase t de [a, b] reescalada a 0..1 con suavizado */
export const phase = (t: number, a: number, b: number) => smooth(clamp01((t - a) / (b - a)));

let decalMatShared: THREE.MeshStandardMaterial | null = null;
export const decalMaterial = (texture: THREE.Texture) => {
  if (!decalMatShared) decalMatShared = new THREE.MeshStandardMaterial({ map: texture, transparent: true, roughness: 0.35, metalness: 0, polygonOffset: true, polygonOffsetFactor: -2, depthWrite: false });
  else if (decalMatShared.map !== texture) decalMatShared.map = texture;
  return decalMatShared;
};
let decalGeo: THREE.PlaneGeometry | null = null;

const wheelCache = new Map<string, WheelGeos>();
/** Juego de geometrías de rueda compartido (no se libera al reconstruir). */
export function sharedWheel(R: number, W: number, outward: number): WheelGeos {
  const k = `${R.toFixed(3)}|${W.toFixed(3)}|${outward}`;
  let w = wheelCache.get(k);
  if (!w) {
    w = wheelSet(R, W, { outward, rimR: R * 0.56 });
    wheelCache.set(k, w);
  }
  return w;
}

/** Acumula geometrías estáticas por material y las convierte en una malla por material. */
export class Batch {
  private byMat = new Map<THREE.Material, THREE.BufferGeometry[]>();
  private noShadow = new Set<THREE.Material>();
  constructor(
    public parent: THREE.Object3D,
    private owner: GenericMachine,
  ) {}
  add(geo: THREE.BufferGeometry, mat: THREE.Material, pos?: THREE.Vector3, rot?: THREE.Euler | [number, number, number], scale?: THREE.Vector3): this {
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    if (rot) q.setFromEuler(Array.isArray(rot) ? new THREE.Euler(...rot) : rot);
    m.compose(pos ?? V(), q, scale ?? V(1, 1, 1));
    geo.applyMatrix4(m);
    const list = this.byMat.get(mat) ?? [];
    list.push(geo);
    this.byMat.set(mat, list);
    return this;
  }
  box(w: number, h: number, d: number, mat: THREE.Material, pos: THREE.Vector3, rot?: [number, number, number], r = 0.02): this {
    return this.add(roundedBox(w, h, d, r), mat, pos, rot);
  }
  /** barra entre dos puntos (sección circular o cuadrada) */
  bar(a: THREE.Vector3, b: THREE.Vector3, r: number, mat: THREE.Material, square = false): this {
    const len = a.distanceTo(b);
    const g = square ? new THREE.BoxGeometry(r * 2, len, r * 2) : new THREE.CylinderGeometry(r, r, len, 10);
    const q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), b.clone().sub(a).normalize());
    g.applyQuaternion(q);
    g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
    return this.add(g, mat);
  }
  noShadowFor(mat: THREE.Material) {
    this.noShadow.add(mat);
    return this;
  }
  flush(): THREE.Mesh[] {
    const out: THREE.Mesh[] = [];
    for (const [mat, geos] of this.byMat) {
      const g = mergeAll(geos);
      geos.forEach((x) => x.dispose());
      this.owner.track(g);
      const mesh = new THREE.Mesh(g, mat);
      mesh.castShadow = !this.noShadow.has(mat);
      mesh.receiveShadow = true;
      this.parent.add(mesh);
      out.push(mesh);
    }
    this.byMat.clear();
    return out;
  }
}

export abstract class GenericMachine {
  abstract readonly family: string;
  root = new THREE.Group();
  anchors: Record<string, THREE.Object3D> = {};
  state = { poseT: 0, distance: 0 };
  /** animación de trabajo (0..1): descarga, mezcla… la maneja la escena Campo */
  workT = 0;
  protected geoms: THREE.BufferGeometry[] = [];
  protected decalMeshes: THREE.Mesh[] = [];
  protected wheels: { obj: THREE.Object3D; r: number }[] = [];
  private lastPose = -1;
  private lastDist = -1;

  constructor(
    protected cfg: Configuration,
    protected mats: MaterialSet,
  ) {
    this.root.name = `machine-${cfg.family}`;
  }

  track<T extends THREE.BufferGeometry>(g: T): T {
    this.geoms.push(g);
    return g;
  }
  batch(parent: THREE.Object3D = this.root) {
    return new Batch(parent, this);
  }
  group(parent: THREE.Object3D = this.root, pos?: THREE.Vector3, name = ''): THREE.Group {
    const g = new THREE.Group();
    g.name = name;
    if (pos) g.position.copy(pos);
    parent.add(g);
    return g;
  }
  anchor(name: string, parent: THREE.Object3D, pos: THREE.Vector3): THREE.Object3D {
    const o = new THREE.Object3D();
    o.name = name;
    o.position.copy(pos);
    parent.add(o);
    this.anchors[name] = o;
    return o;
  }
  /** malla suelta (piezas animadas) */
  mesh(geo: THREE.BufferGeometry, mat: THREE.Material, parent: THREE.Object3D, pos?: THREE.Vector3, rot?: [number, number, number], cast = true): THREE.Mesh {
    this.track(geo);
    const m = new THREE.Mesh(geo, mat);
    if (pos) m.position.copy(pos);
    if (rot) m.rotation.set(...rot);
    m.castShadow = cast;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  }
  /** rueda agrícola completa con el origen en el eje (gira sobre X); se registra para rodar */
  wheel(parent: THREE.Object3D, pos: THREE.Vector3, R: number, W: number, outward: number, roll = true): THREE.Group {
    const w = sharedWheel(R, W, outward);
    const g = new THREE.Group();
    g.position.copy(pos);
    const parts: [THREE.BufferGeometry, THREE.Material][] = [
      [w.tire, this.mats.tire],
      [w.lugs, this.mats.tire],
      [w.rim, this.mats.rimGrey],
      [w.metal, this.mats.galvanized],
      [w.dark, this.mats.paintDark],
    ];
    for (const [geo, mat] of parts) {
      const m = new THREE.Mesh(geo, mat);
      m.castShadow = mat !== this.mats.galvanized;
      m.receiveShadow = true;
      g.add(m);
    }
    parent.add(g);
    if (roll) this.wheels.push({ obj: g, r: R });
    return g;
  }
  /** eje transversal (para ruedas) */
  axle(b: Batch, x0: number, x1: number, y: number, z: number, r = 0.05) {
    b.add(cylinderX(r, Math.abs(x1 - x0), 12), this.mats.steel, V((x0 + x1) / 2, y, z));
  }
  /** calcomanía de marca en las anclas `decal-*` (ancho en userData.w) */
  setDecal(texture: THREE.Texture | null) {
    for (const m of this.decalMeshes) m.removeFromParent();
    this.decalMeshes = [];
    if (!texture) return;
    decalGeo ??= new THREE.PlaneGeometry(1, 1);
    for (const [k, a] of Object.entries(this.anchors)) {
      if (!k.startsWith('decal')) continue;
      const w = (a.userData.w as number) ?? 1;
      const m = new THREE.Mesh(decalGeo, decalMaterial(texture));
      m.scale.set(w, w * 0.375, 1);
      a.add(m);
      this.decalMeshes.push(m);
    }
  }
  /** punto de enganche (mundo) */
  getHitch(target: THREE.Vector3): THREE.Vector3 {
    const a = this.anchors.hitch;
    if (!a) return target.set(0, 0, 4);
    return a.getWorldPosition(target);
  }
  /** última escena avisada por el visor */
  userData_scene = '';
  /** la escena Campo lo enciende mientras la máquina trabaja (sinfines, picadores, gotas…) */
  working = false;
  /** el visor avisa la escena actual (algunas máquinas cambian: cosechadora visible, cabezal levantado) */
  setContext(_scene: string) {}
  /** qué lleva a la máquina en Campo/Ruta: el tractor del visor o un vehículo propio (cosechadora) */
  vehicle(_scene: string): 'tractor' | 'self' {
    return 'tractor';
  }
  /** encuadre de Campo */
  fieldShot(): { pos: THREE.Vector3; target: THREE.Vector3 } {
    const b = this.box(false);
    const c = b.getCenter(V());
    const s = b.getSize(V());
    const r = Math.max(s.x, s.z);
    return { pos: c.clone().add(V(r * 0.75, r * 0.45 + 1.5, -r * 0.8)), target: c };
  }
  /** caja en trabajo o en transporte (encuadres, sombras, cotas) */
  abstract box(transport: boolean): THREE.Box3;
  abstract applyPose(t: number, force?: boolean): void;
  /** animación propia por cuadro (sinfines, gotas…); devuelve true si se movió algo */
  protected animate(_dt: number): boolean {
    return false;
  }
  update(dt: number, poseTarget: number, distance: number, poseSpeed = 1 / 3.5): boolean {
    let moving = false;
    const d = poseTarget - this.state.poseT;
    if (Math.abs(d) > 1e-4) {
      const step = dt * poseSpeed;
      this.state.poseT = Math.abs(d) <= step ? poseTarget : this.state.poseT + Math.sign(d) * step;
      moving = true;
    }
    if (this.state.poseT !== this.lastPose) {
      this.applyPose(this.state.poseT);
      this.lastPose = this.state.poseT;
    }
    if (distance !== this.lastDist) {
      this.state.distance = distance;
      this.lastDist = distance;
      this.spin(distance);
      moving = true;
    }
    if (this.animate(dt)) moving = true;
    return moving;
  }
  protected spin(distance: number) {
    for (const w of this.wheels) w.obj.rotation.x = distance / w.r;
  }
  spinTransportWheels(distance: number) {
    this.spin(distance);
  }
  updateLod(): boolean {
    return false;
  }
  canUpdateRows(): boolean {
    return false;
  }
  dispose() {
    this.root.removeFromParent();
    for (const g of this.geoms) g.dispose();
    this.geoms = [];
  }
}
