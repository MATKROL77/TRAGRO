// Suciedad por altura y desgaste de cantos en la pintura (onBeforeCompile encadenado).
// Portado de src/render-kit/materials/patch.ts del configurador de semis (mismo repo).
import type { Material, MeshStandardMaterial, WebGLProgramParametersWithUniforms } from 'three';

type Shader = WebGLProgramParametersWithUniforms;
interface Patchable { __patches?: { key: string; fn: (s: Shader) => void }[] }

export function patchMaterial(mat: Material, key: string, fn: (shader: Shader) => void): void {
  const m = mat as Material & Patchable;
  if (!m.__patches) m.__patches = [];
  if (m.__patches.some((p) => p.key === key)) return;
  m.__patches.push({ key, fn });
  const patches = m.__patches;
  m.onBeforeCompile = (shader) => { for (const p of patches) p.fn(shader); };
  m.customProgramCacheKey = () => patches.map((p) => p.key).join('+');
  m.needsUpdate = true;
}

const NOISE_GLSL = `
float rkHash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float rkNoise(vec3 x) {
  vec3 i = floor(x); vec3 f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(rkHash(i + vec3(0,0,0)), rkHash(i + vec3(1,0,0)), f.x), mix(rkHash(i + vec3(0,1,0)), rkHash(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(rkHash(i + vec3(0,0,1)), rkHash(i + vec3(1,0,1)), f.x), mix(rkHash(i + vec3(0,1,1)), rkHash(i + vec3(1,1,1)), f.x), f.y), f.z);
}
float rkFbm(vec3 p) { return 0.55 * rkNoise(p) + 0.3 * rkNoise(p * 2.03 + 7.1) + 0.15 * rkNoise(p * 4.11 + 3.3); }
`;

function worldVarying(shader: Shader): void {
  if (shader.vertexShader.includes('vRkWorld')) return;
  shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRkWorld;').replace(
    '#include <project_vertex>',
    `#include <project_vertex>
    {
      vec4 rkp = vec4(transformed, 1.0);
      #ifdef USE_INSTANCING
        rkp = instanceMatrix * rkp;
      #endif
      vRkWorld = (modelMatrix * rkp).xyz;
    }`,
  );
  shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vRkWorld;\n${NOISE_GLSL}\nfloat rkDirt = 0.0;`);
}

/** Suciedad y salpicaduras en la parte baja: oscurece el color y sube la rugosidad. */
export function addDirt(mat: MeshStandardMaterial, o: { top: number; bottom: number; amount: number; color?: [number, number, number]; k?: { value: number } }): void {
  const c = o.color ?? [0.16, 0.12, 0.085];
  // `k`: factor compartido para apagar la suciedad sin recompilar (0 = limpio)
  const k = o.k ? ' * uRkDirtK' : '';
  patchMaterial(mat, `dirt-${o.top}-${o.bottom}-${o.amount}${o.k ? '-k' : ''}`, (shader) => {
    worldVarying(shader);
    if (o.k) {
      shader.uniforms.uRkDirtK = o.k;
      shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uRkDirtK;');
    }
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <map_fragment>', `#include <map_fragment>
      {
        float h = smoothstep(${o.top.toFixed(3)}, ${o.bottom.toFixed(3)}, vRkWorld.y);
        // polvo parejo que crece hacia abajo, con variación suave y salpicado fino (sin manchones)
        float n = rkFbm(vRkWorld * vec3(2.3, 3.7, 2.3));
        float fine = rkFbm(vRkWorld * 31.0);
        float speck = smoothstep(0.6, 0.9, rkNoise(vRkWorld * 95.0)) * smoothstep(0.35, 0.65, fine);
        rkDirt = clamp(h * (0.62 + 0.32 * n + 0.16 * fine) + speck * h * h * 0.35, 0.0, 1.0) * ${o.amount.toFixed(3)}${k};
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(${c.map((v) => v.toFixed(3)).join(', ')}), rkDirt);
      }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.95, rkDirt);');
  });
}

