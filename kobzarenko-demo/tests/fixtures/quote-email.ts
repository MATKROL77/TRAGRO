// Casos del email del pedido: mínimo (TZP-22 sin extras) y máximo (TZP-39 con todo).
import raw from '../../src/config/kobzarenko-config.json';
import { assertConfig } from '../../src/config/validate';
import type { Selection } from '../../src/config/types';
import { computePrice } from '../../src/core/price';
import { normalize } from '../../src/core/rules';
import type { QuoteEmailInput } from '../../src/worker/email';

export const cfg = assertConfig(raw);

const all = (): Partial<Selection> => {
  const s: Partial<Selection> = { model: 'TZP-39', rear_unit: 'manure_spreader_discs', cover: 'platform', tyres: '650_55_r26_5', suspension: 'hydraulic' };
  for (const o of cfg.options) {
    if (o.type === 'boolean') s[o.id] = true;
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

export const minCase = (): QuoteEmailInput => input({ model: 'TZP-22' }, {
  name: 'Anna Berg', company: 'Berg Byggvaror AB', email: 'anna.berg@example.se', phone: '', country: 'Sweden', message: '',
}, 'same');

export const maxCase = (): QuoteEmailInput => input(all(), {
  name: 'Mark "Doc" O\'Neill <script>alert(1)</script>',
  company: 'O\'Neill & Sons Builders\' Merchants Ltd',
  email: 'mark.oneill@example.co.uk',
  phone: '+44 20 7946 0958',
  country: 'United Kingdom',
  message: 'Hi Kobzarenko team,\nWe farm 900 ha near Leeds and want one trailer for silage, grain and manure by spring.\n\nCan you confirm lead time & whether the spreading unit can be added later? <b>Thanks</b>',
}, 1);
