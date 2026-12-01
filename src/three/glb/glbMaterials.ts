/**
 * Materiales de las piezas GLB: se clonan del juego compartido (materials.ts) por nombre de material del
 * contrato (docs/model-spec.md §4) y se les agrega la máscara horneada del grupo y LOD:
 *   aoMap (UV1, canal R) + desgaste de bordes (G), tierra (B) y polvo (A) leídos en el shader.
 * Un clon por (material, máscara): mismo programa de shader para todos (sin compilaciones al cambiar de LOD).
 * Los colores RAL siguen funcionando: `setMachineColors` actualiza también los clones.
 */
import * as THREE from 'three';
import { getMaterials, registerColorClone, wearUniforms, type MaterialSet } from '../materials';
import { loadTexture } from '../../render-kit/textures';
import { BRAND, aoIntensity } from './library';

type Kind = 'paint' | 'metal' | 'rubber' | 'plain';

const MAP: Record<string, { key: keyof MaterialSet; kind: Kind; color?: 'main' | 'accent' }> = {
  paint_main: { key: 'paintMain', kind: 'paint', color: 'main' },
  paint_accent: { key: 'paintAccent', kind: 'paint', color: 'accent' },
  paint_dark: { key: 'paintDark', kind: 'paint' },
  tractor_body: { key: 'tractorBody', kind: 'paint' },
  paint_rim: { key: 'rimGrey', kind: 'paint' },
  metal_bare: { key: 'steel', kind: 'metal' },
  metal_disc: { key: 'steel', kind: 'metal' },
  metal_plate: { key: 'plate', kind: 'metal' },
  cast_iron: { key: 'castIron', kind: 'metal' },
  galvanized: { key: 'galvanized', kind: 'metal' },
  chrome: { key: 'chrome', kind: 'plain' },
  rubber: { key: 'rubber', kind: 'rubber' },
  hose: { key: 'hose', kind: 'rubber' },
  cable: { key: 'cable', kind: 'rubber' },
  plastic: { key: 'plastic', kind: 'rubber' },
  glass: { key: 'glass', kind: 'plain' },
  light_amber: { key: 'lightAmber', kind: 'plain' },
  light_red: { key: 'lightRed', kind: 'plain' },
};

/**
 * Variantes de acabado del metal (además del desgaste de la máscara):
 *  - disc: rayas concéntricas del trabajo (rugosidad 0,3–0,4 con anillos más pulidos), en coordenadas de la
 *    pieza: el disco gira con ellas;
 *  - galv: galvanizado con "flor" (variación de rugosidad y de brillo por ruido).
 */
type Finish = 'none' | 'disc' | 'galv';

/** Desgaste, tierra y polvo desde la máscara (G, B, A); el AO (R) lo aplica three con aoMap. */
function patchMasked(m: THREE.MeshStandardMaterial, kind: Kind, finish: Finish = 'none') {
  if (kind === 'plain') return;
  m.onBeforeCompile = (shader) => {
    shader.uniforms.uWear = wearUniforms.uWear;
    shader.uniforms.uDust = wearUniforms.uDust;
    const wear =
      kind === 'paint'
        ? `diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.54, 0.54, 0.52), edge * 0.92);
           metalnessFactor = mix(metalnessFactor, 0.85, edge);
           roughnessFactor = mix(roughnessFactor, 0.38, edge);`
        : kind === 'metal'
          ? `roughnessFactor = mix(roughnessFactor, roughnessFactor * 0.55, edge);
             diffuseColor.rgb *= 1.0 + edge * 0.35;`
          : ``;
    const fin =
      finish === 'disc'
        ? `{
            float rr = length(vSpLocal.yz);
            float ring = fract(sin(floor(rr * 420.0) * 12.9898) * 43758.5453);
            float fine = fract(sin(floor(rr * 2600.0) * 78.233) * 12345.678);
            roughnessFactor = clamp(roughnessFactor * (0.78 + 0.5 * ring) - 0.06 * step(0.8, fine), 0.18, 1.0);
            diffuseColor.rgb *= 0.94 + 0.1 * ring;
          }`
        : finish === 'galv'
          ? `{
              vec3 q = vSpLocal * 22.0;
              float n = fract(sin(dot(floor(q), vec3(12.9898, 78.233, 37.719))) * 43758.5453);
              float n2 = fract(sin(dot(floor(q * 0.37), vec3(39.346, 11.135, 83.155))) * 24634.6345);
              roughnessFactor = clamp(roughnessFactor + (n - 0.5) * 0.12 + (n2 - 0.5) * 0.06, 0.3, 0.6);
              diffuseColor.rgb *= 0.95 + 0.1 * n2;
            }`
          : '';
    if (finish !== 'none') {
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vSpLocal;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSpLocal = position;');
    }
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nuniform float uWear;\nuniform float uDust;${finish !== 'none' ? '\nvarying vec3 vSpLocal;' : ''}`)
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
        ${fin}
        #ifdef USE_AOMAP
        {
          vec4 mk = texture2D(aoMap, vAoMapUv);
          float edge = smoothstep(0.22, 0.72, mk.g) * uWear;
          ${wear}
          float dirt = smoothstep(0.03, 0.45, mk.b) * uDust;
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.30, 0.25, 0.19), dirt * 0.78);
          roughnessFactor = mix(roughnessFactor, 0.97, dirt * 0.9);
          metalnessFactor = mix(metalnessFactor, 0.0, dirt * 0.85);
          float dust = smoothstep(0.1, 0.8, mk.a) * uDust;
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.63, 0.57, 0.48), dust * 0.28);
          roughnessFactor = mix(roughnessFactor, 0.9, dust * 0.45);
        }
        #endif`,
      );
  };
  m.customProgramCacheKey = () => `glbmask-${kind}-${finish}`;
}

