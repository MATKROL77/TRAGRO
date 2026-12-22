/// <reference lib="webworker" />
/**
 * Decodifica un .hdr (RGBE) fuera del hilo principal: descarga + RLE + conversión a media precisión.
 * Portado del configurador de semis del repo (src/three/hdrWorker.ts).
 * En el hilo principal eran 60–70 ms de CPU (250 ms o más en un celular).
 */
import { DataUtils, HalfFloatType } from 'three';
import { RGBELoader } from 'three/examples/jsm/loaders/RGBELoader.js';

export interface HdrOut {
  url: string;
  data?: Uint16Array;
  width?: number;
  height?: number;
  error?: string;
}

self.onmessage = async (e: MessageEvent<{ url: string }>) => {
  const { url } = e.data;
  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`${res.status} ${url}`);
    const buf = await res.arrayBuffer();
    const loader = new RGBELoader();
    loader.setDataType(HalfFloatType);
    const out = loader.parse(buf) as unknown as { data: Uint16Array; width: number; height: number };
    // El disco del sol (sin recortar en el original) lo aporta la luz direccional: se recorta a 30
    // para que el entorno no duplique el sol ni queme los reflejos.
    const CLAMP = 30;
    const d = out.data;
    for (let i = 0; i < d.length; i += 4) {
      for (let k = 0; k < 3; k++) {
        const v = DataUtils.fromHalfFloat(d[i + k]);
        if (v > CLAMP) d[i + k] = DataUtils.toHalfFloat(CLAMP);
      }
    }
    const msg: HdrOut = { url, data: out.data, width: out.width, height: out.height };
    (self as unknown as Worker).postMessage(msg, [out.data.buffer as ArrayBuffer]);
  } catch (err) {
    (self as unknown as Worker).postMessage({ url, error: String(err) } satisfies HdrOut);
  }
};
