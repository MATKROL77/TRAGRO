/**
 * Progreso real de la carga inicial (cartel "Preparando tu equipo…"): solo lo necesario para ver el
 * semi completo en el estudio. Lo que se precarga después (Exterior, Ruta, tractor, path tracer,
 * texturas KTX2) no cuenta.
 *
 * Etapas y peso: descargas críticas (HDRI del estudio por bytes y el módulo del revelado) 45 %,
 * modelo armado 25 %, primer cuadro compilado y dibujado 25 %, más un 5 % de arranque.
 */
type Stage = 'hdr' | 'modulos' | 'modelo' | 'cuadro';
const WEIGHT: Record<Stage, number> = { hdr: 30, modulos: 15, modelo: 25, cuadro: 25 };
const done: Record<Stage, number> = { hdr: 0, modulos: 0, modelo: 0, cuadro: 0 };
const listeners = new Set<(p: number) => void>();

export function loadProgress(): number {
  return 5 + (Object.keys(WEIGHT) as Stage[]).reduce((s, k) => s + WEIGHT[k] * done[k], 0);
}

export function markLoad(stage: Stage, fraction = 1): void {
  const v = Math.min(1, Math.max(done[stage], fraction));
  if (v === done[stage]) return;
  done[stage] = v;
  const p = loadProgress();
  listeners.forEach((l) => l(p));
}

export function onLoadProgress(fn: (p: number) => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/**
 * Descarga el HDRI del estudio con progreso por bytes (queda en la caché del navegador: el
 * cargador de three lo toma de ahí) y el módulo del revelado.
 */
export function prefetchCritical(hdrUrl: string, effects: () => Promise<unknown>): void {
  void (async () => {
    try {
      const res = await fetch(hdrUrl);
      const total = Number(res.headers.get('content-length') ?? 0);
      const reader = res.body?.getReader();
      if (!reader || !total) {
        await res.arrayBuffer();
      } else {
        let got = 0;
        for (;;) {
          const { done: end, value } = await reader.read();
          if (end) break;
          got += value?.byteLength ?? 0;
          markLoad('hdr', got / total);
        }
      }
    } catch {
      // Sin la descarga anticipada la escena igual lo carga.
    }
    markLoad('hdr', 1);
  })();
  void effects().then(() => markLoad('modulos', 1)).catch(() => markLoad('modulos', 1));
}
