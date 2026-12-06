import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { brand, groupDef, ral } from '@/core/catalog';
import { useStore } from '@/state/store';
import { markLoad } from '@/state/loadProgress';
import { markActive } from './activity';
import type { AnimState } from './build';
import { upgradeMaterials } from './ktx';
import { composeFlapPrint, composeLivery, liveryTexture } from './livery';
import { materialLibrary } from './materialsLib';
import { CARGO_COLOR } from './cargoFx';
import { currentTractor } from './Tractor';
import { buildTrailer, geometryKey, type ModelBuffers, type TrailerModel } from './model';
import { geoMode } from './kit/geo';
import { requestBuffers, warmUpBuilder } from './modelBuilder';
import { applyAO, onAO, requestAO } from './aoBaker';
import { refineControl, refineState } from '@/render-kit/refine/ProgressiveRefine';
import { warmHidden } from '@/render-kit/precompile/compile';
import { viewer } from './viewerApi';
import { buildStats } from '@/render-kit/debug/frameStats';
import { applyShadowBudget } from '@/render-kit/quality/shadowBudget';

/** Primer modelo armado (se reutiliza mientras la escena inicial espera recursos). */
let firstModel: { key: string; model: TrailerModel } | null = null;

/** Modelo actual (para cámaras, hotspots y capturas). */
export const currentModel: { value: TrailerModel | null } = { value: null };

/** Estado de animación ya amortiguado (lo lee el controlador de la ruta para saber si terminó de abrir o cerrar). */
export const animState: { current: AnimState & { luces: number } } = { current: { accion: 0, lona: 0, susp: 0, elevado: 1, patas: 0, luces: 0, time: 0, dt: 0 } };

/** Cierre inmediato (cambio de tipo con el equipo abierto en la ruta). */
export function snapAnim(values: Partial<AnimState>): void {
  Object.assign(animState.current, values);
  currentModel.value?.update(animState.current);
}

/** Tiempos de reconstrucción del modelo (ms), para las mediciones de rendimiento. */
export const buildTimes: number[] = [];

const SPEED: Record<string, number> = { accion: 0.3, lona: 0.45, elevado: 0.9, patas: 1.2, luces: 2.5 };

function lonaHex(id: unknown): string {
  const opt = groupDef('colorLona')?.opciones?.find((o) => o.id === id);
  return opt?.hex ?? '#1b1c1e';
}

/** Color del contenedor de muestra del portacontenedor. */
function containerHex(id: unknown): string {
  return groupDef('colorContenedor')?.opciones?.find((o) => o.id === id)?.hex ?? '#1f4f8a';
}

/** Color del producto de la cisterna (se ve en la vista de corte). */
const LIQUID: Record<string, string> = { combustible: '#c7962a', agua: '#3d7fb6', leche: '#f0eee6', aceite: '#d9b336', quimico: '#62b45c' };

