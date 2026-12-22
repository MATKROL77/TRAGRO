// Materiales y texturas del entorno (campo, camino, alambrado, rollos, galpón, árboles, piso de estudio) y del
// vehículo receptor. Van aparte de la biblioteca del producto: se crean una vez por nivel de calidad.
// El piso del campo es un solo material: rastrojo con hileras y huellas, camino de tierra, pastura del otro lado
// del alambrado y parcelas lejanas, todo en espacio de mundo (sin mosaico a la vista ni borrón de cerca).
import {
  Color, DataTexture, DoubleSide, LinearFilter, LinearMipmapLinearFilter, MeshBasicMaterial, MeshStandardMaterial, MirroredRepeatWrapping, RepeatWrapping,
  RGBAFormat, SRGBColorSpace, TextureLoader, Vector4, type Material, type Texture,
} from 'three';
import type { KzConfig } from '../config/types';
import { patchMaterial } from './patch';
import type { Tier, TierSettings } from './quality';
import { radialShadow } from './textures';

export type EnvKey =
  | 'field' | 'studioFloor' | 'prop' | 'metal' | 'bale' | 'tree' | 'blob' | 'ridge'
  | 'rv' | 'spread' | 'dim';

const NOISE = `
float evHash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float evNoise(vec3 x) {
  vec3 i = floor(x); vec3 f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(evHash(i), evHash(i + vec3(1,0,0)), f.x), mix(evHash(i + vec3(0,1,0)), evHash(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(evHash(i + vec3(0,0,1)), evHash(i + vec3(1,0,1)), f.x), mix(evHash(i + vec3(0,1,1)), evHash(i + vec3(1,1,1)), f.x), f.y), f.z);
}
float evFbm(vec3 p) { return 0.55 * evNoise(p) + 0.3 * evNoise(p * 2.03 + 7.1) + 0.15 * evNoise(p * 4.11 + 3.3); }
`;

/** Textura de 1 × 1 blanca: ocupa el lugar de un mapa hasta que llega el archivo. */
function white(): DataTexture {
  const t = new DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1, RGBAFormat);
  t.colorSpace = SRGBColorSpace;
  t.needsUpdate = true;
  return t;
}

/** Franja esparcida (alphaMap): u a lo ancho, v a lo largo desde el equipo; manchada, con bordes que se pierden. */
function spreadTexture(size: number): DataTexture {
  const d = new Uint8Array(size * size * 4);
  const h = (x: number, y: number) => { const v = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return v - Math.floor(v); };
  const n = (x: number, y: number) => {
    const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy, sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
    return (h(ix, iy) * (1 - sx) + h(ix + 1, iy) * sx) * (1 - sy) + (h(ix, iy + 1) * (1 - sx) + h(ix + 1, iy + 1) * sx) * sy;
  };
  const st = (a: number, b: number, v: number) => { const k = Math.min(1, Math.max(0, (v - a) / (b - a))); return k * k * (3 - 2 * k); };
  for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) {
    const u = i / (size - 1), v = j / (size - 1), e = Math.abs(u * 2 - 1);
    const cover = 0.5 * n(u * 9, v * 12) + 0.3 * n(u * 23 + 5, v * 31) + 0.2 * h(i, j);
    // más cargado cerca del equipo y en el centro; se pierde hacia los bordes y el final
    const dens = (1 - st(0.55, 1, e)) * st(0, 0.06, v) * (1 - st(0.62, 1, v)) * (1.15 - 0.45 * v);
    const a = Math.min(1, st(0.25, 0.6, cover + dens * 0.55 - 0.35) * 1.1 * Math.min(1, dens * 1.6));
    const o = (j * size + i) * 4, g = Math.round(a * 255);
    d[o] = g; d[o + 1] = g; d[o + 2] = g; d[o + 3] = 255;
  }
  const t = new DataTexture(d, size, size, RGBAFormat);
  t.magFilter = LinearFilter;
  t.minFilter = LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}

/** Promedio (lineal) de cada textura: color liso mientras no llegó el archivo y base del fundido. */
const AVG = { stubble: [0.421, 0.302, 0.198], track: [0.133, 0.101, 0.062], pasture: [0.185, 0.147, 0.068] };
const v3 = (c: number[]) => `vec3(${c.map((n) => n.toFixed(3)).join(', ')})`;

