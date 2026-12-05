/**
 * Biblioteca de materiales PBR. Se crea una sola vez y se comparte entre todas
 * las reconstrucciones del modelo: cambiar un color NO reconstruye geometría.
 */
import * as THREE from 'three';
import { patchMaterial } from '@/render-kit/materials/patch';
import { addDirt, addEdgeWear } from '@/render-kit/materials/patch';
import {
  diamondPlateNormal,
  galvanizedRoughness,
  hazardDiamonds,
  hazardPanels,
  grainNormal,
  licensePlate,
  orangePeelNormal,
  panelNormal,
  reflectiveTape,
  speedSign,
  tarpNormal,
  tireColor,
  tireNormal,
  wearRoughness,
  woodPlanks,
} from './kit/tex';

export type MatKey =
  | 'bodyPaint'
  | 'bodyInner'
  | 'chassisPaint'
  | 'blackSteel'
  | 'galvanized'
  | 'alu'
  | 'aluBrushed'
  | 'chrome'
  | 'castIron'
  | 'rubber'
  | 'plastic'
  | 'lona'
  | 'wood'
  | 'diamond'
  | 'phenolic'
  | 'reflex'
  | 'lensRed'
  | 'lensAmber'
  | 'lensWhite'
  | 'lensTurnL'
  | 'lensTurnR'
  | 'redPaint'
  | 'yellowPaint'
  | 'whitePlastic'
  | 'roof'
  | 'grain'
  | 'grainStream'
  | 'grainDust'
  | 'plate'
  | 'speed'
  | 'tireDual'
  | 'tireSingle'
  | 'rimSteel'
  | 'rimAlu'
  | 'flapPrint'
  | 'glass'
  // Tipos nuevos (cisterna, portacontenedor).
  | 'stainless'
  | 'liquid'
  | 'container'
  | 'hazardPanel'
  | 'hazardDiamond'
  // Sombra de contacto bajo cada rueda (todas las escenas).
  | 'contactBlob'
  // Equipamiento: luces intermitentes de la plataforma elevadora y piel del operario de demostración.
  | 'lensWarn'
  | 'skin';

export type MaterialSet = Record<MatKey, THREE.Material>;

export interface LiveryUniforms {
  uLivOn: { value: number };
  uLivMap: { value: THREE.Texture | null };
  /** cx, cy, ancho, alto del área lateral (coordenadas del semi). */
  uLivRect: { value: THREE.Vector4 };
  uLivFrontOn: { value: number };
  uLivFrontMap: { value: THREE.Texture | null };
  /** cz, cy, ancho, alto del área frontal. */
  uLivFrontRect: { value: THREE.Vector4 };
}

export interface MaterialLibrary {
  mats: MaterialSet;
  livery: LiveryUniforms;
  /** Colores objetivo; `tick` los alcanza con interpolación suave. */
  setColorTargets: (c: { chasis: string; caja: string; lona: string; contenedor?: string; liquido?: string }) => void;
  /** Devuelve true mientras algún color siga cambiando. */
  tick: (dt: number) => boolean;
  setLights: (on: number) => void;
  /** Luces del vehículo en la ruta: posición, freno, giro izquierdo / derecho (0..1, ya con el parpadeo). */
  setVehicleLights: (l: { position: number; brake: number; left: number; right: number; head: number }) => void;
  setEnvIntensity: (v: number) => void;
  dispose: () => void;
}

/** Vetas verticales para el chorro de grano (alfa): granos sueltos en los bordes, núcleo denso. */
function streamAlpha(): THREE.Texture {
  const w = 64;
  const h = 256;
  const data = new Uint8Array(w * h * 4);
  let seed = 11;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const cols = Array.from({ length: w }, () => rnd());
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const u = (x + 0.5) / w;
      // Perfil: denso al centro, deshilachado a los lados.
      const core = Math.pow(Math.max(0, 1 - Math.abs(u - 0.5) * 2), 0.7);
      const streak = 0.55 + 0.45 * Math.sin((y / h) * Math.PI * 2 * (3 + Math.floor(cols[x] * 5)) + cols[x] * 40);
      const speck = rnd() < 0.18 * (1 - core) ? 1 : 0;
      const a = Math.min(1, core * streak * 1.25 + speck * 0.8);
      const i = (y * w + x) * 4;
      data[i] = data[i + 1] = data[i + 2] = Math.round(a * 255);
      data[i + 3] = 255;
    }
  const t = new THREE.DataTexture(data, w, h);
  t.wrapS = THREE.ClampToEdgeWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}

