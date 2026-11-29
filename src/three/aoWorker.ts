/**
 * Web Worker de oclusión ambiental por vértice. Arma el mismo modelo que el worker de geometría
 * (determinista: mismas mallas y vértices) y hornea `aOcc`. Va aparte para no demorar la
 * geometría: la AO llega unos segundos después y se aplica sin regenerar nada.
 */
import * as THREE from 'three';
import type { Config } from '@/core/types';
import type { MaterialSet } from './materials';
import { buildTrailer } from './model';
import { buildTractor, type TractorOptions } from './parts/tractor';
import { bakeVertexAO } from './kit/vertexAO';

const mat = new THREE.MeshBasicMaterial();
const mats = new Proxy({}, { get: () => mat }) as unknown as MaterialSet;

type Req = { id: number; kind: 'trailer'; input: Config; key: string } | { id: number; kind: 'tractor'; input: TractorOptions; key: string };

self.onmessage = (e: MessageEvent<Req>) => {
  const { id, key, kind } = e.data;
  try {
    const t0 = performance.now();
    const m = kind === 'trailer' ? buildTrailer(e.data.input as Config, mats) : buildTractor(e.data.input as TractorOptions, mats);
    const ao = bakeVertexAO(m.root, m.buckets, { groundY: 0 });
    const out: { key: string; occ: Float32Array }[] = [];
    const transfer: ArrayBuffer[] = [];
    for (const [k, occ] of ao) {
      out.push({ key: k, occ });
      transfer.push(occ.buffer as ArrayBuffer);
    }
    m.dispose();
    (self as unknown as Worker).postMessage({ id, ok: true, kind, key, buckets: out, ms: performance.now() - t0 }, transfer);
  } catch (err) {
    (self as unknown as Worker).postMessage({ id, ok: false, kind, key, error: String(err) });
  }
};
