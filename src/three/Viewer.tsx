import { lazy, Suspense, useEffect, useRef } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import type { OrbitControls as OrbitImpl } from 'three-stdlib';
import { useStore } from '@/state/store';
import { isActive } from './activity';
import { poseFor } from './camera';
import { CameraRig, FOV, rigLock } from './CameraRig';
import { composerRef } from './composerRef';
import { aoStats } from './aoBaker';
import { Hotspots } from './Hotspots';
import { Preloader } from './Preloader';
import { Scene } from './Scene';
import { STUDIO_HDR } from './Studio';
import { markLoad, prefetchCritical } from '@/state/loadProgress';
import { Tractor } from './Tractor';
import { TrailerObject, animState, buildTimes, currentModel } from './TrailerObject';
import { registerViewer, type SnapshotOptions } from './viewerApi';

import { installFrameStats } from '@/render-kit/debug/frameStats';
import { AdaptiveQuality } from '@/render-kit/quality/AdaptiveQuality';
import { detectTier } from '@/render-kit/quality/detectTier';
import { TIERS } from '@/render-kit/quality/tiers';
import { workerStats } from './modelBuilder';
import { frameCrossfade } from '@/render-kit/transition/FrameCrossfade';
import { vehicleClock } from './vehicleBus';
import { FrameAccumulator, applyJitter } from '@/render-kit/refine/accumulator';
import { findShadowLight, refineControl, refineState } from '@/render-kit/refine/ProgressiveRefine';
import { pathTraceForCapture, ptBlend } from '@/render-kit/refine/PathTraceRefine';
import { studioPTSignature, studioPTSource } from './ptSource';
import { tierSettings } from '@/render-kit/quality/tiers';

let snapAcc: FrameAccumulator | null = null;

// El postprocesado (≈160 KB) se baja aparte, en paralelo con el HDRI: no pesa en la carga inicial.
const loadEffects = () => import('./Effects');
const Effects = lazy(loadEffects);
// Descargas críticas de la primera imagen, con progreso real para el cartel de carga.
if (typeof window !== 'undefined') prefetchCritical(STUDIO_HDR, loadEffects);
// Panel de rendimiento: solo con ?debug=1 (chunk aparte, no entra en el bundle principal).
const PerfOverlay = lazy(() => import('@/render-kit/debug/PerfOverlay'));
// Camión circulando en la ruta: se carga con la escena (chunk aparte).
const RouteController = lazy(() => import('./RouteController'));
const DEBUG = typeof window !== 'undefined' && /[?&]debug(=1|&|$)/.test(window.location.search);
/** El benchmark (bench/bench.cjs) pide las muestras por cuadro antes de cargar la página. */
const BENCH = typeof window !== 'undefined' && (window as unknown as { __benchRec?: boolean }).__benchRec === true;

const MAX_PIXELS = 9_000_000;

