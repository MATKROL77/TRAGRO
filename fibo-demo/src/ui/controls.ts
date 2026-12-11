// Controles propios (sin selects nativos): tarjetas de opción, tarjetas de Inliner, filas con tilde
// animado, cantidad con −/+, rango con relleno y marcas, muestras de color. Todos accesibles (radio,
// checkbox y range nativos ocultos o estilizados) y con objetivos ≥ 44 px.
import type { FiboConfig, OptionDef, OptionValue, Selection } from '../config/types';
import { fromPrice, valueLabel } from '../core/price';
import { availability, hopperCount, maxDischargeHeight, modelOf, optionMax, valueAllowed } from '../core/rules';
import { has, len, money, moneyDelta, num, t } from '../core/text';
import { h } from './dom';
import { CHECK_SVG, icon } from './icons';

export interface ControlHandlers {
  onChange(id: string, value: OptionValue): void;
}

export interface Binding {
  opt: OptionDef;
  row: HTMLElement;
  sync(sel: Selection): void;
}

/** Opciones que solo se muestran cuando aplican (Application solo en FS; Inliner solo en FP). */
const HIDE_WHEN_NA = new Set(['inliner_config', 'fs_application']);

const chip = (text: string, cls = '') => h('span', { class: `chip-price ${cls}`.trim(), text });

function labelOf(cfg: FiboConfig, opt: OptionDef): string {
  if (opt.id === 'inliner_config') return t(cfg, 'inliner_configs.label');
  if (opt.id === 'model') return t(cfg, 'groups.model');
  return t(cfg, `options.${opt.id}.label`);
}

/** Precio que muestra el chip de una opción booleana/cantidad. */
function priceHint(cfg: FiboConfig, opt: OptionDef, sel: Selection): string {
  const pr = cfg.pricing.options[opt.id];
  if (!pr || pr.unit === 'included') return '';
  if (pr.values_by_kva) {
    const kva = opt.size_by_mixer?.[String(modelOf(cfg, sel).mixer_size)];
    return kva ? `${t(cfg, `options.${opt.id}.value_format`, { kva })} · ${moneyDelta(cfg, pr.values_by_kva[String(kva)])}` : '';
  }
  if (pr.price === undefined) return '';
  if (pr.unit === 'per_hopper') return `${moneyDelta(cfg, pr.price)} ${t(cfg, 'price.per_hopper')}`;
  if (opt.type === 'quantity') return t(cfg, 'controls.unit_each', { price: money(cfg, pr.price) });
  return moneyDelta(cfg, pr.price);
}

/** Precio de un valor de select (multiplicado por tolvas si corresponde). */
function valueDelta(cfg: FiboConfig, opt: OptionDef, v: string | number, sel: Selection): number {
  const pr = cfg.pricing.options[opt.id];
  const d = pr?.values?.[String(v)] ?? 0;
  return pr?.unit === 'per_hopper' ? d * hopperCount(cfg, sel) : d;
}

/** Estado de disponibilidad explicado dentro de la tarjeta (sin badges sueltos). */
function makeState(cfg: FiboConfig, opt: OptionDef, row: HTMLElement, note: HTMLElement) {
  return (sel: Selection, controls: (HTMLInputElement | HTMLButtonElement)[]) => {
    const av = availability(cfg, opt, sel);
    row.hidden = HIDE_WHEN_NA.has(opt.id) && !av.available;
    row.classList.toggle('is-disabled', !av.available);
    for (const c of controls) c.disabled = !av.available;
    note.hidden = av.available;
    note.replaceChildren(...(av.available ? [] : [h('span', { class: 'note-ico', 'aria-hidden': 'true' }), av.message ?? '']));
    if (!av.available) note.firstElementChild!.innerHTML = icon('lock', 14);
    return av.available;
  };
}

