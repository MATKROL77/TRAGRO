// Sombra de apoyo horneada (todos los niveles) y sombra del sol proyectada en el piso (solo sin mapas de sombra).
// Apoyo: una cámara ortográfica mira desde el piso hacia arriba y guarda qué tan cerca del piso está cada cosa
// del equipo; eso se desenfoca y se dibuja sobre el piso. Sombra del sol: la silueta del equipo vista desde el sol,
// desenfocada y proyectada en el piso. Se rehornea cuando cambia el equipo; en reposo no cuesta nada por frame.
import {
  Color, DoubleSide, Group, Mesh, MeshBasicMaterial, OrthographicCamera, PlaneGeometry, ShaderMaterial, Vector2, Vector3, WebGLRenderTarget,
  BufferGeometry, Float32BufferAttribute, LinearFilter, type Scene, type WebGLRenderer,
} from 'three';
import type { KzConfig } from '../config/types';

/** Capa de lo que apoya en el piso (remolque, tractor, cardán, pila, vehículo receptor). */
export const EQUIP_LAYER = 1;

export interface ShadowRegion { xMin: number; xMax: number; zMin: number; zMax: number; top: number }

const VERT = `
#include <common>
void main() {
  #include <begin_vertex>
  #include <project_vertex>
}`;

function overrideMaterial(fragment: string): ShaderMaterial {
  return new ShaderMaterial({ vertexShader: VERT, fragmentShader: fragment, side: DoubleSide, fog: false });
}

class Baked {
  readonly mesh: Mesh;
  private a: WebGLRenderTarget | null = null;
  private b: WebGLRenderTarget | null = null;
  private readonly mat: MeshBasicMaterial;

