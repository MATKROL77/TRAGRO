import { Suspense, lazy, useEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { PerformanceMonitor, AdaptiveDpr } from '@react-three/drei';
import * as THREE from 'three';
import { useStore } from '../state/store';
import { MachineView } from './MachineView';
import { CameraRig } from './CameraRig';
import { StudioScene } from './StudioScene';
import { PostFX } from './PostFX';
import { runtime, touchInteraction } from './runtime';
import { CaptureController, captureState } from './capture';
import { LabelVisibility } from './LabelVisibility';
import { Hotspots } from './Hotspots';
import { TransportDims } from './TransportDims';
import { setWear } from './materials';
import { initTextures } from '../render-kit/textures';
import { ProgressiveRefine, refineState } from '../render-kit/refine';
import { QUALITY_PRESETS, detectQuality, fpsBounds, higher, isMobileDevice, lower } from '../render-kit/quality';
import { SceneWarmup, type WarmupStats } from '../render-kit/warmup';
import { Line } from '@react-three/drei';
import { useGlb } from './glb/library';
import { useLoadPhase } from './loadPhase';
import { VideoCompositor } from './video';

const FieldScene = lazy(() => import('./FieldScene'));
const RoadScene = lazy(() => import('./RoadScene'));
const RowUnitDetail = lazy(() => import('./RowUnitDetail'));
/** ?debug=1: r3f-perf y medición de cuadros (import dinámico: fuera del bundle principal). */
const DEBUG = typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('debug') === '1';
const DebugTools = DEBUG ? lazy(() => import('../render-kit/debug/DebugTools')) : null;

/** Invalida el frame ante cualquier cambio del store (frameloop="demand"). */
function StoreInvalidator() {
  const { invalidate, gl, scene } = useThree();
  useEffect(() => {
    performance.mark('canvas-ready');
    runtime.invalidate = invalidate;
    initTextures(gl);
    const dbg = (window as unknown as { __sp?: Record<string, unknown> }).__sp;
    if (dbg) {
      dbg.scene = scene;
      dbg.gl = gl;
      dbg.THREE = THREE;
      dbg.refine = refineState;
    }
    const unsub = useStore.subscribe(() => invalidate());
    const lost = (e: Event) => {
      e.preventDefault();
    };
    gl.domElement.addEventListener('webglcontextlost', lost);
    return () => {
      unsub();
      gl.domElement.removeEventListener('webglcontextlost', lost);
    };
  }, [invalidate, gl, scene]);
  return null;
}

function SceneSwitch() {
  const scene = useStore((s) => s.scene);
  const detail = useStore((s) => s.detail);
  const override = useStore((s) => s.studioOverride);
  const studio = scene === 'studio' || override;
  useEffect(() => {
    // en Estudio la tierra y el polvo se ven (bordes gastados, tierra abajo) sin ensuciar de más
    setWear(1, studio ? 0.62 : 0.8);
  }, [studio]);
  return (
    <>
      {studio && <StudioScene />}
      {/* Campo/Ruta quedan montados (no se pierde su estado) pero ocultos mientras se capturan vistas en estudio */}
      <group visible={!override}>
        {scene === 'field' && (
          <Suspense fallback={override ? null : <StudioScene />}>
            <FieldScene />
          </Suspense>
        )}
        {scene === 'road' && (
          <Suspense fallback={override ? null : <StudioScene />}>
            <RoadScene />
          </Suspense>
        )}
      </group>
      {detail && (
        <Suspense fallback={null}>
          <RowUnitDetail />
        </Suspense>
      )}
    </>
  );
}

/** Precarga y precompila Campo y Ruta en segundo plano mientras el usuario está en Estudio. */
const NO_WARM = typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('warm') === '0';
function Warmup() {
  if (NO_WARM) return null; // ?warm=0: sin precarga (para comparar en el benchmark)
  return <WarmupInner />;
}
function WarmupInner() {
  const scene = useStore((s) => s.scene);
  // no compite con la primera carga: espera a que la máquina completa (LOD0) esté en pantalla
  const loaded = useGlb((s) => s.failed || s.stage === 'full');
  const detail = useStore((s) => s.detail);
  const override = useStore((s) => s.studioOverride);
  const targets = useMemo(
    () => [
      { id: 'field', element: <FieldScene /> },
      {
        id: 'road',
        element: (
          <>
            <RoadScene />
            {/* las cotas de transporte (Line2) aparecen en Ruta: se compila su shader con la niebla de la ruta */}
            <Line points={[[0, 0, 0], [1, 0, 0]]} color="#1f9d55" lineWidth={2.5} />
          </>
        ),
      },
    ],
    [],
  );
  return (
    <SceneWarmup
      targets={targets}
      paused={scene !== 'studio' || detail || override || !loaded}
      extraObjects={() => (runtime.model ? [runtime.model.root] : [])}
      onDone={(s: WarmupStats[]) => {
        runtime.warmup = s;
      }}
    />
  );
}

/** Nivel inicial según la GPU (detect-gpu, después del primer cuadro) y ajuste automático por fps. */
function AdaptiveQuality() {
  const auto = useStore((s) => s.qualityAuto);
  const max = useStore((s) => s.qualityMax);
  const ready = useStore((s) => s.viewerReady);
  useEffect(() => {
    if (!ready || !auto) return;
    let alive = true;
    detectQuality(`${import.meta.env.BASE_URL}detect-gpu`).then((d) => {
      if (!alive) return;
      const st = useStore.getState();
      st.setQualityInfo({ max: d.max, gpu: d.gpu });
      if (st.qualityAuto) st.setQuality(d.level);
    });
    return () => {
      alive = false;
    };
  }, [ready, auto]);
  // continuidad de cuadros: con frameloop="demand" sólo se juzga mientras la escena se anima de verdad
  const frameTimes = useRef<number[]>([]);
  useFrame(() => {
    const t = performance.now();
    const a = frameTimes.current;
    a.push(t);
    while (a.length && t - a[0] > 1000) a.shift();
  });
  const lastChange = useRef(0);
  if (!auto) return null;
  const set = useStore.getState().setQuality;
  /**
   * Sólo se ajusta con la pestaña visible y con foco, pasados 3 s desde que la máquina está en pantalla, y
   * mientras hay animación continua (≥ 20 cuadros en el último segundo). Bajar es inmediato; volver a subir
   * exige 10 s estables desde el último cambio (histéresis: no oscila entre niveles).
   */
  const canJudge = () => {
    const now = performance.now();
    const ready = runtime.readyAt > 0 && now - runtime.readyAt > 3000;
    // grabando el video la calidad no cambia (la resolución se sube a propósito para que el video salga nítido)
    return ready && !document.hidden && document.hasFocus() && frameTimes.current.length >= 20 && !captureState.busy && !useStore.getState().recording;
  };
  return (
    <PerformanceMonitor
      bounds={fpsBounds(isMobileDevice())}
      flipflops={4}
      onDecline={() => {
        if (!canJudge()) return;
        lastChange.current = performance.now();
        set(lower(useStore.getState().quality));
      }}
      onIncline={() => {
        if (!canJudge() || performance.now() - lastChange.current < 10000) return;
        lastChange.current = performance.now();
        set(higher(useStore.getState().quality, max));
      }}
      onFallback={() => {
        if (canJudge()) set('low');
      }}
    />
  );
}

/** Refinado progresivo en Estudio (muestras según calidad: alto 64, medio 32, bajo 16). */
const REFINE_SAMPLES = { high: 64, medium: 32, low: 16 } as const;
function Refine() {
  const scene = useStore((s) => s.scene);
  const override = useStore((s) => s.studioOverride);
  const quality = useStore((s) => s.quality);
  const sowing = useStore((s) => s.sowing);
  const recording = useStore((s) => s.recording);
  const enabled = (scene === 'studio' || override) && !(sowing && scene !== 'studio') && !recording;
  return (
    <ProgressiveRefine
      enabled={enabled}
      target={REFINE_SAMPLES[quality]}
      signature={() => {
        const st = useStore.getState();
        const m = runtime.model;
        const c = st.config.colors;
        return `${runtime.modelVersion}|${runtime.animTick}|${m?.state.poseT.toFixed(4)}|${runtime.distance.toFixed(3)}|${c.main}|${c.accent}|${st.config.text}|${st.logoUrl ? 1 : 0}|${st.detail}|${st.exploded}|${st.showTractor}|${st.quality}|${st.scene}|${st.studioOverride}`;
      }}
    />
  );
}

export default function Viewer() {
  const quality = useStore((s) => s.quality);
  const scene = useStore((s) => s.scene);
  // hasta que la máquina está en pantalla y el hilo se libera, se dibuja a resolución 1×: los primeros cuadros
  // (compilación + primer dibujo) cuestan la mitad; después sube a la del nivel de calidad
  const interactive = useLoadPhase((s) => s.interactive);
  const maxDpr = interactive ? Math.min(QUALITY_PRESETS[quality].dpr, typeof window !== 'undefined' ? window.devicePixelRatio : 1) : 1;
  return (
    <Canvas
      shadows="soft"
      frameloop="demand"
      dpr={[1, maxDpr]}
      camera={{ fov: 38, near: 0.1, far: 400, position: [9, 4, 10] }}
      gl={{ antialias: false, powerPreference: 'high-performance', toneMapping: THREE.AgXToneMapping, preserveDrawingBuffer: false, stencil: false }}
      onPointerDown={touchInteraction}
      onWheel={touchInteraction}
      aria-label="3D"
    >
      <StoreInvalidator />
      <AdaptiveQuality />
      <AdaptiveDpr pixelated={false} />
      <Suspense fallback={null}>
        <SceneSwitch />
        <MachineView />
        {scene !== 'field' && <TransportDims />}
        <Hotspots />
        <LabelVisibility />
        <Warmup />
      </Suspense>
      <CameraRig />
      <PostFX />
      <Refine />
      <CaptureController />
      <VideoCompositor />
      {DebugTools && (
        <Suspense fallback={null}>
          <DebugTools />
        </Suspense>
      )}
    </Canvas>
  );
}