function Bridge({ overlay }: { overlay: React.RefObject<HTMLCanvasElement> }) {
  const state = useThree();
  const ref = useRef(state);
  ref.current = state;
  const fps = useRef({ frames: 0, last: performance.now(), value: 0, total: 0 });

  // Estadísticas por cuadro completo (sombras + escena + postprocesado), no por pasada.
  useEffect(() => {
    state.gl.info.autoReset = false;
  }, [state.gl]);
  const lastInfo = useRef({ calls: 0, triangles: 0 });
  useFrame(({ gl }) => {
    lastInfo.current = { calls: gl.info.render.calls, triangles: gl.info.render.triangles };
    gl.info.reset();
  }, -100);

  // Muestras por cuadro para el benchmark (sin costo si no se piden).
  const frameStats = useRef(BENCH ? installFrameStats(state.gl) : null);
  useEffect(() => {
    if (frameStats.current) (window as unknown as { __frameStats: unknown }).__frameStats = frameStats.current;
  }, []);
  useFrame(() => frameStats.current?.beginFrame(), -1000);

  useFrame(() => {
    const f = fps.current;
    f.frames++;
    f.total++;
    const now = performance.now();
    if (now - f.last >= 500) {
      f.value = (f.frames * 1000) / (now - f.last);
      f.frames = 0;
      f.last = now;
    }
  });

  useEffect(() => {
    const get = () => ref.current;

    const snapshot = (o: SnapshotOptions): string | null => {
      const { gl, camera, controls, size, advance } = get();
      const model = currentModel.value;
      const c = controls as unknown as OrbitImpl | null;
      if (!model || !c) return null;
      const cam = camera as THREE.PerspectiveCamera;
      const saved = { pos: cam.position.clone(), quat: cam.quaternion.clone(), target: c.target.clone(), dpr: gl.getPixelRatio(), damping: c.enableDamping, auto: c.autoRotate };
      const canvasAspect = size.width / size.height;
      const cropAspect = o.width / o.height;
      // Se dibuja el lienzo completo y después se recorta al formato pedido.
      const cropW = cropAspect < canvasAspect ? size.height * cropAspect : size.width;
      const cropH = cropAspect < canvasAspect ? size.height : size.width / cropAspect;
      let dpr = Math.max(1, o.width / cropW);
      dpr = Math.min(dpr, 4, Math.sqrt(MAX_PIXELS / (size.width * size.height)));
      const view = cam.view?.enabled ? { ...cam.view } : null;
      if (view) cam.clearViewOffset();
      rigLock.locked = true;
      vehicleClock.paused = true;
      c.enableDamping = false;
      c.autoRotate = false;
      let url: string | null = null;
      try {
        if (o.preset) {
          const fovEff = 2 * THREE.MathUtils.radToDeg(Math.atan(Math.tan(THREE.MathUtils.degToRad(FOV / 2)) * Math.min(1, canvasAspect / cropAspect)));
          const pose = poseFor(o.preset, model, { aspect: cropAspect, fov: fovEff, margin: 0.9, shift: 0, tractor: useStore.getState().ui.tractor });
          cam.position.copy(pose.position);
          c.target.copy(pose.target);
          cam.lookAt(pose.target);
          cam.updateMatrixWorld();
        }
        gl.setPixelRatio(dpr);
        composerRef.current?.setSize(size.width, size.height);
        advance(performance.now());
        const src = gl.domElement;
        const sx = ((size.width - cropW) / 2) * dpr;
        const sy = ((size.height - cropH) / 2) * dpr;
        const out = document.createElement('canvas');
        out.width = o.width;
        out.height = o.height;
        const ctx = out.getContext('2d');
        if (ctx) {
          ctx.imageSmoothingQuality = 'high';
          ctx.drawImage(src, sx, sy, cropW * dpr, cropH * dpr, 0, 0, o.width, o.height);
          url = out.toDataURL(o.type ?? 'image/jpeg', o.quality ?? 0.9);
        }
      } finally {
        gl.setPixelRatio(saved.dpr);
        composerRef.current?.setSize(size.width, size.height);
        cam.position.copy(saved.pos);
        cam.quaternion.copy(saved.quat);
        c.target.copy(saved.target);
        cam.updateMatrixWorld();
        if (view) cam.setViewOffset(view.fullWidth, view.fullHeight, view.offsetX, view.offsetY, view.width, view.height);
        c.enableDamping = saved.damping;
        c.autoRotate = saved.auto;
        rigLock.locked = false;
        advance(performance.now());
        vehicleClock.paused = false;
      }
      return url;
    };

    /** Igual que snapshot, pero promediando muestras con jitter hasta `maxMs`. */
    const snapshotRefined = async (o: SnapshotOptions, maxMs: number, onProgress?: (p: number) => void): Promise<string | null> => {
      const { gl, camera, controls, size, advance, scene } = get();
      const model = currentModel.value;
      const c = controls as unknown as OrbitImpl | null;
      if (!model || !c) return snapshot(o);
      const cam = camera as THREE.PerspectiveCamera;
      const saved = { pos: cam.position.clone(), quat: cam.quaternion.clone(), target: c.target.clone(), dpr: gl.getPixelRatio(), damping: c.enableDamping, auto: c.autoRotate };
      const canvasAspect = size.width / size.height;
      const cropAspect = o.width / o.height;
      const cropW = cropAspect < canvasAspect ? size.height * cropAspect : size.width;
      const cropH = cropAspect < canvasAspect ? size.height : size.width / cropAspect;
      let dpr = Math.max(1, o.width / cropW);
      dpr = Math.min(dpr, 4, Math.sqrt(MAX_PIXELS / (size.width * size.height)));
      const view = cam.view?.enabled ? { ...cam.view } : null;
      if (view) cam.clearViewOffset();
      rigLock.locked = true;
      vehicleClock.paused = true;
      refineState.suspended = true;
      c.enableDamping = false;
      c.autoRotate = false;
      let url: string | null = null;
      const samples = tierSettings(useStore.getState().ui.calidad).refine.samples;
      try {
        if (o.preset) {
          const fovEff = 2 * THREE.MathUtils.radToDeg(Math.atan(Math.tan(THREE.MathUtils.degToRad(FOV / 2)) * Math.min(1, canvasAspect / cropAspect)));
          const pose = poseFor(o.preset, model, { aspect: cropAspect, fov: fovEff, margin: 0.9, shift: 0, tractor: useStore.getState().ui.tractor });
          cam.position.copy(pose.position);
          c.target.copy(pose.target);
          cam.lookAt(pose.target);
          cam.updateMatrixWorld();
        }
        gl.setPixelRatio(dpr);
        composerRef.current?.setSize(size.width, size.height);
        // Calidad alta de escritorio en el estudio: la captura se traza (path tracing) y pasa por el
        // mismo revelado; si el módulo no está o falla, sigue la acumulación de siempre.
        const st0 = useStore.getState();
        if (st0.ui.calidad === 'alta' && st0.ui.env === 'estudio' && !window.matchMedia?.('(max-width: 900px), (pointer: coarse)').matches) {
          try {
            const n = await pathTraceForCapture(gl, cam, () => studioPTSource(scene), studioPTSignature(), composerRef.current, maxMs, onProgress);
            if (n > 0) {
              advance(performance.now());
              const src = gl.domElement;
              const sx = ((size.width - cropW) / 2) * dpr;
              const sy = ((size.height - cropH) / 2) * dpr;
              const out = document.createElement('canvas');
              out.width = o.width;
              out.height = o.height;
              const ctx = out.getContext('2d');
              if (ctx) {
                ctx.imageSmoothingQuality = 'high';
                ctx.drawImage(src, sx, sy, cropW * dpr, cropH * dpr, 0, 0, o.width, o.height);
                url = out.toDataURL(o.type ?? 'image/jpeg', o.quality ?? 0.9);
              }
              ptBlend.weight = 0;
              return url;
            }
          } catch (e) {
            console.warn('[configurador] captura con path tracing no disponible', e);
          }
          ptBlend.weight = 0;
        }
        snapAcc ??= new FrameAccumulator();
        snapAcc.reset();
        const t0 = performance.now();
        const light = findShadowLight(scene);
        const W = size.width * dpr;
        const H = size.height * dpr;
        for (let i = 0; i < Math.max(1, samples); i++) {
          const restore = applyJitter({ camera: cam, light, lightRadius: tierSettings(useStore.getState().ui.calidad).refine.lightRadius, aperture: 0, focusDistance: 20 }, i, W, H);
          advance(performance.now());
          restore();
          snapAcc.add(gl);
          onProgress?.((i + 1) / samples);
          if (performance.now() - t0 > maxMs) break;
          await new Promise<void>((r) => requestAnimationFrame(() => r()));
        }
        // El promedio a pantalla y de ahí, recortado, a la imagen (en la misma tarea).
        advance(performance.now());
        snapAcc.present(gl);
        const src = gl.domElement;
        const sx = ((size.width - cropW) / 2) * dpr;
        const sy = ((size.height - cropH) / 2) * dpr;
        const out = document.createElement('canvas');
        out.width = o.width;
        out.height = o.height;
        const ctx = out.getContext('2d');
        if (ctx) {
          ctx.imageSmoothingQuality = 'high';
          ctx.drawImage(src, sx, sy, cropW * dpr, cropH * dpr, 0, 0, o.width, o.height);
          url = out.toDataURL(o.type ?? 'image/jpeg', o.quality ?? 0.9);
        }
      } finally {
        gl.setPixelRatio(saved.dpr);
        composerRef.current?.setSize(size.width, size.height);
        cam.position.copy(saved.pos);
        cam.quaternion.copy(saved.quat);
        c.target.copy(saved.target);
        cam.updateMatrixWorld();
        if (view) cam.setViewOffset(view.fullWidth, view.fullHeight, view.offsetX, view.offsetY, view.width, view.height);
        c.enableDamping = saved.damping;
        c.autoRotate = saved.auto;
        rigLock.locked = false;
        refineState.suspended = false;
        advance(performance.now());
        vehicleClock.paused = false;
        // El refinado del visor vuelve a empezar desde cero (la captura usó el mismo path tracer).
        refineControl.poke();
      }
      return url;
    };

    registerViewer({
      snapshotRefined,
      renderNow: () => get().advance(performance.now()),
      invalidate: () => get().invalidate(),
      three: get,
      crossfade: (ms = 260) => {
        const el = overlay.current;
        const { gl, advance } = get();
        if (!el || useStore.getState().ui.reducedMotion) return;
        // Copia del cuadro dentro de la GPU (sin leer píxeles): no frena la placa.
        if (frameCrossfade.available && frameCrossfade.start(ms)) return;
        advance(performance.now());
        const src = gl.domElement;
        if (el.width !== src.width || el.height !== src.height) {
          el.width = src.width;
          el.height = src.height;
        }
        const ctx = el.getContext('2d');
        if (!ctx) return;
        ctx.drawImage(src, 0, 0);
        el.style.transition = 'none';
        el.style.opacity = '1';
        requestAnimationFrame(() =>
          requestAnimationFrame(() => {
            el.style.transition = `opacity ${ms}ms ease-out`;
            el.style.opacity = '0';
          }),
        );
      },
      snapshot,
      camera: () => {
        const { camera, controls } = get();
        const t = (controls as unknown as OrbitImpl | null)?.target;
        return { position: camera.position.toArray() as [number, number, number], target: (t ? t.toArray() : [0, 0, 0]) as [number, number, number] };
      },
      stats: () => {
        const i = get().gl.info;
        return { triangles: lastInfo.current.triangles, calls: lastInfo.current.calls, geometries: i.memory.geometries, textures: i.memory.textures, fps: fps.current.value };
      },
    });
    (window as unknown as { __cam: unknown }).__cam = (x: number, y: number, z: number, tx: number, ty: number, tz: number) => {
      const { camera, controls, invalidate } = get();
      camera.position.set(x, y, z);
      const c = controls as unknown as OrbitImpl | null;
      c?.target.set(tx, ty, tz);
      c?.update();
      invalidate();
    };
    (window as unknown as { __captura: unknown }).__captura = snapshot;
    // Avance manual del render (video cuadro a cuadro, determinístico): solo con ?debug o en el benchmark.
    if (DEBUG || BENCH) Object.assign(window as unknown as Record<string, unknown>, { __advance: (dt: number) => {
        // Relativo al reloj actual: al pasar a 'never', R3F puede dejar el reloj en ms (cuadro pendiente con la marca de requestAnimationFrame).
        const st = get();
        st.advance(st.clock.elapsedTime + dt);
      }, __frameloop: (m: 'always' | 'demand' | 'never') => get().setFrameloop(m), __canvas: () => get().gl.domElement, __refine: refineState, __composer: () => composerRef.current, __scene: () => get().scene, __ao: aoStats });
    if (DEBUG || BENCH) (window as unknown as { __progKeys: unknown }).__progKeys = () => (get().gl.info.programs ?? []).map((pr) => `${pr.name}|${pr.cacheKey}`);
    (window as unknown as { __viewer: unknown }).__viewer = { stats: () => ({ ...get().gl.info.memory, ...lastInfo.current, fps: fps.current.value, frames: fps.current.total, programs: get().gl.info.programs?.length ?? 0, buildMs: buildTimes.slice(), modelTriangles: currentModel.value?.stats.triangles ?? 0, modelMeshes: currentModel.value?.stats.meshes ?? 0, modelKey: currentModel.value?.key ?? '', worker: { ...workerStats } }), camera: () => { const c = get().controls as unknown as OrbitImpl | null; return { position: get().camera.position.toArray(), target: c?.target.toArray(), autoRotate: c?.autoRotate ?? false, autoRotateSpeed: c?.autoRotateSpeed ?? 0, enabled: c?.enabled ?? false }; },
      // Pose de un nodo animado del semi y estado de la animación (pruebas de "Ver en acción").
      node: (name: string) => {
        const n = currentModel.value?.root.getObjectByName(name);
        return n ? { position: n.position.toArray(), rotation: [n.rotation.x, n.rotation.y, n.rotation.z], visible: n.visible } : null;
      },
      anim: () => ({ ...animState.current, actionSeconds: currentModel.value?.actionSeconds ?? 0 }),
      // Puntos de interés del semi en reposo (encuadres de las capturas de verificación).
      anchors: () => ({ ...(currentModel.value?.anchors ?? {}) }),
      // Rectángulo del semi en pantalla (coordenadas normalizadas -1..1, y hacia arriba): para comprobar encuadres.
      screenBox: () => {
        const root = currentModel.value?.root;
        if (!root) return null;
        // Solo mallas visibles (los puntos de polvo escondidos o los granos sin usar no cuentan).
        const box = new THREE.Box3();
        root.updateWorldMatrix(true, true);
        root.traverseVisible((o) => {
          const m = o as THREE.Mesh;
          if (!m.isMesh || m.geometry.userData?.stub) return;
          box.union(new THREE.Box3().setFromObject(m, false));
        });
        if (box.isEmpty()) return null;
        const cam = get().camera;
        cam.updateMatrixWorld();
        const v = new THREE.Vector3();
        const r = { minX: Infinity, maxX: -Infinity, minY: Infinity, maxY: -Infinity };
        for (let i = 0; i < 8; i++) {
          v.set(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z).project(cam);
          r.minX = Math.min(r.minX, v.x); r.maxX = Math.max(r.maxX, v.x); r.minY = Math.min(r.minY, v.y); r.maxY = Math.max(r.maxY, v.y);
        }
        return r;
      },
      // Punto de interés del semi (coordenadas del semi en reposo) proyectado a píxeles CSS de la página.
      anchorPx: (name: string, offset: [number, number, number] = [0, 0, 0]) => {
        const m = currentModel.value;
        const p = m?.anchors[name];
        if (!m || !p) return null;
        m.root.updateWorldMatrix(true, false);
        const cam = get().camera;
        cam.updateMatrixWorld();
        const v = new THREE.Vector3(p[0] + offset[0], p[1] + offset[1], p[2] + offset[2]).applyMatrix4(m.root.matrixWorld).project(cam);
        const r = get().gl.domElement.getBoundingClientRect();
        return { x: r.left + ((v.x + 1) / 2) * r.width, y: r.top + ((1 - v.y) / 2) * r.height, visible: Math.abs(v.x) < 1 && Math.abs(v.y) < 1 && v.z < 1 };
      },
      /** Rectángulo en pantalla (px CSS) del camión visible: semi + tractor (pruebas: que nada lo tape). */
      vehicleRect: () => {
        const box = new THREE.Box3();
        for (const root of get().scene.children) {
          if (!root.visible || !root.userData.vehiculo) continue;
          root.updateWorldMatrix(true, true);
          root.traverseVisible((o) => {
            const m = o as THREE.Mesh;
            if (m.isMesh && !m.geometry.userData?.stub) box.union(new THREE.Box3().setFromObject(m, false));
          });
        }
        if (box.isEmpty()) return null;
        const cam = get().camera;
        cam.updateMatrixWorld();
        const r = get().gl.domElement.getBoundingClientRect();
        let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
        for (let i = 0; i < 8; i++) {
          const v = new THREE.Vector3(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z).project(cam);
          const x = r.left + ((v.x + 1) / 2) * r.width;
          const y = r.top + ((1 - v.y) / 2) * r.height;
          [x0, y0, x1, y1] = [Math.min(x0, x), Math.min(y0, y), Math.max(x1, x), Math.max(y1, y)];
        }
        return { left: Math.max(r.left, x0), top: Math.max(r.top, y0), right: Math.min(r.right, x1), bottom: Math.min(r.bottom, y1) };
      },
      dpr: () => get().gl.getPixelRatio(),
      // Desglose de lo visible: triángulos (con instancias) y si da sombra (la pasada de sombra los vuelve a dibujar).
      breakdown: () => {
        const rows: { name: string; tri: number; inst: number; shadow: boolean; type: string }[] = [];
        get().scene.traverseVisible((o) => {
          const m = o as THREE.Mesh;
          if (!m.isMesh && !(o as THREE.Points).isPoints) return;
          const g = m.geometry as THREE.BufferGeometry & { instanceCount?: number };
          const n = g.index ? g.index.count : g.attributes.position?.count ?? 0;
          const inst = (m as unknown as THREE.InstancedMesh).isInstancedMesh ? (m as unknown as THREE.InstancedMesh).count : g.instanceCount ?? 1;
          let path = o.name || o.type;
          for (let q = o.parent; q && path.length < 60; q = q.parent) if (q.name) path = q.name + '/' + path;
          rows.push({ name: path, tri: Math.round((n / 3) * (Number.isFinite(inst) ? inst : 1)), inst: Number.isFinite(inst) ? inst : 1, shadow: m.castShadow, type: o.type });
        });
        return rows.sort((a, b) => b.tri - a.tri);
      } };
    return () => registerViewer(null);
  }, [overlay]);
  return null;
}

