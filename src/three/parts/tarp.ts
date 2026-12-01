/**
 * Piezas de lona con geometría dinámica:
 *  - RollTarp: lona enrollable superior (tolva y cobertor de batea).
 *  - PleatCurtain: lona lateral corrediza del sider.
 * Solo se actualizan vértices cuando cambia el valor de animación.
 */
import * as THREE from 'three';
import type { MaterialSet } from '../materials';

export interface RollTarpOptions {
  x0: number;
  x1: number;
  top: number;
  halfW: number;
  rise: number;
  bowSpacing: number;
}

const SKIRT = 0.12;
/** Comba entre arcos (m) y ondulación de la tela (m). */
const SAG = 0.075;
const WRINKLE = 0.007;

export class RollTarp {
  readonly group = new THREE.Group();
  private tarp: THREE.Mesh;
  private roll: THREE.Mesh;
  private o: RollTarpOptions;
  private nu = 36;
  private nx: number;
  private last = -1;
  /** Ondulación fija por vértice (la tela no queda perfectamente lisa entre arcos). */
  private noise: Float32Array;

  constructor(o: RollTarpOptions, mats: MaterialSet) {
    this.o = o;
    this.nx = Math.max(4, Math.round((o.x1 - o.x0) / o.bowSpacing) * 8);
    this.noise = new Float32Array((this.nx + 1) * (this.nu + 1));
    let seed = 1234567;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;
    const ph = [rnd() * 6, rnd() * 6, rnd() * 6];
    for (let i = 0; i <= this.nx; i++) {
      for (let j = 0; j <= this.nu; j++) {
        const u = i / this.nx;
        const v = j / this.nu;
        // Pliegues suaves en diagonal + un poco de ruido.
        this.noise[i * (this.nu + 1) + j] = 0.55 * Math.sin(u * 37 + v * 9 + ph[0]) * Math.sin(v * 13 + ph[1]) + 0.3 * Math.sin(u * 71 - v * 17 + ph[2]) + 0.15 * rnd();
      }
    }
    const count = (this.nu + 1) * (this.nx + 1);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3));
    const uv = new Float32Array(count * 2);
    const idx: number[] = [];
    for (let i = 0; i <= this.nx; i++) {
      for (let j = 0; j <= this.nu; j++) {
        const k = i * (this.nu + 1) + j;
        uv[k * 2] = ((o.x1 - o.x0) * i) / this.nx / 0.5;
        uv[k * 2 + 1] = (j / this.nu) * 6;
        if (i < this.nx && j < this.nu) {
          const a = k;
          const b = k + 1;
          const c = k + this.nu + 1;
          const d = c + 1;
          idx.push(a, b, c, b, d, c);
        }
      }
    }
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    geo.setIndex(idx);
    this.tarp = new THREE.Mesh(geo, mats.lona);
    this.tarp.castShadow = true;
    this.tarp.receiveShadow = true;
    this.tarp.frustumCulled = false;
    this.tarp.name = 'tarp';

    const rollGeo = new THREE.CylinderGeometry(1, 1, o.x1 - o.x0 + 0.1, 16, 1);
    rollGeo.rotateZ(Math.PI / 2);
    this.roll = new THREE.Mesh(rollGeo, mats.lona);
    this.roll.castShadow = true;
    this.roll.name = 'tarpRoll';
    this.group.add(this.tarp, this.roll);
    this.addHem(mats);
    this.update(0);
  }

  /**
   * Borde fijo de la lona: dobladillo (cordón), ojales cada 40 cm y correas tensoras elásticas
   * cada 1,2 m que bajan a los ganchos del costado. Son piezas fijas (no se enrollan).
   */
  private addHem(mats: MaterialSet): void {
    const { x0, x1 } = this.o;
    const p = this.point(-SKIRT, new THREE.Vector2());
    const len = x1 - x0;
    const hem = new THREE.CylinderGeometry(0.011, 0.011, len, 8, 1);
    hem.rotateZ(Math.PI / 2);
    hem.translate((x0 + x1) / 2, p.y + 0.004, p.x - 0.004);
    const hemMesh = new THREE.Mesh(hem, mats.lona);
    hemMesh.name = 'tarpHem';
    const eyeGeo = new THREE.TorusGeometry(0.011, 0.0035, 6, 12);
    eyeGeo.rotateY(Math.PI / 2);
    const nEye = Math.max(2, Math.floor(len / 0.4));
    const eyes = new THREE.InstancedMesh(eyeGeo, mats.chrome, nEye);
    const strapGeo = new THREE.BoxGeometry(0.025, 0.17, 0.006);
    const nStrap = Math.max(2, Math.floor(len / 1.2));
    const straps = new THREE.InstancedMesh(strapGeo, mats.rubber, nStrap);
    const hookGeo = new THREE.BoxGeometry(0.035, 0.03, 0.02);
    const hooks = new THREE.InstancedMesh(hookGeo, mats.galvanized, nStrap);
    const m = new THREE.Matrix4();
    for (let i = 0; i < nEye; i++) {
      m.makeTranslation(x0 + (len * (i + 0.5)) / nEye, p.y + 0.03, p.x - 0.009);
      eyes.setMatrixAt(i, m);
    }
    for (let i = 0; i < nStrap; i++) {
      const x = x0 + (len * (i + 0.5)) / nStrap;
      m.makeTranslation(x, p.y - 0.06, p.x - 0.004);
      straps.setMatrixAt(i, m);
      m.makeTranslation(x, p.y - 0.15, p.x + 0.004);
      hooks.setMatrixAt(i, m);
    }
    for (const o of [eyes, straps, hooks]) {
      o.castShadow = true;
      o.frustumCulled = false;
    }
    eyes.name = 'tarpEyelets';
    straps.name = 'tarpStraps';
    hooks.name = 'tarpHooks';
    this.extra.push(hem, eyeGeo, strapGeo, hookGeo);
    this.extraInst.push(eyes, straps, hooks);
    this.group.add(hemMesh, eyes, straps, hooks);
  }

  private extra: THREE.BufferGeometry[] = [];
  private extraInst: THREE.InstancedMesh[] = [];

  /** Punto del recorrido de la lona: s<0 faldón fijo, 0..1 sobre los arcos, >1 apoyo del rollo. */
  point(s: number, out: THREE.Vector2): THREE.Vector2 {
    const { halfW, top, rise } = this.o;
    if (s < 0) return out.set(-halfW - 0.006, top + (s / SKIRT) * 0.15);
    const z = -halfW + 2 * halfW * s;
    const k = 2 * s - 1;
    return out.set(z + (s > 1 ? 0.004 : 0), top + rise * (1 - k * k));
  }

  /** Posición actual del tubo enrollador (para el brazo/manivela). */
  rollPosition(t: number, out: THREE.Vector3): THREE.Vector3 {
    const sEnd = 1.02 - t * 0.9;
    const p = this.point(sEnd, new THREE.Vector2());
    const r = 0.04 + 0.04 * t;
    return out.set((this.o.x0 + this.o.x1) / 2, p.y + r * 0.9, p.x);
  }

  /** Por fila (a lo ancho): altura y lateral del recorrido y peso de la comba (se reusan). */
  private rowY = new Float32Array(0);
  private rowZ = new Float32Array(0);
  private rowW = new Float32Array(0);
  /** Por columna (a lo largo): x y comba entre arcos (no cambian). */
  private colX = new Float32Array(0);
  private colSag = new Float32Array(0);

  update(t: number): void {
    if (Math.abs(t - this.last) < 1e-4) return;
    const first = this.last < 0;
    this.last = t;
    const { x0, x1, bowSpacing } = this.o;
    const nu = this.nu;
    const nx = this.nx;
    const geo = this.tarp.geometry;
    const pos = geo.getAttribute('position') as THREE.BufferAttribute;
    const P = pos.array as Float32Array;
    if (this.colX.length !== nx + 1) {
      this.colX = new Float32Array(nx + 1);
      this.colSag = new Float32Array(nx + 1);
      for (let i = 0; i <= nx; i++) {
        const x = x0 + ((x1 - x0) * i) / nx;
        const frac = (((x - x0) / bowSpacing) % 1 + 1) % 1;
        this.colX[i] = x;
        // Comba entre arcos: la tela apoya en cada arco (cresta marcada) y cuelga entre ellos.
        this.colSag[i] = Math.pow(Math.sin(Math.PI * frac), 1.4);
      }
      this.rowY = new Float32Array(nu + 1);
      this.rowZ = new Float32Array(nu + 1);
      this.rowW = new Float32Array(nu + 1);
    }
    // El recorrido de la lona solo depende de la fila: se calcula una vez por fila.
    const sEnd = 1.02 - t * 0.9;
    const p = new THREE.Vector2();
    for (let j = 0; j <= nu; j++) {
      const s = -SKIRT + ((sEnd + SKIRT) * j) / nu;
      this.point(s, p);
      this.rowY[j] = p.y + 0.012;
      this.rowZ[j] = p.x;
      this.rowW[j] = s > 0 && s < 1 ? Math.sin(Math.PI * s) : 0;
    }
    const noise = this.noise;
    for (let i = 0; i <= nx; i++) {
      const x = this.colX[i];
      const sagX = this.colSag[i];
      for (let j = 0; j <= nu; j++) {
        const k = i * (nu + 1) + j;
        const w = this.rowW[j];
        // Más comba en el centro del techo; ondulación de la tela entre arcos (nada sobre el arco).
        P[k * 3] = x;
        P[k * 3 + 1] = this.rowY[j] - SAG * sagX * w * w + WRINKLE * noise[k] * sagX * (0.4 + 0.6 * w);
        P[k * 3 + 2] = this.rowZ[j];
      }
    }
    pos.needsUpdate = true;
    this.gridNormals(P);
    // Sin recorte por cámara (frustumCulled = false): la esfera solo hace falta una vez.
    if (first) geo.computeBoundingSphere();
    const r = 0.04 + 0.04 * t;
    const rp = this.rollPosition(t, new THREE.Vector3());
    this.roll.position.copy(rp);
    this.roll.scale.set(1, r, r);
  }

  /**
   * Normales de la grilla por diferencias centrales (mismo sentido que los triángulos): mucho más
   * barato que computeVertexNormals, que recorre triángulo por triángulo con vectores.
   */
  private gridNormals(P: Float32Array): void {
    const geo = this.tarp.geometry;
    let nor = geo.getAttribute('normal') as THREE.BufferAttribute | undefined;
    if (!nor) {
      nor = new THREE.BufferAttribute(new Float32Array(P.length), 3);
      geo.setAttribute('normal', nor);
    }
    const N = nor.array as Float32Array;
    const nu = this.nu;
    const nx = this.nx;
    const row = nu + 1;
    for (let i = 0; i <= nx; i++) {
      const ia = i > 0 ? i - 1 : i;
      const ib = i < nx ? i + 1 : i;
      for (let j = 0; j <= nu; j++) {
        const ja = j > 0 ? j - 1 : j;
        const jb = j < nu ? j + 1 : j;
        // du: a lo largo (columnas), dv: a lo ancho (filas). Normal = dv × du.
        const a = (ia * row + j) * 3;
        const b = (ib * row + j) * 3;
        const c = (i * row + ja) * 3;
        const d = (i * row + jb) * 3;
        const ux = P[b] - P[a];
        const uy = P[b + 1] - P[a + 1];
        const uz = P[b + 2] - P[a + 2];
        const vx = P[d] - P[c];
        const vy = P[d + 1] - P[c + 1];
        const vz = P[d + 2] - P[c + 2];
        let nxv = vy * uz - vz * uy;
        let nyv = vz * ux - vx * uz;
        let nzv = vx * uy - vy * ux;
        const len = Math.hypot(nxv, nyv, nzv) || 1;
        nxv /= len;
        nyv /= len;
        nzv /= len;
        const k = (i * row + j) * 3;
        N[k] = nxv;
        N[k + 1] = nyv;
        N[k + 2] = nzv;
      }
    }
    nor.needsUpdate = true;
  }

  dispose(): void {
    this.tarp.geometry.dispose();
    this.roll.geometry.dispose();
    this.extra.forEach((g) => g.dispose());
    this.extraInst.forEach((i) => i.dispose());
  }
}

