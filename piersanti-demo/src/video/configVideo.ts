import { useStore, type SceneId } from '../state/store';
import { resolve } from '../domain/rules';
import { standardSelections } from '../domain/catalog';
import { selectedCombine } from '../domain/machines';
import { configNumber } from '../domain/url';
import { translate } from '../i18n';
import type { Configuration } from '../domain/types';
import { runtime } from '../three/runtime';
import { presetShot, NO_PADS } from '../three/CameraRig';
import { DRAPER_VIDEO_PLAN, type VideoStepPlan } from '../machines/draper/video';
import { videoState } from './videoState';

export interface VideoResult { blob: Blob; ext: 'mp4' | 'webm'; name: string }
export type VideoProgress = (p: number, label: string) => void;

const MIMES = ['video/mp4;codecs=avc1.42E01E', 'video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'];

export function videoSupported(): boolean {
  if (typeof window === 'undefined' || typeof MediaRecorder === 'undefined') return false;
  const c = document.createElement('canvas') as HTMLCanvasElement & { captureStream?: unknown };
  return typeof c.captureStream === 'function' && MIMES.some((m) => MediaRecorder.isTypeSupported(m));
}

class Cancelled extends Error {}

function planFor(family: string): VideoStepPlan[] {
  return family === 'draper' ? DRAPER_VIDEO_PLAN : [];
}

/** Grupos que el cliente agregó sobre la versión estándar, en el orden del plan (cómo se armaría la máquina). */
export function videoSteps(cfg: Configuration): { base: Configuration; steps: VideoStepPlan[] } {
  const plan = planFor(cfg.family);
  const std = standardSelections(cfg.family);
  const sel = { ...cfg.selections };
  for (const p of plan) sel[p.group] = std[p.group] ?? sel[p.group];
  const base = resolve({ ...cfg, selections: sel }).config;
  const steps = plan.filter((p) => cfg.selections[p.group] !== base.selections[p.group]);
  return { base, steps };
}

/**
 * Graba el video de la configuración actual en el mismo 3D: arranca con el ancho elegido y todo de serie, la
 * cámara va a cada lugar, aparece cada opción agregada (fundido) con su nombre, y cierra con la máquina
 * completa. Al terminar (o si se cancela) deja todo como estaba.
 */
