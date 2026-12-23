// Pestaña "Productivity": estimación del acarreo con los datos que pone el cliente.
// Del fabricante solo entran el volumen y la carga útil publicados del modelo elegido (src/core/productivity.ts).
import type { KzConfig, Selection } from '../config/types';
import {
  clampField, productivityDefaults, productivityFor, PRODUCTIVITY_FIELDS, PRODUCTIVITY_MATERIALS,
  type ProductivityInput, type ProductivityKey,
} from '../core/productivity';
import { has, num, t } from '../core/text';
import { h } from './dom';
import { icon } from './icons';

export function mountProductivity(root: HTMLElement, cfg: KzConfig, announce: (text: string) => void = () => {}) {
  const P = (k: string, v?: Record<string, string | number>) => t(cfg, `productivity.${k}`, v);
  const input: ProductivityInput = productivityDefaults();
  let sel: Selection | null = null;

  const trailer = h('p', { class: 'prod-trailer' });
  const kpis = h('div', { class: 'prod-kpis' });
  const kpi = (key: string) => {
    const b = h('b', { 'data-kpi': key });
    kpis.append(h('div', { class: 'prod-kpi' }, h('span', { text: P(`kpi.${key}`) }), b));
    return b;
  };
  const kTrips = kpi('trips_hour'), kTh = kpi('t_hour'), kM3h = kpi('m3_hour'), kTd = kpi('t_day');

  // Un control deslizante por dato, con su valor a la vista (y anunciado al moverlo).
  const sliders = new Map<ProductivityKey, { range: HTMLInputElement; out: HTMLElement; wrap: HTMLElement }>();
  const fields = h('div', { class: 'prod-fields' });
  const show = (key: ProductivityKey, value: number) => P(`units.${key}`, { value: num(cfg, value, PRODUCTIVITY_FIELDS.find((f) => f.key === key)!.decimals) });
  for (const f of PRODUCTIVITY_FIELDS) {
    const id = `prod-${f.key}`;
    const out = h('output', { class: 'prod-out', for: id });
    const range = h('input', { type: 'range', class: 'range', id, min: f.min, max: f.max, step: f.step, value: f.initial, 'data-field': f.key }) as HTMLInputElement;
    const wrap = h('div', { class: 'prod-field' },
      h('div', { class: 'prod-label' }, h('label', { for: id, text: P(`fields.${f.key}`) }), out),
      range,
      has(cfg, `productivity.hints.${f.key}`) ? h('p', { class: 'prod-hint', id: `${id}-hint`, text: P(`hints.${f.key}`) }) : null);
    if (has(cfg, `productivity.hints.${f.key}`)) range.setAttribute('aria-describedby', `${id}-hint`);
    range.addEventListener('input', () => { input[f.key] = clampField(f.key, Number(range.value)); render(); });
    sliders.set(f.key, { range, out, wrap });
    fields.append(wrap);
  }

  // Atajos de densidad: materiales de referencia (el control deslizante sigue mandando).
  const chips = h('div', { class: 'prod-chips', role: 'group', 'aria-label': P('material') });
  for (const m of PRODUCTIVITY_MATERIALS) {
    const b = h('button', { type: 'button', class: 'prod-chip', 'data-material': m.id, 'aria-pressed': 'false', text: P('material_chip', { name: P(`materials.${m.id}`), value: num(cfg, m.density_kg_m3) }) });
    b.addEventListener('click', () => { input.density_kg_m3 = clampField('density_kg_m3', m.density_kg_m3); render(); });
    chips.append(b);
  }
  sliders.get('density_kg_m3')!.wrap.append(h('p', { class: 'prod-hint', text: P('material') }), chips);

  const results = h('dl', { class: 'prod-results' });
  const row = (key: string) => {
    const dd = h('dd', { 'data-row': key });
    results.append(h('div', {}, h('dt', { text: P(`rows.${key}`) }), dd));
    return dd;
  };
  const rCycle = row('cycle'), rTrip = row('trip'), rLimit = row('limit'), rTrips = row('trips_hour'), rHour = row('per_hour'), rTripsDay = row('trips_day'), rDay = row('per_day');

  const reset = h('button', { type: 'button', class: 'btn btn-ghost prod-reset', id: 'prod-reset' });
  reset.innerHTML = `${icon('undo', 16)}<span>${P('reset')}</span>`;
  reset.addEventListener('click', () => { Object.assign(input, productivityDefaults()); render(); announce(P('reset_done')); });

  root.replaceChildren(
    h('div', { class: 'step-head' },
      h('h2', { class: 'step-title' }, P('heading'), ' ', h('span', { class: 'status st-estimado', text: P('badge') })),
      h('p', { class: 'step-sub', text: P('intro') })),
    trailer,
    kpis,
    h('h3', { class: 'tech-sub', text: P('inputs') }),
    fields,
    reset,
    h('h3', { class: 'tech-sub', text: P('results') }),
    results,
    h('p', { class: 'prod-legend', text: P('legend') }),
    h('p', { class: 'prod-legend prod-formula', text: P('formula') }),
  );

  const n1 = (v: number) => num(cfg, v, 1);
  function render() {
    for (const f of PRODUCTIVITY_FIELDS) {
      const s = sliders.get(f.key)!;
      s.range.value = String(input[f.key]);
      const text = show(f.key, input[f.key]);
      s.out.textContent = text;
      s.range.setAttribute('aria-valuetext', text);
      s.range.style.setProperty('--k', String((input[f.key] - f.min) / (f.max - f.min)));
    }
    for (const b of chips.querySelectorAll<HTMLElement>('[data-material]')) {
      const m = PRODUCTIVITY_MATERIALS.find((x) => x.id === b.dataset.material)!;
      b.setAttribute('aria-pressed', String(m.density_kg_m3 === input.density_kg_m3));
    }
    if (!sel) return;
    const r = productivityFor(cfg, sel, input);
    trailer.replaceChildren(
      h('b', { text: P('trailer', { model: t(cfg, `models.${String(sel.model)}.label`), volume: num(cfg, r.volume_m3), payload: num(cfg, r.payload_t) }) }),
      h('span', { text: P(sel.extensions === true ? 'trailer_note_ext' : 'trailer_note') }));
    kTrips.textContent = n1(r.trips_per_hour);
    kTh.textContent = P('formats.t', { value: n1(r.t_per_hour) });
    kM3h.textContent = P('formats.m3', { value: n1(r.m3_per_hour) });
    kTd.textContent = P('formats.t', { value: num(cfg, r.t_per_day, 0) });
    rCycle.textContent = P('formats.cycle', { cycle: n1(r.cycle_min), load: num(cfg, input.load_min), travel: n1(r.travel_min), unload: num(cfg, input.unload_min) });
    rTrip.textContent = P('formats.trip', { t: n1(r.t_per_trip), m3: n1(r.m3_per_trip) });
    rLimit.textContent = r.limit === 'payload'
      ? P('formats.limit_payload', { payload: num(cfg, r.payload_t), fill: num(cfg, Math.floor(r.fill * 100), 0) })
      : P('formats.limit_volume', { t: n1(r.t_per_trip), payload: num(cfg, r.payload_t) });
    rLimit.dataset.limit = r.limit;
    rTrips.textContent = n1(r.trips_per_hour);
    rHour.textContent = P('formats.rate', { t: n1(r.t_per_hour), m3: n1(r.m3_per_hour) });
    rTripsDay.textContent = P('formats.trips_day', { trips: num(cfg, r.trips_per_day), hours: num(cfg, input.hours) });
    rDay.textContent = P('formats.rate', { t: num(cfg, r.t_per_day, 0), m3: num(cfg, r.m3_per_day, 0) });
  }
  render();

  return {
    update(next: Selection) { sel = next; render(); },
    /** Para pruebas: datos que puso el cliente. */
    get input() { return { ...input }; },
  };
}