/** Filas de vértices de la lona del sider (abajo, medio, arriba…). */
const CURTAIN_ROWS = 5;

export interface CurtainOptions {
  x0: number;
  x1: number;
  y0: number;
  y1: number;
  z: number;
  /** +1 / -1: lado hacia el que mira la lona. */
  side: 1 | -1;
  strapSpacing: number;
  /** Tensado a trinquete (tensores más grandes) en lugar de hebillas. */
  ratchet?: boolean;
}

/**
 * Lona lateral del sider: anclada en el marco trasero, se corre hacia atrás plegándose
 * en acordeón. El caño tensor viaja con el borde delantero.
 */
export class PleatCurtain {
  readonly group = new THREE.Group();
  private mesh: THREE.Mesh;
  private straps: THREE.Mesh;
  private buckles: THREE.InstancedMesh;
  private pole: THREE.Mesh;
  private o: CurtainOptions;
  private n: number;
  private last = -1;
  private m = new THREE.Matrix4();

  constructor(o: CurtainOptions, mats: MaterialSet) {
    this.o = o;
    const strapsCount = Math.max(2, Math.round((o.x1 - o.x0) / o.strapSpacing));
    this.n = strapsCount * 2;
    const cols = this.n + 1;

    // Lona: filas de vértices de abajo a arriba (la del medio deja que la tela haga panza).
    const R = CURTAIN_ROWS;
    const geo = new THREE.BufferGeometry();
    const pos = new Float32Array(cols * R * 3);
    const rest = new Float32Array(cols * R * 3);
    const uv = new Float32Array(cols * R * 2);
    const idx: number[] = [];
    for (let i = 0; i < cols; i++) {
      const x = o.x0 + ((o.x1 - o.x0) * i) / this.n;
      for (let r = 0; r < R; r++) {
        const k = i * R + r;
        const y = o.y0 + ((o.y1 - o.y0) * r) / (R - 1);
        rest[k * 3] = x;
        rest[k * 3 + 1] = y;
        rest[k * 3 + 2] = o.z;
        uv[k * 2] = (x - o.x0) / 0.6;
        uv[k * 2 + 1] = (y - o.y0) / 0.6;
      }
      if (i < this.n) {
        for (let r = 0; r < R - 1; r++) {
          const a = i * R + r;
          const b = a + 1;
          const c = a + R;
          const d = c + 1;
          if (o.side === 1) idx.push(a, c, b, b, c, d);
          else idx.push(a, b, c, b, d, c);
        }
      }
    }
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('aLivery', new THREE.BufferAttribute(rest, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    geo.setIndex(idx);
    this.mesh = new THREE.Mesh(geo, mats.lona);
    this.mesh.castShadow = true;
    this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = false;
    this.mesh.name = 'curtain';

    // Correas verticales: una tira angosta por cada pliegue saliente.
    const sgeo = new THREE.BufferGeometry();
    sgeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(strapsCount * 4 * 3), 3));
    const sidx: number[] = [];
    for (let s = 0; s < strapsCount; s++) {
      const a = s * 4;
      if (o.side === 1) sidx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
      else sidx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
    sgeo.setIndex(sidx);
    sgeo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(strapsCount * 4 * 2), 2));
    this.straps = new THREE.Mesh(sgeo, mats.rubber);
    this.straps.frustumCulled = false;
    this.straps.name = 'curtainStraps';

