import { useEffect, useMemo, useRef, useState } from 'react';
import { addAfterEffect, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { safeCompileAsync } from '../render-kit/compile';
import { useStore } from '../state/store';
import { getFamily } from '../machines/registry';

import { applyPlateTextures, getMaterials, setMachineColors } from './materials';
import { brandDecal } from './textures';
import { isSeederModel, runtime, type AnyModel } from './runtime';
import brand from '../config/brand.json';
import { translate } from '../i18n';
import { prefersReducedMotion } from './motion';
import { captureState } from './capture';
import { refineState } from '../render-kit/refine';
import { snapshotFade } from '../render-kit/screenFade';
import { useLoadPhase } from './loadPhase';
import { GLB_ENABLED, loadFull, machineGroups, mark, startGlbLoading, useGlb } from './glb/library';

/** distancia (m) hasta la que un cuerpo de siembra usa el detalle completo, por calidad */
const LOD_DIST = { high: 12, medium: 8, low: 5 } as const;

function isLight(hex: string): boolean {
  const c = new THREE.Color(hex);
  return c.r * 0.3 + c.g * 0.59 + c.b * 0.11 > 0.55;
}

/** Ancho de trabajo dibujado (para decidir si se reencuadra al cambiar una opción). */
function widthOf(m: AnyModel): number {
  if (isSeederModel(m)) return m.layout.barLength;
  const b = m.box(false);
  return b.max.x - b.min.x;
}

/** Monta el modelo imperativo de la sembradora y lo reconstruye sólo si cambia un parámetro geométrico. */
export function MachineView() {
  const config = useStore((s) => s.config);
  const logoUrl = useStore((s) => s.logoUrl);
  const detail = useStore((s) => s.detail);
  const lang = useStore((s) => s.lang);
  const group = useRef<THREE.Group>(null);
  const { invalidate, gl, camera, scene } = useThree();
  const family = getFamily(config.family);
  // etapa de la biblioteca GLB de la marca (procedural → LOD2 → completo): cada etapa reconstruye la máquina
  const glbStage = useGlb((s) => (s.failed ? 'none' : s.stages[config.family] ?? 'none'));
  const glbFailed = useGlb((s) => s.failed);
  const glbManifest = useGlb((s) => s.manifest);
  // la biblioteca de la máquina activa se pide enseguida (los buffers ya vienen en camino desde el arranque)
  useEffect(() => {
    startGlbLoading(config.family);
  }, [config.family]);
  // primera máquina: se espera el LOD2 (llega en ~1 s) en vez de armar primero la procedural y reemplazarla;
  // si tarda más de 4 s, se muestra la procedural igual
  const [waitedOut, setWaitedOut] = useState(false);
  useEffect(() => {
    const id = window.setTimeout(() => setWaitedOut(true), 4000);
    return () => window.clearTimeout(id);
  }, []);
  const waitGlb = !runtime.model && GLB_ENABLED && !glbFailed && !waitedOut && (!glbManifest || (glbStage === 'none' && machineGroups(config.family).length > 0));
  const quality = useStore((s) => s.quality);
  const sig = waitGlb ? 'wait' : `${family.id}:${family.signature(config)}|${glbStage}|${quality}`;
  const stageRef = useRef(glbStage);
  const mats = useMemo(() => getMaterials(), []);

  useEffect(() => {
    applyPlateTextures(new THREE.TextureLoader());
  }, []);

  // Reconstrucción geométrica (los cuerpos se deslizan desde su posición anterior).
  // Se construye por pasos con un presupuesto de pocos ms por cuadro; la máquina anterior sigue en
  // pantalla hasta que la nueva está lista, así ningún cuadro se traba al cambiar una opción.
  const job = useRef<{ model: AnyModel; steps: Iterator<void>; cpu: number; maxSlice: number; fade: boolean } | null>(null);
  useEffect(() => {
    if (sig === 'wait') return;
    const prev = runtime.model;
    // cambio de etapa de carga (no de opción): el modelo nuevo entra con un fundido de 300 ms
    const fade = stageRef.current !== glbStage && !!prev;
    stageRef.current = glbStage;
    const building = !!job.current;
    if (job.current) {
      job.current.model.dispose(); // se descarta la construcción a medio hacer
      job.current = null;
    }
    const cfg = useStore.getState().config;
    // agregar o quitar un surco: sólo cantidad de instancias, matrices y mangueras (sin reconstruir)
    if (prev && isSeederModel(prev) && !building && !fade && prev.canUpdateRows(cfg)) {
      const t0 = performance.now();
      const w0 = prev.layout.barLength;
      prev.applyRows(cfg);
      runtime.lastRebuildMs = runtime.lastRebuildMaxSliceMs = performance.now() - t0;
      const st = useStore.getState();
      if (Math.abs(prev.layout.barLength - w0) > 0.2 && st.scene !== 'field' && !st.detail) window.setTimeout(() => useStore.getState().focus('overview'), 450);
      runtime.modelVersion++;
      invalidate();
      return;
    }
    if (prev && family.createSteps) {
      const j = family.createSteps(cfg, mats, prev as never);
      job.current = { model: j.model as AnyModel, steps: j.steps, cpu: 0, maxSlice: 0, fade };
      invalidate();
      return;
    }
    const t0 = performance.now();
    mark('model-build-start');
    const m = family.create(cfg, mats, prev as never) as unknown as AnyModel;
    m.setContext(useStore.getState().scene);
    runtime.lastRebuildMs = performance.now() - t0;
    runtime.lastRebuildMaxSliceMs = runtime.lastRebuildMs;
    mark('model-built');
    swapIn(m, prev);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sig]);

  const swapIn = (m: AnyModel, prev: AnyModel | null) => {
    runtime.modelVersion++;
    group.current?.add(m.root);
    if (prev) {
      // pasar la calcomanía actual al modelo nuevo
      m.setDecal(decalTex.current);
      prev.dispose();
    }
    runtime.model = m;
    if (!prev) {
      useStore.getState().requestCam(useStore.getState().scene === 'field' ? 'ground' : 'front34', true);
      runtime.readyAt = performance.now();
    }
    // marcas de carga y siguiente etapa, después del primer cuadro dibujado con este modelo
    const fam = useStore.getState().config.family;
    const stage = useGlb.getState().failed ? 'none' : useGlb.getState().stages[fam] ?? 'none';
    const off = addAfterEffect(() => {
      off();
      if (!useStore.getState().viewerReady) useStore.getState().setViewerReady(true);
      if (stage === 'lod2') {
        mark('lod2-visible');
        loadFull(fam);
      } else if (stage === 'full') {
        mark('lod2-visible');
        mark('lod0-visible');
      } else if (!GLB_ENABLED || useGlb.getState().failed) {
        mark('lod2-visible');
      }
      if (performance.getEntriesByName('lod2-visible').length && !useLoadPhase.getState().visible) {
        useLoadPhase.setState({ visible: true });
        const ric = (window as unknown as { requestIdleCallback?: (f: () => void, o?: object) => void }).requestIdleCallback;
        (ric ?? ((f: () => void) => setTimeout(f, 50)))(() => {
          mark('interactive');
          useLoadPhase.setState({ interactive: true });
          runtime.invalidate();
        }, { timeout: 1000 });
      }
    });
    // si cambió el ancho (surcos, espaciado, modelo, transporte), reencuadrar la máquina entera
    if (prev && (isSeederModel(m) && isSeederModel(prev) ? Math.abs(m.layout.barLength - prev.layout.barLength) > 0.2 || m.layout.transport !== prev.layout.transport : Math.abs(widthOf(m) - widthOf(prev)) > 0.2)) {
      const st = useStore.getState();
      if (st.scene !== 'field' && !st.detail) window.setTimeout(() => useStore.getState().focus('overview'), 450);
    }
    invalidate();
  };

  // consume la construcción pendiente: hasta BUDGET ms por cuadro
  useFrame(() => {
    const j = job.current;
    if (!j) return;
    const BUDGET = 6;
    const t0 = performance.now();
    let done = false;
    while (performance.now() - t0 < BUDGET) {
      const s0 = performance.now();
      const r = j.steps.next();
      j.maxSlice = Math.max(j.maxSlice, performance.now() - s0);
      if (r.done) {
        done = true;
        break;
      }
    }
    j.cpu += performance.now() - t0;
    if (done) {
      job.current = null;
      runtime.lastRebuildMs = j.cpu;
      runtime.lastRebuildMaxSliceMs = j.maxSlice;
      if (j.fade) {
        // 1) compilar los materiales nuevos (piezas GLB) fuera de cuadro, contra un destino de media precisión
        //    como el del compositor; 2) copiar el cuadro actual justo después de dibujarlo y cambiar el modelo
        //    debajo de un fundido de 300 ms
        const rt = new THREE.WebGLRenderTarget(64, 64, { type: THREE.HalfFloatType, depthBuffer: true });
        const prevRT = gl.getRenderTarget();
        gl.setRenderTarget(rt);
        const compiled = safeCompileAsync(gl, j.model.root, camera, scene);
        gl.setRenderTarget(prevRT);
        void compiled.then(() => {
          rt.dispose();
          const off = addAfterEffect(() => {
            off();
            snapshotFade(gl.domElement, 300);
            swapIn(j.model, runtime.model);
          });
          invalidate();
        });
      } else swapIn(j.model, runtime.model);
    } else invalidate();
  }, -1);

  useEffect(
    () => () => {
      job.current?.model.dispose();
      job.current = null;
      runtime.model?.dispose();
      runtime.model = null;
    },
    [],
  );

  // Colores: sin reconstruir
  useEffect(() => {
    setMachineColors(config.colors.main, config.colors.accent);
    invalidate();
  }, [config.colors.main, config.colors.accent, invalidate]);

  // Calcomanías de marca / logo / texto
  const decalTex = useRef<THREE.Texture | null>(null);
  const modelName = translate(lang, `models.${config.model}.name`);
  useEffect(() => {
    let cancelled = false;
    const make = (img: HTMLImageElement | null) => {
      if (cancelled) return;
      const tex = brandDecal({
        brandName: brand.name,
        model: modelName,
        text: config.text,
        logo: img,
        accent: config.colors.accent,
        light: !isLight(config.colors.main),
      });
      const old = decalTex.current;
      decalTex.current = tex;
      runtime.model?.setDecal(tex);
      old?.dispose();
      invalidate();
    };
    if (logoUrl) {
      const img = new Image();
      img.onload = () => make(img);
      img.onerror = () => make(null);
      img.src = logoUrl;
    } else {
      // esperar a que la tipografía esté lista para el canvas
      (document.fonts?.ready ?? Promise.resolve()).then(() => make(null));
    }
    return () => {
      cancelled = true;
    };
  // sin `sig`: reconstruir la máquina no regenera la calcomanía (el modelo nuevo recibe la actual)
  }, [logoUrl, config.text, config.colors.accent, config.colors.main, modelName, invalidate]);

  useFrame((state, dt) => {
    const m = runtime.model;
    if (!m) return;
    const st = useStore.getState();
    const target = st.pose === 'transport' ? 1 : 0;
    // plegado/desplegado en 3,5 s de tiempo real (cada fase con easing); dt hasta 0,25 s para que
    // con pocos FPS no se estire la animación
    const speed = prefersReducedMotion() ? 1 : 1 / 3.5;
    // nivel de detalle de los cuerpos de siembra según la distancia (todos completos al refinar/capturar)
    if (isSeederModel(m) && m.updateLod(state.camera.position, LOD_DIST[st.quality], refineState.pending || refineState.force)) {
      refineState.restart = true;
      invalidate();
    }
    if (captureState.lock) return;
    // máquinas nuevas: la escena define el vehículo y si trabaja (Campo + reproducir)
    if (!isSeederModel(m)) {
      if (m.userData_scene !== st.scene) {
        m.userData_scene = st.scene;
        m.setContext(st.scene);
      }
      m.working = st.scene === 'field' && st.sowing && !st.detail;
    }
    const moving = m.update(Math.min(dt, 0.25) * runtime.timeScale, target, runtime.distance, speed);
    if (moving) {
      runtime.animTick++;
      invalidate();
    }
  });

  return <group ref={group} visible={!detail} />;
}
