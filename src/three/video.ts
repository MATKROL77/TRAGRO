/**
 * Video automático de la configuración (para mandarle al cliente o subir a redes).
 *
 * Arranca del modelo elegido con todo estándar y va agregando lo que el vendedor configuró, en el orden de los
 * pasos del configurador (estructura primero, terminaciones y personalización al final: lo que después queda
 * tapado se ve antes). Para cada agregado la cámara va primero a la zona de esa opción y recién ahí se aplica el
 * cambio, así se ve cómo aparece, crece o se extiende. Termina con la máquina completa y el precio de referencia.
 *
 * Se graba el mismo canvas 3D compuesto sobre un canvas 2D con los textos (qué se agrega, paso n de N), con
 * MediaRecorder: MP4 (H.264) donde el navegador lo permite, que es lo que acepta WhatsApp; si no, WebM.
 * Al terminar se descarga solo y, en celulares que lo permiten, se puede compartir directo.
 */
import { useEffect } from 'react';
import { create } from 'zustand';
import { useFrame, useThree } from '@react-three/fiber';
import { useStore } from '../state/store';
import { runtime, touchInteraction } from './runtime';
import { catalogOf, createDefaultConfig, getGroup, getModel, standardSelections, usesRows, widthM } from '../domain/catalog';
import { applySelection, resolve } from '../domain/rules';
import { computePrice } from '../domain/pricing';
import { configNumber } from '../domain/url';
import { formatMoney, formatQty } from '../domain/units';
import { translate } from '../i18n';
import type { Configuration } from '../domain/types';
import brand from '../config/brand.json';

type Phase = 'idle' | 'recording' | 'done' | 'error';

interface VideoUi {
  phase: Phase;
  step: number;
  total: number;
  url: string;
  filename: string;
  file: File | null;
  error: string;
}

/** Estado de la grabación para la interfaz (barra de progreso, descargar, compartir). */
export const useVideo = create<VideoUi>(() => ({ phase: 'idle', step: 0, total: 0, url: '', filename: '', file: null, error: '' }));

/** Lo que el compositor dibuja en cada cuadro mientras se graba. */
const comp = {
  active: false,
  canvas: null as HTMLCanvasElement | null,
  ctx: null as CanvasRenderingContext2D | null,
  title: '',
  caption: '',
  sub: '',
  captionAt: 0,
  /** resolución del 3D (la sube la grabación para que el video salga nítido y la devuelve al terminar) */
  setDpr: null as null | ((d: number) => void),
  getDpr: (() => 1) as () => number,
};

let cancelled = false;

export function videoSupported(): boolean {
  return typeof window !== 'undefined' && typeof window.MediaRecorder !== 'undefined' && typeof HTMLCanvasElement.prototype.captureStream === 'function';
}

function pickMime(): string {
  const prefs = ['video/mp4;codecs=avc1.42E01E', 'video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'];
  return prefs.find((m) => MediaRecorder.isTypeSupported(m)) ?? '';
}

const sleep = (ms: number) => new Promise<void>((r) => window.setTimeout(r, ms));

/** Espera a que el modelo termine de reconstruirse (versión estable) o se cumpla el tope. */
async function settle(maxMs: number, quietMs = 500) {
  const t0 = performance.now();
  let v = runtime.modelVersion;
  let since = performance.now();
  while (performance.now() - t0 < maxMs && !cancelled) {
    await sleep(100);
    if (runtime.modelVersion !== v) {
      v = runtime.modelVersion;
      since = performance.now();
    } else if (performance.now() - since >= quietMs) return;
  }
}

/** Espera `ms` manteniendo la máquina "con actividad" (sin la rotación lenta de inactividad). */
async function hold(ms: number) {
  const t0 = performance.now();
  while (performance.now() - t0 < ms && !cancelled) {
    touchInteraction();
    await sleep(Math.min(250, ms));
  }
}

interface Item {
  kind: 'rows' | 'sel' | 'custom';
  zone: string;
  gid?: string;
  label: string;
  apply: () => void;
  /** ya está aplicado (una regla lo ajustó junto con otro agregado) */
  done?: () => boolean;
}