export function buildControl(cfg: FiboConfig, opt: OptionDef, handlers: ControlHandlers): Binding {
  const id = `opt-${opt.id}`;
  const labelText = labelOf(cfg, opt);
  const descKey = `options.${opt.id}.description`;
  const desc = has(cfg, descKey) ? t(cfg, descKey) : '';
  const descId = `${id}-desc`;
  const noteId = `${id}-note`;
  const note = h('p', { class: 'opt-note', id: noteId, hidden: true });
  const describedBy = [desc ? descId : '', noteId].filter(Boolean).join(' ');

  switch (opt.type) {
    case 'select': return opt.id === 'model' ? modelCards(cfg, opt, handlers) : optionCards(cfg, opt, handlers, { id, labelText, desc, descId, note, describedBy });
    case 'boolean':
    case 'included': return checkRow(cfg, opt, handlers, { id, labelText, desc, descId, note, describedBy });
    case 'quantity': return quantity(cfg, opt, handlers, { id, labelText, desc, descId, note, describedBy });
    case 'range': return range(cfg, opt, handlers, { id, labelText, desc, descId, note, describedBy });
    case 'color': return swatches(cfg, opt, handlers, { id, labelText, desc, descId, note, describedBy });
  }
}

interface Ctx { id: string; labelText: string; desc: string; descId: string; note: HTMLElement; describedBy: string }

function head(c: Ctx, labelFor?: string) {
  return h('div', { class: 'opt-head' },
    labelFor ? h('label', { class: 'opt-label', for: labelFor, text: c.labelText }) : h('span', { class: 'opt-label', id: `${c.id}-label`, text: c.labelText }),
  );
}

// ---------- Modelos ----------

function modelCards(cfg: FiboConfig, opt: OptionDef, handlers: ControlHandlers): Binding {
  const id = 'opt-model';
  const radios: HTMLInputElement[] = [];
  const grid = h('div', { class: 'model-grid', role: 'radiogroup', 'aria-labelledby': `${id}-label` });
  let family = '';
  for (const v of opt.values ?? []) {
    const m = cfg.models.find((x) => x.id === v)!;
    if (m.family !== family) {
      family = m.family;
      grid.append(h('p', { class: 'model-family', 'aria-hidden': 'true' }, h('span', { class: 'fam-ico' }), t(cfg, `models.${v}.label`).replace(/\d.*$/, '').trim()));
      grid.lastElementChild!.firstElementChild!.innerHTML = icon(`fam${m.family}`, 14);
    }
    const r = h('input', { type: 'radio', name: 'model', value: String(v), id: `${id}-${v}`, class: 'vh' }) as HTMLInputElement;
    r.addEventListener('change', () => r.checked && handlers.onChange('model', String(v)));
    radios.push(r);
    const fp = fromPrice(cfg, String(v));
    const from = t(cfg, 'compare.from', { price: money(cfg, fp.total) }) + (fp.inliner ? ` · ${inlinerNote(cfg, fp.inliner)}` : '');
    grid.append(h('label', { class: 'model-card', for: `${id}-${v}` }, r,
      h('span', { class: 'card-body' },
        h('span', { class: 'card-top' },
          h('b', { text: t(cfg, `models.${v}.label`) }),
          h('span', { class: 'radio-dot', 'aria-hidden': 'true' })),
        h('small', { text: t(cfg, `models.${v}.description`) }),
        h('span', { class: 'from', text: from }))));
  }
  // Última tarjeta de una familia con cantidad impar: ocupa las dos columnas.
  let run: HTMLElement[] = [];
  const flush = () => { if (run.length % 2 === 1) run[run.length - 1].classList.add('span-all'); run = []; };
  for (const el of Array.from(grid.children) as HTMLElement[]) {
    if (el.classList.contains('model-family')) flush(); else run.push(el);
  }
  flush();
  const row = h('div', { class: 'opt', id: `row-model` }, h('span', { class: 'sr-only', id: `${id}-label`, text: t(cfg, 'groups.model') }), grid);
  return { opt, row, sync(sel) { for (const r of radios) r.checked = r.value === String(sel.model); } };
}

// ---------- Select → tarjetas de opción ----------

