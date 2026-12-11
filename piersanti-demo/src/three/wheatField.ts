/**
 * Lote de trigo (o soja) que cosecha el draper en la escena Campo.
 *
 * La máquina queda quieta mirando a +Z y el mundo se desplaza con `distance`. Todo el movimiento, el corte y
 * el viento se resuelven en el vertex/fragment shader (sin tocar matrices en la CPU):
 *
 *  - tarjetas: matas de 2–3 planos cruzados (atlas de tallos con espigas y barbas generado por código)
 *    instanciadas en anillos que se repiten en z; el corte es por fragmento (lo que cruza la barra
 *    dentro del ancho queda como rastrojo, exactamente en z = cutZ) y cerca de la barra se inclinan hacia
 *    ella como las mete el molinete. 1 llamada de dibujo.
 *  - dosel: "caja" bajo las espigas (techo con el cultivo visto desde arriba + paredes de tallos en los bordes)
 *    que tapa el suelo entre matas y sigue hasta el horizonte subiendo a la altura del cultivo. 1 llamada.
 *  - suelo cosechado: paja y granza desparramadas, huellas de las ruedas y las hileras de pasadas
 *    anteriores (transparente, sobre el suelo de la escena). 1 llamada.
 *  - hilera de paja detrás de la cosechadora (z < −6). 1 llamada.
 */
import * as THREE from 'three';
import { ATLAS_VARIANTS, canopyTop, cardAtlas, strawTex, type CropType } from './wheat-textures';

export interface WheatParams {
  /** ancho de corte (m), centrado en x = 0 */
  cutWidth: number;
  /** z de la barra de corte */
  cutZ: number;
  /** m de lote ya cosechado a la izquierda */
  extraLeft: number;
  /** m de cultivo en pie a la derecha */
  extraRight: number;
  /** 0..1 según calidad */
  density: number;
  crop: CropType;
}

/** período de `distance` (múltiplo de los anillos, mosaicos y frecuencias de ruido): sin saltos al envolver */
const PERIOD = 4800;
const CARD_W = 0.4;
const Z_BACK = -24;
const Z_FAR = 330;
const WINDROW_Z0 = -6;
const WINDROW_Z1 = -70;

const CROP: Record<CropType, { h: number; stub: number; far: THREE.Color; track: number }> = {
  wheat: { h: 0.94, stub: 0.17, far: new THREE.Color('#b9a47a'), track: 1.55 },
  soy: { h: 0.78, stub: 0.1, far: new THREE.Color('#8f8068'), track: 1.55 },
};

/** Triángulos máximos según densidad: 120 mil con 1, 40 mil con 0,5 (curva potencia entre ambos). */
export const triBudget = (density: number) => Math.floor(120000 * Math.pow(Math.max(0.05, Math.min(1, density)), 1.585));

interface Zone {
  x0: number;
  x1: number;
  z0: number;
  len: number;
  sp: number;
  w: number;
}

/* ------------------------------ GLSL compartido ------------------------------ */

const GLSL_COMMON = /* glsl */ `
uniform float uDist;
uniform float uTime;
uniform float uCutZ;
uniform float uHalfW;
uniform float uLeftX;
uniform float uRightX;
uniform float uCropH;
uniform float uStubH;
uniform float uCardW;
uniform vec3 uFar;
uniform vec2 uTrack;
uniform float uStubX0;
float wfHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float wfNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(wfHash(i), wfHash(i + vec2(1.0, 0.0)), f.x), mix(wfHash(i + vec2(0.0, 1.0)), wfHash(i + vec2(1.0, 1.0)), f.x), f.y);
}
// cultivo en pie: adelante de la barra dentro del ancho, y a la derecha del ancho en todo z
float wfStanding(vec2 p) {
  float inX = step(-uHalfW, p.x) * step(p.x, uRightX);
  return inX * max(step(uCutZ, p.y), step(uHalfW, p.x));
}
// x relativa al centro de la pasada (actual: k = 0; lote cosechado a la izquierda: k = 1, 2, …)
vec2 wfPass(vec2 p) {
  float W = 2.0 * uHalfW;
  float k = max(0.0, floor((uHalfW - p.x) / W));
  return vec2(p.x + k * W, k);
}
// huellas de las ruedas (pasada actual: detrás del eje delantero; anteriores: en todo el largo)
float wfTrack(vec2 p) {
  vec2 q = wfPass(p);
  float on = q.y > 0.5 ? 1.0 : step(p.y, -1.3);
  float d = abs(abs(q.x) - uTrack.x);
  return on * (1.0 - smoothstep(uTrack.y * 0.55, uTrack.y, d)) * step(uLeftX, p.x) * step(p.x, uHalfW);
}
`;

