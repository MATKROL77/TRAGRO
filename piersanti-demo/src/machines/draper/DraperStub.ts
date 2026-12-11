/**
 * Modelo PROVISORIO del DF2100 (volúmenes con las medidas publicadas) para integrar la app mientras se termina
 * el modelo detallado (DraperModel.ts, en otra rama). Se borra al integrarlo.
 */
import * as THREE from 'three';
import type { Configuration } from '../../domain/types';
import type { MaterialSet } from '../../three/materials';
import { GenericMachine, V } from '../common/GenericMachine';
import { cylinderX } from '../seeder/parts';
import { DDIM, draperLayout, type DraperLayout } from './layout';

export class DraperStub extends GenericMachine {
  readonly family = 'draper';
  L: DraperLayout;
  reel = new THREE.Group();
  working = false;
  speed = 1;
  constructor(cfg: Configuration, mats: MaterialSet) {
    super(cfg, mats);
    const L = (this.L = draperLayout(cfg));
    const b = this.batch();
    b.box(L.totalWidth - 0.3, DDIM.backHeight, 0.18, mats.paintMain, V(0, DDIM.backHeight / 2 + 0.1, 0.25));
    b.box(L.cutWidth, 0.05, DDIM.beltDepth, mats.rubber, V(0, 0.22, 0.4 + DDIM.beltDepth / 2));
    b.box(L.cutWidth, 0.06, 0.12, mats.steel, V(0, DDIM.cutterY, DDIM.depth - 0.35));
    for (const s of [-1, 1]) b.box(0.22, 1.0, DDIM.depth - 0.2, mats.paintDark, V(s * L.shieldX, 0.55, DDIM.depth / 2 + 0.05));
    b.box(DDIM.throatWidth, DDIM.throatHeight, 0.12, mats.paintMain, V(0, 0.75, 0.06));
    b.flush();
    this.reel.position.set(0, DDIM.reelY, DDIM.reelZ);
    this.root.add(this.reel);
    this.mesh(cylinderX(DDIM.reelDiameter / 2, L.cutWidth - 0.1, 16), mats.paintMain, this.reel).material = mats.galvanized;
    this.anchor('cam-overview', this.root, V(0, 0.8, 1.4));
    this.anchor('cam-front', this.root, V(0, 0.7, DDIM.depth));
    this.anchor('cam-coupling', this.root, V(0, 0.75, 0));
    this.anchor('cam-belts', this.root, V(L.cutWidth / 4, 0.3, 1.0));
    this.anchor('cam-reel', this.root, V(L.cutWidth / 2 - 0.5, DDIM.reelY, DDIM.reelZ));
    this.anchor('hs-reel', this.root, V(-L.cutWidth / 4, DDIM.reelY + 0.6, DDIM.reelZ));
    this.anchor('hs-belts', this.root, V(L.cutWidth / 4, 0.3, 1.0));
    this.anchor('hs-coupling', this.root, V(0, 1.2, 0));
  }
  setWorking(on: boolean, speed = 1) {
    this.working = on;
    this.speed = speed;
  }
  setCropFlow(_on: boolean) {}
  protected animate(dt: number): boolean {
    if (!this.working) return false;
    this.reel.rotation.x += dt * 2.2 * this.speed;
    return true;
  }
  box(_transport: boolean): THREE.Box3 {
    return new THREE.Box3(V(-this.L.totalWidth / 2, 0, 0), V(this.L.totalWidth / 2, DDIM.reelY + DDIM.reelDiameter / 2 + 0.2, DDIM.depth));
  }
  applyPose(_t: number) {}
}
