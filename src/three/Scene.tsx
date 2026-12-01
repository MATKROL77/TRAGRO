import { useEffect, useRef, useState, type ComponentType } from 'react';
import type * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { useStore, type EnvId } from '@/state/store';
import { setCargoDust, setCargoScene } from './cargoFx';
import { tierSettings } from '@/render-kit/quality/tiers';
import { Studio } from './Studio';
import { viewer } from './viewerApi';
import { isSceneReady, onSceneReady } from './sceneReady';

type Outdoor = 'exterior' | 'ruta';
type SceneComp = ComponentType<{ visible: boolean }>;

/** Carga (code-splitting) y prepara una escena al aire libre. */
async function loadScene(id: Outdoor, gl: THREE.WebGLRenderer, camera: THREE.Camera): Promise<SceneComp> {
  if (id === 'exterior') {
    const mod = await import('./Exterior');
    await mod.prepareExterior(gl, camera);
    return mod.default;
  }
  const mod = await import('./Route');
  await mod.prepareRoute(gl, camera, tierSettings(useStore.getState().ui.calidad).vegetation);
  return mod.default;
}

/**
 * Escenas del visor. El estudio está siempre montado; Exterior (predio de acopio) y Ruta se
 * preparan en momentos ociosos (ver Preloader) y, una vez listas, quedan montadas: cambiar
 * de escena solo alterna visibilidad y entorno (sin descargas, sin armar geometría ni
 * compilar). Si el usuario pide una escena que todavía no está lista, se prepara en el acto.
 */
export function Scene() {
  const env = useStore((s) => s.ui.env);
  const gl = useThree((s) => s.gl);
  const camera = useThree((s) => s.camera);
  const invalidate = useThree((s) => s.invalidate);
  const [shown, setShown] = useState<EnvId>('estudio');
  const comps = useRef<Partial<Record<Outdoor, SceneComp>>>({});
  const [, force] = useState(0);
  // Polvo de la descarga solo en calidad alta y media.
  const calidad = useStore((s) => s.ui.calidad);
  useEffect(() => {
    setCargoDust(calidad !== 'baja');
    invalidate();
  }, [calidad, invalidate]);

  // Medición del cambio de escena: desde el pedido hasta el primer cuadro con la escena nueva.
  const pending = useRef<{ to: EnvId; t0: number; veil: boolean; tApply?: number; frames: number } | null>(null);
  useFrame(() => {
    const p = pending.current;
    if (!p) return;
    p.frames++;
    if (shown !== p.to) return;
    pending.current = null;
    const tFrame = performance.now();
    requestAnimationFrame(() => {
      const now = performance.now();
      const log = ((window as unknown as { __cambiosEscena?: { a: EnvId; ms: number; velo: boolean; app: number; cuadro: number; cuadros: number }[] }).__cambiosEscena ??= []);
      // app: del clic a la escena nueva montada; cuadro: lo que tarda en dibujarse ese primer cuadro.
      log.push({ a: p.to, ms: Math.round(now - p.t0), velo: p.veil, app: Math.round((p.tApply ?? tFrame) - p.t0), cuadro: Math.round(now - tFrame), cuadros: p.frames });
    });
  });

  useEffect(() => {
    let cancelled = false;
    const ready = env === 'estudio' || !!comps.current[env as Outdoor];
    if (env !== shown) pending.current = { to: env, t0: performance.now(), veil: !ready, frames: 0 };
    const apply = (next: EnvId) => {
      if (cancelled) return;
      // Con el velo puesto (escena que se preparó en el acto) el velo hace la transición; si no,
      // fundido cruzado desde el último cuadro.
      if (ready) viewer()?.crossfade(650);
      if (pending.current) pending.current.tApply = performance.now();
      setCargoScene(next);
      setShown(next);
      invalidate();
    };
    if (env === 'estudio') {
      if (shown !== 'estudio') apply('estudio');
      return;
    }
    const id = env;
    // Ya preparada y montada (lo normal): el cambio es inmediato. Antes pasaba igual por import() y
    // prepare…(), promesas ya resueltas que igual tardaban unos cuadros en volver.
    if (comps.current[id]) {
      apply(id);
      return;
    }
    useStore.getState().setUi({ cargandoEntorno: true });
    loadScene(id, gl, camera)
      .then((C) => {
        comps.current[id] = C;
        force((n) => n + 1);
        apply(id);
      })
      .catch((e) => {
        console.error(`[configurador] no se pudo cargar la escena ${id}`, e);
        if (!cancelled) useStore.getState().setUi({ env: 'estudio' });
      })
      .finally(() => useStore.getState().setUi({ cargandoEntorno: false }));
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [env, gl]);

  // Si el Preloader ya dejó lista una escena, se monta oculta.
  useEffect(() => {
    const mount = (id: Outdoor) => {
      if (comps.current[id]) return;
      void (id === 'exterior' ? import('./Exterior').then((m) => m.isExteriorReady() && m.default) : import('./Route').then((m) => m.isRouteReady() && m.default)).then((C) => {
        if (!C || comps.current[id]) return;
        comps.current[id] = C;
        force((n) => n + 1);
      });
    };
    for (const id of ['exterior', 'ruta'] as const) if (isSceneReady(id)) mount(id);
    return onSceneReady((id) => mount(id));
  }, []);

  const Ext = comps.current.exterior;
  const Rt = comps.current.ruta;
  return (
    <>
      <Studio visible={shown === 'estudio'} />
      {Ext ? <Ext visible={shown === 'exterior'} /> : null}
      {Rt ? <Rt visible={shown === 'ruta'} /> : null}
    </>
  );
}