/** Calidad adaptativa (render-kit) conectada al estado de la app, con el nivel inicial según la GPU. */
function Quality() {
  const tier = useStore((s) => s.ui.calidad);
  const locked = useStore((s) => s.ui.calidadFija);
  // En la ruta el camión circula: render continuo, PerformanceMonitor de drei.
  const continuous = useStore((s) => s.ui.env === 'ruta' && s.ui.vehiculo !== 'DETENIDO' && s.ui.vehiculo !== 'ABIERTO');
  const env = useStore((s) => s.ui.env);
  const size = useThree((s) => s.size);
  useEffect(() => {
    if (useStore.getState().ui.calidadFija) return;
    void detectTier().then((d) => {
      (window as unknown as { __gpu: unknown }).__gpu = d;
      const st = useStore.getState();
      // Ya con el primer cuadro en pantalla solo se baja (subir recrearía el postprocesado de golpe).
      if (st.ui.calidadFija) return;
      if (!st.ready || TIERS.indexOf(d.tier) < TIERS.indexOf(st.ui.calidad)) st.setUi({ calidad: d.tier });
    });
  }, []);
  return (
    <AdaptiveQuality
      tier={tier}
      locked={locked}
      continuous={continuous}
      onChange={(t) => useStore.getState().setUi({ calidad: t })}
      isActive={isActive}
      sceneKey={env}
      onResolution={() => composerRef.current?.setSize(size.width, size.height)}
    />
  );
}