export class EnvLib {
  readonly m: Record<EnvKey, Material>;
  /** Parámetros del piso: x = z del eje del camino, y = semiancho del camino, z = z del alambrado, w = fundido de texturas (0–1). */
  readonly layout = { value: new Vector4(21, 2.2, 25.2, 0) };
  /** Fundido con el horizonte: centro xz, r0, r1. */
  readonly radial = { value: new Vector4(0, 0, 1300, 2550) };
  private readonly maps = { stubble: { value: white() as Texture }, track: { value: white() as Texture }, pasture: { value: white() as Texture } };
  private textures: Texture[] = [];
  private loaded = false;

  constructor(cfg: KzConfig, tier: TierSettings) {
    const F = cfg.visual_details.field, S = cfg.visual_details.studio;
    this.layout.value.set(F.track_z, F.track_half, F.fence_z, 0);
    this.radial.value.set(0, 0, F.radius * 0.5, F.radius * 0.98);
    for (const u of Object.values(this.maps)) this.textures.push(u.value);
    const std = (hex: string, roughness: number, metalness = 0, extra: Partial<MeshStandardMaterial> = {}) =>
      Object.assign(new MeshStandardMaterial({ color: new Color(hex), roughness, metalness }), extra);
    const blobTex = radialShadow(128), spreadTex = spreadTexture(256);
    this.textures.push(blobTex, spreadTex);

    this.m = {
      field: std('#ffffff', 1, 0, { transparent: true, depthWrite: false }),
      // piso de estudio: disco claro que se funde con el fondo y recibe la sombra
      studioFloor: std(S.floor, 0.86, 0, { transparent: true, depthWrite: false }),
      prop: std('#ffffff', 0.9, 0, { vertexColors: true }),
      metal: std('#aeb6b8', 0.55, 0.35),
      bale: std('#c7b27a', 1, 0),
      tree: std('#ffffff', 0.95, 0, { side: DoubleSide, alphaTest: 0.36, visible: false, vertexColors: true }),
      blob: new MeshBasicMaterial({ color: 0x1a1710, alphaMap: blobTex, transparent: true, opacity: F.blob_opacity, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
      ridge: new MeshBasicMaterial({ vertexColors: true }),
      // vehículo receptor: una sola pintura con color por vértice
      rv: std('#ffffff', 0.5, 0.12, { vertexColors: true }),
      // franja esparcida por los esparcidores (aparece con la descarga)
      spread: std(cfg.visual_details.colors.load_manure, 1, 0, { alphaMap: spreadTex, transparent: true, opacity: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }),
      // líneas de cota: grosor parejo en pantalla, de cerca y de lejos
      dim: new MeshBasicMaterial({ color: new Color(cfg.visual_details.colors.dimension_line), depthTest: false, transparent: true }),
    };
    if (tier.antialias) (this.m.tree as MeshStandardMaterial).alphaToCoverage = true;
    this.patchField(this.m.field as MeshStandardMaterial);
    this.patchStudioFloor(this.m.studioFloor as MeshStandardMaterial, F.studio_radius);
    patchMaterial(this.m.dim, 'kz-dim', (shader) => {
      // la barra (caja de sección 1 × 1 en X y Z locales) se afina o engrosa según la distancia a la cámara
      shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
  #ifdef USE_INSTANCING
  float kzDist = -(modelViewMatrix * instanceMatrix * vec4(0.0, position.y, 0.0, 1.0)).z;
  #else
  float kzDist = -(modelViewMatrix * vec4(0.0, position.y, 0.0, 1.0)).z;
  #endif
  transformed.xz *= clamp(kzDist * 0.0026, 0.012, 0.09);`);
    });
    // árboles de tarjetas: se levantan las sombras del atlas y las dos caras reciben la misma luz
    patchMaterial(this.m.tree, 'tree-lift', (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
  diffuseColor.rgb = pow(max(diffuseColor.rgb, vec3(0.0)), vec3(0.72));`).replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>
  normal = normalize(vNormal);`);
    });
  }

  private patchField(mat: MeshStandardMaterial): void {
    const { layout, radial, maps } = this;
    patchMaterial(mat, 'kz-field', (shader) => {
      shader.uniforms.uLay = layout;
      shader.uniforms.uRadial = radial;
      shader.uniforms.uStubble = maps.stubble;
      shader.uniforms.uTrack = maps.track;
      shader.uniforms.uPasture = maps.pasture;
      shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vEvWorld;').replace('#include <project_vertex>', `#include <project_vertex>
  vEvWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;`);
      shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vEvWorld;
uniform vec4 uLay;
uniform vec4 uRadial;
uniform sampler2D uStubble;
uniform sampler2D uTrack;
uniform sampler2D uPasture;
${NOISE}`).replace('#include <map_fragment>', `
  {
    vec2 w = vEvWorld.xz;
    float evDist = length(vEvWorld - cameraPosition);
    float n1 = evFbm(vec3(w * 0.035, 0.0));
    float n2 = evFbm(vec3(w * 0.0065, 4.0));
    mat2 rot = mat2(0.8, -0.6, 0.6, 0.8);
    // rastrojo: detalle de cerca y una lectura más grande, girada, de lejos
    vec3 sa = mix(${v3(AVG.stubble)}, texture2D(uStubble, w / 3.4).rgb, uLay.w);
    vec3 sb = mix(${v3(AVG.stubble)}, texture2D(uStubble, rot * w / 13.0 + vec2(0.13, 0.71)).rgb, uLay.w);
    vec3 st = mix(sa, sb, smoothstep(9.0, 46.0, evDist) * 0.8) * vec3(1.0, 0.95, 0.8);
    // hileras de la cosechadora (franjas de 7,5 m); en la cabecera, junto al camino, corren al revés
    float head = smoothstep(uLay.x - uLay.y - 15.0, uLay.x - uLay.y - 13.5, w.y);
    float along = mix(w.y, w.x, head);
    float sw = abs(fract(along / 15.0) - 0.5) * 2.0;
    st *= mix(0.93, 1.05, smoothstep(0.44, 0.56, sw));
    // surcos finos del rastrojo, solo de cerca
    float rows = sin(mix(w.y, w.x, head) * 6.2832 / 0.26 + evNoise(vec3(w * 0.9, 1.0)) * 1.4);
    st *= 1.0 + 0.07 * rows * (1.0 - smoothstep(6.0, 22.0, evDist));
    // huellas de rodado: pares cada 30 m; la del medio pasa bajo el equipo
    float tz = abs(mod(w.y + 15.0, 30.0) - 15.0);
    float rut = (1.0 - smoothstep(0.17, 0.33, abs(tz - 1.0))) * (1.0 - head) * (0.5 + 0.5 * evNoise(vec3(w * 0.6, 2.0)));
    st = mix(st, st * vec3(0.6, 0.53, 0.47), rut * 0.8);
    // manchones: más seco, más verde (rebrote)
    st *= 0.84 + 0.3 * n1;
    st = mix(st, st * vec3(0.78, 0.92, 0.6), smoothstep(0.5, 0.72, n2) * 0.55);
    // pastura del otro lado del alambrado
    vec3 pa = mix(${v3(AVG.pasture)}, texture2D(uPasture, w / 15.0).rgb, uLay.w);
    vec3 pb = mix(${v3(AVG.pasture)}, texture2D(uPasture, rot * w * 0.0247 + vec2(0.31, 0.57)).rgb, uLay.w);
    vec3 pt = mix(pa, pb, smoothstep(0.3, 0.7, n1)) * vec3(0.86, 1.12, 0.74) * (0.9 + 0.3 * n2);
    // parcelas: la propia (rastrojo), la del otro lado del camino (pastura) y las lejanas (rastrojo, verde o arada)
    vec2 pc = floor(vec2((w.x + 190.0) / 420.0, (w.y - uLay.x) / 300.0));
    float kind = evHash(vec3(pc, 7.3));
    if (pc.x == 0.0 && pc.y == -1.0) kind = 0.1;
    if (pc.x == 0.0 && pc.y == 0.0) kind = 0.45;
    vec3 col = kind < 0.32 ? st : kind < 0.56 ? pt : kind < 0.76 ? st * vec3(0.52, 0.42, 0.35) : pt * vec3(0.7, 1.05, 0.55);
    // lindes entre parcelas
    vec2 pf = fract(vec2((w.x + 190.0) / 420.0, (w.y - uLay.x) / 300.0)) * vec2(420.0, 300.0);
    float border = min(min(pf.x, 420.0 - pf.x), min(pf.y, 300.0 - pf.y));
    col *= 0.8 + 0.2 * smoothstep(0.5, 3.5, border);
    // camino de tierra: huellas compactadas, lomo con pasto y banquinas irregulares
    float zc = w.y - uLay.x + (evNoise(vec3(w.x * 0.13, 0.0, 9.0)) - 0.5) * 0.9;
    float inTrack = 1.0 - smoothstep(uLay.y - 0.55, uLay.y + 0.3, abs(zc));
    vec3 tr = mix(${v3(AVG.track)}, texture2D(uTrack, w / 5.2).rgb, uLay.w) * vec3(1.55, 1.45, 1.3);
    tr *= 0.88 + 0.24 * n1;
    float ruts = 1.0 - smoothstep(0.22, 0.5, abs(abs(zc) - 0.95));
    tr *= mix(1.0, 0.78, ruts);
    float crown = (1.0 - smoothstep(0.12, 0.5, abs(zc))) * smoothstep(0.3, 0.55, evNoise(vec3(w * 1.3, 5.0)));
    tr = mix(tr, pt * 0.95, crown * 0.75);
    col = mix(col, tr, inTrack);
    diffuseColor.rgb *= col;
  }`).replace('#include <alphamap_fragment>', `#include <alphamap_fragment>
  {
    float r = length(vEvWorld.xz - uRadial.xy) + (evFbm(vEvWorld * 0.15) - 0.5) * 10.0;
    diffuseColor.a *= 1.0 - smoothstep(uRadial.z, uRadial.w, r);
  }`);
    });
  }