/** Vegetación y paja casi no tienen brillo especular: a ángulo rasante el Fresnel del entorno las lavaba. */
const SPEC = (k: string, diff = '1.0', ind = '1.0') => /* glsl */ `#include <lights_fragment_end>
  reflectedLight.directSpecular *= ${k};
  reflectedLight.indirectSpecular *= ${k};
  reflectedLight.directDiffuse *= ${diff};
  reflectedLight.indirectDiffuse *= ${ind};`;

const HAZE = /* glsl */ `
  {
    float wfD = length(vViewPosition);
    outgoingLight = mix(outgoingLight, uFar, smoothstep(40.0, 240.0, wfD) * 0.55);
  }
  #include <opaque_fragment>`;

type U = Record<string, THREE.IUniform>;

function patchCommon(sh: THREE.WebGLProgramParametersWithUniforms, u: U, vertDecl: string, fragDecl: string, spec = '0.3', diff = '1.0', ind = '1.0') {
  Object.assign(sh.uniforms, u);
  sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\n${GLSL_COMMON}\n${vertDecl}`);
  sh.fragmentShader = sh.fragmentShader
    .replace('#include <common>', `#include <common>\n${GLSL_COMMON}\n${fragDecl}`)
    .replace('#include <opaque_fragment>', HAZE)
    .replace('#include <lights_fragment_end>', SPEC(spec, diff, ind));
}

/* ------------------------------ geometrías ------------------------------ */

/** Mata: `cards` planos verticales cruzados de 1×1 (x ∈ [−½, ½], y ∈ [0, 1]); aC = (u, v, índice de tarjeta). */
function tuftGeometry(cards: number): THREE.InstancedBufferGeometry {
  const pos: number[] = [];
  const nor: number[] = [];
  const ac: number[] = [];
  const idx: number[] = [];
  for (let c = 0; c < cards; c++) {
    const a = (c / cards) * Math.PI + 0.2;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const b = pos.length / 3;
    for (const [u, v] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
      const x = u - 0.5;
      // un poco abierta arriba (las plantas se abren en abanico)
      const open = v * 0.12 * Math.sign(x);
      pos.push((x + open) * ca, v, (x + open) * sa);
      nor.push(-sa, 0, ca);
      ac.push(u, v, c);
    }
    idx.push(b, b + 1, b + 2, b + 2, b + 1, b + 3);
  }
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('aC', new THREE.Float32BufferAttribute(ac, 3));
  g.setIndex(idx);
  return g;
}