function optionCards(cfg: FiboConfig, opt: OptionDef, handlers: ControlHandlers, c: Ctx): Binding {
  const inliner = opt.id === 'inliner_config';
  const compact = opt.id === 'conveyor_length';
  const grid = h('div', { class: `opt-cards${inliner ? ' inliner' : ''}${compact ? ' compact' : ''}`, role: 'radiogroup', 'aria-labelledby': `${c.id}-label`, 'aria-describedby': c.describedBy });
  const items = (opt.values ?? []).map((v) => {
    const rid = `${c.id}-${v}`;
    const r = h('input', { type: 'radio', name: opt.id, value: String(v), id: rid, class: 'vh' }) as HTMLInputElement;
    r.addEventListener('change', () => r.checked && handlers.onChange(opt.id, v));
    const price = chip('');
    let title: HTMLElement;
    let detail: HTMLElement | null = null;
    if (inliner) {
      const ic = cfg.inliner.configs.find((x) => x.id === v)!;
      title = h('b', { text: t(cfg, 'controls.inliner_boxes', { boxes: ic.boxes, volume: num(cfg, ic.box_volume_m3) }) });
      detail = h('small', { text: t(cfg, 'controls.inliner_total', { total: num(cfg, ic.total_m3) }) });
      const boxes = h('span', { class: 'boxes', 'aria-hidden': 'true' });
      for (let i = 0; i < ic.boxes; i++) boxes.append(h('i', { style: `--h:${0.45 + 0.55 * (ic.box_volume_m3 / 25)}` }));
      detail.prepend(boxes);
    } else {
      title = h('b', { text: valueLabel(cfg, opt, v) });
    }
    const label = h('label', { class: 'opt-card', for: rid }, r,
      h('span', { class: 'card-body' },
        h('span', { class: 'card-top' }, title, h('span', { class: 'radio-dot', 'aria-hidden': 'true' })),
        detail, price));
    return { v, r, label, price };
  });
  for (const it of items) grid.append(it.label);
  const row = h('div', { class: 'opt', id: `row-${opt.id}` }, head(c), c.desc ? h('p', { class: 'opt-desc', id: c.descId, text: c.desc }) : null, grid, c.note);
  const state = makeState(cfg, opt, row, c.note);
  return {
    opt, row,
    sync(sel) {
      const ok = state(sel, []);
      for (const it of items) {
        const allowed = ok && valueAllowed(cfg, opt, it.v, sel);
        it.r.disabled = !allowed;
        it.label.classList.toggle('is-off', !allowed);
        it.r.checked = String(sel[opt.id]) === String(it.v);
        if (inliner) {
          const p = cfg.pricing.inliner_configs[String(it.v)] as { price: number };
          it.price.textContent = money(cfg, p.price);
        } else {
          const d = valueDelta(cfg, opt, it.v, sel);
          it.price.textContent = !allowed ? t(cfg, 'badges.not_available') : d ? moneyDelta(cfg, d) : it.v === cfg.defaults[opt.id] ? t(cfg, 'controls.standard') : '';
          it.price.classList.toggle('muted', !d);
        }
      }
    },
  };
}

// ---------- Booleanos / incluidos: fila-tarjeta con tilde animado ----------

function checkRow(cfg: FiboConfig, opt: OptionDef, handlers: ControlHandlers, c: Ctx): Binding {
  const included = opt.type === 'included';
  const input = h('input', { type: 'checkbox', id: c.id, class: 'vh', 'aria-describedby': c.describedBy }) as HTMLInputElement;
  const price = chip('');
  const box = h('span', { class: 'check-box', 'aria-hidden': 'true' });
  box.innerHTML = CHECK_SVG;
  input.addEventListener('change', () => handlers.onChange(opt.id, input.checked));
  const row = h('label', { class: `check-card opt${included ? ' is-included' : ''}`, for: c.id, id: `row-${opt.id}` },
    input, box,
    h('span', { class: 'check-text' },
      h('span', { class: 'check-title', text: c.labelText }),
      c.desc ? h('span', { class: 'opt-desc', id: c.descId, text: c.desc }) : null,
      c.note),
    price);
  if (included) {
    input.checked = true;
    input.disabled = true;
    price.textContent = t(cfg, 'badges.included');
    price.classList.add('ok');
    return { opt, row, sync() { /* fijo */ } };
  }
  const state = makeState(cfg, opt, row, c.note);
  return {
    opt, row,
    sync(sel) {
      const ok = state(sel, [input]);
      input.checked = ok && sel[opt.id] === true;
      price.textContent = ok ? priceHint(cfg, opt, sel) : '';
      price.hidden = !price.textContent;
    },
  };
}

