/**
 * Panel de rendimiento (solo con ?debug=1; se importa dinámicamente).
 *
 * Va arriba a la derecha del visor, plegable con un botón, y no tapa ningún control (botones de
 * escena, barra del visor, ayuda de Manejar, tarjeta de precio). Muestra fps y tiempos de CPU/GPU
 * (r3f-perf sin su interfaz), el cuadro más largo de los últimos 5 s (incluye trabas del hilo
 * principal), draw calls, programas, memoria estimada de GPU, DPR, el estado del refinado y el
 * del path tracer ("path tracing: preparando 40 %").
 */
import { useEffect } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { getPerf, PerfHeadless } from 'r3f-perf';
import { estimateGpuMemory, installFrameStats } from './frameStats';
import { refineState } from '../refine/ProgressiveRefine';

/** "refinando 120/400 muestras (path tracing)", "refinado 400/400…" o "tiempo real". */
function refineLine(): string {
  const r = refineState;
  if (r.mode === 'tiempo real') return `refinado: tiempo real${r.lastCut ? ` (último corte: ${r.lastCut})` : ''}`;
  if (r.note) return `refinado: ${r.mode} · ${r.note}`;
  const done = !r.refining && r.samples >= r.target;
  return `${done ? 'refinado' : 'refinando'} ${r.samples}/${r.target} muestras (${r.mode})${r.lastCut ? ` · último corte: ${r.lastCut}` : ''}`;
}

const KEY = 'debug-panel-abierto';

export default function PerfOverlay() {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const stats = installFrameStats(gl);
  useFrame(() => stats.beginFrame(), -1000);

  useEffect(() => {
    const wrap = document.createElement('div');
    wrap.setAttribute('data-testid', 'debug-panel');
    Object.assign(wrap.style, {
      position: 'fixed', zIndex: '40', display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '4px', pointerEvents: 'none',
      font: '11px/1.45 ui-monospace, SFMono-Regular, Menlo, monospace',
    } as CSSStyleDeclaration);
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.setAttribute('data-testid', 'debug-toggle');
    Object.assign(btn.style, {
      pointerEvents: 'auto', border: '0', borderRadius: '6px', padding: '3px 8px', cursor: 'pointer',
      background: 'rgba(16,20,28,0.86)', color: '#e8edf2', font: 'inherit',
    } as CSSStyleDeclaration);
    const box = document.createElement('div');
    box.setAttribute('data-testid', 'debug-extra');
    Object.assign(box.style, {
      padding: '6px 9px', borderRadius: '6px', background: 'rgba(16,20,28,0.86)', color: '#e8edf2', whiteSpace: 'pre-wrap', wordBreak: 'break-word', boxSizing: 'border-box',
    } as CSSStyleDeclaration);
    wrap.append(btn, box);
    document.body.appendChild(wrap);

    let open = true;
    try {
      const v = localStorage.getItem(KEY);
      open = v === null ? !window.matchMedia('(max-width: 900px)').matches : v === '1';
    } catch {
      // sin almacenamiento: abierto en escritorio
    }
    const render = () => {
      btn.textContent = open ? 'debug ▴' : 'debug ▾';
      btn.setAttribute('aria-expanded', String(open));
      box.style.display = open ? 'block' : 'none';
    };
    btn.addEventListener('click', () => {
      open = !open;
      try {
        localStorage.setItem(KEY, open ? '1' : '0');
      } catch {
        // sin almacenamiento
      }
      render();
    });
    render();

    // Arriba a la derecha del visor, en el espacio libre a la derecha de la tarjeta de precio.
    const place = () => {
      const stage = document.querySelector('.stage') ?? document.querySelector('.viewer');
      const r = stage?.getBoundingClientRect();
      const right = r?.right ?? window.innerWidth;
      wrap.style.top = `${Math.round((r?.top ?? 0) + 8)}px`;
      wrap.style.right = `${Math.round(window.innerWidth - right + 8)}px`;
      const card = document.querySelector('.pcard')?.getBoundingClientRect();
      const left = card && card.width > 0 && card.top < (r?.top ?? 0) + 200 ? card.right + 10 : (r?.left ?? 0) + 8;
      const w = Math.max(160, Math.min(430, right - 8 - left));
      wrap.style.width = `${w}px`;
      box.style.width = `${w}px`;
    };
    place();

    // Cuadros reales del navegador (requestAnimationFrame): detecta trabas aunque el 3D no esté dibujando.
    const gaps: { t: number; dt: number }[] = [];
    let last = performance.now();
    let raf = 0;
    const loop = (t: number) => {
      gaps.push({ t, dt: t - last });
      last = t;
      while (gaps.length && gaps[0].t < t - 5000) gaps.shift();
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    let mem = estimateGpuMemory(scene);
    let tick = 0;
    const id = window.setInterval(() => {
      place();
      if (!open) return;
      if (++tick % 4 === 0) mem = estimateGpuMemory(scene);
      const maxGap = gaps.reduce((m, g) => Math.max(m, g.dt), 0);
      const fr = stats.recent(5000);
      const maxRender = fr.reduce((m, f) => Math.max(m, f.renderMs), 0);
      const last3d = fr[fr.length - 1];
      const log = (getPerf() as unknown as { log?: { fps?: number; gpu?: number; cpu?: number } }).log ?? {};
      box.textContent =
        `fps ${Math.round(log.fps ?? 0)} · CPU ${(log.cpu ?? 0).toFixed(1)} ms · GPU ${(log.gpu ?? 0).toFixed(1)} ms\n` +
        `cuadro máx (5 s): ${maxGap.toFixed(1)} ms${maxGap > 50 ? '  ⚠' : ''}\n` +
        `render CPU máx:   ${maxRender.toFixed(1)} ms\n` +
        `cuadros 3D (5 s): ${fr.length}\n` +
        `programas: ${last3d?.programs ?? gl.info.programs?.length ?? 0}  draw calls: ${last3d?.calls ?? '-'}  triángulos: ${last3d?.triangles ?? '-'}\n` +
        `GPU (estim.): tex ${mem.texturesMB.toFixed(1)} MB · geo ${mem.geometryMB.toFixed(1)} MB\n` +
        `DPR ${gl.getPixelRatio().toFixed(2)}\n` +
        refineLine() +
        (refineState.pt ? `\npath tracing: ${refineState.pt}` : '');
    }, 250);
    window.addEventListener('resize', place);
    return () => {
      cancelAnimationFrame(raf);
      window.clearInterval(id);
      window.removeEventListener('resize', place);
      wrap.remove();
    };
  }, [gl, scene, stats]);

  return <PerfHeadless matrixUpdate={false} deepAnalyze={false} />;
}
