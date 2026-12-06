/**
 * Pasada del EffectComposer que mezcla la imagen del path tracer (lineal, HDR) con el cuadro
 * rasterizado, ANTES de la exposición y el tone mapping: así el resultado refinado pasa por el
 * mismo revelado (AgX, contraste, viñeta, SMAA) y no cambia de color al aparecer.
 * Con peso 0 la pasada se apaga (no cuesta nada), salvo con `guard`: entonces sigue activa solo
 * para limpiar el cuadro antes del Bloom. Un único píxel NaN/Inf (de la acumulación del path
 * tracer o del raster) se desparrama por toda la pantalla en el desenfoque por mipmaps del Bloom
 * y la deja negra; acá se reemplaza por 0 (NaN) o se recorta (Inf).
 */
import * as THREE from 'three';
import { Pass } from 'postprocessing';

const VERT = 'varying vec2 vUv; void main(){ vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 1.0, 1.0); }';
const FRAG = `uniform sampler2D inputBuffer; uniform sampler2D tPT; uniform float uWeight; varying vec2 vUv;
float safeF(float x, float lim){ return (isnan(x) || !(x == x)) ? 0.0 : clamp(x, 0.0, lim); }
vec4 safe4(vec4 c, float lim){ return vec4(safeF(c.r, lim), safeF(c.g, lim), safeF(c.b, lim), safeF(c.a, 1.0)); }
void main(){
  vec4 r = safe4(texture2D(inputBuffer, vUv), 16384.0);
  if (uWeight > 0.0) {
    vec4 p = safe4(texture2D(tPT, vUv), 4096.0);
    // El fondo del path tracer es transparente: ahí queda el cuadro rasterizado (fondo del estudio).
    float a = p.a * uWeight;
    r.rgb = r.rgb * (1.0 - a) + p.rgb * uWeight;
  }
  gl_FragColor = r;
}`;

export class PTBlendPass extends Pass {
  private mat: THREE.ShaderMaterial;
  private _guard = false;
  constructor() {
    super('PTBlendPass');
    this.mat = new THREE.ShaderMaterial({ uniforms: { inputBuffer: { value: null }, tPT: { value: null }, uWeight: { value: 0 } }, vertexShader: VERT, fragmentShader: FRAG, depthTest: false, depthWrite: false, toneMapped: false });
    this.fullscreenMaterial = this.mat;
    this.enabled = false;
  }

  set weight(w: number) {
    this.mat.uniforms.uWeight.value = w;
    this.sync();
  }

  /** Limpieza de NaN/Inf aunque no haya mezcla (el visor la prende cuando hay Bloom). */
  set guard(v: boolean) {
    this._guard = v;
    this.sync();
  }

  private sync(): void {
    const mix = (this.mat.uniforms.uWeight.value as number) > 0.001 && !!this.mat.uniforms.tPT.value;
    if (!mix) this.mat.uniforms.uWeight.value = 0;
    this.enabled = this._guard || mix;
  }

  get weight(): number {
    return this.mat.uniforms.uWeight.value as number;
  }

  set map(t: THREE.Texture | null) {
    this.mat.uniforms.tPT.value = t;
  }

  override render(renderer: THREE.WebGLRenderer, inputBuffer: THREE.WebGLRenderTarget, outputBuffer: THREE.WebGLRenderTarget): void {
    this.mat.uniforms.inputBuffer.value = inputBuffer.texture;
    renderer.setRenderTarget(this.renderToScreen ? null : outputBuffer);
    renderer.render(this.scene, this.camera);
  }
}
