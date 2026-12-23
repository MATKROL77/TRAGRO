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

/** Cuánto se neutraliza el piso de la foto (0–1) y hacia qué tono (apenas cálido). */
const GROUND_MIX = 0.8;
const GROUND_TINT = [1.03, 1.0, 0.93];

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
    // Debajo del horizonte la foto trae tierra rojiza que tiñe de naranja lo que mira hacia abajo: el piso real de
    // la escena es rastrojo claro, así que esa mitad se lleva a un tono casi neutro (misma luminancia).
    const h = out.height, w = out.width, y0 = Math.floor(h * 0.5), y1 = Math.floor(h * 0.54);
    for (let y = 0; y < h; y++) {
      const k = y <= y0 ? 0 : y >= y1 ? GROUND_MIX : (GROUND_MIX * (y - y0)) / (y1 - y0);
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4;
        let r = DataUtils.fromHalfFloat(d[i]), g = DataUtils.fromHalfFloat(d[i + 1]), b = DataUtils.fromHalfFloat(d[i + 2]);
        const over = r > CLAMP || g > CLAMP || b > CLAMP;
        if (!over && k === 0) continue;
        if (k > 0) {
          const l = 0.2126 * r + 0.7152 * g + 0.0722 * b;
          r += (l * GROUND_TINT[0] - r) * k; g += (l * GROUND_TINT[1] - g) * k; b += (l * GROUND_TINT[2] - b) * k;
        }
        d[i] = DataUtils.toHalfFloat(Math.min(CLAMP, r));
        d[i + 1] = DataUtils.toHalfFloat(Math.min(CLAMP, g));
        d[i + 2] = DataUtils.toHalfFloat(Math.min(CLAMP, b));
      }
    }
    const msg: HdrOut = { url, data: out.data, width: out.width, height: out.height };
    (self as unknown as Worker).postMessage(msg, [out.data.buffer as ArrayBuffer]);
  } catch (err) {
    (self as unknown as Worker).postMessage({ url, error: String(err) } satisfies HdrOut);
  }
};
