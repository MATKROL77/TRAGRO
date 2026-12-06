/// <reference lib="webworker" />
/**
 * Decodifica un .hdr (RGBE) fuera del hilo principal: descarga + RLE + conversión a media precisión.
 * Portado del configurador de semis del repo (src/three/hdrWorker.ts).
 * En el hilo principal eran 60–70 ms de CPU (250 ms o más en un celular).
 */
import { HalfFloatType } from 'three';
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
    const msg: HdrOut = { url, data: out.data, width: out.width, height: out.height };
    (self as unknown as Worker).postMessage(msg, [out.data.buffer as ArrayBuffer]);
  } catch (err) {
    (self as unknown as Worker).postMessage({ url, error: String(err) } satisfies HdrOut);
  }
};