/** Punto suave (polvo). */
function softDot(): THREE.Texture {
  const n = 64;
  const data = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const r = Math.hypot(x + 0.5 - n / 2, y + 0.5 - n / 2) / (n / 2);
      const a = Math.max(0, 1 - r);
      const i = (y * n + x) * 4;
      data[i] = data[i + 1] = data[i + 2] = 255;
      data[i + 3] = Math.round(a * a * 255);
    }
  const t = new THREE.DataTexture(data, n, n);
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
}

function std(p: THREE.MeshStandardMaterialParameters): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial(p);
}
/**
 * Sombra de contacto de cada rueda: mancha suave alargada en el sentido de la marcha, más oscura
 * justo bajo la huella. No la ve el path tracer (él calcula la suya).
 */
function contactBlobMaterial(): THREE.MeshBasicMaterial {
  const S = 64;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const g = c.getContext('2d');
  if (g) {
    // En escala de grises y opaco: alphaMap lee el canal verde (con transparencia el borde saldría duro).
    g.fillStyle = '#000';
    g.fillRect(0, 0, S, S);
    const grd = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
    grd.addColorStop(0, '#fff');
    grd.addColorStop(0.25, '#ccc');
    grd.addColorStop(0.6, '#383838');
    grd.addColorStop(1, '#000');
    g.fillStyle = grd;
    g.fillRect(0, 0, S, S);
  }
  const tex = new THREE.CanvasTexture(c);
  const m = new THREE.MeshBasicMaterial({ color: '#000000', alphaMap: tex, transparent: true, opacity: 0.42, depthWrite: false, toneMapped: false });
  m.userData.noPathTrace = true;
  return m;
}

function phys(p: THREE.MeshPhysicalMaterialParameters): THREE.MeshPhysicalMaterial {
  return new THREE.MeshPhysicalMaterial(p);
}

/** Inyecta la proyección del logo/texto en el color base: queda "pintado", con el mismo brillo y relieve. */
function addLivery(mat: THREE.MeshStandardMaterial, u: LiveryUniforms): void {
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, u);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 aLivery;\nvarying vec3 vLivPos;\nvarying vec3 vLivN;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvLivPos = aLivery;\nvLivN = normal;');
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vLivPos;
        varying vec3 vLivN;
        uniform float uLivOn;
        uniform sampler2D uLivMap;
        uniform vec4 uLivRect;
        uniform float uLivFrontOn;
        uniform sampler2D uLivFrontMap;
        uniform vec4 uLivFrontRect;
        vec4 livSample(sampler2D map, vec2 uv) {
          vec4 t = texture2D(map, uv);
          float inside = step(0.0, uv.x) * step(uv.x, 1.0) * step(0.0, uv.y) * step(uv.y, 1.0);
          vec3 c = t.a > 0.003 ? t.rgb / t.a : vec3(0.0);
          return vec4(pow(c, vec3(2.2)), t.a * inside);
        }`,
      )
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        {
          vec3 ln = normalize(vLivN);
          if (uLivOn > 0.5) {
            float s = sign(vLivPos.z);
            float facing = smoothstep(0.35, 0.6, ln.z * s);
            vec2 uv = vec2(0.5 + s * (vLivPos.x - uLivRect.x) / uLivRect.z, 0.5 + (vLivPos.y - uLivRect.y) / uLivRect.w);
            vec4 l = livSample(uLivMap, uv);
            diffuseColor.rgb = mix(diffuseColor.rgb, l.rgb, l.a * facing);
          }
          if (uLivFrontOn > 0.5) {
            float facing = smoothstep(0.35, 0.6, ln.x);
            vec2 uv = vec2(0.5 - (vLivPos.z - uLivFrontRect.x) / uLivFrontRect.z, 0.5 + (vLivPos.y - uLivFrontRect.y) / uLivFrontRect.w);
            vec4 l = livSample(uLivFrontMap, uv);
            diffuseColor.rgb = mix(diffuseColor.rgb, l.rgb, l.a * facing);
          }
        }`,
      );
  };
  mat.customProgramCacheKey = () => 'livery-v1';
}