export function TrailerObject() {
  const invalidate = useThree((s) => s.invalidate);
  const gl = useThree((s) => s.gl);
  const lib = useMemo(() => materialLibrary(), []);
  const config = useStore((s) => s.config);
  // Calidad baja: geometría con menos detalle (entra en la clave; el worker la arma igual).
  const lowDetail = useStore((s) => s.ui.calidad === 'baja');
  geoMode.lowDetail = lowDetail;
  const key = geometryKey(config);
  const cfgRef = useRef(config);
  cfgRef.current = config;

  // Armado inicial en el acto (pantalla de carga). Después, cada cambio de geometría se genera
  // en un Web Worker y acá solo se arma el esqueleto: el hilo principal no se traba.
  const build = (cfg: typeof config, buffers?: ModelBuffers | null): TrailerModel => {
    const t0 = performance.now();
    let m: TrailerModel;
    try {
      m = buildTrailer(cfg, lib.mats, buffers ?? undefined);
    } catch (e) {
      console.warn('[configurador] no se pudo usar la geometría del worker; se arma completa', e);
      m = buildTrailer(cfg, lib.mats);
    }
    const ms = performance.now() - t0;
    buildTimes.push(ms);
    buildStats.count++;
    buildStats.ms += ms;
    if (buildTimes.length > 400) buildTimes.shift();
    return m;
  };
  // El primer armado se guarda: si la escena todavía espera recursos (Suspense), React vuelve a
  // renderizar este componente y no hay que armar el modelo otra vez.
  const [model, setModel] = useState<TrailerModel>(() => {
    const k = geometryKey(cfgRef.current);
    if (firstModel && firstModel.key === k) return firstModel.model;
    const m = build(cfgRef.current);
    firstModel = { key: k, model: m };
    markLoad('modelo', 1);
    return m;
  });
  useEffect(() => {
    if (firstModel?.model === model) firstModel = null;
  }, [model]);
  const wanted = useRef(key);
  useEffect(() => {
    wanted.current = key;
    if (model.key === key) return;
    let cancelled = false;
    const cfg = cfgRef.current;
    let swap = 0;
    let built: TrailerModel | null = null;
    void requestBuffers('trailer', cfg, key).then((buffers) => {
      // Superado por otro cambio: se descarta.
      if (cancelled || wanted.current !== key) return;
      const m = build(cfg, buffers);
      built = m;
      // Fundido cruzado y cambio de modelo en la tarea siguiente: el armado y el cuadro del fundido
      // juntos pasaban los 50 ms con CPU lenta.
      swap = window.setTimeout(() => {
        built = null;
        if (cancelled || wanted.current !== key) {
          m.dispose();
          return;
        }
        // Se congela el cuadro actual y se cambia el modelo.
        viewer()?.crossfade();
        setModel(m);
      }, 0);
    });
    return () => {
      cancelled = true;
      window.clearTimeout(swap);
      // Armado pero nunca mostrado (lo superó otro cambio): se libera.
      built?.dispose();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, model]);

  const anim = useRef<AnimState & { luces: number }>(animState.current);
  const suspPulse = useRef(0);

  // Oclusión ambiental por vértice: se pide al worker de AO un rato después de que el modelo
  // quedó (no durante un arrastre de slider) y se aplica cuando llega, sin regenerar nada.
  useEffect(() => {
    if (useStore.getState().ui.calidad === 'baja') return;
    const id = window.setTimeout(() => {
      const cfg = cfgRef.current;
      if (geometryKey(cfg) === model.key) requestAO('trailer', model.key, cfg);
    }, 1200);
    return () => window.clearTimeout(id);
  }, [model]);
  useEffect(
    () =>
      onAO((r) => {
        const m = currentModel.value;
        if (r.kind !== 'trailer' || !m || r.key !== m.key) return;
        if (applyAO(m.buckets, r)) {
          refineControl.poke();
          refineState.lastCut = 'llegó la oclusión ambiental';
          invalidate();
        }
      }),
    [invalidate],
  );

  // Piezas que aparecen recién en "Ver en acción" (grano, chorro, polvo): se preparan en un momento
  // ocioso para que el primer cuadro de la descarga no cargue con su primer uso.
  const scene = useThree((s) => s.scene);
  const cam = useThree((s) => s.camera);
  useEffect(() => {
    const w = window as unknown as { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number; cancelIdleCallback?: (id: number) => void };
    const go = () => {
      if (currentModel.value === model) warmHidden(gl, scene, cam, model.root);
    };
    const id = w.requestIdleCallback ? w.requestIdleCallback(go, { timeout: 4000 }) : window.setTimeout(go, 1500);
    return () => (w.cancelIdleCallback ? w.cancelIdleCallback(id) : window.clearTimeout(id));
  }, [model, gl, scene, cam]);

  useEffect(() => {
    currentModel.value = model;
    model.update(anim.current);
    useStore.getState().bumpModel();
    invalidate();
    return () => {
      if (currentModel.value === model) currentModel.value = null;
      model.dispose();
    };
  }, [model, invalidate]);

  // Cargas de demostración (contenedor sobre los twistlocks, carga del kit de amarre).
  const demos = useStore((s) => s.ui.demos);
  useEffect(() => {
    model.setDemos(demos ?? {});
    markActive();
    invalidate();
  }, [model, demos, invalidate]);

  // Color del grano / material según "Producto a cargar" (Datos técnicos).
  const carga = config.sel.carga;
  useEffect(() => {
    const c = CARGO_COLOR[String(carga)] ?? CARGO_COLOR.soja;
    (lib.mats.grain as THREE.MeshStandardMaterial).color.set(c);
    (lib.mats.grainStream as THREE.MeshStandardMaterial).color.set(c);
    // El polvo es el mismo color, más claro y apagado.
    (lib.mats.grainDust as THREE.PointsMaterial).color.set(c).lerp(new THREE.Color('#e8dcc4'), 0.55);
    invalidate();
  }, [carga, lib, invalidate]);

  // Llantas de acero o aluminio: solo cambia el material de las llantas instanciadas.
  const llantas = config.sel.llantas;
  useEffect(() => {
    model.setAluminium(llantas === 'aluminio');
    invalidate();
  }, [model, llantas, invalidate]);

  // Worker de geometría listo (y caché precalentada) en cuanto el visor está ocioso.
  const readyFlag = useStore((s) => s.ready);
  useEffect(() => {
    if (!readyFlag) return;
    const w = window as unknown as { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number };
    const go = () => warmUpBuilder(cfgRef.current, geometryKey(cfgRef.current));
    if (w.requestIdleCallback) w.requestIdleCallback(go, { timeout: 2500 });
    else window.setTimeout(go, 800);
  }, [readyFlag]);

  // Colores: solo cambian uniformes de material, con transición.
  const chasis = config.colores.chasis;
  const caja = config.colores.caja;
  const lona = config.sel.colorLona;
  // Tipos nuevos: color del contenedor de muestra y del producto de la cisterna (vista de corte).
  const contenedor = config.sel.colorContenedor;
  const producto = config.sel.producto;
  useEffect(() => {
    lib.setColorTargets({ chasis: ral(chasis).hex, caja: ral(caja).hex, lona: lonaHex(lona), contenedor: containerHex(contenedor), liquido: LIQUID[String(producto)] });
    invalidate();
  }, [chasis, caja, lona, contenedor, producto, lib, invalidate]);

  // Rotulado: logo y texto proyectados sobre la pintura de la caja.
  const logo = config.logo;
  const texto = config.texto;
  const sider = config.tipo === 'furgon' && config.sel.variante === 'sider';
  useEffect(() => {
    let cancelled = false;
    const [cx, cy, w, h] = model.livery.side;
    const front = model.livery.front;
    const baseHex = sider ? lonaHex(lona) : contenedor !== undefined ? containerHex(contenedor) : ral(caja).hex;
    const aniso = Math.min(8, gl.capabilities.getMaxAnisotropy());
    void (async () => {
      const side = await composeLivery({ logo, texto, w, h, baseHex });
      const frontCanvas = logo.frente && front ? await composeLivery({ logo: { ...logo, x: 0, y: 0, escala: Math.min(1, logo.escala * 1.2) }, texto: null, w: front[2], h: front[3], baseHex }) : null;
      if (cancelled) return;
      const u = lib.livery;
      const old = [u.uLivMap.value, u.uLivFrontMap.value];
      u.uLivMap.value = side ? liveryTexture(side, aniso) : null;
      u.uLivOn.value = side ? 1 : 0;
      u.uLivRect.value.set(cx, cy, w, h);
      u.uLivFrontMap.value = frontCanvas ? liveryTexture(frontCanvas, aniso) : null;
      u.uLivFrontOn.value = frontCanvas ? 1 : 0;
      if (front) u.uLivFrontRect.value.set(front[0], front[1], front[2], front[3]);
      old.forEach((t) => t?.dispose());
      invalidate();
    })();
    return () => {
      cancelled = true;
    };
  }, [logo, texto, model, caja, lona, sider, contenedor, lib, gl, invalidate]);

  // Barreros con logo impreso.
  const flaps = config.sel.faldones === true;
  const logoData = logo.data;
  useEffect(() => {
    if (!flaps) return;
    let cancelled = false;
    void composeFlapPrint(logoData, brand.nombreCorto.toUpperCase()).then((canvas) => {
      if (cancelled) return;
      const mat = lib.mats.flapPrint as THREE.MeshStandardMaterial;
      const tex = new THREE.CanvasTexture(canvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 4;
      gl.initTexture(tex);
      mat.map?.dispose();
      mat.map = tex;
      // El refinado que ya arrancó se reinicia con la textura nueva (va en su firma de materiales).
      refineControl.poke();
      invalidate();
    });
    return () => {
      cancelled = true;
    };
  }, [flaps, logoData, lib, gl, invalidate]);

  // Texturas KTX2: se cargan cuando el equipo ya está en pantalla.
  const ready = useStore((s) => s.ready);
  useEffect(() => {
    if (!ready) return;
    void upgradeMaterials(gl, lib)
      .then(() => invalidate())
      .catch((e) => console.warn('[configurador] texturas KTX2 no disponibles, se usan las procedurales', e));
  }, [ready, gl, lib, invalidate]);

  // Al elegir suspensión neumática: subida y bajada breve.
  const suspension = config.sel.suspension;
  const firstSusp = useRef(true);
  useEffect(() => {
    if (firstSusp.current) {
      firstSusp.current = false;
      return;
    }
    if (suspension === 'neumatica') suspPulse.current = 1;
    invalidate();
  }, [suspension, invalidate]);

  // Cambios de objetivo de animación despiertan el render.
  useEffect(() => useStore.subscribe((s) => [s.anim, s.ui.tractor, s.ui.luces], () => invalidate(), { equalityFn: (a, b) => a[0] === b[0] && a[1] === b[1] && a[2] === b[2] }), [invalidate]);

  // Nivel de detalle de ruedas (semi y tractor) según la distancia de la cámara, con histéresis.
  const camera = useThree((s) => s.camera);
  const detail = useRef<'high' | 'low'>('high');
  const tractorSeen = useRef<unknown>(null);
  const shadowSeen = useRef('');
  useFrame(() => {
    const d = camera.position.distanceTo(model.root.position);
    // En la ruta la cámara sigue al camión de lejos: detalle bajo salvo que se acerque mucho.
    const ruta = useStore.getState().ui.env === 'ruta';
    const [far, near] = ruta ? [10, 7] : [34, 27];
    const next = detail.current === 'high' ? (d > far ? 'low' : 'high') : d < near ? 'high' : 'low';
    // El tractor se arma aparte: si cambió, recibe el nivel actual.
    const tr = currentTractor.value;
    if (tr && tr !== tractorSeen.current) {
      tractorSeen.current = tr;
      tr.setWheelDetail(detail.current);
    }
    // Sombras: en la ruta con calidad baja solo las piezas grandes (menos llamadas y triángulos).
    const shadowKey = `${ruta && useStore.getState().ui.calidad === 'baja' ? 1 : 0}|${model.key}|${tr?.root.uuid ?? ''}`;
    if (shadowKey !== shadowSeen.current) {
      shadowSeen.current = shadowKey;
      const min = shadowKey.startsWith('1') ? 2.2 : 0;
      applyShadowBudget(model.root, min);
      if (tr) applyShadowBudget(tr.root, min);
    }
    if (next === detail.current) return;
    detail.current = next;
    model.setWheelDetail(next);
    tr?.setWheelDetail(next);
  });
  useEffect(() => {
    model.setWheelDetail(detail.current);
  }, [model]);

  useFrame((_, rawDt) => {
    // Delta acotado: al volver de una pestaña oculta no hay saltos.
    const dt = Math.min(rawDt, 0.1);
    const st = useStore.getState();
    const a = anim.current;
    const reduced = st.ui.reducedMotion;
    const fast = (window as unknown as { __fast?: boolean }).__fast === true;
    let moving = false;
    const targets: Record<string, number> = { accion: st.anim.accion ?? 0, lona: st.anim.lona ?? 0, elevado: st.anim.elevado ?? 1, patas: st.ui.tractor ? 1 : 0, luces: st.ui.luces ? 1 : 0 };
    for (const k of Object.keys(targets)) {
      const cur = a[k as 'accion'];
      const target = targets[k];
      if (cur === target) continue;
      // "Ver en acción" con plataforma elevadora dura lo que tarda de verdad (≈ 30 s): su propio reloj.
      const speed = k === 'accion' ? 1 / model.actionSeconds : SPEED[k];
      const step = fast ? 1 : speed * dt * (reduced ? 5 : 1);
      a[k as 'accion'] = Math.abs(target - cur) <= step ? target : cur + Math.sign(target - cur) * step;
      moving = true;
    }
    // Pulso de suspensión: sube, baja y vuelve.
    if (suspPulse.current > 0) {
      suspPulse.current = Math.max(0, suspPulse.current - dt / (reduced || fast ? 0.3 : 2.4));
      const p = 1 - suspPulse.current;
      a.susp = Math.sin(p * Math.PI * 2) * Math.sin(p * Math.PI);
      moving = true;
    } else if (a.susp !== 0) {
      a.susp = 0;
      moving = true;
    }
    a.dt = dt;
    a.time += dt;
    // En la ruta las luces las maneja el controlador del camión (posición, freno, giros, balizas).
    if (st.ui.env !== 'ruta') lib.setLights(a.luces);
    const colors = lib.tick(dt);
    const busy = model.isBusy();
    if (moving || busy) {
      model.update(a);
      markActive();
    }
    if (moving || colors || busy) invalidate();
  });

  return <primitive object={model.root} userData-vehiculo />;
}
