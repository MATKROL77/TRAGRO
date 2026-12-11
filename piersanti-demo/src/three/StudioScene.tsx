import { Suspense, useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Environment, Lightformer } from '@react-three/drei';
import * as THREE from 'three';
import { isSeederModel, runtime } from './runtime';
import { useLoadPhase } from './loadPhase';
import { extentOf } from '../machines/registry';
import { useStore } from '../state/store';
import { QUALITY_PRESETS } from '../render-kit/quality';
import { ModelContactShadows, SharedEnvironment, useExposure } from '../render-kit/lighting';

/** Colores del estudio: el piso y la niebla terminan en el mismo tono que la base del fondo. */
const STUDIO_TOP = '#fbfcfd';
const STUDIO_FLOOR = '#ecedee';
/** Horizonte (cúpula, niebla, fondo): igual al tono con que se ve el piso iluminado, para que no haya corte. */
const STUDIO_HORIZON = '#f7f6f5';

/** Luz principal con sombra ajustada al tamaño de la máquina. */
export function KeyLight({ intensity = 2.2, position = [6, 11, 7] as [number, number, number], color = '#fff6ea' }) {
  const light = useRef<THREE.DirectionalLight>(null);
  const quality = useStore((s) => s.quality);
  const config = useStore((s) => s.config);
  const pose = useStore((s) => s.pose);
  // máquinas nuevas: las opciones también cambian el tamaño (botalón, capacidad, volumen)
  const selKey = config.family === 'seeder' ? '' : JSON.stringify(config.selections);
  useEffect(() => {
    const l = light.current;
    if (!l) return;
    const m = runtime.model;
    const w = m && isSeederModel(m) ? Math.max(m.layout.barLength, m.layout.transportDims.length) : config.family !== 'seeder' ? extentOf(config) : 10;
    const half = w / 2 + 3;
    const cam = l.shadow.camera;
    cam.left = -half;
    cam.right = half;
    cam.top = half;
    cam.bottom = -half;
    cam.near = 1;
    cam.far = 60;
    cam.updateProjectionMatrix();
    const res = QUALITY_PRESETS[quality].shadowMapSize;
    if (l.shadow.mapSize.x !== res) {
      l.shadow.mapSize.set(res, res);
      l.shadow.map?.dispose();
      (l.shadow as unknown as { map: null }).map = null;
    }
    l.shadow.needsUpdate = true;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [config.rows, config.spacingCm, config.model, pose, quality, selKey]);
  return (
    <directionalLight
      ref={light}
      position={position}
      intensity={intensity}
      color={color}
      castShadow
      shadow-bias={-0.0004}
      shadow-normalBias={0.025}
      shadow-radius={2}
    />
  );
}

let floorMat: THREE.MeshStandardMaterial | null = null;
/** Piso con degradé radial: más claro bajo la máquina, se funde con el horizonte hacia afuera. */
function StudioFloor() {
  const mat = useMemo(() => {
    if (floorMat) return floorMat;
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const ctx = c.getContext('2d')!;
    const g = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
    g.addColorStop(0, '#f6f8fa');
    g.addColorStop(0.12, '#eceff3');
    g.addColorStop(0.45, STUDIO_FLOOR);
    g.addColorStop(1, STUDIO_FLOOR);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 256);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    floorMat = new THREE.MeshStandardMaterial({ color: '#ffffff', map: tex, roughness: 0.92, metalness: 0 });
    return floorMat;
  }, []);
  return (
    <mesh rotation-x={-Math.PI / 2} receiveShadow material={mat}>
      <circleGeometry args={[90, 64]} />
    </mesh>
  );
}

let domeMat: THREE.ShaderMaterial | null = null;
let domeGeo: THREE.SphereGeometry | null = null;
/** Cúpula de estudio: degradé vertical (horizonte = color del piso, arriba más claro), sin costura. */
function StudioDome() {
  const mat = useMemo(
    () =>
      (domeMat ??= new THREE.ShaderMaterial({
        name: 'studioDome',
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
        uniforms: { cHorizon: { value: new THREE.Color(STUDIO_HORIZON) }, cTop: { value: new THREE.Color(STUDIO_TOP) } },
        vertexShader: 'varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader:
          'uniform vec3 cHorizon; uniform vec3 cTop; varying vec3 vDir; void main(){ float t = smoothstep(0.02, 0.65, vDir.y); gl_FragColor = vec4(mix(cHorizon, cTop, t), 1.0); \n#include <colorspace_fragment>\n}',
      })),
    [],
  );
  const geo = useMemo(() => (domeGeo ??= new THREE.SphereGeometry(85, 32, 16)), []);
  return <mesh geometry={geo} material={mat} renderOrder={-1} frustumCulled={false} dispose={null} />;
}