// ---------- Cantidad: píldora con −/+ ----------

function quantity(cfg: FiboConfig, opt: OptionDef, handlers: ControlHandlers, c: Ctx): Binding {
  const out = h('output', { id: `${c.id}-value`, class: 'qty-value', 'aria-live': 'off' });
  const dec = h('button', { type: 'button', class: 'qty-btn dec', 'aria-label': t(cfg, 'controls.decrease', { label: c.labelText }), 'aria-controls': `${c.id}-value` }) as HTMLButtonElement;
  const inc = h('button', { type: 'button', class: 'qty-btn inc', 'aria-label': t(cfg, 'controls.increase', { label: c.labelText }), 'aria-controls': `${c.id}-value` }) as HTMLButtonElement;
  dec.innerHTML = icon('minus', 18);
  inc.innerHTML = icon('plus', 18);
  const price = chip('');
  const maxEl = h('span', { class: 'qty-max' });
  let value = 0;
  dec.addEventListener('click', () => handlers.onChange(opt.id, value - 1));
  inc.addEventListener('click', () => handlers.onChange(opt.id, value + 1));
  const pill = h('div', { class: 'qty', role: 'group', 'aria-labelledby': `${c.id}-label`, 'aria-describedby': c.describedBy }, dec, out, inc);
  const row = h('div', { class: 'qty-card opt', id: `row-${opt.id}` },
    h('span', { class: 'check-text' },
      h('span', { class: 'check-title', id: `${c.id}-label`, text: c.labelText }),
      c.desc ? h('span', { class: 'opt-desc', id: c.descId, text: c.desc }) : null,
      h('span', { class: 'qty-meta' }, price, maxEl),
      c.note),
    pill);
  const state = makeState(cfg, opt, row, c.note);
  return {
    opt, row,
    sync(sel) {
      const ok = state(sel, [dec, inc]);
      value = Number(sel[opt.id]);
      const max = optionMax(cfg, opt, sel);
      out.textContent = String(value);
      row.classList.toggle('is-on', ok && value > 0);
      dec.disabled = !ok || value <= (opt.min ?? 0);
      inc.disabled = !ok || value >= max;
      maxEl.textContent = t(cfg, 'controls.max', { max });
      price.textContent = priceHint(cfg, opt, sel);
    },
  };
}

// ---------- Rango: pista propia con relleno, marcas y burbuja ----------

