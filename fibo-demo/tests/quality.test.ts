import { describe, expect, it } from 'vitest';
import { detectTier, FrameMonitor, TIERS } from '../src/three/quality';

const hw = (o: Partial<{ cores: number; memory: number; coarse: boolean; screen: number; gpu: string }>) => ({ cores: 8, memory: 8, coarse: false, screen: 2560, gpu: '', ...o });

describe('calidad adaptativa', () => {
  it('detecta tiers por hardware', () => {
    expect(detectTier(hw({ coarse: true, cores: 8, memory: 4, gpu: 'Adreno (TM) 610' }))).toBe('low');
    expect(detectTier(hw({ gpu: 'ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero)))' }))).toBe('low');
    expect(detectTier(hw({ gpu: 'ANGLE (NVIDIA, NVIDIA GeForce RTX 3060)' }))).toBe('high');
    expect(detectTier(hw({ gpu: 'Apple M2' }))).toBe('high');
    expect(detectTier(hw({ cores: 4, memory: 8, gpu: 'Intel(R) Iris(R) Xe Graphics' }))).toBe('medium');
    expect(detectTier(hw({ cores: 2 }))).toBe('low');
    // integradas o desconocidas: medium (sube solo si se redujo y el frame time lo permite)
    expect(detectTier(hw({ cores: 12, memory: 16, gpu: 'ANGLE (Intel, Intel(R) Iris(R) Xe Graphics Direct3D11)' }))).toBe('medium');
    expect(detectTier(hw({ cores: 16, memory: 16, gpu: 'ANGLE (AMD, AMD Radeon(TM) Graphics Direct3D11)' }))).toBe('medium');
    expect(detectTier(hw({ cores: 16, memory: 16, gpu: '' }))).toBe('medium');
    expect(detectTier(hw({ cores: 8, memory: 16, gpu: 'ANGLE (AMD, AMD Radeon RX 6600)' }))).toBe('high');
  });

  it('parámetros por tier según la sección D', () => {
    expect(TIERS.low.maxPixelRatio).toBe(1.5); // nitidez en celular; baja a 1 solo si el monitor lo pide
    expect(TIERS.low.antialias).toBe(true);
    expect(TIERS.low.shadows).toBe(false);
    expect(TIERS.low.textureSize).toBe(256);
    expect(TIERS.medium.shadowMapSize).toBe(1024);
    expect(TIERS.high.shadowMapSize).toBe(2048);
    expect(TIERS.high.antialias).toBe(true);
    expect(TIERS.high.textureSize).toBe(1024);
  });

  it('baja un tier si el promedio supera 22 ms durante 2 s', () => {
    const m = new FrameMonitor();
    let t = 0, verdict = null;
    for (let i = 0; i < 200 && !verdict; i++) { t += 30; verdict = m.sample(t, false); }
    expect(verdict).toBe('down');
    expect(t).toBeGreaterThanOrEqual(1900);
    expect(t).toBeLessThan(2300);
  });

  it('sube solo si fue reducido y queda bajo 12 ms durante 6 s', () => {
    const fast = (canUpgrade: boolean) => {
      const m = new FrameMonitor();
      let t = 0, verdict = null;
      for (let i = 0; i < 1000 && !verdict; i++) { t += 8; verdict = m.sample(t, canUpgrade); }
      return { verdict, t };
    };
    expect(fast(false).verdict).toBe(null);
    const r = fast(true);
    expect(r.verdict).toBe('up');
    expect(r.t).toBeGreaterThanOrEqual(5700);
  });

  it('un hueco (sin render) reinicia la ventana', () => {
    const m = new FrameMonitor();
    let t = 0;
    for (let i = 0; i < 50; i++) { t += 30; m.sample(t, false); }
    t += 1000;
    let verdict = null;
    for (let i = 0; i < 40 && !verdict; i++) { t += 30; verdict = m.sample(t, false); }
    expect(verdict).toBe(null);
  });
});