/** Oclusión ambiental por vértice (`aOcc`: 0 libre, 1 tapado) sobre la luz indirecta. */
export function addVertexAO(mat: THREE.MeshStandardMaterial): void {
  // Sin el atributo (ruedas instanciadas, piezas animadas) se usa 0: sin efecto.
  (mat as unknown as { defaultAttributeValues: Record<string, number[]> }).defaultAttributeValues = { ...((mat as unknown as { defaultAttributeValues?: Record<string, number[]> }).defaultAttributeValues ?? {}), aOcc: [0] };
  patchMaterial(mat, 'vao1', (shader) => {
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nattribute float aOcc;\nvarying float vOcc;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvOcc = aOcc;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vOcc;').replace(
      '#include <aomap_fragment>',
      `#include <aomap_fragment>
      {
        float vao = 1.0 - clamp(vOcc, 0.0, 1.0) * 0.82;
        reflectedLight.indirectDiffuse *= vao;
        reflectedLight.indirectSpecular *= mix(1.0, vao, 0.65);
      }`,
    );
  });
}

/** Textura de 1×1 para que un material nazca "con mapa" y cambiarlo después no recompile el shader. */
function placeholder(rgba: [number, number, number, number], srgb = true): THREE.DataTexture {
  const t = new THREE.DataTexture(new Uint8Array(rgba), 1, 1);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
  return t;
}

