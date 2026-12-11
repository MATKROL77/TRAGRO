import { describe, expect, it } from 'vitest';
import { useStore } from '../src/state/store';
import { sanitizeConfig } from '../src/domain/catalog';
import { computePrice } from '../src/domain/pricing';
import { decodeConfig, encodeConfig } from '../src/domain/url';

const st = () => useStore.getState();

describe('auditoría funcional ronda 1', () => {
  it('F-001: un link con colores o texto no suma recargos ni cambia la pintura', () => {
    const base = sanitizeConfig({ family: 'draper', model: 'df2140' } as never);
    const raw = { ...base, colors: { main: '#FF0000', accent: '#00FF00', mainRal: 'RAL3020', accentRal: 'RAL6018' }, text: 'AUDIT' };
    const cfg = decodeConfig(encodeConfig(raw))!;
    expect(cfg.colors).toEqual(base.colors);
    expect(cfg.text).toBe('');
    expect(computePrice(cfg).total).toBe(129580);
    expect(computePrice(cfg).lines.every((l) => !l.key.startsWith('custom'))).toBe(true);
    expect(sanitizeConfig(raw).text).toBe('');
  });

  it('F-002: al volver a 30 pies se recupera "sin ruedas" y se avisa', () => {
    st().reset();
    st().setModel('df2130');
    st().select('gaugeWheels', 'off');
    expect(computePrice(st().config).total).toBe(100580);
    st().setModel('df2140');
    expect(st().config.selections.gaugeWheels).toBe('on');
    st().setModel('df2130');
    expect(st().config.selections.gaugeWheels).toBe('off');
    expect(computePrice(st().config).total).toBe(100580);
    expect(st().notice?.items.some((n) => n.group === 'gaugeWheels' && n.ruleId === 'restored')).toBe(true);
  });

  it('F-002: una elección explícita en el medio manda', () => {
    st().reset();
    st().setModel('df2130');
    st().select('gaugeWheels', 'off');
    st().setModel('df2140');
    st().setModel('df2135');
    st().select('gaugeWheels', 'on');
    st().setModel('df2130');
    expect(st().config.selections.gaugeWheels).toBe('on');
  });

  it('F-005: el ajuste por ancho elige la cosechadora más chica que alcanza, y vuelve al bajar', () => {
    st().reset();
    st().setModel('df2130');
    st().select('combineBrand', 'vassalli');
    st().select('combine_vassalli', 'dr550');
    st().setModel('df2135');
    expect(st().config.selections.combine_vassalli).toBe('v1550');
    st().setModel('df2130');
    expect(st().config.selections.combine_vassalli).toBe('dr550');
  });
});
