// Controles propios (sin selects nativos): tarjetas de modelo, tarjetas de opción y filas con tilde
// animado. Todos accesibles (radio y checkbox nativos ocultos) y con objetivos ≥ 44 px.
import type { KzConfig, OptionDef, OptionValue, Selection } from '../config/types';
import { fromPrice, valueAmount, valueLabel } from '../core/price';
import { availability, forcedBy, modelOf, valueAllowed, wheelCount } from '../core/rules';
import { fill, has, money, moneyDelta, num, t } from '../core/text';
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

/** Opciones que solo se muestran en los modelos que las tienen (suspensión: solo TZP-39). */
const HIDE_WHEN_NA = new Set(['suspension']);

const chip = (text: string, cls = '') => h('span', { class: `chip-price ${cls}`.trim(), text });

/** Estado de disponibilidad explicado dentro de la tarjeta (sin badges sueltos). */
function makeState(cfg: KzConfig, opt: OptionDef, row: HTMLElement, note: HTMLElement) {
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

export function buildControl(cfg: KzConfig, opt: OptionDef, handlers: ControlHandlers): Binding {
  const id = `opt-${opt.id}`;
  const labelText = opt.id === 'model' ? t(cfg, 'groups.model') : t(cfg, `options.${opt.id}.label`);
  const descKey = `options.${opt.id}.description`;
  const desc = has(cfg, descKey) ? t(cfg, descKey) : '';
  const descId = `${id}-desc`;
  const noteId = `${id}-note`;
  const note = h('p', { class: 'opt-note', id: noteId, hidden: true });
  const describedBy = [desc ? descId : '', noteId].filter(Boolean).join(' ');
  const ctx: Ctx = { id, labelText, desc, descId, note, describedBy };
  if (opt.type === 'boolean') return checkRow(cfg, opt, handlers, ctx);
  return opt.id === 'model' ? modelCards(cfg, opt, handlers) : optionCards(cfg, opt, handlers, ctx);
}

interface Ctx { id: string; labelText: string; desc: string; descId: string; note: HTMLElement; describedBy: string }

// ---------- Modelos: agrupados por cantidad de ejes ----------

function modelCards(cfg: KzConfig, opt: OptionDef, handlers: ControlHandlers): Binding {
  const id = 'opt-model';
  const radios: HTMLInputElement[] = [];
  const grid = h('div', { class: 'model-grid', role: 'radiogroup', 'aria-labelledby': `${id}-label` });
  let axles = 0;
  // Agrupadas por cantidad de ejes (2, 3, 4); dentro de cada grupo, de menor a mayor.
  const axlesOf = (v: string) => cfg.models.find((x) => x.id === v)!.axles;
  const ordered = [...(opt.values ?? [])].sort((p, q) => axlesOf(p.id) - axlesOf(q.id));
  for (const { id: v } of ordered) {
    const m = cfg.models.find((x) => x.id === v)!;
    if (m.axles !== axles) {
      axles = m.axles;
      grid.append(h('p', { class: 'model-family', 'aria-hidden': 'true' }, h('span', { class: 'fam-ico' }), t(cfg, `model_groups.${axles}`)));
      grid.lastElementChild!.firstElementChild!.innerHTML = icon(`axles${axles}`, 14);
    }
    const r = h('input', { type: 'radio', name: 'model', value: v, id: `${id}-${v}`, class: 'vh' }) as HTMLInputElement;
    r.addEventListener('change', () => r.checked && handlers.onChange('model', v));
    radios.push(r);
    grid.append(h('label', { class: 'model-card', for: `${id}-${v}` }, r,
      h('span', { class: 'card-body' },
        h('span', { class: 'card-top' },
          h('b', { text: t(cfg, `models.${v}.label`) }),
          h('span', { class: 'radio-dot', 'aria-hidden': 'true' })),
        h('small', { text: t(cfg, `models.${v}.description`) }),
        h('span', { class: 'from', text: t(cfg, 'compare.from', { price: money(cfg, fromPrice(cfg, v).total) }) }))));
  }
  // Última tarjeta de un grupo con cantidad impar: ocupa las dos columnas.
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

function optionCards(cfg: KzConfig, opt: OptionDef, handlers: ControlHandlers, c: Ctx): Binding {
  const grid = h('div', { class: 'opt-cards', role: 'radiogroup', 'aria-labelledby': `${c.id}-label`, 'aria-describedby': c.describedBy });
  const items = (opt.values ?? []).map(({ id: v }) => {
    const rid = `${c.id}-${v}`;
    const r = h('input', { type: 'radio', name: opt.id, value: v, id: rid, class: 'vh' }) as HTMLInputElement;
    r.addEventListener('change', () => r.checked && handlers.onChange(opt.id, v));
    const price = chip('');
    const dk = `options.${opt.id}.value_descriptions.${v}`;
    const label = h('label', { class: 'opt-card', for: rid }, r,
      h('span', { class: 'card-body' },
        h('span', { class: 'card-top' }, h('b', { text: valueLabel(cfg, opt, v) }), h('span', { class: 'radio-dot', 'aria-hidden': 'true' })),
        has(cfg, dk) ? h('small', { text: t(cfg, dk) }) : null, price));
    return { v, r, label, price };
  });
  for (const it of items) grid.append(it.label);
  const row = h('div', { class: 'opt', id: `row-${opt.id}` },
    h('div', { class: 'opt-head' }, h('span', { class: 'opt-label', id: `${c.id}-label`, text: c.labelText })),
    c.desc ? h('p', { class: 'opt-desc', id: c.descId, text: c.desc }) : null, grid, c.note);
  const state = makeState(cfg, opt, row, c.note);
  const perWheel = cfg.pricing.options[opt.id]?.unit === 'per_wheel';
  return {
    opt, row,
    sync(sel) {
      const ok = state(sel, []);
      for (const it of items) {
        const allowed = ok && valueAllowed(cfg, opt, it.v, sel);
        it.r.disabled = !allowed;
        it.label.classList.toggle('is-off', !allowed);
        it.r.checked = String(sel[opt.id]) === it.v;
        const d = valueAmount(cfg, opt, it.v, sel);
        it.price.textContent = !allowed ? t(cfg, 'badges.not_available')
          : d ? `${moneyDelta(cfg, d)}${perWheel ? ` · ${t(cfg, 'controls.wheels', { count: wheelCount(cfg, sel) })}` : ''}`
            : it.v === cfg.defaults[opt.id] ? t(cfg, 'controls.standard') : '';
        it.price.classList.toggle('muted', !d || !allowed);
      }
    },
  };
}

// ---------- Booleanos: fila-tarjeta con tilde animado ----------

function checkRow(cfg: KzConfig, opt: OptionDef, handlers: ControlHandlers, c: Ctx): Binding {
  const input = h('input', { type: 'checkbox', id: c.id, class: 'vh', 'aria-describedby': c.describedBy }) as HTMLInputElement;
  const price = chip('');
  const descEl = c.desc ? h('span', { class: 'opt-desc', id: c.descId, text: c.desc }) : null;
  const box = h('span', { class: 'check-box', 'aria-hidden': 'true' });
  box.innerHTML = CHECK_SVG;
  input.addEventListener('change', () => handlers.onChange(opt.id, input.checked));
  const row = h('label', { class: 'check-card opt', for: c.id, id: `row-${opt.id}` },
    input, box,
    h('span', { class: 'check-text' },
      h('span', { class: 'check-title', text: c.labelText }),
      descEl,
      c.note),
    price);
  const state = makeState(cfg, opt, row, c.note);
  return {
    opt, row,
    sync(sel) {
      const ok = state(sel, [input]);
      // Una regla la deja fijada (p. ej. cardanes con el sinfín): tildada, bloqueada y con el motivo a la vista.
      const forced = ok && !!forcedBy(cfg, opt.id, sel);
      input.checked = ok && sel[opt.id] === true;
      input.disabled = !ok || forced;
      row.classList.toggle('is-forced', forced);
      if (forced) {
        c.note.hidden = false;
        c.note.replaceChildren(h('span', { class: 'note-ico', 'aria-hidden': 'true' }), t(cfg, `options.${opt.id}.forced`));
        c.note.firstElementChild!.innerHTML = icon('lock', 14);
      }
      if (descEl && c.desc.includes('{')) {
        const m = modelOf(cfg, sel);
        descEl.textContent = fill(c.desc, { from: num(cfg, m.volume_m3), to: num(cfg, m.volume_ext_m3) });
      }
      const amount = valueAmount(cfg, opt, true, sel);
      price.textContent = ok && amount ? moneyDelta(cfg, amount) : '';
      price.hidden = !price.textContent;
    },
  };
}