export async function recordConfigVideo(onProgress: VideoProgress, signal: AbortSignal): Promise<VideoResult> {
  const st = useStore.getState;
  const lang = st().lang;
  const t = (k: string, v?: Record<string, string | number>) => translate(lang, k, v);
  const original = structuredClone(st().config);
  const prev = { scene: st().scene as SceneId, pose: st().pose, sowing: st().sowing, autoFocus: st().autoFocus, detail: st().detail };
  const { base, steps } = videoSteps(original);
  const combine = selectedCombine(original);
  const modelName = t(`models.${original.model}.name`);
  const combineName = combine.brand ? `${t(`options.combineBrand.${combine.brand}.name`)} ${t(`options.combine_${combine.brand}.${combine.model}.name`)}` : '';

  const sleep = (ms: number) =>
    new Promise<void>((res, rej) => {
      if (signal.aborted) return rej(new Cancelled());
      const id = window.setTimeout(res, ms);
      signal.addEventListener('abort', () => {
        window.clearTimeout(id);
        rej(new Cancelled());
      }, { once: true });
    });
  const version = () => (runtime as unknown as { modelVersion: number }).modelVersion;
  /** espera a que la máquina se reconstruya (o el tope) */
  const rebuilt = async (from: number, max = 8000) => {
    const t0 = performance.now();
    while (version() === from && performance.now() - t0 < max) await sleep(60);
  };
  const apply = async (cfg: Configuration) => {
    const v = version();
    const same = JSON.stringify(cfg) === JSON.stringify(st().config);
    st().loadConfig(cfg);
    if (!same) await rebuilt(v);
  };
  const overview = (dur: number) => {
    const s = presetShot('front34', 1, 'studio', { pads: NO_PADS });
    st().requestShot([s.pos.x, s.pos.y, s.pos.z], [s.target.x, s.target.y, s.target.z], dur);
  };

  videoState.active = true;
  let rec: MediaRecorder | null = null;
  const chunks: Blob[] = [];
  try {
    onProgress(0, t('video.preparing'));
    // estudio, cabezal en trabajo, sin animación de cosecha ni detalle
    if (prev.detail) st().setDetail(false);
    if (prev.sowing) st().setSowing(false);
    if (prev.scene !== 'studio') st().setScene('studio');
    if (prev.pose !== 'work') st().setPose('work');
    if (prev.autoFocus) st().toggle('autoFocus');
    await apply(base);
    overview(0);
    await sleep(900);

    // lienzo de salida y grabador
    const out = document.createElement('canvas');
    const S = Math.min(1080, Math.max(720, Math.round(Math.min(window.innerWidth, window.innerHeight) * (window.devicePixelRatio || 1))));
    out.width = out.height = S >= 1000 ? 1080 : 720;
    out.getContext('2d')!.fillStyle = '#ffffff';
    videoState.out = out;
    const mime = MIMES.find((m) => MediaRecorder.isTypeSupported(m))!;
    const stream = (out as HTMLCanvasElement & { captureStream(fps?: number): MediaStream }).captureStream(30);
    rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: out.width >= 1080 ? 8_000_000 : 5_000_000 });
    rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    const stopped = new Promise<void>((res) => (rec!.onstop = () => res()));

    const total = steps.length;
    const intro = 3200;
    const per = 4800;
    const outro = 4200;
    const dur = intro + total * per + outro;
    const t0 = performance.now();
    const tick = window.setInterval(() => onProgress(Math.min(0.99, (performance.now() - t0) / dur), t('video.recording')), 250);

    videoState.recording = true;
    rec.start(500);
    try {
      // portada: modelo y cosechadora, todo de serie
      videoState.caption = { kind: 'intro', title: `Draper ${modelName}`, sub: [combineName && t('video.coupledTo', { combine: combineName }), t('video.standard')].filter(Boolean).join(' · '), t0: performance.now() };
      await sleep(intro);
      let cur = structuredClone(base);
      for (let i = 0; i < total; i++) {
        const p = steps[i];
        const opt = original.selections[p.group];
        const desc = t(`options.${p.group}.${opt}.desc`);
        videoState.caption = { kind: 'step', step: i + 1, total, title: t(`options.${p.group}.${opt}.name`), sub: [p.where, desc && desc !== `options.${p.group}.${opt}.desc` ? desc : ''].filter(Boolean).join(' '), t0: performance.now() };
        const s = p.shot(cur);
        st().requestShot(s.pos, s.target, 1.7);
        await sleep(2000);
        cur = resolve({ ...cur, selections: { ...cur.selections, [p.group]: opt } }).config;
        const ts = performance.now();
        await apply(cur);
        await sleep(Math.max(1200, per - 2000 - (performance.now() - ts)));
      }
      // cierre: la máquina completa
      await apply(original);
      overview(2.2);
      const added = steps.map((p) => t(`options.${p.group}.${original.selections[p.group]}.name`));
      videoState.caption = { kind: 'outro', title: t('video.outroTitle', { model: modelName }), sub: added.length ? t('video.outroSub') : t('video.outroStandard'), list: added, t0: performance.now() };
      await sleep(outro);
    } finally {
      window.clearInterval(tick);
      videoState.recording = false;
      if (rec.state !== 'inactive') rec.stop();
    }
    await stopped;
    onProgress(1, t('video.done'));
    const ext: 'mp4' | 'webm' = mime.startsWith('video/mp4') ? 'mp4' : 'webm';
    return { blob: new Blob(chunks, { type: mime.split(';')[0] }), ext, name: `${configNumber(original)}-video.${ext}` };
  } finally {
    videoState.caption = null;
    videoState.out = null;
    videoState.recording = false;
    if (rec && rec.state !== 'inactive') rec.stop();
    // todo como estaba
    st().loadConfig(original);
    if (prev.autoFocus && !st().autoFocus) st().toggle('autoFocus');
    if (prev.scene !== 'studio') st().setScene(prev.scene);
    if (prev.pose !== 'work') st().setPose(prev.pose);
    st().requestCam('front34');
    videoState.active = false;
  }
}

export function isCancelled(e: unknown): boolean {
  return e instanceof Cancelled;
}
