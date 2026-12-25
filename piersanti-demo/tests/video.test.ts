import { describe, expect, it } from 'vitest';
import { createDefaultConfig } from '../src/domain/catalog';
import { resolve } from '../src/domain/rules';
import { videoSteps } from '../src/video/configVideo';

const withSel = (model: string, sel: Record<string, string>) => {
  const c = createDefaultConfig('draper');
  return resolve({ ...c, model, selections: { ...c.selections, ...sel } }).config;
};

describe('video de la configuración', () => {
  it('arranca de serie y suma lo agregado en el orden de armado (lo que queda tapado primero)', () => {
    const cfg = withSel('df2135', { reel: 'cam', dividers: 'opener', crossAuger: 'on', heightSensor: 'on', knifeDrive: 'schumacher', gaugeWheels: 'on' });
    const { base, steps } = videoSteps(cfg);
    expect(steps.map((s) => s.group)).toEqual(['gaugeWheels', 'knifeDrive', 'heightSensor', 'crossAuger', 'dividers', 'reel']);
    expect(base.selections.reel).toBe('orbital');
    expect(base.selections.gaugeWheels).toBe('off');
    expect(base.model).toBe('df2135');
    expect(base.selections.combineBrand).toBe(cfg.selections.combineBrand);
  });
  it('en 40+ pies las ruedas de apoyo son de serie: no aparecen como agregado', () => {
    const { steps } = videoSteps(withSel('df2140', { crossAuger: 'on' }));
    expect(steps.map((s) => s.group)).toEqual(['crossAuger']);
  });
  it('configuración de serie: sin pasos', () => {
    expect(videoSteps(withSel('df2130', { gaugeWheels: 'off' })).steps).toEqual([]);
  });
});