/** El controlador del camión existe solo con la ruta a la vista. */
function RouteMount() {
  const ruta = useStore((s) => s.ui.env === 'ruta');
  return ruta ? (
    <Suspense fallback={null}>
      <RouteController />
    </Suspense>
  ) : null;
}

/**
 * Avisa a la UI cuando el semi completo ya está en pantalla. Está dentro del mismo Suspense que la
 * escena y el equipo: sus cuadros solo cuentan cuando todo eso ya se dibuja. Lo que carga después
 * (texturas KTX2, otras escenas) no lo demora.
 */
function ReadySignal() {
  const done = useRef(false);
  const frames = useRef(0);
  useFrame(() => {
    if (done.current || !currentModel.value) return;
    frames.current++;
    markLoad('cuadro', frames.current / 2);
    if (frames.current >= 2) {
      done.current = true;
      (window as unknown as { __readyAt: number }).__readyAt = performance.now();
      useStore.getState().setReady(true);
    }
  });
  return null;
}

export function Viewer() {
  const overlay = useRef<HTMLCanvasElement>(null);
  const mobile = typeof window !== 'undefined' && window.matchMedia('(max-width: 900px)').matches;
  return (
    <div className="viewer">
      <Canvas
        shadows={{ type: THREE.PCFSoftShadowMap }}
        dpr={[1, mobile ? 1.75 : 2]}
        frameloop="demand"
        performance={{ min: 1, max: 1, debounce: 400 }}
        gl={{ antialias: false, powerPreference: 'high-performance', toneMapping: THREE.NoToneMapping, stencil: false, alpha: false }}
        camera={{ fov: FOV, near: 0.25, far: 900, position: [12, 4.2, 12.5] }}
        onCreated={({ gl }) => {
          gl.setClearColor('#e3ddd3');
          // Fuera de ?debug no se pide el registro de compilación de cada programa: esa consulta
          // espera a que el driver termine de compilar y trababa el primer uso de cada material.
          gl.debug.checkShaderErrors = DEBUG || import.meta.env.DEV;
        }}
      >
        <Quality />
        <Suspense fallback={null}>
          <Scene />
          <TrailerObject />
          <Tractor />
          <Hotspots />
          {/* Dentro del mismo Suspense: el equipo aparece ya con su tono final, sin destello. */}
          <Effects />
          <ReadySignal />
        </Suspense>
        <CameraRig />
        <Bridge overlay={overlay} />
        <Preloader />
        <RouteMount />
        {DEBUG ? (
          <Suspense fallback={null}>
            <PerfOverlay />
          </Suspense>
        ) : null}
      </Canvas>
      <canvas ref={overlay} className="viewer-fade" aria-hidden="true" />
      <SceneVeil />
    </div>
  );
}

/**
 * Velo de transición: si se pide una escena que todavía no terminó de prepararse, el visor se
 * funde enseguida a un fondo neutro con un indicador (nunca queda la escena vieja congelada) y se
 * descubre con un fundido cuando la nueva está lista.
 */
function SceneVeil() {
  const on = useStore((s) => s.ui.cargandoEntorno);
  return (
    <div className={`scene-veil ${on ? 'is-on' : ''}`} aria-hidden="true" data-testid="velo-escena">
      <span className="scene-veil-spin" />
    </div>
  );
}