  /** Piso de estudio: se funde con el fondo hacia el borde (como el piso "infinito" del configurador de semis). */
  private patchStudioFloor(mat: MeshStandardMaterial, radius: number): void {
    patchMaterial(mat, 'kz-studio-floor', (shader) => {
      shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vEvFloor;').replace('#include <begin_vertex>', '#include <begin_vertex>\n  vEvFloor = position.xz;');
      shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vEvFloor;')
        .replace('#include <dithering_fragment>', `#include <dithering_fragment>
  gl_FragColor.a *= 1.0 - smoothstep(${(radius * 0.36).toFixed(1)}, ${(radius * 0.97).toFixed(1)}, length(vEvFloor));`);
    });
  }

  /** Avanza el fundido de las texturas del piso; devuelve true mientras falte. */
  fade(dt: number): boolean {
    const w = this.layout.value;
    if (!this.loaded || w.w >= 1) return false;
    w.w = Math.min(1, w.w + dt / 0.6);
    return w.w < 1;
  }
  /** Sin animación (movimiento reducido o capturas): texturas a pleno. */
  fadeDone(): void { if (this.loaded) this.layout.value.w = 1; }

  /** Después del primer frame: texturas del campo, del camino, de los rollos, de la chapa y atlas de árboles (CC0). */
  async load(tier: Tier): Promise<void> {
    const sfx = tier === 'low' ? '512' : '1k';
    const loader = new TextureLoader();
    const [stubble, track, pasture, trees, straw, metal] = await Promise.all([
      loader.loadAsync(`/tex/stubble_${sfx}.webp`), loader.loadAsync(`/tex/track_${sfx}.webp`), loader.loadAsync(`/tex/field_${sfx}.webp`),
      loader.loadAsync(`/tex/trees_${sfx}.webp`), loader.loadAsync('/tex/straw_512.webp'), loader.loadAsync('/tex/metal_512.webp'),
    ]);
    for (const t of [stubble, track, pasture, trees, straw, metal]) { t.colorSpace = SRGBColorSpace; this.textures.push(t); }
    for (const t of [stubble, track, pasture, metal]) { t.wrapS = t.wrapT = RepeatWrapping; t.anisotropy = 8; t.minFilter = LinearMipmapLinearFilter; t.magFilter = LinearFilter; }
    this.maps.stubble.value = stubble;
    this.maps.track.value = track;
    this.maps.pasture.value = pasture;
    // el atlas se renderizó sin tone mapping: queda oscuro y oliva
    const tm = this.m.tree as MeshStandardMaterial;
    trees.anisotropy = 4;
    tm.map = trees;
    tm.color.setRGB(0.82, 0.98, 0.72);
    tm.visible = true;
    tm.needsUpdate = true;
    // rollos: la paja da la vuelta al cilindro (espejada, sin costura)
    straw.wrapS = MirroredRepeatWrapping;
    straw.wrapT = RepeatWrapping;
    straw.anisotropy = 4;
    const bm = this.m.bale as MeshStandardMaterial;
    bm.map = straw;
    bm.color.set('#f4e3b4');
    bm.needsUpdate = true;
    const mm = this.m.metal as MeshStandardMaterial;
    mm.map = metal;
    mm.color.set('#e9eef0');
    mm.needsUpdate = true;
    this.loaded = true;
  }

  all(): Material[] { return Object.values(this.m); }

  dispose(): void {
    for (const t of this.textures) t.dispose();
    for (const m of this.all()) m.dispose();
  }
}