/** Arma el recorrido: del estándar a la configuración final. */
function plan(fin: Configuration, t: (k: string, v?: Record<string, string | number>) => string, units: 'metric' | 'imperial', lang: Parameters<typeof formatQty>[3]): { start: Configuration; items: Item[] } {
  const def = createDefaultConfig(fin.family);
  const m = getModel(fin.model, fin.family);
  const start = resolve({ ...fin, rows: m.defaultRows, selections: standardSelections(fin.family), colors: { ...def.colors }, text: def.text }).config;
  const st = () => useStore.getState();
  const items: Item[] = [];
  if (usesRows(fin.family) && fin.rows !== start.rows) {
    const q = (v: number, k: Parameters<typeof formatQty>[1], d = 1) => formatQty(v, k, units, lang, d);
    items.push({
      kind: 'rows',
      zone: 'overview',
      label: `${t('rows.count')}: ${fin.rows} × ${q(fin.spacingCm, 'lengthCm', 1)} = ${q(widthM(fin), 'length', 2)}`,
      apply: () => st().setRows(fin.rows),
      done: () => st().config.rows === fin.rows,
    });
  }
  for (const step of catalogOf(fin).steps) {
    for (const gid of step.groups) {
      const o = fin.selections[gid];
      if (o === undefined || o === start.selections[gid]) continue;
      const g = getGroup(gid);
      const gName = t(`groups.${gid}.name`);
      const oName = t(`options.${gid}.${o}.name`);
      // opción sí/no ("Con balanza") o con el mismo nombre que el grupo: alcanza con el nombre de la opción
      const label = g?.type === 'toggle' || oName === gName ? oName : `${gName}: ${oName}`;
      items.push({
        kind: 'sel',
        zone: g?.focus ?? 'overview',
        label,
        gid,
        apply: () => st().select(gid, o),
        done: () => st().config.selections[gid] === o,
      });
    }
  }
  // simular el recorrido: lo que una regla ya deja puesto al aplicar un agregado anterior no se muestra aparte
  // (así la numeración "paso n de N" no salta)
  let sim = start;
  const shown = items.filter((it) => {
    if (it.kind === 'rows') {
      if (sim.rows === fin.rows) return false;
      sim = resolve({ ...sim, rows: fin.rows }).config;
      return true;
    }
    const gid = it.gid!;
    if (sim.selections[gid] === fin.selections[gid]) return false;
    sim = applySelection(sim, gid, fin.selections[gid]).config;
    return true;
  });
  items.length = 0;
  items.push(...shown);
  const c0 = def.colors;
  if (fin.colors.main !== c0.main || fin.colors.accent !== c0.accent || fin.text !== def.text) {
    items.push({
      kind: 'custom',
      zone: 'overview',
      label: t('video.custom'),
      apply: () => {
        st().setColors(fin.colors);
        st().setText(fin.text);
      },
    });
  }
  return { start, items };
}

function fileName(cfg: Configuration, model: string, ext: string) {
  const base = `${brand.name}-${model}-${configNumber(cfg, brand.short)}`.replace(/[^\w.-]+/g, '-').replace(/-+/g, '-');
  return `${base}.${ext}`;
}

