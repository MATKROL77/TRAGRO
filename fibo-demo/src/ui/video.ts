// Video automático de la configuración (chunk diferido). En el mismo 3D del configurador: parte del modelo base con
// todo estándar, la cámara va a cada lugar y se ve cómo se agrega cada opción, en el orden de armado real
// (core/video-plan.ts). Se graba el visor con MediaRecorder, con un rótulo por paso y el precio al final, y se
// descarga solo (MP4 si el navegador lo graba; si no, WebM).
import type { FiboConfig, Selection } from '../config/types';
import { t } from '../core/text';
import { videoPlan } from '../core/video-plan';

export interface VideoScene {
  addFrameHook(cb: (canvas: HTMLCanvasElement) => void): () => void;
  setCameraPreset(name: string, instant?: boolean): void;
  readonly rebuilding: boolean;
}

export interface VideoDeps {
  cfg: FiboConfig;
  scene: VideoScene;
  final: Selection;
  /** Aplica una selección al configurador (precio, panel y 3D). */
  apply(sel: Selection): void;
  total(sel: Selection): string;
  progress(done: number, total: number, label: string): void;
  signal: AbortSignal;
  /** Más rápido (pruebas automáticas). */
  fast?: boolean;
}

export interface VideoResult { blob: Blob; ext: 'mp4' | 'webm'; steps: string[]; durationMs: number }

const TYPES: [string, 'mp4' | 'webm'][] = [
  ['video/mp4;codecs=avc1.42E01E', 'mp4'], ['video/mp4', 'mp4'], ['video/webm;codecs=vp9', 'webm'], ['video/webm;codecs=vp8', 'webm'], ['video/webm', 'webm'],
];

export function videoSupported(): boolean {
  return typeof MediaRecorder !== 'undefined' && typeof HTMLCanvasElement.prototype.captureStream === 'function';
}

const sleep = (ms: number, signal: AbortSignal) => new Promise<void>((res, rej) => {
  const id = setTimeout(res, ms);
  signal.addEventListener('abort', () => { clearTimeout(id); rej(new DOMException('aborted', 'AbortError')); }, { once: true });
});

async function settled(scene: VideoScene, signal: AbortSignal, max = 20000): Promise<void> {
  const t0 = performance.now();
  await sleep(60, signal);
  while (scene.rebuilding && performance.now() - t0 < max) await sleep(80, signal);
}

export async function recordVideo(d: VideoDeps): Promise<VideoResult> {
  const { cfg, scene, signal } = d;
  const k = d.fast ? 0.25 : 1;
  const plan = videoPlan(cfg, d.final);

  // Lienzo de composición: el visor recortado a 1280×720 (o 720×1280 en un celular vertical) + rótulos
  let out: HTMLCanvasElement | null = null, ctx: CanvasRenderingContext2D | null = null;
  let cap: { title: string; value: string; big?: boolean } | null = null;
  const brand = t(cfg, 'app.title');
  const draw = (src: HTMLCanvasElement) => {
    if (!out) {
      const portrait = src.height > src.width * 1.1;
      out = document.createElement('canvas');
      out.width = portrait ? 720 : 1280; out.height = portrait ? 1280 : 720;
      ctx = out.getContext('2d');
    }
    if (!ctx || !out) return;
    const W = out.width, H = out.height;
    const s = Math.max(W / src.width, H / src.height), w = src.width * s, h = src.height * s;
    ctx.drawImage(src, (W - w) / 2, (H - h) / 2, w, h);
    const u = Math.min(W, H) / 720;
    ctx.font = `600 ${Math.round(18 * u)}px 'Noto Sans', system-ui, sans-serif`;
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.textBaseline = 'top';
    ctx.fillText(brand, 28 * u, 24 * u);
    if (!cap) return;
    const pad = 18 * u, x = 28 * u;
    ctx.font = `700 ${Math.round((cap.big ? 34 : 28) * u)}px 'Noto Sans', system-ui, sans-serif`;
    const tw = ctx.measureText(cap.title).width;
    ctx.font = `500 ${Math.round((cap.big ? 22 : 22) * u)}px 'Noto Sans', system-ui, sans-serif`;
    const vw = cap.value ? ctx.measureText(cap.value).width : 0;
    const bw = Math.min(W - 2 * x, Math.max(tw, vw) + 2 * pad), bh = (cap.value ? (cap.big ? 96 : 86) : 56) * u;
    const y = H - bh - 36 * u;
    ctx.fillStyle = 'rgba(0,61,51,0.9)';
    ctx.beginPath(); ctx.roundRect(x, y, bw, bh, 14 * u); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = `700 ${Math.round((cap.big ? 34 : 28) * u)}px 'Noto Sans', system-ui, sans-serif`;
    ctx.fillText(cap.title, x + pad, y + pad * 0.8, bw - 2 * pad);
    if (cap.value) {
      ctx.font = `500 ${Math.round(22 * u)}px 'Noto Sans', system-ui, sans-serif`;
      ctx.fillStyle = 'rgba(255,255,255,0.88)';
      ctx.fillText(cap.value, x + pad, y + pad * 0.8 + (cap.big ? 44 : 38) * u, bw - 2 * pad);
    }
  };
  const unhook = scene.addFrameHook(draw);
  try {
    // modelo base, encuadre general
    d.apply(plan.base);
    scene.setCameraPreset('overview', true);
    await settled(scene, signal);
    await sleep(300, signal);
    if (!out) throw new Error('El visor no dibujó ningún cuadro');
    const canvas = out as HTMLCanvasElement;
    const [mime, ext] = TYPES.find(([m]) => MediaRecorder.isTypeSupported(m)) ?? ['', 'webm'];
    const stream = canvas.captureStream(30);
    const rec = new MediaRecorder(stream, mime ? { mimeType: mime, videoBitsPerSecond: 6_000_000 } : undefined);
    const chunks: Blob[] = [];
    rec.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
    const stopped = new Promise<void>((r) => { rec.onstop = () => r(); });
    const t0 = performance.now();
    rec.start(500);
    const steps: string[] = [];
    try {
      cap = { title: t(cfg, `models.${String(plan.base.model)}.label`), value: t(cfg, 'video.base_model'), big: true };
      d.progress(0, plan.steps.length, cap.title);
      await sleep(2600 * k, signal);
      for (const [i, st] of plan.steps.entries()) {
        cap = null;
        scene.setCameraPreset(st.camera);
        await sleep(1000 * k, signal);
        cap = { title: st.title, value: st.value };
        d.progress(i, plan.steps.length, st.title);
        for (const mid of st.through) { d.apply(mid); await settled(scene, signal); await sleep(450 * k, signal); }
        d.apply(st.sel);
        await settled(scene, signal);
        await sleep(1700 * k, signal);
        steps.push(st.id);
      }
      // cierre: planta entera, precio total y leyenda
      cap = null;
      scene.setCameraPreset('overview');
      await sleep(1100 * k, signal);
      const last = plan.steps.length ? plan.steps[plan.steps.length - 1].sel : plan.base;
      cap = { title: d.total(last), value: t(cfg, 'price.disclaimer'), big: true };
      d.progress(plan.steps.length, plan.steps.length, cap.title);
      await sleep(3200 * k, signal);
    } finally {
      if (rec.state !== 'inactive') rec.stop();
      await stopped;
      for (const tr of stream.getTracks()) tr.stop();
    }
    const blob = new Blob(chunks, { type: mime.split(';')[0] || 'video/webm' });
    return { blob, ext, steps, durationMs: performance.now() - t0 };
  } finally {
    unhook();
  }
}
