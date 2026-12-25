import { create } from 'zustand';
import { translate } from '../i18n';
import { useStore } from '../state/store';
import { touchInteraction } from '../three/runtime';

interface VideoJob {
  /** progreso 0…1 y texto; null = sin video en curso */
  job: { p: number; label: string } | null;
  message: string | null;
}
export const useVideoJob = create<VideoJob>(() => ({ job: null, message: null }));

let ctrl: AbortController | null = null;

/** Graba y descarga el video de la configuración (el módulo de grabación se carga recién al usarlo). */
export async function startConfigVideo() {
  if (useVideoJob.getState().job) return;
  const t = (k: string) => translate(useStore.getState().lang, k);
  const mod = await import('../video/configVideo');
  if (!mod.videoSupported()) {
    useVideoJob.setState({ message: t('video.unsupported') });
    return;
  }
  ctrl = new AbortController();
  useVideoJob.setState({ job: { p: 0, label: t('video.preparing') }, message: null });
  try {
    const r = await mod.recordConfigVideo((p, label) => useVideoJob.setState({ job: { p, label } }), ctrl.signal);
    const url = URL.createObjectURL(r.blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = r.name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
    useVideoJob.setState({ job: null, message: t('video.done') });
  } catch (e) {
    useVideoJob.setState({ job: null, message: mod.isCancelled(e) ? null : t('video.error') });
    if (!mod.isCancelled(e)) console.warn('video', e);
  } finally {
    ctrl = null;
    touchInteraction();
  }
}

export function cancelConfigVideo() {
  ctrl?.abort();
}
