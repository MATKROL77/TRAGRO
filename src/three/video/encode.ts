/**
 * Salida del video: recibe cuadros de un canvas y devuelve el archivo.
 *
 * 1) WebCodecs + H.264 en MP4 (Chrome, Edge, Safari 16.4+): se codifica cuadro por cuadro, así el video
 *    sale fluido aunque el equipo sea lento, y se abre directo en WhatsApp e Instagram.
 * 2) Si no hay H.264 por WebCodecs, graba el canvas en tiempo real con MediaRecorder: MP4 si el
 *    navegador puede y, si no, WebM.
 */
import { ArrayBufferTarget, Muxer } from 'mp4-muxer';

/** Cede el hilo sin los topes que los navegadores le ponen a setTimeout en pestañas de fondo. */
export function nextTask(): Promise<void> {
  return new Promise((r) => {
    const c = new MessageChannel();
    c.port1.onmessage = () => {
      c.port1.close();
      r();
    };
    c.port2.postMessage(0);
  });
}

export interface Sink {
  ext: 'mp4' | 'webm';
  /** true: hay que entregar los cuadros al ritmo del reloj. */
  realtime: boolean;
  write: (t: number) => Promise<void>;
  /** Segundos de atraso respecto del reloj (tiempo real): si es mucho, el cuadro se saltea. */
  lag: (t: number) => number;
  /** Pausa entre cuadros mientras se arma un modelo (solo tiempo real). */
  pause: () => void;
  resume: () => void;
  finish: () => Promise<Blob>;
  abort: () => void;
}

/** Perfiles de H.264, del mejor al más compatible. Nivel 4.0: hasta 1080p a 30 cuadros. */
const AVC = ['avc1.640028', 'avc1.4d0028', 'avc1.420028', 'avc1.42002a', 'avc1.42001f'];

async function pickCodec(width: number, height: number, fps: number, bitrate: number): Promise<VideoEncoderConfig | null> {
  if (typeof VideoEncoder === 'undefined' || typeof VideoFrame === 'undefined') return null;
  for (const codec of AVC) {
    const cfg: VideoEncoderConfig = { codec, width, height, bitrate, framerate: fps, bitrateMode: 'variable', latencyMode: 'quality', avc: { format: 'avc' } };
    try {
      const r = await VideoEncoder.isConfigSupported(cfg);
      if (r.supported) return cfg;
    } catch {
      // perfil desconocido para este navegador: se prueba el siguiente
    }
  }
  return null;
}

function mediaMime(): { mime: string; ext: 'mp4' | 'webm' } | null {
  if (typeof MediaRecorder === 'undefined' || typeof HTMLCanvasElement.prototype.captureStream !== 'function') return null;
  for (const mime of ['video/mp4;codecs=avc1.640028', 'video/mp4;codecs=avc1.42002a', 'video/mp4']) if (MediaRecorder.isTypeSupported(mime)) return { mime, ext: 'mp4' };
  for (const mime of ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm']) if (MediaRecorder.isTypeSupported(mime)) return { mime, ext: 'webm' };
  return null;
}

/** ¿Este navegador puede guardar un video de alguna forma? */
export function canRecord(): boolean {
  return typeof VideoEncoder !== 'undefined' || mediaMime() !== null;
}

export async function createSink(canvas: HTMLCanvasElement, fps: number, bitrate: number, forceRealtime = false): Promise<Sink | null> {
  const { width, height } = canvas;
  const cfg = forceRealtime ? null : await pickCodec(width, height, fps, bitrate);
  if (cfg) return webCodecsSink(canvas, cfg, fps);
  const m = mediaMime();
  return m ? recorderSink(canvas, m, fps, bitrate) : null;
}

function webCodecsSink(canvas: HTMLCanvasElement, cfg: VideoEncoderConfig, fps: number): Sink {
  const target = new ArrayBufferTarget();
  const muxer = new Muxer({ target, video: { codec: 'avc', width: canvas.width, height: canvas.height, frameRate: fps }, fastStart: 'in-memory' });
  let error: unknown = null;
  const encoder = new VideoEncoder({
    output: (chunk, meta) => muxer.addVideoChunk(chunk, meta),
    error: (e) => (error = e),
  });
  encoder.configure(cfg);
  let n = 0;
  const us = 1e6 / fps;
  return {
    ext: 'mp4',
    realtime: false,
    write: async () => {
      // El codificador va a su ritmo: con varios cuadros en espera se lo deja avanzar (no acumula memoria).
      while (encoder.encodeQueueSize > 4 && !error) await nextTask();
      if (error) throw error;
      const frame = new VideoFrame(canvas, { timestamp: Math.round(n * us), duration: Math.round(us) });
      encoder.encode(frame, { keyFrame: n % (fps * 2) === 0 });
      frame.close();
      n++;
    },
    lag: () => 0,
    pause: () => undefined,
    resume: () => undefined,
    finish: async () => {
      await encoder.flush();
      if (error) throw error;
      encoder.close();
      muxer.finalize();
      return new Blob([target.buffer], { type: 'video/mp4' });
    },
    abort: () => {
      if (encoder.state !== 'closed') encoder.close();
    },
  };
}

function recorderSink(canvas: HTMLCanvasElement, m: { mime: string; ext: 'mp4' | 'webm' }, fps: number, bitrate: number): Sink {
  const stream = canvas.captureStream(fps);
  const rec = new MediaRecorder(stream, { mimeType: m.mime, videoBitsPerSecond: bitrate });
  const chunks: Blob[] = [];
  rec.ondataavailable = (e) => {
    if (e.data.size) chunks.push(e.data);
  };
  let clock = 0;
  let last = 0;
  const stop = () => stream.getTracks().forEach((t) => t.stop());
  return {
    ext: m.ext,
    realtime: true,
    write: async (t) => {
      const now = performance.now();
      if (rec.state === 'inactive') {
        rec.start(1000);
        last = now;
      }
      clock += (now - last) / 1000;
      last = now;
      if (clock < t) {
        await new Promise((r) => setTimeout(r, (t - clock) * 1000));
        const after = performance.now();
        clock += (after - last) / 1000;
        last = after;
      }
    },
    lag: (t) => (rec.state === 'inactive' ? 0 : clock + (performance.now() - last) / 1000 - t),
    pause: () => {
      if (rec.state === 'recording') rec.pause();
    },
    resume: () => {
      if (rec.state === 'paused') rec.resume();
      last = performance.now();
    },
    finish: () =>
      new Promise<Blob>((resolve, reject) => {
        rec.onerror = () => reject(new Error('MediaRecorder'));
        rec.onstop = () => {
          stop();
          resolve(new Blob(chunks, { type: m.mime.split(';')[0] }));
        };
        rec.stop();
      }),
    abort: () => {
      if (rec.state !== 'inactive') rec.stop();
      stop();
    },
  };
}
