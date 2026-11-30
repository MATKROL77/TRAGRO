/**
 * Registro de familias de máquinas.
 * Para sumar una familia (pulverizadora de arrastre, tolva autodescargable...) alcanza con:
 *   1. un catálogo JSON propio (mismo formato que src/config/catalog.json, con "family": "<id>"),
 *   2. un generador que implemente `MachineFamily` (ver src/machines/_template/),
 *   3. registrarlo acá.
 * El motor de reglas, precios, i18n, URL, PDF y la UI de pasos son genéricos (dirigidos por el catálogo).
 */
import * as THREE from 'three';
import { HDIM } from './header/layout';
import type { Configuration } from '../domain/types';
import type { MaterialSet } from '../three/materials';
import { SeederModel, geometricSignature as seederSignature } from './seeder/SeederModel';
import { computeLayout as seederLayout } from './seeder/layout';
import { HeaderModel } from './header/HeaderModel';
import { headerLayout } from './header/layout';
import { SprayerModel } from './sprayer/SprayerModel';
import { sprayerLayout } from './sprayer/layout';
import { CartModel } from './cart/CartModel';
import { cartLayout } from './cart/layout';
import { MixerModel } from './mixer/MixerModel';
import { mixerLayout } from './mixer/layout';

export interface MachineModel {
  root: THREE.Group;
  anchors: Record<string, THREE.Object3D>;
  state: { poseT: number; distance: number };
  update(dt: number, poseTarget: number, distance: number, poseSpeed?: number): boolean;
  applyPose(t: number, force?: boolean): void;
  setDecal(tex: THREE.Texture | null): void;
  getHitch(target: THREE.Vector3): THREE.Vector3;
  dispose(): void;
}

export interface MachineFamily {
  id: string;
  /** Firma de los parámetros geométricos: sólo si cambia se reconstruye el modelo. */
  signature(cfg: Configuration): string;
  /** Crea el modelo 3D (prev permite transiciones suaves desde el modelo anterior). */
  create(cfg: Configuration, mats: MaterialSet, prev: MachineModel | null): MachineModel;
  /**
   * Opcional: construcción por pasos (generador). El visor la consume con un presupuesto de pocos ms por
   * cuadro y mantiene el modelo anterior en pantalla hasta que el nuevo está listo (cero tirones).
   */
  createSteps?(cfg: Configuration, mats: MaterialSet, prev: MachineModel | null): { model: MachineModel; steps: Iterator<void> };
  /** Cotas de transporte calculadas desde la misma geometría que se dibuja. */
  transportDims(cfg: Configuration): { width: number; height: number; length: number };
}

export const seederFamily: MachineFamily = {
  id: 'seeder',
  signature: seederSignature,
  create: (cfg, mats, prev) => new SeederModel(cfg, mats, prev as SeederModel | null),
  createSteps: (cfg, mats, prev) => {
    const model = new SeederModel(cfg, mats, prev as SeederModel | null, true);
    return { model, steps: model.buildSteps() };
  },
  transportDims: (cfg) => seederLayout(cfg).transportDims,
};

/** Firma geométrica de las máquinas nuevas: todo lo que cambia la forma (no los colores ni el texto). */
const genericSignature = (cfg: Configuration) => `${cfg.model}|${cfg.rows}|${cfg.spacingCm}|${Object.entries(cfg.selections).sort().map(([k, v]) => `${k}=${v}`).join(',')}`;

function generic(id: string, make: (cfg: Configuration, mats: MaterialSet) => MachineModel, dims: (cfg: Configuration) => { width: number; height: number; length: number }): MachineFamily {
  return { id, signature: genericSignature, create: (cfg, mats) => make(cfg, mats), transportDims: dims };
}

const families: Record<string, MachineFamily> = {
  seeder: seederFamily,
  header: generic('header', (c, m) => new HeaderModel(c, m), (c) => headerLayout(c).transportDims),
  sprayer: generic('sprayer', (c, m) => new SprayerModel(c, m), (c) => sprayerLayout(c).transportDims),
  cart: generic('cart', (c, m) => new CartModel(c, m), (c) => cartLayout(c).transportDims),
  mixer: generic('mixer', (c, m) => new MixerModel(c, m), (c) => mixerLayout(c).transportDims),
};

export function getFamily(id: string): MachineFamily {
  return families[id] ?? seederFamily;
}

export function registerFamily(f: MachineFamily) {
  families[f.id] = f;
}

/** Tamaño mayor de la máquina (trabajo o transporte), para ajustar la sombra de la luz principal. */
export function extentOf(cfg: Configuration): number {
  switch (cfg.family) {
    case 'header': {
      const L = headerLayout(cfg);
      return Math.max(L.width, L.transportDims.length, 11.5);
    }
    case 'sprayer': {
      const L = sprayerLayout(cfg);
      return Math.max(L.boom, L.transportDims.length);
    }
    case 'cart': {
      const L = cartLayout(cfg);
      return Math.max(L.transportDims.length, L.hopper.w + 2 * L.augerPts.reach + 6);
    }
    case 'mixer':
      return mixerLayout(cfg).transportDims.length + 2;
    default: {
      const L = seederLayout(cfg);
      return Math.max(L.barLength, L.transportDims.length);
    }
  }
}

/** Caja de transporte de las máquinas nuevas (cotas en Estudio/Ruta), desde el layout. */
export function transportBoxOf(cfg: Configuration): THREE.Box3 {
  const b = new THREE.Box3();
  const set = (w: number, h: number, z0: number, z1: number) => b.set(new THREE.Vector3(-w / 2, 0, z0), new THREE.Vector3(w / 2, h, z1));
  switch (cfg.family) {
    case 'header': {
      const L = headerLayout(cfg);
      const d = L.transportDims;
      if (L.trailer) {
        const len = L.foldedWidth + 0.2;
        return set(d.width, d.height, -len / 2 - 0.1, len / 2 + HDIM.trailerTongue + 0.3);
      }
      return set(d.width, d.height, HDIM.depth + 0.1 - d.length, HDIM.depth + 0.1);
    }
    case 'sprayer': {
      const L = sprayerLayout(cfg);
      return set(L.transportDims.width, L.transportDims.height, L.rearZ, L.hitchZ);
    }
    case 'cart': {
      const L = cartLayout(cfg);
      return set(L.transportDims.width, L.transportDims.height, L.rearZ, L.hitchZ);
    }
    default: {
      const L = mixerLayout(cfg);
      return set(L.transportDims.width, L.transportDims.height, L.rearZ, L.hitchZ);
    }
  }
}