/** Graba el recorrido de la configuración actual. Devuelve cuando el video está listo (o se canceló). */
export async function recordConfigVideo(): Promise<void> {
  if (useVideo.getState().phase === 'recording') return;
  if (!videoSupported() || !pickMime()) {
    useVideo.setState({ phase: 'error', error: 'unsupported' });
    return;
  }
  cancelled = false;
  const s0 = useStore.getState();
  const lang = s0.lang;
  const t = (k: string, v?: Record<string, string | number>) => translate(lang, k, v);
  const fin: Configuration = structuredClone(s0.config);
  const saved = { scene: s0.scene, pose: s0.pose, poseManual: s0.poseManual, autoFocus: s0.autoFocus };
  const modelName = t(`models.${fin.model}.name`);
  const { start, items } = plan(fin, t, s0.units, lang);
  const total = items.length;
  useVideo.setState({ phase: 'recording', step: 0, total, url: '', filename: '', file: null, error: '' });

  // escena limpia: estudio, en trabajo, sin despiece; arranca del estándar
  s0.setRecording(true);
  if (s0.detail) s0.setDetail(false);
  if (s0.scene !== 'studio') s0.setScene('studio');
  useStore.setState({ pose: 'work', poseManual: false, sowing: false, exploded: false, hotspot: null, autoFocus: false });
  useStore.getState().loadConfig(start);
  useStore.getState().requestCam('front34', true);
  await settle(8000, 700);
  await sleep(400);

  // canvas 2D del video (el 3D más los textos)
  const gl = document.querySelector<HTMLCanvasElement>('.viewer canvas[data-engine]');
  let rec: MediaRecorder | null = null;
  const chunks: Blob[] = [];
  const mime = pickMime();
  const dpr0 = comp.getDpr();
  const restore = () => {
    comp.active = false;
    if (comp.setDpr && comp.getDpr() !== dpr0) comp.setDpr(dpr0);
    const st = useStore.getState();
    // primero se apaga la grabación: el encuadre final vuelve a descontar la tarjeta de precio y la barra
    st.setRecording(false);
    st.loadConfig(fin);
    useStore.setState({ autoFocus: saved.autoFocus });
    if (saved.scene !== 'studio') st.setScene(saved.scene);
    else st.requestCam('front34');
    if (saved.pose !== 'work') useStore.setState({ pose: saved.pose, poseManual: saved.poseManual });
    runtime.invalidate();
  };
  try {
    if (!gl) throw new Error('no-canvas');
    // el video sale de ~1280 px del lado largo: se sube la resolución del 3D mientras dura la grabación
    const LONG = 1280;
    const target = Math.min(2.5, Math.max(dpr0, LONG / Math.max(gl.clientWidth, gl.clientHeight, 1)));
    if (comp.setDpr && target > dpr0 + 0.05) {
      comp.setDpr(target);
      await sleep(500);
    }
    const k = Math.min(1, LONG / Math.max(gl.width, gl.height));
    const w = Math.round(gl.width * k) & ~1;
    const h = Math.round(gl.height * k) & ~1;
    const cv = document.createElement('canvas');
    cv.width = w;
    cv.height = h;
    comp.canvas = cv;
    comp.ctx = cv.getContext('2d');
    comp.title = `${brand.name} ${modelName}`;
    comp.caption = t('video.standard');
    comp.sub = '';
    comp.captionAt = performance.now();
    comp.active = true;
    runtime.invalidate();
    await sleep(200);
    const stream = cv.captureStream(30);
    rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 8_000_000 });
    rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    const stopped = new Promise<void>((r) => (rec!.onstop = () => r()));
    rec.start(500);

    // 1) el modelo estándar
    await hold(2600);

    // 2) cada agregado: la cámara va a la zona y después se aplica el cambio
    let n = 0;
    for (const it of items) {
      if (cancelled) break;
      n++;
      useVideo.setState({ step: n });
      if (it.done?.()) continue; // una regla ya lo dejó así junto con otro agregado
      comp.caption = `+ ${it.label}`;
      comp.sub = t('video.step', { n, total });
      comp.captionAt = performance.now();
      if (it.zone === 'overview') useStore.getState().requestCam('front34');
      else {
        useStore.setState({ autoFocus: true });
        useStore.getState().focus(it.zone);
        useStore.setState({ autoFocus: false });
      }
      await hold(1400);
      it.apply();
      await settle(3500, 400);
      if (it.kind === 'rows') {
        // la máquina cambió de ancho: reencuadrar para ver cómo se extiende
        useStore.getState().requestCam('front34');
      }
      await hold(it.kind === 'rows' ? 2400 : 2000);
    }

    // 3) la máquina completa y el precio de referencia
    if (!cancelled) {
      useStore.getState().loadConfig(fin);
      useStore.getState().requestCam('front34');
      await settle(3000, 400);
      comp.caption = t('video.yourConfig');
      const st = useStore.getState();
      comp.sub = st.hidePrices ? modelName : `${t('price.label')}: ${formatMoney(computePrice(fin, st.destination).total, lang)}`;
      comp.captionAt = performance.now();
      await hold(3200);
    }
    rec.stop();
    await stopped;
    restore();
    if (cancelled) {
      useVideo.setState({ phase: 'idle', step: 0, total: 0 });
      return;
    }
    const type = mime.split(';')[0];
    const ext = type === 'video/mp4' ? 'mp4' : 'webm';
    const name = fileName(fin, modelName, ext);
    const blob = new Blob(chunks, { type });
    const file = new File([blob], name, { type });
    const url = URL.createObjectURL(blob);
    useVideo.setState({ phase: 'done', url, filename: name, file });
    // descarga automática
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
  } catch (e) {
    try {
      if (rec && rec.state !== 'inactive') rec.stop();
    } catch {
      /* ya terminó */
    }
    restore();
    useVideo.setState({ phase: 'error', error: e instanceof Error ? e.message : String(e) });
  }
}

export function cancelVideo() {
  cancelled = true;
}

