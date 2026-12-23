// Fondo de la escena: una cúpula que muestra el cielo fotográfico (Field) o un degradé neutro (Studio).
// El cielo se lee directo de la franja de arriba de la panorámica (sin convertirla a cubo: mucha menos memoria de
// GPU), aparece con fundido cuando termina de bajar, se pierde en la bruma cerca del horizonte y lleva un tramado
// fino para que no se vean bandas.
import { BackSide, Color, Mesh, ShaderMaterial, SphereGeometry, type Texture } from 'three';

export class Backdrop {
  readonly mesh: Mesh;
  private readonly mat: ShaderMaterial;
  private target = 0;

  /** `band`: fracción de la altura de la panorámica (desde el cenit) que trae la textura del cielo. */
  constructor(radius: number, skyRotation: number, horizon: string, studioTop: string, studioBottom: string, band = 1) {
    this.mat = new ShaderMaterial({
      side: BackSide, depthWrite: false, fog: false, toneMapped: false,
      uniforms: {
        uSky: { value: null }, uSkyMix: { value: 0 }, uStudio: { value: 0 }, uBand: { value: band },
        uHorizon: { value: new Color(horizon) }, uTop: { value: new Color(studioTop) }, uBottom: { value: new Color(studioBottom) },
      },
      vertexShader: 'varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `
uniform sampler2D uSky; uniform float uSkyMix; uniform float uStudio; uniform float uBand;
uniform vec3 uHorizon; uniform vec3 uTop; uniform vec3 uBottom;
varying vec3 vDir;
void main() {
  vec3 d = normalize(vDir);
  vec2 uv = vec2(atan(d.z, d.x) * 0.15915494 + 0.5, asin(clamp(d.y, -1.0, 1.0)) * 0.31830989 + 0.5);
  uv.y = clamp((uv.y - 1.0 + uBand) / uBand, 0.002, 0.998);
  vec3 sky = uSkyMix > 0.0 ? texture2D(uSky, uv).rgb : uHorizon;
  // mientras baja la foto: degradé del color del horizonte a un celeste apagado
  vec3 plain = mix(uHorizon, uHorizon * vec3(0.78, 0.86, 1.02), smoothstep(0.0, 0.6, d.y));
  vec3 site = mix(plain, sky, uSkyMix);
  // bruma: los primeros grados sobre el horizonte se pierden en el color de la bruma del campo (tapa la línea
  // de árboles lejana de la foto, que ampliada se ve desenfocada); debajo del horizonte es solo bruma
  site = mix(uHorizon, site, smoothstep(0.0, 0.1, d.y));
  // estudio: fondo claro que baja suave a un piso apenas más oscuro, sin línea de horizonte
  vec3 studio = mix(uBottom, uTop, smoothstep(-0.42, 0.05, d.y));
  vec3 col = mix(site, studio, uStudio);
  // tramado: rompe las bandas del degradé y de la compresión
  float n = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);
  col += (n - 0.5) / 190.0;
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}`,
    });
    this.mesh = new Mesh(new SphereGeometry(radius, 48, 24), this.mat);
    this.mesh.name = 'backdrop';
    this.mesh.rotation.y = skyRotation;
    this.mesh.renderOrder = -100;
    this.mesh.frustumCulled = false;
    this.mesh.matrixAutoUpdate = false;
    this.mesh.updateMatrix();
    this.mesh.userData.noAO = true;
  }

  /** Foto del cielo (o null si se perdió el contexto): aparece con fundido. */
  setSky(tex: Texture | null, instant = false): void {
    this.mat.uniforms.uSky.value = tex;
    this.target = tex ? 1 : 0;
    if (!tex || instant) this.mat.uniforms.uSkyMix.value = this.target;
  }

  setStudio(on: boolean): void { this.mat.uniforms.uStudio.value = on ? 1 : 0; }

  /** Avanza el fundido; devuelve true mientras falte. */
  fade(dt: number): boolean {
    const u = this.mat.uniforms.uSkyMix;
    if (u.value >= this.target) return false;
    u.value = Math.min(this.target, u.value + dt / 0.7);
    return u.value < this.target;
  }

  dispose(): void { this.mesh.geometry.dispose(); this.mat.dispose(); }
}