/** Grano de la pintura: la rugosidad varía apenas a dos escalas (el brillo deja de ser de plástico parejo). */
export function addPaintGrain(mat: MeshStandardMaterial, amount: number): void {
  patchMaterial(mat, `grain-${amount}`, (shader) => {
    worldVarying(shader);
    shader.fragmentShader = shader.fragmentShader.replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
    {
      float rkG = rkFbm(vRkWorld * 2.6) - 0.5 + (rkNoise(vRkWorld * 140.0) - 0.5) * 0.5;
      roughnessFactor = clamp(roughnessFactor * (1.0 + rkG * ${amount.toFixed(3)}), 0.04, 1.0);
    }`);
  });
}

/** Desgaste en cantos: donde la normal cambia rápido asoma el fondo de la pintura, más mate. */
export function addEdgeWear(mat: MeshStandardMaterial, o: { amount: number; color?: [number, number, number] }): void {
  const c = o.color ?? [0.32, 0.31, 0.3];
  patchMaterial(mat, `wear-${o.amount}`, (shader) => {
    worldVarying(shader);
    shader.fragmentShader = shader.fragmentShader.replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
    {
      vec3 rkN = normalize(vNormal);
      float rkCurv = length(fwidth(rkN)) / max(length(fwidth(vViewPosition)), 1e-5);
      float rkEdge = smoothstep(55.0, 150.0, rkCurv);
      float rkW = rkEdge * smoothstep(0.5, 0.72, rkFbm(vRkWorld * 11.0)) * ${o.amount.toFixed(3)};
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(${c.map((v) => v.toFixed(3)).join(', ')}), rkW);
      roughnessFactor = mix(roughnessFactor, 0.62, rkW);
      metalnessFactor = mix(metalnessFactor, 0.35, rkW);
    }`);
  });
}

/**
 * Variación macro en espacio de mundo (ruido a dos escalas): rompe la repetición de texturas de suelo.
 * `tint` es el color hacia el que se corre en las manchas (lineal), p. ej. pasto seco.
 */
export function addMacroVariation(mat: MeshStandardMaterial, o: { scale: number; amount: number; tint: [number, number, number] }): void {
  patchMaterial(mat, `macro-${o.scale}-${o.amount}`, (shader) => {
    worldVarying(shader);
    shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
    {
      vec3 rkw = vRkWorld;
      float big = rkFbm(rkw * vec3(${(1 / o.scale).toFixed(4)}, 0.0, ${(1 / o.scale).toFixed(4)}));
      float mid = rkFbm(rkw * vec3(${(4 / o.scale).toFixed(4)}, 0.0, ${(4 / o.scale).toFixed(4)}) + 3.7);
      float k = clamp((big - 0.45) * 1.6 + (mid - 0.5) * 0.7, -1.0, 1.0) * ${o.amount.toFixed(3)};
      diffuseColor.rgb *= 1.0 - 0.25 * k;
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(${o.tint.map((v) => v.toFixed(3)).join(', ')}), max(k, 0.0) * 0.45);
    }`);
  });
}

/** Borde que se funde con el piso: alfa por distancia (m, espacio de mundo) al rectángulo `bounds` (xMin, zMin, xMax, zMax). */
export function addEdgeFade(mat: MeshStandardMaterial, bounds: { value: { x: number; y: number; z: number; w: number } }, fade: number): void {
  patchMaterial(mat, `fade-${fade}`, (shader) => {
    worldVarying(shader);
    shader.uniforms.uRkBounds = bounds;
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec4 uRkBounds;')
      .replace('#include <alphamap_fragment>', `#include <alphamap_fragment>
      {
        float ex = min(vRkWorld.x - uRkBounds.x, uRkBounds.z - vRkWorld.x);
        float ez = min(vRkWorld.z - uRkBounds.y, uRkBounds.w - vRkWorld.z);
        float e = min(ex, ez);
        float n = rkNoise(vRkWorld * 1.7) * 0.35;
        diffuseColor.a *= smoothstep(0.0, ${fade.toFixed(2)}, e - n * ${fade.toFixed(2)});
      }`);
  });
}

/** Fundido radial (alfa) alrededor de un centro en XZ: opaco hasta r0 y transparente en r1, con borde irregular. */
export function addRadialFade(mat: MeshStandardMaterial, u: { value: { x: number; y: number; z: number; w: number } }): void {
  patchMaterial(mat, 'radial-fade', (shader) => {
    worldVarying(shader);
    shader.uniforms.uRkRadial = u;
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec4 uRkRadial;')
      .replace('#include <alphamap_fragment>', `#include <alphamap_fragment>
      {
        float r = length(vRkWorld.xz - uRkRadial.xy) + (rkFbm(vRkWorld * 0.15) - 0.5) * 10.0;
        diffuseColor.a *= 1.0 - smoothstep(uRkRadial.z, uRkRadial.w, r);
      }`);
  });
}

/**
 * Antirrepetición para pisos grandes: mezcla el mapa con una segunda lectura girada y a otra escala, con un peso
 * de ruido en espacio de mundo (las repeticiones de 15 m dejan de verse en el campo). Llamar después de
 * addMacroVariation (reemplaza el include de map_fragment).
 */
export function addAntiTile(mat: MeshStandardMaterial): void {
  patchMaterial(mat, 'anti-tile', (shader) => {
    worldVarying(shader);
    shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', `#ifdef USE_MAP
      {
        vec4 rkA = texture2D(map, vMapUv);
        vec4 rkB = texture2D(map, mat2(0.8, -0.6, 0.6, 0.8) * vMapUv * 0.37 + vec2(0.13, 0.71));
        float rkW = smoothstep(0.3, 0.7, rkFbm(vec3(vRkWorld.x, 0.0, vRkWorld.z) * 0.035));
        diffuseColor *= mix(rkA, rkB, rkW);
      }
      #endif`);
  });
}