function mulberry(a: number) {
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Constructor de mallas estáticas de quads (posición, normal, tipo y altura relativa). */
class QuadBuilder {
  pos: number[] = [];
  nor: number[] = [];
  kind: number[] = [];
  idx: number[] = [];
  /** 4 vértices en orden (a, b, c, d) = abajo-izq, abajo-der, arriba-izq, arriba-der */
  quad(v: number[][], n: number[], k: number) {
    const b = this.pos.length / 3;
    for (const p of v) {
      this.pos.push(p[0], p[1], p[2]);
      this.nor.push(n[0], n[1], n[2]);
      this.kind.push(k);
    }
    this.idx.push(b, b + 2, b + 1, b + 1, b + 2, b + 3);
  }
  build(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('aK', new THREE.Float32BufferAttribute(this.kind, 1));
    g.setIndex(this.idx);
    g.computeBoundingSphere();
    return g;
  }
}

/** Altura del techo del dosel (fracción de la altura del cultivo): bajo las espigas cerca, al ras lejos. */
const canopyY = (z: number) => {
  const t = Math.min(1, Math.max(0, (z - 34) / 26));
  return 0.5 + 0.4 * t * t * (3 - 2 * t);
};

/* ------------------------------ clase ------------------------------ */

export class WheatField {
  readonly group = new THREE.Group();
  private u: U = {
    uDist: { value: 0 },
    uTime: { value: 0 },
    uCutZ: { value: 2.6 },
    uHalfW: { value: 4.5 },
    uLeftX: { value: -12 },
    uRightX: { value: 14 },
    uCropH: { value: CROP.wheat.h },
    uStubH: { value: CROP.wheat.stub },
    uCardW: { value: CARD_W },
    uFar: { value: CROP.wheat.far.clone().convertSRGBToLinear() },
    uTrack: { value: new THREE.Vector2(CROP.wheat.track, 0.36) },
    uStubX0: { value: -10 },
    uTex: { value: null },
    uTexSize: { value: new THREE.Vector2(1, 1) },
    uTop: { value: null },
    uStraw: { value: null },
  };
  private cards: THREE.Mesh;
  private canopy: THREE.Mesh;
  private ground: THREE.Mesh;
  private windrow: THREE.Mesh;
  private texCache = new Map<string, { atlas: THREE.Texture; top: THREE.Texture; straw: THREE.Texture }>();
  private p: WheatParams | null = null;
  private keyTufts = '';
  private keyStatic = '';
  private lastD = NaN;
  private tris = 0;

  constructor(params?: Partial<WheatParams>) {
    this.group.name = 'wheat-field';
    const u = this.u;
    const cardMat = new THREE.MeshStandardMaterial({ roughness: 0.82, metalness: 0, side: THREE.DoubleSide });
    cardMat.name = 'wheat-cards';
    cardMat.customProgramCacheKey = () => 'wheat-cards-2';
    cardMat.onBeforeCompile = (sh) => {
      patchCommon(
        sh,
        u,
        `attribute vec4 aT; attribute vec4 aV; attribute float aW; attribute vec3 aC;
         varying vec3 vObj; varying vec2 vCardUv; varying float vTint; varying float vGust;`,
        `uniform sampler2D uTex; uniform vec2 uTexSize;
         varying vec3 vObj; varying vec2 vCardUv; varying float vTint; varying float vGust;`,
      );
      sh.vertexShader = sh.vertexShader
        .replace(
          '#include <beginnormal_vertex>',
          `float wfCs = cos(aV.x);
           float wfSn = sin(aV.x);
           vec3 wfN = vec3(normal.x * wfCs - normal.z * wfSn, 0.0, normal.x * wfSn + normal.z * wfCs);
           // normal casi vertical: luz pareja en todas las tarjetas (como un follaje)
           vec3 objectNormal = normalize(vec3(wfN.x * 0.45, 1.0, wfN.z * 0.45));`,
        )
        .replace(
          '#include <begin_vertex>',
          `float wfZ = aT.z + mod(aT.y - uDist, aT.w);
           float wfFade = smoothstep(aT.z, aT.z + 2.5, wfZ) * (1.0 - smoothstep(aT.z + aT.w - (aT.z > 10.0 ? 12.0 : 4.0), aT.z + aT.w, wfZ));
           float wfHgt = uCropH * aV.y;
           float wfY = position.y;
           vec3 wfP = vec3(position.x * wfCs - position.z * wfSn, 0.0, position.x * wfSn + position.z * wfCs) * (uCardW * aW);
           // en los extremos del anillo la mata se hunde en el suelo (no se aplasta: no quedan espigas a ras)
           wfP.y = wfY * wfHgt - (1.0 - wfFade) * wfHgt * 1.02;
           float wfT2 = wfY * wfY;
           float wfFz = wfZ + uDist;
           // viento: oscilación por mata + ráfagas que recorren el lote
           float wfPh = uTime * 1.7 + aT.x * 0.31 + wfFz * 0.25 + aV.w * 6.2831;
           float wfGust = 0.5 + 0.5 * sin(uTime * 0.41 + wfFz * 0.05 + aT.x * 0.03);
           vec2 wfSway = vec2(sin(wfPh), cos(wfPh * 0.77 + 1.3)) * (0.016 + 0.03 * wfGust) + vec2(0.012, 0.035) * wfGust;
           // cerca de la barra (dentro del ancho) el molinete las inclina hacia atrás
           float wfIn = step(-uHalfW, aT.x) * step(aT.x, uHalfW) * step(uCutZ - 0.8, wfZ);
           float wfK = wfIn * (1.0 - smoothstep(uCutZ, uCutZ + 1.7, wfZ));
           wfP.z -= wfK * 0.55 * wfT2 * wfHgt;
           wfP.y -= wfK * 0.2 * wfT2 * wfHgt;
           wfP.xz += wfSway * wfT2 * wfHgt * (1.0 - wfK);
           vec3 transformed = vec3(aT.x, 0.0, wfZ) + wfP;
           vObj = transformed;
           float wfVar = floor(fract(aV.w * 7.13 + aC.z * 0.379) * ${ATLAS_VARIANTS.toFixed(1)});
           float wfU = fract(aV.w * 3.7 + aC.z * 0.61) > 0.5 ? aC.x : 1.0 - aC.x;
           vCardUv = vec2((wfVar + 0.01 + wfU * 0.98) / ${ATLAS_VARIANTS.toFixed(1)}, aC.y);
           vTint = aV.z;
           vGust = wfGust;`,
        );
      sh.fragmentShader = sh.fragmentShader
        .replace(
          '#include <map_fragment>',
          `vec4 wfTx = texture2D(uTex, vCardUv);
           vec2 wfD = vCardUv * uTexSize;
           float wfMip = max(0.0, 0.5 * log2(max(dot(dFdx(wfD), dFdx(wfD)), dot(dFdy(wfD), dFdy(wfD)))));
           // los mipmaps promedian el alfa: se compensa para que las barbas y tallos finos no desaparezcan
           float wfA = wfTx.a * (1.0 + wfMip * 0.32);
           vec2 wfXZ = vObj.xz;
           float wfSt = wfStanding(wfXZ);
           float wfTr = wfTrack(wfXZ);
           vec2 wfF = vec2(wfXZ.x, wfXZ.y + uDist);
           float wfStub = uStubH * (0.82 + 0.36 * wfNoise(wfF * 3.0)) * (1.0 - 0.65 * wfTr);
           wfStub *= smoothstep(uStubX0, uStubX0 + 2.5, wfXZ.x + (wfNoise(wfF * 0.5) - 0.5) * 1.6);
           if ((wfSt < 0.5 && vObj.y > wfStub) || vObj.y < 0.0) discard;
           if (vObj.x < uLeftX || vObj.x > uRightX) discard;
           if (wfA < 0.5) discard;
           float wfPatch = wfNoise(wfF * 0.1) * 0.6 + wfNoise(wfF * 0.3 + 7.0) * 0.4;
           vec3 wfCol = wfTx.rgb * mix(vec3(0.84, 0.8, 0.74), vec3(1.07, 1.03, 0.95), vTint);
           wfCol *= mix(vec3(0.92, 0.94, 0.9), vec3(1.06, 1.0, 0.9), wfPatch);
           float wfAo = wfSt > 0.5 ? mix(0.28, 1.0, smoothstep(0.04, 0.78 * uCropH, vObj.y)) : mix(0.55, 1.0, smoothstep(0.0, uStubH, vObj.y));
           if (wfSt < 0.5) wfCol *= vec3(0.95, 0.93, 0.9);
           // las ráfagas inclinan las espigas y muestran su lado claro: ondas de brillo que recorren el lote
           wfCol *= 1.0 + wfSt * (vGust - 0.5) * 0.16 * smoothstep(0.5 * uCropH, uCropH, vObj.y);
           diffuseColor.rgb *= wfCol * wfAo;`,
        )
        .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize(vNormal);\nnonPerturbedNormal = normal;');
    };
    this.cards = new THREE.Mesh(new THREE.InstancedBufferGeometry(), cardMat);
    this.cards.name = 'wheat-cards';
    this.cards.frustumCulled = false;
    this.cards.receiveShadow = true;
    this.cards.onBeforeRender = () => {
      u.uTime.value = performance.now() / 1000;
    };

    const canopyMat = new THREE.MeshStandardMaterial({ roughness: 0.85, metalness: 0, side: THREE.DoubleSide });
    canopyMat.name = 'wheat-canopy';
    canopyMat.customProgramCacheKey = () => 'wheat-canopy-2';
    canopyMat.onBeforeCompile = (sh) => {
      patchCommon(
        sh,
        u,
        `attribute float aK; varying vec3 vObj; varying float vK;`,
        `uniform sampler2D uTop; varying vec3 vObj; varying float vK;`,
        '(vK < 0.5 ? 0.3 : 0.0)',
        // las paredes son el interior del cultivo: casi sin sol directo
        '(vK < 0.5 ? 1.0 : 0.3)',
        '(vK < 0.5 ? 1.0 : 0.6)',
      );
      sh.vertexShader = sh.vertexShader
        .replace(
          '#include <beginnormal_vertex>',
          `vec3 objectNormal = aK < 0.5 ? vec3(0.0, 1.0, 0.0) : normal;`,
        )
        .replace(
          '#include <begin_vertex>',
          `vec3 transformed = vec3(position.x, position.y * uCropH, position.z);
           vObj = transformed; vK = aK;`,
        );
      sh.fragmentShader = sh.fragmentShader
        .replace(
          '#include <map_fragment>',
          `vec2 wfF = vec2(vObj.x, vObj.z + uDist);
           vec3 wfCol;
           if (vK < 0.5) {
             vec3 t1 = texture2D(uTop, wfF).rgb;
             vec3 t2 = texture2D(uTop, mat2(0.8, -0.6, 0.6, 0.8) * wfF * 0.75 + 0.37).rgb;
             wfCol = mix(t1, t2, 0.45);
             float wfFar = smoothstep(30.0, 60.0, vObj.z);
             wfCol *= mix(0.62, 0.92, wfFar);
           } else {
             // cierre de los bordes: el interior del cultivo en sombra (los tallos iluminados los ponen las
             // matas del borde). Sin textura: a ángulo rasante un mip promediado se veía como un panel liso.
             float wfU = (vK < 1.5 ? wfF.y : vObj.x);
             float wfV = vObj.y / uCropH;
             float wfStripe = 0.75 + 0.5 * wfNoise(vec2(wfU * 9.0, wfV * 2.0)) * wfNoise(vec2(wfU * 2.3, 0.5));
             wfCol = mix(vec3(0.06, 0.045, 0.025), vec3(0.24, 0.18, 0.09), smoothstep(0.0, 0.6, wfV)) * wfStripe;
           }
           float wfPatch = wfNoise(wfF * 0.1) * 0.6 + wfNoise(wfF * 0.3 + 7.0) * 0.4;
           wfCol *= mix(vec3(0.92, 0.94, 0.9), vec3(1.06, 1.0, 0.9), wfPatch);
           diffuseColor.rgb *= wfCol;`,
        )
        .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize(vNormal);\nnonPerturbedNormal = normal;');
    };
    this.canopy = new THREE.Mesh(new THREE.BufferGeometry(), canopyMat);
    this.canopy.name = 'wheat-canopy';
    this.canopy.receiveShadow = true;
    this.canopy.frustumCulled = false;

    const groundMat = new THREE.MeshStandardMaterial({ roughness: 0.92, metalness: 0, transparent: true, depthWrite: false });
    groundMat.name = 'wheat-stubble-ground';
    groundMat.customProgramCacheKey = () => 'wheat-ground-2';
    groundMat.onBeforeCompile = (sh) => {
      patchCommon(sh, u, `varying vec3 vObj;`, `uniform sampler2D uStraw; varying vec3 vObj;
        vec4 wfOver(vec4 a, vec4 b) {
          float o = a.a + b.a * (1.0 - a.a);
          return vec4((a.rgb * a.a + b.rgb * b.a * (1.0 - a.a)) / max(o, 1e-4), o);
        }`);
      sh.vertexShader = sh.vertexShader.replace('#include <begin_vertex>', `vec3 transformed = vec3(position); vObj = transformed;`);
      sh.fragmentShader = sh.fragmentShader.replace(
        '#include <map_fragment>',
        `vec2 wfP = vObj.xz;
         if (wfStanding(wfP) > 0.5 || wfP.x < uLeftX) discard;
         vec2 wfF = vec2(wfP.x, wfP.y + uDist);
         vec2 wfQ = wfPass(wfP);
         float wfCur = 1.0 - step(0.5, wfQ.y);
         // hilera: la de esta pasada sale detrás de la cosechadora; las viejas quedaron aplastadas y más claras
         float wfWr = (1.0 - smoothstep(0.5, 0.95, abs(wfQ.x) + (wfNoise(wfF * 1.5) - 0.5) * 0.3));
         wfWr *= wfCur > 0.5 ? 1.0 - smoothstep(${(WINDROW_Z0 - 2).toFixed(1)}, ${WINDROW_Z0.toFixed(1)}, wfP.y) : 0.75;
         float wfCover = 0.35 + 0.3 * wfNoise(wfF * 0.3) + 0.6 * wfWr;
         float wfTr = wfTrack(wfP);
         vec4 s1 = texture2D(uStraw, wfF * 0.5);
         vec4 s2 = texture2D(uStraw, mat2(0.8, -0.6, 0.6, 0.8) * wfF * 0.375 + 0.5);
         vec4 s3 = texture2D(uStraw, mat2(0.6, 0.8, -0.8, 0.6) * wfF * 0.625 + 0.21);
         vec4 wfS = vec4(s1.rgb, s1.a * 0.9);
         wfS = wfOver(vec4(s2.rgb, s2.a * smoothstep(0.35, 0.75, wfCover)), wfS);
         wfS = wfOver(vec4(s3.rgb * 1.06, s3.a * smoothstep(0.7, 1.0, wfCover)), wfS);
         wfS.a *= 1.0 - 0.55 * wfTr;
         // huella: tierra compactada con el dibujo de la cubierta
         float wfTread = step(0.45, fract(wfF.y * 2.6 + abs(abs(wfQ.x) - uTrack.x) * 2.2));
         vec4 wfT = vec4(vec3(0.24, 0.19, 0.14), wfTr * (0.5 + 0.2 * wfTread));
         vec4 wfO = wfOver(wfS, wfT);
         // bordes: se funde con el suelo de la escena a lo lejos y en el límite del lote
         wfO.a *= smoothstep(uLeftX, uLeftX + 1.5, wfP.x) * (1.0 - smoothstep(70.0, 150.0, length(vViewPosition)));
         if (wfO.a < 0.01) discard;
         diffuseColor = vec4(wfO.rgb, wfO.a);`,
      );
    };
    this.ground = new THREE.Mesh(new THREE.BufferGeometry(), groundMat);
    this.ground.name = 'wheat-stubble-ground';
    this.ground.receiveShadow = true;
    this.ground.frustumCulled = false;
    this.ground.renderOrder = 1;

    const wrMat = new THREE.MeshStandardMaterial({ roughness: 0.9, metalness: 0 });
    wrMat.name = 'wheat-windrow';
    wrMat.customProgramCacheKey = () => 'wheat-windrow-2';
    wrMat.onBeforeCompile = (sh) => {
      patchCommon(
        sh,
        u,
        `varying vec3 vObj; varying float vEdge;
         float wrH(vec2 p) {
           vec2 f = vec2(p.x, p.y + uDist);
           float w = 0.9 + (wfNoise(f * vec2(0.5, 0.25)) - 0.5) * 0.35;
           float t = clamp(1.0 - abs(p.x) / w, 0.0, 1.0);
           float ramp = 1.0 - smoothstep(${(WINDROW_Z0 - 3).toFixed(1)}, ${WINDROW_Z0.toFixed(1)}, p.y);
           return 0.2 * pow(t, 0.7) * ramp * (0.7 + 0.6 * wfNoise(f * vec2(1.5, 0.75)));
         }`,
        `uniform sampler2D uStraw; varying vec3 vObj; varying float vEdge;
         vec4 wfOver(vec4 a, vec4 b) {
           float o = a.a + b.a * (1.0 - a.a);
           return vec4((a.rgb * a.a + b.rgb * b.a * (1.0 - a.a)) / max(o, 1e-4), o);
         }`,
      );
      sh.vertexShader = sh.vertexShader
        .replace(
          '#include <beginnormal_vertex>',
          `float wrE = 0.05;
           float wrHx = wrH(position.xz + vec2(wrE, 0.0)) - wrH(position.xz - vec2(wrE, 0.0));
           float wrHz = wrH(position.xz + vec2(0.0, wrE)) - wrH(position.xz - vec2(0.0, wrE));
           vec3 objectNormal = normalize(vec3(-wrHx / (2.0 * wrE), 1.0, -wrHz / (2.0 * wrE)));`,
        )
        .replace(
          '#include <begin_vertex>',
          `float wrY = wrH(position.xz);
           vec3 transformed = vec3(position.x, wrY + 0.005, position.z);
           vObj = transformed;
           vEdge = wrY;`,
        );
      sh.fragmentShader = sh.fragmentShader.replace(
        '#include <map_fragment>',
        `vec2 wfF = vec2(vObj.x, vObj.z + uDist);
         vec4 s1 = texture2D(uStraw, wfF * 0.5);
         vec4 s2 = texture2D(uStraw, mat2(0.8, -0.6, 0.6, 0.8) * wfF * 0.375 + 0.5);
         vec4 s3 = texture2D(uStraw, mat2(0.6, 0.8, -0.8, 0.6) * wfF * 0.625 + 0.21);
         vec4 s4 = texture2D(uStraw, wfF * 1.1 + 0.63);
         // capas de paja sobre huecos en sombra (la hilera es un colchón suelto, no una superficie lisa)
         vec4 wfS = wfOver(s4, wfOver(s3, wfOver(s2, wfOver(s1, vec4(vec3(0.16, 0.12, 0.07), 1.0)))));
         if (vEdge < 0.012 && max(max(s1.a, s2.a), s3.a) < 0.5) discard;
         float wfLump = 0.82 + 0.3 * wfNoise(wfF * vec2(3.0, 1.5));
         diffuseColor.rgb *= wfS.rgb * wfLump * 0.88;`,
      );
    };
    this.windrow = new THREE.Mesh(new THREE.BufferGeometry(), wrMat);
    this.windrow.name = 'wheat-windrow';
    this.windrow.receiveShadow = true;
    this.windrow.frustumCulled = false;

    this.group.add(this.ground, this.windrow, this.canopy, this.cards);
    this.setParams({ cutWidth: 9.07, cutZ: 2.6, extraLeft: 8, extraRight: 10, density: 1, crop: 'wheat', ...params });
  }

  setParams(p: WheatParams) {
    const d = Math.max(0.05, Math.min(1, p.density));
    const cutWidth = Math.max(1, p.cutWidth);
    const extraLeft = Math.max(0, p.extraLeft);
    const extraRight = Math.max(0, p.extraRight);
    this.p = { ...p, density: d, cutWidth, extraLeft, extraRight };
    const H = cutWidth / 2;
    const u = this.u;
    const c = CROP[p.crop];
    u.uCutZ.value = p.cutZ;
    u.uHalfW.value = H;
    u.uLeftX.value = -H - extraLeft;
    u.uRightX.value = H + extraRight;
    u.uStubX0.value = -H - Math.min(extraLeft, 5);
    u.uCropH.value = c.h;
    u.uStubH.value = c.stub;
    (u.uFar.value as THREE.Color).copy(c.far).convertSRGBToLinear();
    (u.uTrack.value as THREE.Vector2).set(Math.min(c.track, H * 0.8), 0.36);
    // texturas (cacheadas por cultivo y resolución)
    const scale = d >= 0.75 ? 1 : 0.5;
    const tk = `${p.crop}|${scale}`;
    let tx = this.texCache.get(tk);
    if (!tx) {
      tx = { atlas: cardAtlas(p.crop, scale), top: canopyTop(p.crop, scale === 1 ? 512 : 256), straw: strawTex(p.crop, scale === 1 ? 1024 : 512) };
      for (const t of [tx.top, tx.straw]) t.wrapS = t.wrapT = THREE.RepeatWrapping;
      this.texCache.set(tk, tx);
    }
    u.uTex.value = tx.atlas;
    const img = tx.atlas.image as { width: number; height: number };
    (u.uTexSize.value as THREE.Vector2).set(img.width, img.height);
    u.uTop.value = tx.top;
    u.uStraw.value = tx.straw;

    const kT = `${cutWidth}|${extraLeft}|${extraRight}|${d}`;
    const kS = `${cutWidth}|${extraLeft}|${extraRight}|${p.cutZ}`;
    if (kS !== this.keyStatic) {
      this.keyStatic = kS;
      this.buildStatic(H, extraLeft, extraRight, p.cutZ);
    }
    if (kT !== this.keyTufts) {
      this.keyTufts = kT;
      this.buildTufts(H, extraLeft, extraRight, d);
    }
    this.lastD = NaN;
  }

  /** Mueve el lote a `distance` (m recorridos). true si cambió algo. Sin asignaciones. */
  update(distance: number): boolean {
    if (distance === this.lastD) return false;
    this.lastD = distance;
    this.u.uDist.value = ((distance % PERIOD) + PERIOD) % PERIOD;
    return true;
  }

  /** Triángulos y llamadas de dibujo actuales (presupuesto). */
  stats(): { triangles: number; drawCalls: number; tufts: number } {
    const g = this.cards.geometry as THREE.InstancedBufferGeometry;
    return { triangles: this.tris, drawCalls: this.group.children.filter((o) => (o as THREE.Mesh).isMesh && o.visible).length, tufts: g.instanceCount };
  }

  get params(): Readonly<WheatParams> | null {
    return this.p;
  }

  dispose() {
    for (const m of [this.cards, this.canopy, this.ground, this.windrow]) {
      m.geometry.dispose();
      (m.material as THREE.Material).dispose();
    }
    for (const t of this.texCache.values()) {
      t.atlas.dispose();
      t.top.dispose();
      t.straw.dispose();
    }
    this.texCache.clear();
    this.group.clear();
    this.keyStatic = this.keyTufts = '';
  }

  /* ------------------------------ construcción ------------------------------ */

  private staticTris = 0;

  private buildTufts(H: number, L: number, R: number, density: number) {
    const cardsPer = density >= 0.75 ? 3 : 2;
    const s = 1 / Math.sqrt(density);
    const Lc = Math.min(L, 5);
    const zones: Zone[] = [
      // cerca: ancho de corte + algo del lote cosechado (rastrojo) y adelante hasta 24 m
      { x0: -H - Lc, x1: H, z0: -12, len: 36, sp: 0.3 * s, w: 1 },
      // rastrojo más atrás (sólo se ve la base cortada): más ralo
      { x0: -H - Lc, x1: H, z0: -32, len: 22, sp: 0.4 * s, w: 1.1 },
      // franja en pie a la derecha (también detrás del cabezal)
      { x0: H, x1: H + R, z0: Z_BACK, len: 48, sp: 0.3 * s, w: 1 },
      // medio: matas más grandes y ralas hasta ~50 m (después sigue el dosel)
      { x0: -H, x1: H + R, z0: 20, len: 40, sp: 0.55 * s, w: 1.5 },
    ].filter((z) => z.x1 - z.x0 > 0.05);
    const budget = Math.floor((triBudget(density) - this.staticTris) / (2 * cardsPer));
    let want = 0;
    for (const z of zones) want += ((z.x1 - z.x0) * z.len) / (z.sp * z.sp);
    const k = want > budget ? Math.sqrt(want / budget) * 1.01 : 1;
    const rnd = mulberry(1234);
    const aT: number[] = [];
    const aV: number[] = [];
    const aW: number[] = [];
    for (const z of zones) {
      const sp = z.sp * k;
      const nx = Math.max(1, Math.round((z.x1 - z.x0) / sp));
      const nz = Math.max(1, Math.floor(z.len / sp));
      const sx = (z.x1 - z.x0) / nx;
      const sz = z.len / nz;
      for (let i = 0; i < nx; i++)
        for (let j = 0; j < nz; j++) {
          if (aW.length >= budget) break;
          const x = z.x0 + (i + 0.5 + (rnd() - 0.5) * 0.85) * sx;
          const zz = (j + 0.5 + (rnd() - 0.5) * 0.85) * sz;
          aT.push(x, zz, z.z0, z.len);
          aV.push(rnd() * Math.PI * 2, 0.88 + rnd() * 0.18, rnd(), rnd());
          aW.push(z.w * (0.9 + rnd() * 0.2));
        }
    }
    const old = this.cards.geometry;
    const g = tuftGeometry(cardsPer);
    g.setAttribute('aT', new THREE.InstancedBufferAttribute(new Float32Array(aT), 4));
    g.setAttribute('aV', new THREE.InstancedBufferAttribute(new Float32Array(aV), 4));
    g.setAttribute('aW', new THREE.InstancedBufferAttribute(new Float32Array(aW), 1));
    g.instanceCount = aW.length;
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e4);
    this.cards.geometry = g;
    old.dispose();
    this.tris = this.staticTris + aW.length * cardsPer * 2;
  }

  private buildStatic(H: number, L: number, R: number, cutZ: number) {
    // dosel: techo + paredes de tallos en los bordes del cultivo en pie (y en fracción de la altura del cultivo)
    const qb = new QuadBuilder();
    const e = 0.35;
    const cut = cutZ + 0.35;
    const R2 = H + R;
    const right = R > 0.5;
    const xr = right ? R2 - e : H - e;
    const zs = [cut, 26, 30, 34, 38, 42, 46, 50, 54, 58, 62, 80, 140, 220, Z_FAR].filter((z) => z >= cut);
    const strip = (x0: number, x1: number, zList: number[]) => {
      for (let i = 0; i < zList.length - 1; i++) {
        const a = zList[i];
        const b = zList[i + 1];
        qb.quad([[x0, canopyY(a), a], [x1, canopyY(a), a], [x0, canopyY(b), b], [x1, canopyY(b), b]], [0, 1, 0], 0);
      }
    };
    strip(-H + e, xr, zs);
    if (right) strip(H + e, xr, [Z_BACK, cut]);
    const wallZ = (x: number, z0: number, z1: number, nx: number) => {
      const zl = [z0, ...zs.filter((z) => z > z0 && z < z1), z1];
      for (let i = 0; i < zl.length - 1; i++) {
        const a = zl[i];
        const b = zl[i + 1];
        const ha = canopyY(a) + 0.02;
        const hb = canopyY(b) + 0.02;
        qb.quad([[x, 0, a], [x, 0, b], [x, ha, a], [x, hb, b]], [nx, 0, 0], 1);
      }
    };
    const wallX = (z: number, x0: number, x1: number, nz: number) => {
      qb.quad([[x0, 0, z], [x1, 0, z], [x0, canopyY(z) + 0.02, z], [x1, canopyY(z) + 0.02, z]], [0, 0, nz], 2);
    };
    wallZ(-H + e, cut, Z_FAR, -1);
    if (right) {
      wallZ(H + e, Z_BACK, cut, -1);
      wallZ(xr, Z_BACK, Z_FAR, 1);
      wallX(Z_BACK, H + e, xr, -1);
      wallX(cut, -H + e, H + e, -1);
    } else {
      wallZ(xr, cut, Z_FAR, 1);
      wallX(cut, -H + e, xr, -1);
    }
    const oldC = this.canopy.geometry;
    this.canopy.geometry = qb.build();
    oldC.dispose();

    // suelo cosechado: lote a la izquierda (todo z) + ancho de corte detrás de la barra
    const gb = new QuadBuilder();
    const y = 0.012;
    const zb = -90;
    if (L > 0.05) gb.quad([[-H - L, y, zb], [-H, y, zb], [-H - L, y, Z_FAR], [-H, y, Z_FAR]], [0, 1, 0], 0);
    gb.quad([[-H, y, zb], [H, y, zb], [-H, y, cutZ], [H, y, cutZ]], [0, 1, 0], 0);
    const oldG = this.ground.geometry;
    this.ground.geometry = gb.build();
    oldG.dispose();

    // hilera: perfil transversal (la altura la da el shader) a lo largo de z
    const wb = new QuadBuilder();
    const xs = 14;
    const zl: number[] = [];
    for (let z = WINDROW_Z0; z > WINDROW_Z1; z -= z > -30 ? 0.4 : 1.2) zl.push(z);
    zl.push(WINDROW_Z1);
    zl.reverse(); // z creciente: caras hacia arriba
    for (let j = 0; j < zl.length - 1; j++)
      for (let i = 0; i < xs; i++) {
        const x0 = -1.1 + (2.2 * i) / xs;
        const x1 = -1.1 + (2.2 * (i + 1)) / xs;
        wb.quad([[x0, 0, zl[j]], [x1, 0, zl[j]], [x0, 0, zl[j + 1]], [x1, 0, zl[j + 1]]], [0, 1, 0], 0);
      }
    const oldW = this.windrow.geometry;
    this.windrow.geometry = wb.build();
    this.windrow.geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, -38), 40);
    oldW.dispose();

    const triOf = (g: THREE.BufferGeometry) => (g.index ? g.index.count / 3 : 0);
    this.staticTris = triOf(this.canopy.geometry) + triOf(this.ground.geometry) + triOf(this.windrow.geometry);
    // los triángulos de las matas se recalculan al reconstruirlas (si sólo cambió lo estático, se corrige aquí)
    const cg = this.cards.geometry as THREE.InstancedBufferGeometry;
    const per = cg.index ? cg.index.count / 3 : 0;
    this.tris = this.staticTris + (cg.instanceCount || 0) * per;
  }
}
