/**
 * Refinado por path tracing (opción A, calidad alta de escritorio).
 *
 * A los `idleMs` de quietud: carga el módulo (import dinámico, una sola vez), arma la escena
 * del path tracer si cambió algo más que la cámara (BVH en un worker), y suma muestras cuadro a
 * cuadro. La imagen trazada entra con un fundido por encima del cuadro rasterizado, dentro del
 * EffectComposer y antes del revelado (mismos colores). Cualquier interacción la corta en el
 * mismo cuadro: el peso vuelve a 0 y ese cuadro ya es el rasterizado (sin parpadeo).
 */
import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { EffectPass, type EffectComposer, type Pass } from 'postprocessing';
import { PTBlendPass } from './ptBlendPass';
import { refineControl, refineState, sameMatrix } from './ProgressiveRefine';
import type { PathTraceRefiner, PTSource } from './pathTraceRefiner';

export interface PathTraceRefineProps {
  enabled: boolean;
  isBusy: () => boolean;
  /** Escena a trazar (se pide recién cuando hace falta armarla). */
  source: () => PTSource | null;
  /** Cambia si cambió algo además de la cámara (modelo, colores, visibilidad, animaciones). */
  signature: () => string;
  /** Firma de materiales: si solo cambia esta, alcanza con actualizar materiales. */
  materialSignature?: () => string;
  getComposer: () => EffectComposer | null;
  maxSamples?: number;
  idleMs?: number;
}

let refinerPromise: Promise<PathTraceRefiner> | null = null;

/** Una sola pasada de mezcla (la usan el visor y las capturas). */
export const ptBlend = new PTBlendPass();

/** Ubica la pasada de mezcla justo antes del revelado (exposición, tone mapping...). */
export function placeBlendPass(composer: EffectComposer | null): void {
  if (!composer) return;
  const passes = composer.passes as Pass[];
  const at = passes.findIndex((p) => p instanceof EffectPass);
  const cur = passes.indexOf(ptBlend);
  if (at < 0 || (cur >= 0 && cur === at - 1)) return;
  if (cur >= 0) composer.removePass(ptBlend);
  composer.addPass(ptBlend, (composer.passes as Pass[]).findIndex((p) => p instanceof EffectPass));
}

/**
 * Captura con path tracing: arma la escena si hace falta, suma muestras con la cámara de la
 * captura hasta `maxMs` y deja la mezcla lista para el cuadro siguiente. Devuelve las muestras.
 */
export async function pathTraceForCapture(gl: THREE.WebGLRenderer, camera: THREE.Camera, src: () => PTSource | null, sig: string, composer: EffectComposer | null, maxMs: number, onProgress?: (p: number) => void): Promise<number> {
  const r = await loadRefiner(gl);
  if (sig !== r.signature) {
    const s = src();
    if (!s) return 0;
    if (!(await r.build(s, camera, sig))) return 0;
  } else r.refreshMaterials();
  await r.compiled();
  r.restart(camera);
  r.pt.tiles.set(1, 1);
  const t0 = performance.now();
  try {
    while (performance.now() - t0 < maxMs) {
      r.sample();
      onProgress?.(Math.min(1, (performance.now() - t0) / maxMs));
      await new Promise<void>((res) => requestAnimationFrame(() => res()));
    }
  } finally {
    r.pt.tiles.set(2, 2);
  }
  placeBlendPass(composer);
  ptBlend.map = r.texture;
  // Con pocas muestras se mezcla con el cuadro rasterizado (sin ruido visible).
  const k = Math.min(1, Math.max(0, (r.samples - 8) / 112));
  ptBlend.weight = k * k * (3 - 2 * k);
  return r.samples;
}

/** El módulo de path tracing se descarga recién acá (primera vez que se usa). */
export function loadRefiner(gl: THREE.WebGLRenderer): Promise<PathTraceRefiner> {
  if (!refinerPromise) refinerPromise = import('./pathTraceRefiner').then((m) => new m.PathTraceRefiner(gl));
  return refinerPromise;
}