/**
 * Lectura real de un playón de asfalto (espacio de mundo, sin texturas extra): paños de reparación rectangulares
 * de borde nítido (grilla de 7 m, ~1 de cada 4 celdas), fisuras finas (ruido "ridged" atenuado por zonas) y manchas
 * de humedad grandes. Barato: un par de ruidos por fragmento.
 */
export function addAsphaltWear(mat: MeshStandardMaterial): void {
  patchMaterial(mat, 'asphalt-wear', (shader) => {
    worldVarying(shader);
    shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
    {
      vec2 w = vRkWorld.xz;
      // paños de reparación: rectángulo dentro de una celda de 7 m
      vec2 cell = floor(w / 7.0);
      float h = rkHash(vec3(cell, 4.2));
      vec2 f = fract(w / 7.0);
      vec2 lo = vec2(0.12, 0.15) + 0.2 * vec2(rkHash(vec3(cell, 1.3)), rkHash(vec3(cell, 2.7)));
      vec2 hi = lo + vec2(0.35, 0.3) + 0.25 * vec2(rkHash(vec3(cell, 5.1)), rkHash(vec3(cell, 6.6)));
      float inside = step(lo.x, f.x) * step(f.x, hi.x) * step(lo.y, f.y) * step(f.y, hi.y);
      float patchK = inside * step(0.74, h);
      diffuseColor.rgb *= mix(1.0, h > 0.87 ? 0.72 : 1.12, patchK);
      // borde sellado del paño (línea oscura de 4 cm)
      vec2 e = min(abs(f - lo), abs(f - hi)) * 7.0;
      float edge = step(0.74, h) * step(lo.x - 0.006, f.x) * step(f.x, hi.x + 0.006) * step(lo.y - 0.006, f.y) * step(f.y, hi.y + 0.006) * (1.0 - smoothstep(0.02, 0.045, min(e.x, e.y)));
      diffuseColor.rgb *= 1.0 - 0.45 * edge;
      // fisuras: ruido ridged fino, solo en algunas zonas
      float n = rkNoise(vec3(w * 0.9, 0.0)) * 0.6 + rkNoise(vec3(w * 2.3, 3.0)) * 0.4;
      float crack = 1.0 - smoothstep(0.0, 0.018, abs(n - 0.5));
      crack *= smoothstep(0.55, 0.75, rkNoise(vec3(w * 0.08, 7.0)));
      diffuseColor.rgb *= 1.0 - 0.55 * crack;
      // manchas de humedad / aceite grandes
      float stain = smoothstep(0.62, 0.8, rkFbm(vec3(w * 0.05, 11.0)));
      diffuseColor.rgb *= 1.0 - 0.22 * stain;
    }`);
  });
}