    const bgeo = o.ratchet ? new THREE.BoxGeometry(0.075, 0.17, 0.045) : new THREE.BoxGeometry(0.06, 0.1, 0.022);
    this.buckles = new THREE.InstancedMesh(bgeo, mats.galvanized, strapsCount);
    this.buckles.frustumCulled = false;
    this.buckles.castShadow = true;
    // Caño tensor del borde delantero: se mueve con la lona.
    const pgeo = new THREE.CylinderGeometry(0.028, 0.028, o.y1 - o.y0 + 0.08, 12);
    this.pole = new THREE.Mesh(pgeo, mats.aluBrushed);
    this.pole.castShadow = true;
    this.group.add(this.mesh, this.straps, this.buckles, this.pole);
    this.update(0);
  }

  /**
   * t: 0 = cerrada, 1 = recogida atrás. release: 0..1, las hebillas se sueltan (bajan y se separan).
   */
  update(t: number, release = t > 0 ? 1 : 0): void {
    const key = t + release * 10;
    if (Math.abs(key - this.last) < 1e-4) return;
    this.last = key;
    const o = this.o;
    const pos = this.mesh.geometry.getAttribute('position') as THREE.BufferAttribute;
    const spos = this.straps.geometry.getAttribute('position') as THREE.BufferAttribute;
    const len = o.x1 - o.x0;
    const k = 1 - t * 0.9;
    const seg = len / this.n;
    // Profundidad del pliegue: lo que "sobra" de lona en cada tramo.
    const depth = Math.min(0.14, Math.sqrt(Math.max(0, seg * seg - seg * k * (seg * k))) * 0.55) + 0.006;
    const drop = 0.07 * release;
    const outB = 0.03 * release;
    const R = CURTAIN_ROWS;
    for (let i = 0; i <= this.n; i++) {
      // Anclada atrás (x0): el borde delantero viaja hacia el marco trasero.
      const x = o.x0 + ((len * i) / this.n) * k;
      const out = i % 2 === 1 ? 1 : 0;
      const z = o.z + o.side * depth * out;
      for (let r = 0; r < R; r++) {
        const v = r / (R - 1);
        // Panza de la tela entre correas (donde está la correa la lona queda tirante): máxima a media
        // altura y mayor con las hebillas sueltas.
        const belly = Math.sin(Math.PI * v) * (0.007 + 0.025 * release) * (1 - out);
        pos.setXYZ(i * R + r, x, o.y0 + (o.y1 - o.y0) * v, z + o.side * belly);
      }
      if (out) {
        const s = (i - 1) / 2;
        const hw = 0.024;
        const zz = z + o.side * 0.004;
        spos.setXYZ(s * 4, x - hw, o.y0 - 0.02 - drop, zz + o.side * outB);
        spos.setXYZ(s * 4 + 1, x - hw, o.y1 - 0.04, zz);
        spos.setXYZ(s * 4 + 2, x + hw, o.y0 - 0.02 - drop, zz + o.side * outB);
        spos.setXYZ(s * 4 + 3, x + hw, o.y1 - 0.04, zz);
        this.m.makeTranslation(x, o.y0 + 0.02 - drop, zz + o.side * (0.008 + outB + (o.ratchet ? 0.012 : 0)));
        this.buckles.setMatrixAt(s, this.m);
      }
    }
    this.pole.position.set(o.x0 + len * k, (o.y0 + o.y1) / 2, o.z + o.side * 0.02);
    pos.needsUpdate = true;
    spos.needsUpdate = true;
    this.buckles.instanceMatrix.needsUpdate = true;
    this.mesh.geometry.computeVertexNormals();
    this.straps.geometry.computeVertexNormals();
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    this.straps.geometry.dispose();
    this.buckles.geometry.dispose();
    this.buckles.dispose();
    this.pole.geometry.dispose();
  }
}
