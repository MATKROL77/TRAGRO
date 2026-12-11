import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { useStore } from '../state/store';
import { runtime } from './runtime';
import { KeyLight } from './StudioScene';
import { SKY_HORIZON, SKY_ROT_Y, SKY_SUN_DIR, SharedEnvironment, sunPosition, useExposure } from '../render-kit/lighting';
import { createGroundMaterial, loadTex } from './ground';
import { Tractor, TRACTOR } from './Tractor';
import { computeLayout, DIM } from '../machines/seeder/layout';
import { useWarmup, useWarmupObject } from '../render-kit/warmup';
import { roadSign, roadVerge } from './fieldDetail';

const ROAD_W = 7.3;
const SHOULDER = 1.6;
/** velocidad y distancia en ruta (compartidas con el tractor) */
const roadSpeed = { v: 0, d: 0 };

/** Geometrías compartidas de la ruta (se crean una vez). */
let roadGeo: { ground: THREE.PlaneGeometry; road: THREE.PlaneGeometry; shoulder: THREE.PlaneGeometry; edge: THREE.PlaneGeometry; post: THREE.CylinderGeometry; sign: THREE.BoxGeometry; dashes: THREE.InstancedMesh } | null = null;
function getRoadGeo(paint: THREE.Material) {
  if (roadGeo) return roadGeo;
  const dashGeo = new THREE.PlaneGeometry(0.12, 4.5).rotateX(-Math.PI / 2);
  const zs: number[] = [];
  for (let z = -300; z < 300; z += 12) zs.push(z);
  // líneas discontinuas: un solo InstancedMesh (antes, 50 mallas y 50 geometrías por visita)
  const dashes = new THREE.InstancedMesh(dashGeo, paint, zs.length);
  const m = new THREE.Matrix4();
  zs.forEach((z, i) => dashes.setMatrixAt(i, m.makeTranslation(0, 0.004, z)));
  dashes.frustumCulled = false;
  roadGeo = {
    ground: new THREE.PlaneGeometry(900, 900),
    road: new THREE.PlaneGeometry(ROAD_W, 600),
    shoulder: new THREE.PlaneGeometry(SHOULDER, 600),
    edge: new THREE.PlaneGeometry(0.12, 600),
    post: new THREE.CylinderGeometry(0.04, 0.04, 2.4, 8),
    sign: new THREE.BoxGeometry(0.7, 0.7, 0.03),
    dashes,
  };
  return roadGeo;
}

let roadMats: ReturnType<typeof buildRoadMaterials> | null = null;
/** Materiales de la ruta: se crean una vez (precarga) y se reutilizan en cada visita. */
function useRoadMaterials() {
  return useMemo(() => (roadMats ??= buildRoadMaterials()), []);
}