  constructor(name: string, order: number) {
    this.mat = new MeshBasicMaterial({ color: 0x000000, side: DoubleSide, transparent: true, depthWrite: false, toneMapped: false, fog: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(new Float32Array(12), 3));
    g.setAttribute('uv', new Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    this.mesh = new Mesh(g, this.mat);
    this.mesh.name = name;
    this.mesh.renderOrder = order;
    this.mesh.frustumCulled = false;
    this.mesh.userData.noAO = true;
    this.mesh.visible = false;
  }

  targets(w: number, h: number): [WebGLRenderTarget, WebGLRenderTarget] {
    if (!this.a || this.a.width !== w || this.a.height !== h) {
      this.a?.dispose(); this.b?.dispose();
      const o = { depthBuffer: true, minFilter: LinearFilter, magFilter: LinearFilter, generateMipmaps: false };
      this.a = new WebGLRenderTarget(w, h, o);
      this.b = new WebGLRenderTarget(w, h, { ...o, depthBuffer: false });
      this.mat.map = this.a.texture;
      this.mat.needsUpdate = true;
    }
    return [this.a, this.b!];
  }

  /** Cuatro puntos del piso (en orden de uv 00, 10, 11, 01). */
  place(pts: Vector3[], opacity: number): void {
    const p = this.mesh.geometry.attributes.position;
    pts.forEach((q, i) => p.setXYZ(i, q.x, q.y, q.z));
    p.needsUpdate = true;
    this.mat.opacity = opacity;
    this.mesh.visible = true;
  }

  dispose(): void { this.a?.dispose(); this.b?.dispose(); this.a = this.b = null; this.mat.map = null; this.mesh.visible = false; }
  destroy(): void { this.dispose(); this.mesh.geometry.dispose(); this.mat.dispose(); }
}

export class ContactShadow {
  readonly group = new Group();
  private readonly contact = new Baked('contact:apoyo', -5);
  private readonly cast = new Baked('contact:sol', -6);
  private readonly cam = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private readonly depthMat = overrideMaterial('void main() { float k = 1.0 - gl_FragCoord.z; gl_FragColor = vec4(0.0, 0.0, 0.0, k * sqrt(k)); }');
  private readonly flatMat = overrideMaterial('void main() { gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0); }');
  private readonly blurMat: ShaderMaterial;
  private readonly quad: Mesh;
  private readonly quadCam = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private readonly clear = new Color();
  /** Cantidad de horneados (para pruebas). */
  bakes = 0;

  constructor(private readonly cfg: KzConfig, private readonly groundY: number) {
    this.group.name = 'contact';
    this.group.add(this.cast.mesh, this.contact.mesh);
    this.cam.layers.set(EQUIP_LAYER);
    this.blurMat = new ShaderMaterial({
      uniforms: { tMap: { value: null }, uStep: { value: new Vector2() } },
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: `
uniform sampler2D tMap; uniform vec2 uStep; varying vec2 vUv;
void main() {
  vec4 s = texture2D(tMap, vUv) * 0.1964;
  s += (texture2D(tMap, vUv + uStep * 1.4118) + texture2D(tMap, vUv - uStep * 1.4118)) * 0.2969;
  s += (texture2D(tMap, vUv + uStep * 3.2941) + texture2D(tMap, vUv - uStep * 3.2941)) * 0.0945;
  s += (texture2D(tMap, vUv + uStep * 5.1765) + texture2D(tMap, vUv - uStep * 5.1765)) * 0.0104;
  gl_FragColor = s;
}`,
      depthTest: false, depthWrite: false,
    });
    this.quad = new Mesh(new PlaneGeometry(2, 2), this.blurMat);
    this.quad.frustumCulled = false;
  }

  /** Lo que se dibuja ahora (para pruebas). */
  info(): string[] { return [`apoyo:${this.contact.mesh.visible ? 'v' : 'h'}`, `sol:${this.cast.mesh.visible ? 'v' : 'h'}`, `bakes:${this.bakes}`]; }

  /**
   * Hornea las dos texturas. `sun`: dirección hacia el sol si hay que proyectar su sombra (sin mapas de sombra);
   * null si la escena ya tiene sombras reales.
   */
  bake(gl: WebGLRenderer, scene: Scene, r: ShadowRegion, sun: Vector3 | null, low: boolean): void {
    const S = this.cfg.visual_details.shadow, ppm = low ? S.px_per_m_low : S.px_per_m, y = this.groundY + 0.006;
    const keep = { target: gl.getRenderTarget(), alpha: gl.getClearAlpha(), over: scene.overrideMaterial, bg: scene.background, auto: gl.autoClear, info: gl.info.autoReset, shadow: gl.shadowMap.needsUpdate };
    // el mapa de sombras del sol se actualiza con la cámara principal, no con la de horneado
    gl.shadowMap.needsUpdate = false;
    gl.getClearColor(this.clear);
    gl.info.autoReset = false;
    gl.autoClear = true;
    gl.setClearColor(0x000000, 0);
    scene.background = null;
    try {
      // ---- apoyo: desde el piso hacia arriba ----
      const cam = this.cam, m = S.margin;
      const x0 = r.xMin - m, x1 = r.xMax + m, z0 = r.zMin - m, z1 = r.zMax + m;
      cam.up.set(0, 0, 1);
      cam.position.set((x0 + x1) / 2, 0, (z0 + z1) / 2);
      cam.lookAt(cam.position.x, 1, cam.position.z);
      cam.left = -(x1 - x0) / 2; cam.right = (x1 - x0) / 2; cam.bottom = -(z1 - z0) / 2; cam.top = (z1 - z0) / 2;
      cam.near = 0; cam.far = S.contact_height;
      this.render(gl, scene, this.contact, this.depthMat, ppm, S.contact_blur * ppm, 1);
      this.contact.place(this.footprint(y, null), S.contact_opacity);

      // ---- sombra del sol: silueta vista desde el sol ----
      if (sun) {
        cam.up.set(0, 1, 0);
        const c = new Vector3((r.xMin + r.xMax) / 2, r.top / 2, (r.zMin + r.zMax) / 2);
        cam.position.copy(c).addScaledVector(sun, 60);
        cam.lookAt(c);
        cam.updateMatrixWorld();
        let l = Infinity, rr = -Infinity, b = Infinity, t = -Infinity, f = 0;
        const v = new Vector3();
        for (const px of [r.xMin, r.xMax]) for (const py of [0, r.top]) for (const pz of [r.zMin, r.zMax]) {
          v.set(px, py, pz).applyMatrix4(cam.matrixWorldInverse);
          l = Math.min(l, v.x); rr = Math.max(rr, v.x); b = Math.min(b, v.y); t = Math.max(t, v.y); f = Math.max(f, -v.z);
        }
        const pad = 0.8;
        cam.left = l - pad; cam.right = rr + pad; cam.bottom = b - pad; cam.top = t + pad;
        cam.near = 1; cam.far = f + 2;
        this.render(gl, scene, this.cast, this.flatMat, ppm, S.cast_blur * ppm, 2);
        this.cast.place(this.footprint(y - 0.002, sun), S.cast_opacity);
      } else {
        this.cast.dispose();
      }
      this.bakes++;
    } finally {
      scene.overrideMaterial = keep.over;
      scene.background = keep.bg;
      gl.setRenderTarget(keep.target);
      gl.setClearColor(this.clear, keep.alpha);
      gl.autoClear = keep.auto;
      gl.info.autoReset = keep.info;
      gl.shadowMap.needsUpdate = keep.shadow;
    }
  }

  private render(gl: WebGLRenderer, scene: Scene, baked: Baked, mat: ShaderMaterial, ppm: number, blurPx: number, passes: number): void {
    const cam = this.cam;
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();
    const max = 1024, k = Math.min(1, max / ((cam.right - cam.left) * ppm), max / ((cam.top - cam.bottom) * ppm));
    const w = Math.max(16, Math.round((cam.right - cam.left) * ppm * k)), h = Math.max(16, Math.round((cam.top - cam.bottom) * ppm * k));
    const [a, b] = baked.targets(w, h);
    scene.overrideMaterial = mat;
    gl.setRenderTarget(a);
    gl.clear();
    gl.render(scene, cam);
    scene.overrideMaterial = null;
    const u = this.blurMat.uniforms, step = (blurPx * k) / 5.2;
    for (let i = 0; i < passes; i++) {
      u.tMap.value = a.texture; u.uStep.value.set(step / w, 0);
      gl.setRenderTarget(b); gl.clear(); gl.render(this.quad, this.quadCam);
      u.tMap.value = b.texture; u.uStep.value.set(0, step / h);
      gl.setRenderTarget(a); gl.clear(); gl.render(this.quad, this.quadCam);
    }
    u.tMap.value = null;
  }

  /** Dónde cae en el piso el rectángulo de la cámara de horneado (siguiendo `dir`, o en vertical). */
  private footprint(y: number, dir: Vector3 | null): Vector3[] {
    const cam = this.cam, out: Vector3[] = [];
    const right = new Vector3().setFromMatrixColumn(cam.matrixWorld, 0), up = new Vector3().setFromMatrixColumn(cam.matrixWorld, 1);
    for (const [lx, ly] of [[cam.left, cam.bottom], [cam.right, cam.bottom], [cam.right, cam.top], [cam.left, cam.top]]) {
      const o = cam.position.clone().addScaledVector(right, lx).addScaledVector(up, ly);
      if (dir) o.addScaledVector(dir, -(o.y - y) / dir.y); else o.y = y;
      out.push(o);
    }
    return out;
  }

  hide(): void { this.contact.mesh.visible = false; this.cast.mesh.visible = false; }

  /** Renderer nuevo o contexto perdido: las texturas horneadas ya no sirven. */
  reset(): void { this.contact.dispose(); this.cast.dispose(); }

  dispose(): void {
    this.contact.destroy(); this.cast.destroy();
    this.depthMat.dispose(); this.flatMat.dispose(); this.blurMat.dispose(); this.quad.geometry.dispose();
  }
}