type Phase = 'idle' | 'loading' | 'building' | 'sampling' | 'done';

export function PathTraceRefine({ enabled, isBusy, source, signature, materialSignature, getComposer, maxSamples = 400, idleMs = 800 }: PathTraceRefineProps) {
  const gl = useThree((s) => s.gl);
  const camera = useThree((s) => s.camera);
  const invalidate = useThree((s) => s.invalidate);
  const pass = ptBlend;
  const st = useRef({ phase: 'idle' as Phase, lastChange: performance.now(), token: 0, refiner: null as PathTraceRefiner | null, startMatrix: new THREE.Matrix4(), startProj: new THREE.Matrix4(), fade: 0, matSig: '', prep: null as Promise<boolean> | null, prepSig: '' });

  /**
   * Deja el path tracer listo para la configuración actual sin trabar el hilo principal: módulo,
   * escena armada en el worker (BVH incluida), texturas subidas y shader compilado de forma
   * asíncrona. Una sola preparación a la vez; si mientras tanto cambió la escena, se repite.
   */
  const prepare = (): Promise<boolean> => {
    const s = st.current;
    if (s.prep) return s.prep;
    const run = async (): Promise<boolean> => {
      const show = (p: number) => {
        refineState.pt = `preparando ${Math.round(p * 100)} %`;
      };
      show(0);
      const r = s.refiner ?? (s.refiner = await loadRefiner(gl));
      if (/[?&]debug/.test(window.location.search)) (window as unknown as { __pt: unknown }).__pt = r;
      for (let tries = 0; tries < 3; tries++) {
        const sig = signature();
        if (sig === r.signature && !r.compiling) {
          const b = r.lastBuild;
          refineState.pt = `listo · worker ${Math.round(b.ms)} ms · tramo máx ${b.maxStepMs.toFixed(1)} ms${b.steps.length ? ` (${b.steps.join(', ')})` : ''}`;
          return true;
        }
        if (sig !== r.signature) {
          const src = source();
          if (!src) return false;
          show(0.05);
          const ok = await r.build(src, camera, sig, show, () => !enabledRef.current);
          if (!ok) return false;
          s.matSig = materialSignature?.() ?? '';
        }
        await r.compiled(show);
      }
      const b = r.lastBuild;
      refineState.pt = signature() === r.signature ? `listo · worker ${Math.round(b.ms)} ms · tramo máx ${b.maxStepMs.toFixed(1)} ms${b.steps.length ? ` (${b.steps.join(', ')})` : ''}` : '';
      return signature() === r.signature;
    };
    s.prep = run()
      .catch((e) => {
        console.warn('[render-kit] path tracing no disponible', e);
        refineState.pt = 'no disponible';
        s.lastChange = performance.now() + 60_000;
        return false;
      })
      .finally(() => {
        s.prep = null;
      });
    return s.prep;
  };
  const enabledRef = useRef(enabled);
  enabledRef.current = enabled;

  // Preparación en segundo plano: en un momento ocioso después de la primera interacción.
  useEffect(() => {
    if (!enabled) return;
    let idle = 0;
    const w = window as unknown as { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number; cancelIdleCallback?: (id: number) => void };
    const go = () => {
      off();
      const cb = () => {
        if (enabledRef.current) void prepare();
      };
      idle = w.requestIdleCallback ? w.requestIdleCallback(cb, { timeout: 4000 }) : window.setTimeout(cb, 1500);
    };
    const evs = ['pointerdown', 'keydown', 'wheel', 'touchstart'];
    const off = () => evs.forEach((e) => window.removeEventListener(e, go));
    evs.forEach((e) => window.addEventListener(e, go, { passive: true, once: true }));
    return () => {
      off();
      if (idle) (w.cancelIdleCallback ?? window.clearTimeout)(idle);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled]);

  const placePass = () => placeBlendPass(getComposer());

  const cut = (why?: unknown) => {
    const s = st.current;
    refineState.lastCut = typeof why === 'string' ? why : why ? 'interacción' : 'cambio de estado';
    s.token++;
    s.lastChange = performance.now();
    s.fade = 0;
    if (pass.weight > 0) {
      pass.weight = 0;
      invalidate();
    }
    if (s.phase !== 'idle') s.phase = 'idle';
    if (refineState.mode === 'path tracing') {
      refineState.mode = 'tiempo real';
      refineState.samples = 0;
      refineState.refining = false;
      refineState.note = '';
    }
  };

  useEffect(() => {
    const el = gl.domElement;
    refineControl.listeners.add(cut);
    el.addEventListener('pointerdown', cut);
    el.addEventListener('wheel', cut, { passive: true });
    window.addEventListener('keydown', cut);
    return () => {
      refineControl.listeners.delete(cut);
      el.removeEventListener('pointerdown', cut);
      el.removeEventListener('wheel', cut);
      window.removeEventListener('keydown', cut);
      const composer = getComposer();
      if (composer && composer.passes.includes(pass)) composer.removePass(pass);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gl]);

  useEffect(() => {
    if (!enabled) cut('apagado');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled]);

  // Arranque a los idleMs de quietud.
  useEffect(() => {
    if (!enabled) return;
    const id = window.setInterval(() => {
      const s = st.current;
      if (s.phase !== 'idle' || refineState.suspended || isBusy() || document.hidden) return;
      if (performance.now() - s.lastChange < idleMs) return;
      const token = ++s.token;
      s.phase = 'loading';
      s.startMatrix.copy(camera.matrixWorld);
      s.startProj.copy(camera.projectionMatrix);
      void (async () => {
        try {
          s.phase = 'building';
          // Preparado de antemano (lo normal): arranca en el acto. Si no, se prepara ahora, en tramos.
          const ok = await prepare();
          const r = s.refiner;
          if (!ok || !r || token !== s.token) {
            if (s.phase === 'building') s.phase = 'idle';
            return;
          }
          if (materialSignature && materialSignature() !== s.matSig) {
            s.matSig = materialSignature();
            r.refreshMaterials();
          }
          r.restart(camera);
          placePass();
          pass.map = r.texture;
          s.phase = 'sampling';
          s.fade = 0;
          refineState.mode = 'path tracing';
          refineState.note = '';
          refineState.refining = true;
          refineState.samples = 0;
          refineState.target = maxSamples;
          invalidate();
        } catch (e) {
          console.warn('[render-kit] path tracing no disponible', e);
          s.phase = 'idle';
          s.lastChange = performance.now() + 60_000;
        }
      })();
    }, 150);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, idleMs, maxSamples]);

  // Antes del EffectComposer (prioridad 1): una muestra por cuadro, o cortar si algo se movió.
  useFrame(() => {
    const s = st.current;
    // Mientras una captura usa el path tracer, este no toca nada.
    if (refineState.suspended) return;
    if (s.phase !== 'sampling' && s.phase !== 'done') return;
    if (!sameMatrix(camera.matrixWorld, s.startMatrix) || !sameMatrix(camera.projectionMatrix, s.startProj)) {
      cut('cámara');
      return;
    }
    if (isBusy()) {
      cut('ocupado');
      return;
    }
    const r = s.refiner;
    if (!r) return;
    placePass();
    if (s.phase === 'sampling') {
      r.sample();
      const n = r.samples;
      refineState.samples = Math.floor(n);
      refineState.progress = n / maxSamples;
      refineState.note = '';
      // Entra a medida que baja el ruido: con pocas muestras domina el cuadro rasterizado (limpio)
      // y a las ~120 muestras (unos 2 s con GPU) ya es todo path tracing (filtrado).
      const k = Math.min(1, Math.max(0, (n - 8) / 112));
      s.fade = Math.max(s.fade, k * k * (3 - 2 * k));
      pass.weight = s.fade;
      if (n >= maxSamples && s.fade >= 1) {
        s.phase = 'done';
        refineState.refining = false;
      } else invalidate();
    } else {
      pass.weight = 1;
    }
  }, 0.5);

  return null;
}
