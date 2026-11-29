/**
 * Pasada del EffectComposer que mezcla la imagen del path tracer (lineal, HDR) con el cuadro
 * rasterizado, ANTES de la exposición y el tone mapping: así el resultado refinado pasa por el
 * mismo revelado (AgX, contraste, viñeta, SMAA) y no cambia de color al aparecer.
 * Con peso 0 la pasada se apaga (no cuesta nada).
 */
import * as THREE from 'three';
import { Pass } from 'postprocessing';

const VERT = 'varying vec2 vUv; void main(){ vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 1.0, 1.0); }';
const FRAG = `uniform sampler2D inputBuffer; uniform sampler2D tPT; uniform float uWeight; varying vec2 vUv;
void main(){
  vec4 r = texture2D(inputBuffer, vUv);
  vec4 p = texture2D(tPT, vUv);
  // El fondo del path tracer es transparente: ahí queda el cuadro rasterizado (fondo del estudio).
  float a = clamp(p.a, 0.0, 1.0) * uWeight;
  gl_FragColor = vec4(r.rgb * (1.0 - a) + p.rgb * uWeight, r.a);
}`;

export class PTBlendPass extends Pass {
  private mat: THREE.ShaderMaterial;
  constructor() {
    super('PTBlendPass');
    this.mat = new THREE.ShaderMaterial({ uniforms: { inputBuffer: { value: null }, tPT: { value: null }, uWeight: { value: 0 } }, vertexShader: VERT, fragmentShader: FRAG, depthTest: false, depthWrite: false, toneMapped: false });
    this.fullscreenMaterial = this.mat;
    this.enabled = false;
  }

  set weight(w: number) {
    this.mat.uniforms.uWeight.value = w;
    this.enabled = w > 0.001 && !!this.mat.uniforms.tPT.value;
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
