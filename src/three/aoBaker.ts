/**
 * Cliente del worker de AO: un pedido por tipo (el último gana), caché de resultados y
 * aplicación sobre las mallas fusionadas (atributo `aOcc`, sin recompilar nada).
 */
import * as THREE from 'three';
import type { BuildKind } from './modelBuilder';

export interface AOResult {
  key: string;
  kind: BuildKind;
  buckets: { key: string; occ: Float32Array }[];
  ms: number;
}

let worker: Worker | null = null;
let broken = false;
let seq = 0;
let busy = false;
const queued = new Map<BuildKind, { key: string; input: unknown }>();
const cache = new Map<string, AOResult>();
const listeners = new Set<(r: AOResult) => void>();
export const aoStats = { bakes: 0, ms: 0 };

function getWorker(): Worker | null {
  if (worker || broken) return worker;
  try {
    worker = new Worker(new URL('./aoWorker.ts', import.meta.url), { type: 'module', name: 'oclusion' });
    worker.onmessage = (e: MessageEvent<AOResult & { ok: boolean; error?: string }>) => {
      busy = false;
      if (e.data.ok) {
        aoStats.bakes++;
        aoStats.ms += e.data.ms;
        const r: AOResult = { key: e.data.key, kind: e.data.kind, buckets: e.data.buckets, ms: e.data.ms };
        cache.set(`${r.kind}:${r.key}`, r);
        while (cache.size > 8) cache.delete(cache.keys().next().value as string);
        listeners.forEach((l) => l(r));
      } else console.warn('[configurador] oclusión ambiental no disponible', e.data.error);
      pump();
    };
    worker.onerror = () => {
      broken = true;
      worker = null;
    };
  } catch {
    broken = true;
  }
  return worker;
}

function pump(): void {
  if (busy || queued.size === 0) return;
  const kind: BuildKind = queued.has('trailer') ? 'trailer' : 'tractor';
  const job = queued.get(kind)!;
  queued.delete(kind);
  if (cache.has(`${kind}:${job.key}`)) {
    listeners.forEach((l) => l(cache.get(`${kind}:${job.key}`)!));
    pump();
    return;
  }
  const w = getWorker();
  if (!w) return;
  busy = true;
  w.postMessage({ id: ++seq, kind, key: job.key, input: job.input });
}

/** Pide la AO de un modelo (si ya está en caché, avisa enseguida). */
export function requestAO(kind: BuildKind, key: string, input: unknown): void {
  const hit = cache.get(`${kind}:${key}`);
  if (hit) {
    listeners.forEach((l) => l(hit));
    return;
  }
  queued.set(kind, { key, input: JSON.parse(JSON.stringify(input)) });
  pump();
}

export function onAO(fn: (r: AOResult) => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/** Aplica la AO a las mallas fusionadas del modelo (si coinciden en cantidad de vértices). */
export function applyAO(buckets: Map<string, THREE.Mesh>, r: AOResult): boolean {
  let ok = true;
  for (const b of r.buckets) {
    const mesh = buckets.get(b.key);
    const pos = mesh?.geometry.getAttribute('position');
    if (!mesh || !pos || pos.count !== b.occ.length) {
      ok = false;
      continue;
    }
    mesh.geometry.setAttribute('aOcc', new THREE.BufferAttribute(b.occ, 1));
  }
  return ok;
}