/** Rugosidad de cada metal (contrato de materiales): el valor que se usa en la pieza, sin mapa. */
const METAL_ROUGH: Record<string, number> = { metal_bare: 0.4, metal_disc: 0.34, galvanized: 0.45, metal_plate: 0.42, cast_iron: 0.6 };

const cache = new Map<string, THREE.Material>();
const masks = new Map<string, THREE.Texture>();

export function maskTexture(mask: string): THREE.Texture {
  let t = masks.get(mask);
  if (!t) {
    t = loadTexture(`models/${BRAND}/${mask}`, { gltf: true, repeat: false });
    t.channel = 1;
    t.colorSpace = THREE.NoColorSpace;
    masks.set(mask, t);
  }
  return t;
}

let decalMat: THREE.MeshStandardMaterial | null = null;
let lensMat: THREE.MeshStandardMaterial | null = null;
let hopperMats = new Map<string, THREE.MeshPhysicalMaterial>();

/** Material del juego de la marca para un nombre de material del contrato y una máscara. */
export function glbMaterial(name: string, mask: string): THREE.Material {
  const n = name.replace(/\.\d+$/, '');
  const key = `${n}|${mask}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const set = getMaterials();
  let m: THREE.Material;
  if (n === 'decal') {
    m = decalMat ??= new THREE.MeshStandardMaterial({
      map: loadTexture(`models/${BRAND}/decals`, { gltf: true, srgb: true, repeat: false }),
      transparent: true,
      depthWrite: false,
      roughness: 0.35,
      metalness: 0,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
  } else if (n === 'light_lens') {
    m = lensMat ??= new THREE.MeshStandardMaterial({ color: '#f4f7fa', emissive: '#fff4dc', emissiveIntensity: 0.6, roughness: 0.1, metalness: 0 });
  } else if (n === 'poly_white') {
    // polietileno rotomoldeado blanco (tanques de la pulverizadora): no sigue el color de la máquina
    const h = new THREE.MeshPhysicalMaterial({ color: '#f1eee6', roughness: 0.42, metalness: 0, clearcoat: 0.25, clearcoatRoughness: 0.5, name: 'poly_white' });
    h.aoMap = maskTexture(mask);
    h.aoMapIntensity = aoIntensity(mask);
    patchMasked(h, 'rubber');
    m = h;
  } else if (n === 'plastic_hopper') {
    // polietileno rotomoldeado del color principal (sigue al RAL elegido), sin barniz
    let h = hopperMats.get(mask);
    if (!h) {
      h = new THREE.MeshPhysicalMaterial({ color: set.paintMain.color.clone(), roughness: 0.55, metalness: 0, sheen: 0.2, sheenRoughness: 0.8 });
      h.aoMap = maskTexture(mask);
      h.aoMapIntensity = aoIntensity(mask);
      patchMasked(h, 'rubber');
      registerColorClone(h, 'main');
      hopperMats.set(mask, h);
    }
    m = h;
  } else {
    const spec = MAP[n] ?? MAP.paint_main;
    const src = set[spec.key] as THREE.MeshStandardMaterial;
    const c = src.clone() as THREE.MeshStandardMaterial;
    c.name = n;
    if (spec.kind !== 'plain') {
      c.aoMap = maskTexture(mask);
      c.aoMapIntensity = aoIntensity(mask);
    }
    if (METAL_ROUGH[n] !== undefined) {
      // rugosidad calibrada (sin el mapa de rayones genérico: el acabado lo da el shader)
      c.roughnessMap = null;
      c.roughness = METAL_ROUGH[n];
      if (n === 'metal_disc') c.color.set('#a9adb1');
    }
    if (n === 'chrome') c.roughness = 0.07;
    patchMasked(c, spec.kind, n === 'metal_disc' ? 'disc' : n === 'galvanized' ? 'galv' : 'none');
    if (spec.color) registerColorClone(c, spec.color);
    m = c;
  }
  cache.set(key, m);
  return m;
}

/** Todos los materiales creados (para precompilar en el calentamiento). */
export function allGlbMaterials(): THREE.Material[] {
  return [...new Set(cache.values())];
}

export function resetGlbMaterialsForTests() {
  cache.clear();
  hopperMats = new Map();
}
