// Casos del email de cotización: mínimo (FS1200 sin extras) y máximo (FP2200 con todo).
import raw from '../../src/config/fibo-collect-config.json';
import { assertConfig } from '../../src/config/validate';
import type { Selection } from '../../src/config/types';
import { computePrice } from '../../src/core/price';
import { normalize } from '../../src/core/rules';
import type { QuoteEmailInput } from '../../src/worker/email';

export const cfg = assertConfig(raw);

const all = (): Partial<Selection> => {
  const s: Partial<Selection> = { model: 'FP2200', inliner_config: '25x6', hopper_cover: 'automated', silo_size: '57', conveyor_type: 'hydraulic_1000', conveyor_length: 14, discharge_height: 3.4, custom_color: 'ral_3020' };
  for (const o of cfg.options) {
    if (o.type === 'boolean') s[o.id] = true;
    if (o.type === 'quantity') s[o.id] = 99;
  }
  return s;
};

function input(config: Partial<Selection>, contact: QuoteEmailInput['contact'], clientTotal: number | 'same'): QuoteEmailInput {
  const selection = normalize(cfg, config).selection;
  const price = computePrice(selection, cfg);
  return {
    id: '7f3c2a10-5b4e-4c1d-9a8e-2f6b0c9d1e42',
    date: new Date('2026-12-07T09:41:00Z'),
    selection, price, contact,
    clientTotal: clientTotal === 'same' ? price.total : clientTotal,
  };
}

export const minCase = (): QuoteEmailInput => input({ model: 'FS1200' }, {
  name: 'Anna Berg', company: 'Berg Byggvaror AB', email: 'anna.berg@example.se', phone: '', country: 'Sweden', message: '',
}, 'same');

export const maxCase = (): QuoteEmailInput => input(all(), {
  name: 'Mark "Doc" O\'Neill <script>alert(1)</script>',
  company: 'O\'Neill & Sons Builders\' Merchants Ltd',
  email: 'mark.oneill@example.co.uk',
  phone: '+44 20 7946 0958',
  country: 'United Kingdom',
  message: 'Hi fibo team,\nWe run two yards near Leeds and want a self-service station for trade customers by spring.\n\nCan you confirm lead time & whether the generator can be swapped for grid power later? <b>Thanks</b>',
}, 1);