function buildRoadMaterials() {
  {
    const ac = loadTex('textures/asphalt_color.webp', true);
    const an = loadTex('textures/asphalt_normal.webp');
    const ar = loadTex('textures/asphalt_rough.webp');
    for (const t of [ac, an, ar]) t.repeat.set(ROAD_W / 3, 200);
    // envMapIntensity bajo: el asfalto no es espejo (a contraluz reflejaba el cielo y se veía lavado)
    const asphalt = new THREE.MeshStandardMaterial({ map: ac, normalMap: an, roughnessMap: ar, roughness: 1, color: '#9a9a9a', envMapIntensity: 0.45 });
    asphalt.name = 'asphalt';
    // huellas de rodado: más oscuras y pulidas (menos rugosas) en las dos sendas de cada carril
    asphalt.onBeforeCompile = (sh) => {
      sh.fragmentShader = sh.fragmentShader
        .replace(
          '#include <roughnessmap_fragment>',
          `#include <roughnessmap_fragment>
          {
            float u = vMapUv.x / ${(ROAD_W / 3).toFixed(4)};
            float tr = 0.0;
            tr += 1.0 - smoothstep(0.02, 0.07, abs(u - 0.16));
            tr += 1.0 - smoothstep(0.02, 0.07, abs(u - 0.36));
            tr += 1.0 - smoothstep(0.02, 0.07, abs(u - 0.64));
            tr += 1.0 - smoothstep(0.02, 0.07, abs(u - 0.84));
            tr = clamp(tr, 0.0, 1.0);
            roughnessFactor = mix(roughnessFactor, roughnessFactor * 0.55, tr);
            diffuseColor.rgb *= 1.0 - tr * 0.18;
          }`,
        );
    };
    asphalt.customProgramCacheKey = () => 'asphalt-tracks';
    const gc = loadTex('textures/gravel_color.webp', true);
    const gn = loadTex('textures/gravel_normal.webp');
    for (const t of [gc, gn]) t.repeat.set(SHOULDER / 1.5, 400);
    // banquina de tierra (ripio tirando a marrón)
    const gravel = new THREE.MeshStandardMaterial({ map: gc, normalMap: gn, roughness: 0.95, color: '#b09a7e', envMapIntensity: 0.6 });
    const paint = new THREE.MeshStandardMaterial({ color: '#f2f2ee', roughness: 0.6 });
    paint.name = 'roadPaint';
    // pintura gastada: ruido en coordenadas de mundo oscurece y "come" la línea
    paint.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vWp;')
        .replace('#include <project_vertex>', `#include <project_vertex>
          vec4 wpp = vec4(transformed, 1.0);
          #ifdef USE_INSTANCING
            wpp = instanceMatrix * wpp;
          #endif
          vWp = (modelMatrix * wpp).xyz;`);
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', `#include <common>
          varying vec3 vWp;
          float ph(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
          float pn(vec2 p){ vec2 i = floor(p); vec2 f = fract(p); f = f*f*(3.0-2.0*f);
            return mix(mix(ph(i), ph(i+vec2(1,0)), f.x), mix(ph(i+vec2(0,1)), ph(i+vec2(1,1)), f.x), f.y); }`)
        .replace('#include <color_fragment>', `#include <color_fragment>
          float wear = pn(vWp.xz * vec2(18.0, 3.0)) * 0.6 + pn(vWp.xz * 60.0) * 0.4;
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.32, 0.32, 0.31), smoothstep(0.55, 0.8, wear) * 0.75);`);
    };
    paint.customProgramCacheKey = () => 'road-paint-wear';
    const yellow = new THREE.MeshStandardMaterial({ color: '#e8b923', roughness: 0.6 });
    return { asphalt, gravel, paint, yellow };
  }
}

function RoadTractor() {
  const show = useStore((s) => s.showTractor);
  const ref = useRef<THREE.Group>(null);
  const wheels = useRef<THREE.Object3D[]>([]);
  const hitch = useMemo(() => new THREE.Vector3(), []);
  useFrame(() => {
    const m = runtime.model;
    const g = ref.current;
    if (!m || !g) return;
    m.getHitch(hitch);
    g.position.set(hitch.x, 0, hitch.z + TRACTOR.hitchBehindAxle);
    g.visible = show && m.state.poseT > 0.985 && m.vehicle('road') === 'tractor';
    wheels.current.forEach((w, i) => (w.rotation.x = roadSpeed.d / (i < 4 ? TRACTOR.rearR : TRACTOR.frontR)));
  });
  return <Tractor ref={ref} wheelRefs={wheels} />;
}

export default function RoadScene() {
  const { scene } = useThree();
  const config = useStore((s) => s.config);
  const mats = useRoadMaterials();
  const ground = useMemo(() => createGroundMaterial({ straw: 1 }), []);
  useEffect(() => {
    scene.fog = new THREE.FogExp2(SKY_HORIZON, 0.004);
    return () => {
      scene.fog = null;
    };
  }, [scene]);
  // andando por la ruta: el mundo se desplaza (cinta), las ruedas giran
  const road = useRef({ d: 0, v: 0 });
  const dashGroup = useRef<THREE.Group>(null);
  const signGroup = useRef<THREE.Group>(null);
  const grassGroup = useRef<THREE.Group>(null);
  const warm = useWarmup();
  useExposure(0.95);
  useFrame((_, dt) => {
    if (warm) return;
    runtime.frames++;
    const st = useStore.getState();
    const m = runtime.model;
    const ready = !!m && m.state.poseT > 0.985;
    const target = st.sowing && ready ? 22 / 3.6 : 0;
    const step = Math.min(dt, 0.05) * runtime.timeScale;
    const r = road.current;
    r.v += (target - r.v) * (1 - Math.exp(-step * 0.8));
    if (target === 0 && r.v < 0.01) r.v = 0;
    if (r.v === 0) return;
    r.d += r.v * step;
    roadSpeed.v = r.v;
    roadSpeed.d = r.d;
    for (const t of [mats.asphalt.map, mats.asphalt.normalMap, mats.asphalt.roughnessMap]) if (t) t.offset.y = -r.d / 3;
    for (const t of [mats.gravel.map, mats.gravel.normalMap]) if (t) t.offset.y = -r.d / 1.5;
    ground.uniforms.uOffset.value = r.d;
    if (dashGroup.current) dashGroup.current.position.z = -(r.d % 12);
    if (grassGroup.current) grassGroup.current.position.z = -(r.d % 70);
    if (signGroup.current) signGroup.current.position.z = 60 - (r.d % 140);
    m?.spinTransportWheels(r.d);
    runtime.invalidate();
  });
  const L = config.family === 'seeder' ? computeLayout(config) : null;
  const machineX = L && L.transport === 'longitudinal' ? (DIM.rowFrontZ + DIM.rowRearZ) / 2 : 0;
  const roadX = machineX - ROAD_W / 4;
  const G = getRoadGeo(mats.paint);
  const warmDashes = useWarmupObject(G.dashes);
  const signObj = useMemo(() => roadSign(), []);
  const warmSign = useWarmupObject(signObj);
  // pasto a ambos lados (más allá de cada banquina); se mueve con las líneas
  const grass = useMemo(() => roadVerge([-(ROAD_W / 2 + SHOULDER + 1.4), ROAD_W / 2 + SHOULDER + 1.4], 2.6), []);
  const warmGrass = useWarmupObject(grass);
  const quality = useStore((s) => s.quality);
  const base = import.meta.env.BASE_URL;
  return (
    // dispose={null}: geometrías/materiales/texturas compartidos (cacheados); R3F no debe liberarlos al desmontar
    <group dispose={null}>
      <SharedEnvironment files={`${base}hdri/sky.hdr`} background environmentIntensity={0.7} backgroundRotation={[0, SKY_ROT_Y, 0]} environmentRotation={[0, SKY_ROT_Y, 0]} />
      <hemisphereLight args={['#cfe0f2', '#7a6a50', 0.22]} />
      {/* sol alineado con el del HDR: las sombras coinciden con el cielo */}
      <KeyLight intensity={3.4} position={sunPosition(SKY_SUN_DIR)} color="#fff0db" />
      {/* el campo queda 8 cm más abajo que el asfalto (y con polygonOffset): sin pelea de profundidad con buffers de 16 bits */}
      <mesh rotation-x={-Math.PI / 2} position={[0, -0.08, 0]} receiveShadow material={ground.material} geometry={G.ground} />
      <mesh rotation-x={-Math.PI / 2} position={[roadX, 0.0, 0]} receiveShadow material={mats.asphalt} geometry={G.road} />
      {[-1, 1].map((s) => (
        <mesh key={s} rotation-x={-Math.PI / 2} position={[roadX + s * (ROAD_W / 2 + SHOULDER / 2), -0.03, 0]} receiveShadow material={mats.gravel} geometry={G.shoulder} />
      ))}
      {[-1, 1].map((s) => (
        <mesh key={`e${s}`} rotation-x={-Math.PI / 2} position={[roadX + s * (ROAD_W / 2 - 0.2), 0.004, 0]} material={mats.paint} geometry={G.edge} />
      ))}
      {quality !== 'low' && !warmGrass && (
        <group ref={grassGroup} position={[roadX, 0, 0]}>
          <primitive object={grass} dispose={null} />
        </group>
      )}
      <group ref={dashGroup}>
        <group position={[roadX, 0, 0]}>
          {!warmDashes && <primitive object={G.dashes} dispose={null} />}
        </group>
      </group>
      {/* cartel de advertencia genérico */}
      <group ref={signGroup} position={[roadX + ROAD_W / 2 + SHOULDER + 0.8, 0, 14]}>
        {!warmSign && <primitive object={signObj} rotation-y={-0.4} dispose={null} />}
      </group>
      <RoadTractor />
    </group>
  );
}