function range(cfg: FiboConfig, opt: OptionDef, handlers: ControlHandlers, c: Ctx): Binding {
  const min = opt.min ?? 0, max = opt.max ?? 1;
  const input = h('input', { type: 'range', id: c.id, min, max, step: opt.step, class: 'range', 'aria-describedby': c.describedBy }) as HTMLInputElement;
  const fmt = (v: number) => t(cfg, `options.${opt.id}.value_format`, { value: len(cfg, v) });
  const bubble = h('output', { class: 'range-bubble', for: c.id });
  const ticks = h('div', { class: 'range-ticks', 'aria-hidden': 'true' });
  const steps = 4;
  for (let i = 0; i <= steps; i++) ticks.append(h('span', { text: len(cfg, min + ((max - min) * i) / steps) }));
  const paint = (v: number) => {
    const k = (v - min) / (max - min);
    wrap.style.setProperty('--k', String(k));
    bubble.textContent = fmt(v);
  };
  input.addEventListener('input', () => {
    // sin pasar el tope (altura de salida según el largo de la cinta): nada de avisos mientras se arrastra
    if (Number(input.value) > cap) input.value = String(cap);
    paint(Number(input.value));
    handlers.onChange(opt.id, Number(input.value));
  });
  let cap = max;
  const wrap = h('div', { class: 'range-wrap' }, bubble, input, ticks);
  // Altura de salida: tope según el largo de la cinta (pendiente ≤ 24°, supuesto); lo de arriba queda rayado
  const capped = opt.id === 'discharge_height';
  const help = capped ? h('p', { class: 'opt-help', hidden: true }) : null;
  const row = h('div', { class: 'opt range-card', id: `row-${opt.id}` }, head(c, c.id), c.desc ? h('p', { class: 'opt-desc', id: c.descId, text: c.desc }) : null, wrap, help, c.note);
  const state = makeState(cfg, opt, row, c.note);
  return {
    opt, row,
    sync(sel) {
      state(sel, [input]);
      if (capped && help) {
        cap = maxDischargeHeight(cfg, sel);
        wrap.style.setProperty('--cap', String((cap - min) / (max - min)));
        wrap.classList.toggle('is-capped', cap < max);
        help.hidden = cap >= max;
        help.textContent = t(cfg, 'messages.discharge_height_cap', { max: len(cfg, cap), length: String(sel.conveyor_length) });
      }
      const locked = sel.minimix_kit === true;
      input.disabled = locked;
      row.classList.toggle('is-disabled', locked);
      const v = Number(sel[opt.id]);
      if (document.activeElement !== input || Number(input.value) !== v) input.value = String(v);
      input.setAttribute('aria-valuetext', fmt(v));
      paint(v);
    },
  };
}

// ---------- Color: muestras grandes con anillo y nombre ----------

function swatches(cfg: FiboConfig, opt: OptionDef, handlers: ControlHandlers, c: Ctx): Binding {
  const radios: HTMLInputElement[] = [];
  const wrap = h('div', { class: 'swatches', role: 'radiogroup', 'aria-labelledby': `${c.id}-label`, 'aria-describedby': c.describedBy });
  for (const p of opt.presets ?? []) {
    const preset = cfg.colors.custom_color_presets.find((x) => x.id === p)!;
    const r = h('input', { type: 'radio', name: opt.id, value: p, id: `${c.id}-${p}`, class: 'vh' }) as HTMLInputElement;
    r.addEventListener('change', () => r.checked && handlers.onChange(opt.id, p));
    radios.push(r);
    const dot = h('i', { 'aria-hidden': 'true' });
    dot.style.background = preset.hex;
    wrap.append(h('label', { class: 'swatch', for: `${c.id}-${p}` }, r, dot, h('span', { text: t(cfg, `options.${opt.id}.values.${p}`) })));
  }
  const price = chip('');
  const row = h('div', { class: 'opt', id: `row-${opt.id}` },
    h('div', { class: 'opt-head' }, h('span', { class: 'opt-label', id: `${c.id}-label`, text: c.labelText }), price),
    c.desc ? h('p', { class: 'opt-desc', id: c.descId, text: c.desc }) : null, wrap, c.note);
  return {
    opt, row,
    sync(sel) {
      for (const r of radios) r.checked = r.value === String(sel[opt.id]);
      const pr = cfg.pricing.options[opt.id];
      price.textContent = pr?.price && sel[opt.id] !== cfg.defaults[opt.id] ? moneyDelta(cfg, pr.price) : t(cfg, 'controls.standard');
      price.classList.toggle('muted', !(pr?.price && sel[opt.id] !== cfg.defaults[opt.id]));
    },
  };
}

/** "incl. smallest Inliner (3 × 15 m³)". */
export function inlinerNote(cfg: FiboConfig, id: string): string {
  const ic = cfg.inliner.configs.find((x) => x.id === id)!;
  return t(cfg, 'compare.inliner_note', { config: t(cfg, 'controls.inliner_boxes', { boxes: ic.boxes, volume: num(cfg, ic.box_volume_m3) }) });
}