export function createMaterials(): MaterialLibrary {
  const wear = wearRoughness();
  const panelN = panelNormal();
  const grainN = grainNormal();
  const tape = reflectiveTape();
  const wood = woodPlanks();
  const tarpN = tarpNormal();

  const livery: LiveryUniforms = {
    uLivOn: { value: 0 },
    uLivMap: { value: null },
    uLivRect: { value: new THREE.Vector4(0, 2, 4, 1) },
    uLivFrontOn: { value: 0 },
    uLivFrontMap: { value: null },
    uLivFrontRect: { value: new THREE.Vector4(0, 2, 2, 1) },
  };

  // Pintura de caja: barniz (clearcoat) con piel de naranja muy leve en su propio relieve.
  const bodyPaint = phys({
    color: '#bb1e10',
    roughness: 0.38,
    metalness: 0.0,
    // Barniz con reflejo nítido del entorno (HDRI): se lee "pintura de fábrica" sin refinado.
    clearcoat: 0.72,
    clearcoatRoughness: 0.07,
    clearcoatNormalMap: orangePeelNormal(),
    clearcoatNormalScale: new THREE.Vector2(0.045, 0.045),
    roughnessMap: wear,
    normalMap: panelN,
    normalScale: new THREE.Vector2(0.1, 0.1),
    side: THREE.DoubleSide,
  });
  addLivery(bodyPaint, livery);

  const bodyInner = std({ color: '#bb1e10', roughness: 0.62, metalness: 0, roughnessMap: wear, side: THREE.DoubleSide });

  const chassisPaint = phys({
    color: '#2f3234',
    roughness: 0.45,
    metalness: 0.0,
    clearcoat: 0.32,
    clearcoatRoughness: 0.3,
    clearcoatNormalMap: orangePeelNormal(),
    clearcoatNormalScale: new THREE.Vector2(0.04, 0.04),
    roughnessMap: wear,
  });

  // Lona de PVC: tejido con brillo rasante (sheen) y trama en el relieve.
  const lona = phys({ color: '#1b1c1e', roughness: 0.68, metalness: 0, sheen: 0.55, sheenRoughness: 0.5, sheenColor: new THREE.Color('#7a7f87'), normalMap: tarpN, normalScale: new THREE.Vector2(0.9, 0.9), side: THREE.DoubleSide });
  addLivery(lona, livery);

  const lens = (color: string, emissive: string) =>
    phys({ color, roughness: 0.18, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.05, emissive, emissiveIntensity: 0.0, transmission: 0, ior: 1.5 });

  const tire = (label: string) =>
    std({ color: '#ffffff', map: tireColor(), roughness: 0.88, metalness: 0, normalMap: tireNormal(label), normalScale: new THREE.Vector2(2.1, 2.1) });

  const mats: MaterialSet = {
    bodyPaint,
    bodyInner,
    chassisPaint,
    blackSteel: std({ color: '#17181a', roughness: 0.55, metalness: 0.25, roughnessMap: wear }),
    // Galvanizado: metal puro, rugosidad variable 0,35–0,6 (mapa) y flor de zinc (KTX2 en el color).
    galvanized: std({ color: '#aab0b5', map: placeholder([255, 255, 255, 255]), roughness: 0.6, metalness: 1, roughnessMap: galvanizedRoughness() }),
    alu: std({ color: '#d9dcde', roughness: 0.16, metalness: 1 }),
    // Aluminio cepillado (mazas, tapas): reflejo estirado en el sentido del cepillado.
    aluBrushed: phys({ color: '#c3c7ca', roughness: 0.4, metalness: 0.9, roughnessMap: wear, anisotropy: 0.55 }),
    // Cromado de tuercas y manijas: muy liso, con un leve estirado del torneado.
    chrome: phys({ color: '#f1f2f3', roughness: 0.08, metalness: 1, anisotropy: 0.3 }),
    castIron: std({ color: '#3a3836', roughness: 0.8, metalness: 0.5, normalMap: grainN, normalScale: new THREE.Vector2(0.6, 0.6) }),
    rubber: std({ color: '#161617', roughness: 0.92, metalness: 0, normalMap: grainN, normalScale: new THREE.Vector2(0.35, 0.35) }),
    plastic: std({ color: '#1c1d1f', roughness: 0.7, metalness: 0, normalMap: grainN, normalScale: new THREE.Vector2(0.5, 0.5) }),
    lona,
    wood: std({ color: '#ffffff', map: wood.map, normalMap: wood.normalMap, roughnessMap: wood.roughnessMap, roughness: 1, metalness: 0 }),
    diamond: std({ color: '#b9bec2', roughness: 0.42, metalness: 0.9, normalMap: diamondPlateNormal(), normalScale: new THREE.Vector2(1.1, 1.1), roughnessMap: wear }),
    // Fenólico: multilaminado marrón con veta y film semimate.
    phenolic: std({ color: '#7a5038', map: wood.map, roughness: 0.55, metalness: 0, normalMap: grainN, normalScale: new THREE.Vector2(0.5, 0.5) }),
    reflex: std({ color: '#ffffff', map: tape.map, normalMap: tape.normalMap, normalScale: new THREE.Vector2(0.4, 0.4), roughness: 0.35, metalness: 0.1, emissive: '#ffffff', emissiveMap: tape.map, emissiveIntensity: 0.12 }),
    lensRed: lens('#a20e12', '#ff1a1a'),
    lensAmber: lens('#c46a05', '#ff8a00'),
    lensWhite: lens('#e9eef2', '#ffffff'),
    lensTurnL: lens('#c46a05', '#ff8a00'),
    lensTurnR: lens('#c46a05', '#ff8a00'),
    lensWarn: lens('#c46a05', '#ff9a10'),
    skin: std({ color: '#b98262', roughness: 0.62, metalness: 0 }),
    redPaint: phys({ color: '#b8171b', roughness: 0.35, clearcoat: 0.6, clearcoatRoughness: 0.2 }),
    yellowPaint: std({ color: '#e6a400', roughness: 0.5, metalness: 0 }),
    whitePlastic: std({ color: '#e8e8e3', roughness: 0.55, metalness: 0 }),
    roof: std({ color: '#eeeeea', roughness: 0.6, metalness: 0, roughnessMap: wear }),
    grain: std({ color: '#c9a55a', roughness: 0.9, metalness: 0 }),
    // Chorro de grano: cinta semitransparente con vetas que corren hacia abajo (se lee a distancia).
    grainStream: std({ color: '#c9a55a', roughness: 0.92, metalness: 0, alphaMap: streamAlpha(), transparent: true, depthWrite: false, side: THREE.DoubleSide }),
    // Polvo leve donde el grano golpea la rejilla (solo calidad alta y media).
    grainDust: new THREE.PointsMaterial({ color: '#d9c7a0', size: 0.55, sizeAttenuation: true, map: softDot(), transparent: true, depthWrite: false, opacity: 0.32 }),
    plate: std({ color: '#ffffff', map: licensePlate(), roughness: 0.5, metalness: 0.1 }),
    speed: std({ color: '#ffffff', map: speedSign(), roughness: 0.5, metalness: 0.1, transparent: true, alphaTest: 0.5 }),
    tireDual: tire('295/80 R22.5'),
    tireSingle: tire('385/65 R22.5'),
    rimSteel: phys({ color: '#b9bcc0', roughness: 0.42, metalness: 0.55, clearcoat: 0.4, clearcoatRoughness: 0.3, roughnessMap: wear, side: THREE.DoubleSide }),
    // Aluminio pulido: metal, poco rugoso y con anisotropía (reflejo estirado del torneado).
    rimAlu: phys({ color: '#e3e5e7', roughness: 0.16, metalness: 1, anisotropy: 0.35, side: THREE.DoubleSide }),
    flapPrint: std({ color: '#ffffff', map: placeholder([0, 0, 0, 0]), roughness: 0.9, metalness: 0, transparent: true, alphaTest: 0.35 }),
    glass: phys({ color: '#aab7bf', roughness: 0.05, metalness: 0, transmission: 0, transparent: true, opacity: 0.35 }),
    // Inoxidable pulido de cisterna: metal claro, poco rugoso, con un leve estirado del pulido.
    stainless: phys({ color: '#d6dadd', roughness: 0.3, metalness: 1, roughnessMap: wear, anisotropy: 0.3, side: THREE.DoubleSide }),
    // Producto dentro del tanque (vista de corte): el color depende del producto.
    liquid: std({ color: '#c9a233', roughness: 0.14, metalness: 0, side: THREE.DoubleSide, transparent: true, opacity: 0.78 }),
    // Contenedor de muestra: chapa corrugada pintada (color propio, con logo de "Tu marca").
    container: phys({ color: '#1f4f8a', roughness: 0.52, metalness: 0.1, clearcoat: 0.15, clearcoatRoughness: 0.4, roughnessMap: wear, side: THREE.DoubleSide }),
    hazardPanel: std({ color: '#ffffff', map: hazardPanels(), roughness: 0.55, metalness: 0 }),
    hazardDiamond: std({ color: '#ffffff', map: hazardDiamonds(), roughness: 0.55, metalness: 0, side: THREE.DoubleSide }),
    contactBlob: contactBlobMaterial(),
  };
  addLivery(mats.container as THREE.MeshStandardMaterial, livery);

  // Oclusión ambiental horneada por vértice (atributo aOcc del worker de AO): apaga la luz del
  // entorno en rincones, bajo la caja y entre piezas. Sin el atributo vale 0 (no cambia nada).
  for (const m of Object.values(mats)) {
    if ((m as THREE.MeshStandardMaterial).isMeshStandardMaterial) addVertexAO(m as THREE.MeshStandardMaterial);
  }

  // Suciedad leve en la parte baja: chasis, guardabarros, llantas y bajos de la caja.
  addDirt(chassisPaint, { top: 1.05, bottom: 0.25, amount: 0.5 });
  addDirt(mats.rimSteel as THREE.MeshStandardMaterial, { top: 0.95, bottom: 0.05, amount: 0.38 });
  addDirt(mats.rimAlu as THREE.MeshStandardMaterial, { top: 0.9, bottom: 0.05, amount: 0.18 });
  addDirt(mats.blackSteel as THREE.MeshStandardMaterial, { top: 0.9, bottom: 0.2, amount: 0.35 });
  addDirt(mats.plastic as THREE.MeshStandardMaterial, { top: 0.9, bottom: 0.15, amount: 0.5 });
  addDirt(bodyPaint, { top: 1.35, bottom: 0.55, amount: 0.3 });
  // Desgaste leve en los cantos de la pintura (asoma el fondo, más mate).
  addEdgeWear(bodyPaint, { amount: 0.45 });
  addEdgeWear(chassisPaint, { amount: 0.6, color: [0.18, 0.17, 0.16] });
  addDirt(mats.container as THREE.MeshStandardMaterial, { top: 1.6, bottom: 1.2, amount: 0.25 });
  addEdgeWear(mats.container as THREE.MeshStandardMaterial, { amount: 0.5 });

  const targets = { chasis: new THREE.Color('#2f3234'), caja: new THREE.Color('#bb1e10'), lona: new THREE.Color('#1b1c1e'), contenedor: new THREE.Color('#1f4f8a') };
  let first = true;

  const setColorTargets: MaterialLibrary['setColorTargets'] = (c) => {
    targets.chasis.set(c.chasis);
    targets.caja.set(c.caja);
    targets.lona.set(c.lona);
    if (c.contenedor) targets.contenedor.set(c.contenedor);
    // El producto de la cisterna cambia de golpe (no hay transición de color de un líquido a otro).
    if (c.liquido) (mats.liquid as THREE.MeshStandardMaterial).color.set(c.liquido);
    if (first) {
      first = false;
      (mats.chassisPaint as THREE.MeshPhysicalMaterial).color.copy(targets.chasis);
      bodyPaint.color.copy(targets.caja);
      bodyInner.color.copy(targets.caja);
      lona.color.copy(targets.lona);
    }
  };

  const approach = (c: THREE.Color, t: THREE.Color, k: number): boolean => {
    const d = Math.abs(c.r - t.r) + Math.abs(c.g - t.g) + Math.abs(c.b - t.b);
    if (d < 0.002) {
      if (d > 0) c.copy(t);
      return false;
    }
    c.lerp(t, k);
    return true;
  };

  const tick: MaterialLibrary['tick'] = (dt) => {
    const k = 1 - Math.exp(-dt * 9);
    const a = approach((mats.chassisPaint as THREE.MeshPhysicalMaterial).color, targets.chasis, k);
    const b = approach(bodyPaint.color, targets.caja, k);
    bodyInner.color.copy(bodyPaint.color);
    const c = approach(lona.color, targets.lona, k);
    const d = approach((mats.container as THREE.MeshStandardMaterial).color, targets.contenedor, k);
    return a || b || c || d;
  };

  const em = (k: MatKey, v: number) => ((mats[k] as THREE.MeshPhysicalMaterial).emissiveIntensity = v);
  const setVehicleLights: MaterialLibrary['setVehicleLights'] = (l) => {
    // Posición: rojo atrás y demarcadoras ámbar encendidas; freno: el mismo rojo más fuerte.
    em('lensRed', 0.05 + l.position * 1.1 + l.brake * 2.6);
    em('lensAmber', 0.05 + l.position * 1.4);
    em('lensTurnL', 0.05 + l.left * 3.4);
    em('lensTurnR', 0.05 + l.right * 3.4);
    em('lensWhite', 0.02 + l.head * 1.6);
    (mats.reflex as THREE.MeshStandardMaterial).emissiveIntensity = 0.12;
  };

  const setLights: MaterialLibrary['setLights'] = (on) => {
    em('lensTurnL', 0.05 + on * 2.6);
    em('lensTurnR', 0.05 + on * 2.6);
    (mats.lensRed as THREE.MeshPhysicalMaterial).emissiveIntensity = 0.05 + on * 3.2;
    (mats.lensAmber as THREE.MeshPhysicalMaterial).emissiveIntensity = 0.05 + on * 2.6;
    (mats.lensWhite as THREE.MeshPhysicalMaterial).emissiveIntensity = 0.02 + on * 1.4;
    (mats.reflex as THREE.MeshStandardMaterial).emissiveIntensity = 0.12 + on * 0.5;
  };

  const setEnvIntensity: MaterialLibrary['setEnvIntensity'] = (v) => {
    for (const m of Object.values(mats)) (m as THREE.MeshStandardMaterial).envMapIntensity = v;
  };

  const dispose = () => {
    for (const m of Object.values(mats)) m.dispose();
  };

  setLights(0);
  return { mats, livery, setColorTargets, tick, setLights, setVehicleLights, setEnvIntensity, dispose };
}
