import { EffectComposer, N8AO, Bloom, ToneMapping, SMAA, FXAA, HueSaturation, BrightnessContrast, Vignette } from '@react-three/postprocessing';
import { ToneMappingMode, type EffectComposer as ComposerImpl } from 'postprocessing';
import { useEffect, useRef } from 'react';
import { useStore } from '@/state/store';
import { Exposure, type ExposureEffect } from '@/render-kit/post/Exposure';
import { tierSettings } from '@/render-kit/quality/tiers';
import { composerRef } from './composerRef';
import { FrameCrossfade, frameCrossfade } from '@/render-kit/transition/FrameCrossfade';
import { ProgressiveRefine, refineControl, refineState } from '@/render-kit/refine/ProgressiveRefine';
import { PathTraceRefine, placeBlendPass, ptBlend } from '@/render-kit/refine/PathTraceRefine';
import { studioPTMaterialSignature, studioPTSignature, studioPTSource } from './ptSource';
import { isActive } from './activity';
import type { OrbitControls as OrbitImpl } from 'three-stdlib';
import { useFrame, useThree } from '@react-three/fiber';

/**
 * Postprocesado de fotografía de producto, por nivel de calidad:
 *  - alto: oclusión ambiental (N8AO) + SMAA + bloom muy sutil (solo luces encendidas y
 *    brillos fuertes) + viñeta leve;
 *  - medio: N8AO a media resolución + SMAA;
 *  - bajo: solo FXAA.
 * En todos: tone mapping AgX con una corrección leve de contraste y saturación (AgX solo
 * lava los colores RAL). Los parámetros no cambian con la escena: si cambiaran, el AO se
 * recrearía y compilaría sus shaders justo al cambiar de escena (un tirón).
 */
/** Celulares y tablets: sin path tracing (opción B). */
const MOBILE = typeof window !== 'undefined' && !!window.matchMedia?.('(max-width: 900px), (pointer: coarse)').matches;

const PT_FORCED = typeof window !== 'undefined' && /[?&]pt=1/.test(window.location.search);

/** Exposición calibrada por escena (se aplica por uniform: no recompila nada). */
export const SCENE_EXPOSURE: Record<string, number> = { estudio: 1, exterior: 1.02, ruta: 1.02 };

export default function Effects() {
  const calidad = useStore((s) => s.ui.calidad);
  const post = tierSettings(calidad).post;
  const exposure = useRef<ExposureEffect>(null);
  const env = useStore((s) => s.ui.env);
  useEffect(() => {
    if (exposure.current) exposure.current.exposure = SCENE_EXPOSURE[env] ?? 1;
  }, [env]);
  // Cualquier cambio de estado (configuración, colores, escena, modelo nuevo) corta el refinado.
  useEffect(
    () =>
      useStore.subscribe((s, prev) => {
        // Cambios que no tocan la imagen (progreso de la captura) no cortan el refinado.
        const changed = [
          s.config !== prev.config && 'config',
          s.anim !== prev.anim && 'anim',
          s.camera !== prev.camera && 'cámara',
          s.modelVersion !== prev.modelVersion && 'modelo',
          s.ui.env !== prev.ui.env && 'escena',
          s.ui.tractor !== prev.ui.tractor && 'tractor',
          s.ui.luces !== prev.ui.luces && 'luces',
          s.ui.calidad !== prev.ui.calidad && 'calidad',
          s.activeHotspot !== prev.activeHotspot && 'punto',
          s.ui.modal !== prev.ui.modal && 'modal',
        ].filter(Boolean);
        if (!changed.length) return;
        refineControl.poke();
        refineState.lastCut = `cambio de ${changed.join(', ')}`;
      }),
    [],
  );
  // Refinado al quedarse quieto: en la ruta, solo con el camión detenido; profundidad de campo solo en el estudio.
  const refine = tierSettings(calidad).refine;
  const vehiculo = useStore((s) => s.ui.vehiculo);
  const modal = useStore((s) => !!s.ui.modal);
  const stopped = env !== 'ruta' || vehiculo === 'DETENIDO' || vehiculo === 'ABIERTO';
  const controls = useThree((s) => s.controls) as unknown as OrbitImpl | null;
  const settings = { ...refine, aperture: env === 'estudio' ? refine.aperture : 0 };
  // Opción A: path tracing en calidad alta de escritorio, en el estudio (el predio y la ruta usan
  // pisos y objetos que ubica un shader, que el path tracer no ejecuta). Opción B (acumulación con
  // sombras suaves, antialiasing temporal y AO) en los demás casos.
  const scene = useThree((s) => s.scene);
  // El shader del path tracer es enorme: solo se usa si la GPU lo compila en paralelo (sin trabar el
  // hilo principal). Si no, en ese equipo queda la opción B. ?pt=1 lo fuerza (pruebas).
  const gl = useThree((s) => s.gl);
  const parallel = PT_FORCED || gl.extensions.has('KHR_parallel_shader_compile');
  useEffect(() => {
    if (!parallel) refineState.pt = 'no disponible: la GPU no compila en paralelo (se usa la opción B)';
  }, [parallel]);
  const pathTrace = calidad === 'alta' && env === 'estudio' && !MOBILE && parallel;
  const busy = () => isActive() || frameCrossfade.active || !!useStore.getState().ui.cargandoEntorno;
  // Con Bloom, la pasada de mezcla queda siempre antes del revelado limpiando NaN/Inf: un solo
  // píxel inválido se desparrama por el desenfoque del Bloom y deja toda la imagen negra.
  useEffect(() => {
    ptBlend.guard = post === 'alto';
  }, [post]);
  useFrame(() => {
    if (post === 'alto') placeBlendPass(composerRef.current);
  });
  return (
    <>
      <FrameCrossfade />
      <ProgressiveRefine enabled={stopped && !modal && !pathTrace} settings={settings} isBusy={busy} focus={() => controls?.target ?? null} />
      <PathTraceRefine enabled={pathTrace && !modal} isBusy={busy} source={() => studioPTSource(scene)} signature={studioPTSignature} materialSignature={studioPTMaterialSignature} getComposer={() => composerRef.current} maxSamples={400} />
      <EffectComposer
        ref={(c) => {
          composerRef.current = c as ComposerImpl | null;
        }}
        multisampling={0}
        enableNormalPass={false}
      >
        {post === 'bajo' ? <></> : <N8AO aoRadius={0.3} intensity={1.6} distanceFalloff={0.6} quality={post === 'alto' ? 'medium' : 'performance'} halfRes={post !== 'alto'} />}
        {post === 'alto' ? <Bloom intensity={0.32} luminanceThreshold={1.15} luminanceSmoothing={0.15} mipmapBlur /> : <></>}
        <Exposure ref={exposure} />
        <ToneMapping mode={ToneMappingMode.AGX} />
        <HueSaturation saturation={0.22} />
        <BrightnessContrast brightness={-0.02} contrast={0.16} />
        {post === 'alto' ? <Vignette offset={0.32} darkness={0.32} /> : <></>}
        {post === 'bajo' ? <FXAA /> : <SMAA />}
      </EffectComposer>
    </>
  );
}
