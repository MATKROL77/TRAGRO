/**
 * Lo que se ve en el configurador: el DF2100 con la máscara del preembocador de la marca elegida y, detrás, la
 * cosechadora genérica acoplada (embocador, cardán lateral, multiacople y conector). En transporte el cabezal va a
 * su carro y la cosechadora se oculta (en la Ruta tira un tractor). El botón "Cosechadora" del visor la oculta.
 */
import * as THREE from 'three';
import type { Configuration } from '../../domain/types';
import type { MaterialSet } from '../../three/materials';
import { selectedCombine } from '../../domain/machines';
import { useStore } from '../../state/store';
import { CombineModel, type MaskId } from './Combine';
import { DRAPER_COUPLING, DraperModel } from './DraperModel';

/** Máscara por marca (supuesto: representación genérica, ver docs/piersanti/SUPUESTOS.md). */
export const MASK_BY_BRAND: Record<string, MaskId> = { deere: 'deere', caseih: 'cnh', nh: 'cnh', claas: 'claas', mf: 'agco', vassalli: 'nacional' };
/** Boca del embocador si la marca no la publica (supuesto, por clase). */
/** separación de la cosechadora en la vista "Detalle del acople" (m) */
const COUPLING_GAP = 2.8;
const FEEDER_BY_CLASS: Record<number, number> = { 5: 1.12, 6: 1.2, 7: 1.4, 8: 1.4, 9: 1.4, 10: 1.72 };
/** Carrocería neutra (sin colores de marca). */
export const COMBINE_PAINT = '#d5d9dd';

export class DraperAssembly extends DraperModel {
  combine: CombineModel;
  private scene = 'studio';
  private combineBox = new THREE.Box3();
  /** separación de la cosechadora en la vista del acople (m) */
  private gap = 0;
  private baseZ = 0;

  constructor(cfg: Configuration, mats: MaterialSet, detail = 1) {
    super(cfg, mats);
    const c = selectedCombine(cfg);
    const cls = Math.min(10, Math.max(5, c.cls || 7));
    this.combine = new CombineModel({ cls, feederWidth: c.feederMm ? c.feederMm / 1000 : FEEDER_BY_CLASS[cls], mask: MASK_BY_BRAND[c.brand] ?? 'cnh', paint: COMBINE_PAINT }, mats, detail);
    this.combine.setCouplingHeight(DRAPER_COUPLING.y);
    this.root.add(this.combine.root);
    // la máscara es parte del cabezal (viaja con él al carro)
    this.combine.mask.position.z = DRAPER_COUPLING.faceZ;
    this.hdr.add(this.combine.mask);
    this.baseZ = this.combine.root.position.z;
    this.combine.root.updateMatrixWorld(true);
    this.combineBox.setFromObject(this.combine.root);
    this.anchor('hs-feeder', this.root, new THREE.Vector3(0, DRAPER_COUPLING.y + 0.6, -1.2));
  }

  /** true cuando la cosechadora terminó de moverse en la vista del acople (para recalcular la sombra) */
  gapSettled(): boolean {
    const want = useStore.getState().couplingOpen && this.scene === 'studio' ? COUPLING_GAP : 0;
    return Math.abs(want - this.gap) < 1e-4;
  }

  /** cambia cuando la cosechadora aparece/desaparece o se separa: la sombra de contacto se recalcula */
  shadowKey(): number {
    return (this.combine?.root.visible ? 2 : 0) + (this.gap > COUPLING_GAP / 2 ? 1 : 0);
  }

  private combineVisible(): boolean {
    return this.state.poseT < 0.02 && useStore.getState().showTractor;
  }

  override setContext(scene: string) {
    this.scene = scene;
  }

  override vehicle(scene: string): 'tractor' | 'self' {
    return scene === 'road' ? 'tractor' : 'self';
  }

  override update(dt: number, poseTarget: number, distance: number, poseSpeed?: number): boolean {
    const a = super.update(dt, poseTarget, distance, poseSpeed);
    const vis = this.combineVisible();
    const changed = this.combine.root.visible !== vis;
    this.combine.root.visible = vis;
    const b = vis && this.combine.update(dt, this.scene === 'field' ? distance : 0, this.working);
    // vista del acople: la cosechadora retrocede COUPLING_GAP (y vuelve al salir de la vista)
    const want = useStore.getState().couplingOpen && this.scene === 'studio' ? COUPLING_GAP : 0;
    let g = false;
    if (Math.abs(want - this.gap) > 1e-4) {
      const k = 1 - Math.exp(-Math.min(dt, 0.1) * 3.2);
      this.gap += (want - this.gap) * k;
      if (Math.abs(want - this.gap) < 0.003) this.gap = want;
      this.combine.root.position.z = this.baseZ - this.gap;
      // en la vista separada, el preembocador queda al aire: la máscara sigue en el cabezal
      g = true;
    }
    return a || b || changed || g;
  }

  override applyPose(t: number, force?: boolean) {
    super.applyPose(t, force);
    // las capturas (resumen, PDF) fijan la pose sin pasar por update(): la cosechadora se decide acá también
    if (this.combine) this.combine.root.visible = t < 0.02 && useStore.getState().showTractor;
  }

  override box(transport: boolean): THREE.Box3 {
    const b = super.box(transport);
    if (!transport && useStore.getState().showTractor) b.union(this.combineBox);
    return b;
  }

  override fieldShot(): { pos: THREE.Vector3; target: THREE.Vector3 } {
    // 3/4 delantero bajo, del lado del cultivo en pie: se ve el molinete, las lonas y la cosechadora detrás
    const w = this.L.totalWidth;
    return { pos: new THREE.Vector3(w * 0.55 + 4, 3.2, 9 + w * 0.3), target: new THREE.Vector3(w * 0.12, 0.9, -0.5) };
  }

  override dispose() {
    this.combine.dispose();
    super.dispose();
  }
}