/** Sombras de contacto bajo la máquina (alto/medio): se recalculan sólo cuando la máquina cambia o termina de plegarse. */
function StudioContactShadows() {
  return (
    <ModelContactShadows
      size={36}
      opacity={0.72}
      blur={2.2}
      far={1.4}
      // la sombra se recalcula también al mostrar/ocultar la cosechadora y al separarla en la vista del acople
      version={() => {
        const m = runtime.model as (typeof runtime.model & { shadowKey?: () => number }) | null;
        return (runtime.modelVersion * 2 + ((m?.state.poseT ?? 0) > 0.5 ? 1 : 0)) * 8 + (m?.shadowKey?.() ?? 0);
      }}
      settled={() => {
        const m = runtime.model as (typeof runtime.model & { gapSettled?: () => boolean }) | null;
        const t = m?.state.poseT ?? 0;
        return (t < 0.001 || t > 0.999) && (m?.gapSettled?.() ?? true);
      }}
    />
  );
}

export function StudioScene() {
  const { scene } = useThree();
  useEffect(() => {
    const prev = scene.fog;
    // FogExp2 en todas las escenas: mismas variantes de shader (lo precompilado sirve en Estudio, Campo y Ruta)
    scene.fog = new THREE.FogExp2(STUDIO_HORIZON, 0.024);
    runtime.studioMounted = true;
    return () => {
      // al volver de una captura en estudio, se recupera la niebla de Campo/Ruta
      scene.fog = prev;
      runtime.studioMounted = false;
    };
  }, [scene]);
  // Niebla según la distancia de la cámara a la máquina: de cerca, la de siempre (funde el piso con el fondo);
  // de lejos (máquinas anchas, vista lateral o superior) se afina para que la máquina no quede lavada.
  // A la distancia del centro de la máquina la niebla queda por debajo del 4 %.
  const center = useMemo(() => new THREE.Vector3(), []);
  const ver = useRef(-1);
  useFrame(({ camera }) => {
    runtime.frames++;
    const f = scene.fog as THREE.FogExp2 | null;
    if (!f || !('density' in f) || !runtime.studioMounted) return;
    const m = runtime.model;
    const key = runtime.modelVersion * 2 + ((m?.state.poseT ?? 0) > 0.5 ? 1 : 0);
    if (m && key !== ver.current) {
      ver.current = key;
      m.box((m.state.poseT ?? 0) > 0.5).getCenter(center);
    }
    const d = Math.max(1, camera.position.distanceTo(center));
    const density = Math.min(0.024, 0.2 / d);
    if (Math.abs(f.density - density) > 1e-5) f.density = density;
  });
  useExposure(1.0);
  const quality = useStore((s) => s.quality);
  const interactive = useLoadPhase((s) => s.interactive);
  const contact = quality !== 'low' && interactive;
  const detail = useStore((s) => s.detail);
  const base = import.meta.env.BASE_URL;
  const formers = (
    <>
      <Lightformer form="rect" intensity={2.2} position={[0, 6, 4]} scale={[12, 3, 1]} target={[0, 0, 0]} />
      <Lightformer form="rect" intensity={1.2} position={[-8, 3, -2]} scale={[6, 4, 1]} target={[0, 0, 0]} />
      <Lightformer form="ring" intensity={1.5} position={[8, 4, -6]} scale={3} target={[0, 0, 0]} />
    </>
  );
  return (
    <>
      {/* fondo en degradé suave (no gris plano): en el horizonte, el mismo tono que la niebla del piso */}
      <color attach="background" args={[STUDIO_HORIZON]} />
      <StudioDome />
      {/* la máquina aparece enseguida con luces simples; el HDR llega después */}
      <Suspense fallback={<Environment environmentIntensity={0.9} resolution={128}>{formers}</Environment>}>
        {/* HDR directo (sin lightformers hijos): drei no re-renderiza un entorno propio en cada montaje,
            así volver a Estudio no recompila nada */}
        <SharedEnvironment files={`${base}hdri/studio.hdr`} environmentIntensity={0.6} environmentRotation={[0, Math.PI / 3, 0]} />
      </Suspense>
      {/* luz de producto: clave cálida a ~45° (adelante a la izquierda) con sombra marcada, relleno frío débil
          del lado opuesto y contorno desde atrás. El entorno HDR baja para que se note el contraste sol/sombra. */}
      <hemisphereLight args={['#ffffff', '#b9b5ad', 0.16]} />
      <KeyLight intensity={3.4} position={[-8.5, 12, 8.5]} color="#fff7ee" />
      <directionalLight position={[9, 4, 5]} intensity={0.32} color="#dfe8ff" />
      {/* luz de contorno: separa la silueta de la máquina del fondo */}
      <directionalLight position={[3, 7, -11]} intensity={1.15} color="#f2f6ff" />
      <StudioFloor />
      {/* en el detalle del cuerpo la máquina está oculta: su sombra de contacto también */}
      {contact && !detail && <StudioContactShadows />}
    </>
  );
}
