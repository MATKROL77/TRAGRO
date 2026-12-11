/**
 * Registro de familias de máquinas. La demo Piersanti tiene una sola: el draper DF2100.
 * El motor de reglas, precios, URL, PDF y la UI de pasos son genéricos (dirigidos por el catálogo).
 */
import * as THREE from 'three';
import type { Configuration } from '../domain/types';
import type { MaterialSet } from '../three/materials';
import { DraperAssembly as DraperModel } from './draper/DraperAssembly';
import { DDIM, draperLayout } from './draper/layout';
import { setDetail } from './seeder/parts';
import { useStore } from '../state/store';

/** Detalle geométrico por calidad (segmentos de cilindros, tacos, etc.): presupuesto de triángulos por nivel. */
export const DETAIL_BY_QUALITY: Record<string, number> = { low: 0.4, medium: 0.7, high: 1 };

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

/** Firma geométrica: todo lo que cambia la forma (no los colores ni el texto). */
const genericSignature = (cfg: Configuration) => `${cfg.model}|${Object.entries(cfg.selections).sort().map(([k, v]) => `${k}=${v}`).join(',')}`;

export const draperFamily: MachineFamily = {
  id: 'draper',
  signature: genericSignature,
  create: (cfg, mats) => {
    const d = DETAIL_BY_QUALITY[useStore.getState().quality] ?? 0.7;
    setDetail(d);
    try {
      return new DraperModel(cfg, mats, d) as unknown as MachineModel;
    } finally {
      setDetail(1);
    }
  },
  transportDims: (cfg) => draperLayout(cfg).transportDims,
};

const families: Record<string, MachineFamily> = { draper: draperFamily };

export function getFamily(id: string): MachineFamily {
  return families[id] ?? draperFamily;
}

export function registerFamily(f: MachineFamily) {
  families[f.id] = f;
}

/** Tamaño mayor de la máquina (trabajo o transporte), para ajustar la sombra de la luz principal. */
export function extentOf(cfg: Configuration): number {
  const L = draperLayout(cfg);
  return Math.max(L.totalWidth, L.transportDims.length) + 2;
}

/** Caja de transporte (cotas en Estudio/Ruta): el cabezal a lo largo sobre su carro. */
export function transportBoxOf(cfg: Configuration): THREE.Box3 {
  const L = draperLayout(cfg);
  const d = L.transportDims;
  const len = L.totalWidth + 0.2;
  return new THREE.Box3(new THREE.Vector3(-d.width / 2, 0, -len / 2 - 0.1), new THREE.Vector3(d.width / 2, d.height, len / 2 + DDIM.trailerTongue + 0.3));
}