export function closeVideo() {
  const u = useVideo.getState().url;
  if (u) URL.revokeObjectURL(u);
  useVideo.setState({ phase: 'idle', step: 0, total: 0, url: '', filename: '', file: null, error: '' });
}

/** Comparte el video con la hoja de compartir del sistema (celular), si el navegador lo permite. */
export function canShareVideo(): boolean {
  const f = useVideo.getState().file;
  return !!f && typeof navigator !== 'undefined' && !!navigator.canShare?.({ files: [f] });
}

export async function shareVideo(title: string) {
  const f = useVideo.getState().file;
  if (!f) return;
  try {
    await navigator.share({ files: [f], title });
  } catch {
    /* el usuario canceló */
  }
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** Ajusta el texto al ancho disponible (achica la letra hasta un mínimo y después corta con "…"). */
function fit(ctx: CanvasRenderingContext2D, text: string, maxW: number, size: number, weight: number, min: number): number {
  let s = size;
  ctx.font = `${weight} ${s}px Manrope, Inter, system-ui, sans-serif`;
  while (ctx.measureText(text).width > maxW && s > min) {
    s -= 1;
    ctx.font = `${weight} ${s}px Manrope, Inter, system-ui, sans-serif`;
  }
  return s;
}

function ellipsis(ctx: CanvasRenderingContext2D, text: string, maxW: number): string {
  if (ctx.measureText(text).width <= maxW) return text;
  let s = text;
  while (s.length > 1 && ctx.measureText(`${s}…`).width > maxW) s = s.slice(0, -1);
  return `${s}…`;
}

/**
 * Dentro del Canvas: después de cada cuadro (y del refinado) copia la imagen 3D al canvas del video y dibuja los
 * textos; mientras graba pide cuadros continuos (el visor normalmente sólo dibuja cuando algo cambia).
 */
export function VideoCompositor() {
  const { gl, invalidate } = useThree();
  const setDpr = useThree((s) => s.setDpr);
  const dpr = useThree((s) => s.viewport.dpr);
  comp.setDpr = setDpr;
  comp.getDpr = () => dpr;
  // gancho para pruebas automatizadas (estado y tamaño del video)
  useEffect(() => {
    const sp = (window as unknown as { __sp?: Record<string, unknown> }).__sp;
    if (sp) sp.video = useVideo;
  }, []);
  useFrame(() => {
    if (!comp.active || !comp.ctx || !comp.canvas) return;
    const ctx = comp.ctx;
    const W = comp.canvas.width;
    const H = comp.canvas.height;
    ctx.drawImage(gl.domElement, 0, 0, W, H);
    const u = Math.min(2, Math.max(0.55, Math.min(W, H * 1.6) / 1280));
    const pad = Math.round(28 * u);
    // marca y modelo arriba a la izquierda
    ctx.textBaseline = 'middle';
    fit(ctx, comp.title, W * 0.6, Math.round(22 * u), 700, 12);
    const tw = ctx.measureText(comp.title).width;
    ctx.fillStyle = 'rgba(27,39,71,0.78)';
    roundRect(ctx, pad, pad, tw + 28 * u, 40 * u, 10 * u);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.fillText(comp.title, pad + 14 * u, pad + 20 * u);
    // texto del paso abajo, con una entrada suave
    if (comp.caption) {
      const a = Math.min(1, (performance.now() - comp.captionAt) / 350);
      const bh = Math.round((comp.sub ? 86 : 64) * u);
      const y = H - pad - bh + (1 - a) * 12 * u;
      const bw = W - pad * 2;
      ctx.globalAlpha = a;
      ctx.fillStyle = 'rgba(27,39,71,0.86)';
      roundRect(ctx, pad, y, bw, bh, 14 * u);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      fit(ctx, comp.caption, bw - 40 * u, Math.round(30 * u), 700, 14);
      ctx.fillText(ellipsis(ctx, comp.caption, bw - 40 * u), pad + 20 * u, comp.sub ? y + 32 * u : y + bh / 2);
      if (comp.sub) {
        ctx.font = `500 ${Math.round(20 * u)}px Inter, system-ui, sans-serif`;
        ctx.fillStyle = 'rgba(255,255,255,0.82)';
        ctx.fillText(ellipsis(ctx, comp.sub, bw - 40 * u), pad + 20 * u, y + 64 * u);
      }
      ctx.globalAlpha = 1;
    }
    invalidate();
  }, 10);
  return null;
}
