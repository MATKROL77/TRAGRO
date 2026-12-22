// Calidad adaptativa: detección de tier por hardware y monitor de frame time con histéresis.
// Los valores de esta tabla son parámetros de render de la sección D (RENDIMIENTO), no datos de producto.

export type Tier = 'low' | 'medium' | 'high';
export type QualityChoice = 'auto' | 'low' | 'medium' | 'high';

export interface TierSettings {
  tier: Tier;
  maxPixelRatio: number;
  antialias: boolean;
  shadows: boolean;
  shadowMapSize: number;
  softShadows: boolean;
  textureSize: number;
  segments: number;
  roundSegments: number;
  beltAnimation: boolean;
  fakeShadowsEverywhere: boolean;
  ambientOcclusion: boolean;
}

export const TIERS: Record<Tier, TierSettings> = {
  low: { tier: 'low', maxPixelRatio: 1.5, antialias: true, shadows: false, shadowMapSize: 0, softShadows: false, textureSize: 256, segments: 14, roundSegments: 1, beltAnimation: false, fakeShadowsEverywhere: true, ambientOcclusion: false },
  medium: { tier: 'medium', maxPixelRatio: 1.5, antialias: false, shadows: true, shadowMapSize: 1024, softShadows: false, textureSize: 512, segments: 24, roundSegments: 2, beltAnimation: true, fakeShadowsEverywhere: true, ambientOcclusion: false },
  high: { tier: 'high', maxPixelRatio: 2, antialias: true, shadows: true, shadowMapSize: 2048, softShadows: true, textureSize: 1024, segments: 40, roundSegments: 3, beltAnimation: true, fakeShadowsEverywhere: false, ambientOcclusion: true },
};

export const ORDER: Tier[] = ['low', 'medium', 'high'];

const WEAK_GPU = /(swiftshader|llvmpipe|softpipe|mali-[gt]?[0-9]{1,2}\b|mali-4|adreno \(tm\) [1-5][0-9]{2}\b|powervr|sgx|intel\(r\) (hd|uhd) graphics( [1-6][0-9]{2})?\b|intel hd|gma|apple a[7-9]\b|videocore)/i;
// Solo GPU dedicadas (y Apple M): las integradas (Iris Xe, Radeon Graphics/Vega) y las desconocidas arrancan en medium.
const STRONG_GPU = /(nvidia|geforce|rtx|gtx|quadro|radeon (rx|pro)|apple m[1-9]|apple gpu|arc a)/i;

export interface HardwareInfo { cores: number; memory: number | undefined; coarse: boolean; screen: number; gpu: string }

export function readHardware(gl?: WebGLRenderingContext | WebGL2RenderingContext | null): HardwareInfo {
  let gpu = '';
  if (gl) {
    try {
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      gpu = String(ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER));
    } catch { /* sin info */ }
  }
  return {
    cores: navigator.hardwareConcurrency || 4,
    memory: (navigator as Navigator & { deviceMemory?: number }).deviceMemory,
    coarse: matchMedia('(pointer: coarse)').matches,
    screen: Math.max(screen.width, screen.height) * (window.devicePixelRatio || 1),
    gpu,
  };
}

/** Tier inicial por hardware. */
export function detectTier(hw: HardwareInfo): Tier {
  const weak = WEAK_GPU.test(hw.gpu);
  const strong = STRONG_GPU.test(hw.gpu);
  if (hw.coarse) {
    // Celulares y tablets: low salvo equipos claramente potentes.
    return !weak && hw.cores >= 8 && (hw.memory ?? 4) >= 8 && strong ? 'medium' : 'low';
  }
  if (weak || hw.cores <= 2 || (hw.memory !== undefined && hw.memory <= 2)) return 'low';
  if (strong && hw.cores >= 6 && (hw.memory ?? 8) >= 8) return 'high';
  return 'medium';
}

/**
 * Monitor de frame time: si el promedio supera 22 ms durante 2 s se pide bajar un tier;
 * si queda bajo 12 ms durante 6 s y el tier fue reducido automáticamente, se pide subir uno.
 * Solo cuenta frames consecutivos (render continuo); un hueco reinicia la ventana.
 */
export class FrameMonitor {
  private samples: Float32Array;
  private times: Float32Array;
  private head = 0;
  private count = 0;
  private lastFrame = -1;
  constructor(private readonly opts = { slowMs: 22, slowSpan: 2000, fastMs: 12, fastSpan: 6000, gapMs: 250 }) {
    this.samples = new Float32Array(1024);
    this.times = new Float32Array(1024);
  }
  reset(): void { this.count = 0; this.head = 0; this.lastFrame = -1; }

  /** Promedio de los frames de los últimos `span` ms (NaN si la ventana no cubre el span). Sin asignaciones. */
  private avgOver(now: number, span: number): number {
    const cap = this.samples.length;
    let sum = 0, n = 0, oldest = now;
    for (let i = 1; i <= this.count; i++) {
      const idx = (this.head - i + cap) % cap;
      if (now - this.times[idx] > span) break;
      sum += this.samples[idx]; n++; oldest = this.times[idx];
    }
    return now - oldest >= span * 0.95 && n > 0 ? sum / n : NaN;
  }

  /** Registra un frame. Devuelve 'down', 'up' o null. */
  sample(now: number, canUpgrade: boolean): 'down' | 'up' | null {
    if (this.lastFrame < 0 || now - this.lastFrame > this.opts.gapMs) {
      this.lastFrame = now;
      this.count = 0;
      return null;
    }
    const dt = now - this.lastFrame;
    this.lastFrame = now;
    const cap = this.samples.length;
    this.samples[this.head] = dt;
    this.times[this.head] = now;
    this.head = (this.head + 1) % cap;
    if (this.count < cap) this.count++;
    if (this.avgOver(now, this.opts.slowSpan) > this.opts.slowMs) { this.reset(); return 'down'; }
    if (canUpgrade && this.avgOver(now, this.opts.fastSpan) < this.opts.fastMs) { this.reset(); return 'up'; }
    return null;
  }
}
