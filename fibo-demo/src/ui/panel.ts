// Panel de opciones: secciones según ui.groups, controles nativos y reglas leídas del JSON.
// El DOM se crea una vez; update() solo sincroniza valores, estados y badges (no pierde el foco).
import type { FiboConfig, OptionDef, OptionValue, Selection } from '../config/types';
import { valueLabel } from '../core/price';
import { availability, hopperCount, modelOf, optionMax, valueAllowed } from '../core/rules';
import { len, money, moneyDelta, t } from '../core/text';
import { h, nextId } from './dom';

export interface PanelHandlers {
  onChange(id: string, value: OptionValue): void;
}

interface Binding {
  opt: OptionDef;
  row: HTMLElement;
  sync(sel: Selection): void;
}

/** Opciones que solo se muestran cuando aplican ("aparece el select fs_application"; Inliner solo en FP). */
const HIDE_WHEN_NA = new Set(['inliner_config', 'fs_application']);

function priceHint(cfg: FiboConfig, opt: OptionDef, sel: Selection): string {
  const pr = cfg.pricing.options[opt.id];
  if (!pr || pr.unit === 'included') return '';
  if (pr.values_by_kva) {
    const kva = opt.size_by_mixer?.[String(modelOf(cfg, sel).mixer_size)];
    return kva ? `${t(cfg, `options.${opt.id}.value_format`, { kva })} · ${moneyDelta(cfg, pr.values_by_kva[String(kva)])}` : '';
  }
  if (pr.price === undefined) return '';
  if (pr.unit === 'per_hopper') return `${moneyDelta(cfg, pr.price)} ${t(cfg, 'price.per_hopper')}`;
  return moneyDelta(cfg, pr.price);
}

function selectOptionText(cfg: FiboConfig, opt: OptionDef, v: string | number, sel: Selection, allowed: boolean): string {
  let text = valueLabel(cfg, opt, v);
  const pr = cfg.pricing.options[opt.id];
  const delta = pr?.values?.[String(v)];
  if (delta) {
    const mult = pr.unit === 'per_hopper' ? hopperCount(cfg, sel) : 1;
    text += ` (${moneyDelta(cfg, delta * mult)})`;
  }
  if (!allowed) text += ` — ${t(cfg, 'badges.not_available')}`;
  return text;
}

export function mountPanel(form: HTMLFormElement, cfg: FiboConfig, handlers: PanelHandlers) {
  const bindings: Binding[] = [];
  const groups = Object.keys(cfg.ui.groups as Record<string, string>);
  const mobile = matchMedia('(max-width: 899.98px)').matches;
  const frag = document.createDocumentFragment();

  groups.forEach((g, gi) => {
    const opts = cfg.options.filter((o) => o.group === g);
    if (!opts.length) return;
    const legendId = nextId('grp');
    const fs = h('fieldset', { 'aria-labelledby': legendId });
    const details = h('details', { class: 'group', open: !mobile || gi === 0, 'data-group': g },
      h('summary', { id: legendId, text: t(cfg, `groups.${g}`) }),
      fs);
    for (const opt of opts) {
      const b = buildControl(cfg, opt, handlers);
      fs.append(b.row);
      bindings.push(b);
    }
    frag.append(details);
  });
  form.replaceChildren(frag);
  form.addEventListener('submit', (e) => e.preventDefault());

  return {
    update(sel: Selection) {
      for (const b of bindings) b.sync(sel);
    },
  };
}

function buildControl(cfg: FiboConfig, opt: OptionDef, handlers: PanelHandlers): Binding {
  const id = `opt-${opt.id}`;
  const descId = `${id}-desc`;
  const msgId = `${id}-msg`;
  const labelText = opt.id === 'inliner_config' ? t(cfg, 'inliner_configs.label') : opt.id === 'model' ? t(cfg, 'groups.model') : t(cfg, `options.${opt.id}.label`);
  const descKey = `options.${opt.id}.description`;
  let desc = '';
  try { desc = t(cfg, descKey); } catch { /* sin descripción */ }
  const msg = h('p', { class: 'opt-msg', id: msgId, hidden: true });
  const badge = h('span', { class: 'badge', hidden: true });
  const descEl = desc ? h('p', { class: 'opt-desc', id: descId, text: desc }) : null;
  const describedBy = [desc ? descId : '', msgId].filter(Boolean).join(' ');

  const setState = (row: HTMLElement, sel: Selection, controls: (HTMLInputElement | HTMLSelectElement | HTMLButtonElement)[]) => {
    const av = availability(cfg, opt, sel);
    const hide = HIDE_WHEN_NA.has(opt.id) && !av.available;
    row.hidden = hide;
    row.classList.toggle('is-disabled', !av.available);
    for (const c of controls) c.disabled = !av.available;
    if (!av.available) {
      // Sin aplicar al modelo: badge con texto. Requisito faltante: mensaje bajo el control.
      badge.hidden = av.reason !== 'not_available';
      badge.className = 'badge warn';
      badge.textContent = av.message ?? '';
      msg.hidden = av.reason !== 'requires';
      msg.textContent = av.reason === 'requires' ? av.message ?? '' : '';
    } else {
      badge.hidden = true;
      msg.hidden = true;
      msg.textContent = '';
    }
    return av.available;
  };

  switch (opt.type) {
    case 'select': {
      if (opt.id === 'model') {
        const radios: HTMLInputElement[] = [];
        const grid = h('div', { class: 'models', role: 'radiogroup', 'aria-labelledby': `${id}-label` });
        for (const v of opt.values ?? []) {
          const r = h('input', { type: 'radio', name: 'model', value: String(v), id: `${id}-${v}` }) as HTMLInputElement;
          r.addEventListener('change', () => r.checked && handlers.onChange('model', String(v)));
          radios.push(r);
          grid.append(h('label', { class: 'model-card', for: `${id}-${v}` }, r,
            h('span', {}, h('b', { text: t(cfg, `models.${v}.label`) }), h('small', { text: t(cfg, `models.${v}.description`) }))));
        }
        const row = h('div', { class: 'opt' }, h('span', { class: 'sr-only', id: `${id}-label`, text: labelText }), grid);
        return { opt, row, sync(sel) { for (const r of radios) r.checked = r.value === String(sel.model); } };
      }
      const select = h('select', { id, 'aria-describedby': describedBy }) as HTMLSelectElement;
      const optionEls = (opt.values ?? []).map((v) => {
        const label = opt.id === 'inliner_config' ? t(cfg, `inliner_configs.${v}`) : '';
        const o = h('option', { value: String(v), text: label });
        select.append(o);
        return o;
      });
      select.addEventListener('change', () => {
        const raw = select.value;
        const typed = (opt.values ?? []).find((v) => String(v) === raw) ?? raw;
        handlers.onChange(opt.id, typed);
      });
      const row = h('div', { class: 'opt' },
        h('div', { class: 'opt-head' }, h('label', { class: 'opt-label', for: id, text: labelText }), badge),
        select, descEl, msg);
      return {
        opt, row,
        sync(sel) {
          setState(row, sel, [select]);
          (opt.values ?? []).forEach((v, i) => {
            const allowed = valueAllowed(cfg, opt, v, sel);
            optionEls[i].disabled = !allowed;
            if (opt.id !== 'inliner_config') optionEls[i].textContent = selectOptionText(cfg, opt, v, sel, allowed);
            else {
              const p = cfg.pricing.inliner_configs[String(v)] as { price: number };
              optionEls[i].textContent = `${t(cfg, `inliner_configs.${v}`)} (${money(cfg, p.price)})`;
            }
          });
          select.value = String(sel[opt.id]);
        },
      };
    }
    case 'boolean':
    case 'included': {
      const input = h('input', { type: 'checkbox', id, 'aria-describedby': describedBy }) as HTMLInputElement;
      const hint = h('span', { class: 'badge', hidden: true });
      const included = opt.type === 'included';
      if (included) {
        input.checked = true;
        input.disabled = true;
        hint.hidden = false;
        hint.className = 'badge ok';
        hint.textContent = t(cfg, 'badges.included');
      }
      input.addEventListener('change', () => handlers.onChange(opt.id, input.checked));
      const row = h('label', { class: 'check opt', for: id },
        input,
        h('span', { class: 'check-text' }, h('span', { text: labelText }), hint, badge),
        descEl, msg);
      return {
        opt, row,
        sync(sel) {
          if (included) return;
          const ok = setState(row, sel, [input]);
          input.checked = sel[opt.id] === true;
          const p = ok ? priceHint(cfg, opt, sel) : '';
          hint.hidden = !p;
          hint.textContent = p;
        },
      };
    }
    case 'quantity': {
      const out = h('output', { id: `${id}-value`, 'aria-live': 'off' });
      const dec = h('button', { type: 'button', 'aria-label': t(cfg, 'controls.decrease', { label: labelText }), 'aria-controls': `${id}-value`, text: '−' }) as HTMLButtonElement;
      const inc = h('button', { type: 'button', 'aria-label': t(cfg, 'controls.increase', { label: labelText }), 'aria-controls': `${id}-value`, text: '+' }) as HTMLButtonElement;
      const maxEl = h('span', { class: 'qty-max' });
      const hint = h('span', { class: 'badge' });
      let value = 0;
      dec.addEventListener('click', () => handlers.onChange(opt.id, value - 1));
      inc.addEventListener('click', () => handlers.onChange(opt.id, value + 1));
      const group = h('div', { class: 'stepper', role: 'group', 'aria-labelledby': `${id}-label`, 'aria-describedby': describedBy }, dec, out, inc);
      const row = h('div', { class: 'opt' },
        h('div', { class: 'opt-head' }, h('span', { class: 'opt-label', id: `${id}-label`, text: labelText }), badge),
        h('div', { class: 'qty-row' }, group, h('span', {}, hint, ' ', maxEl)),
        descEl, msg);
      return {
        opt, row,
        sync(sel) {
          const ok = setState(row, sel, [dec, inc]);
          value = Number(sel[opt.id]);
          const max = optionMax(cfg, opt, sel);
          out.textContent = String(value);
          dec.disabled = !ok || value <= (opt.min ?? 0);
          inc.disabled = !ok || value >= max;
          maxEl.textContent = t(cfg, 'controls.max', { max });
          hint.textContent = priceHint(cfg, opt, sel);
        },
      };
    }
    case 'range': {
      const input = h('input', { type: 'range', id, min: opt.min, max: opt.max, step: opt.step, 'aria-describedby': describedBy }) as HTMLInputElement;
      const out = h('output', { for: id });
      const fmt = (v: number) => t(cfg, `options.${opt.id}.value_format`, { value: len(cfg, v) });
      input.addEventListener('input', () => {
        out.textContent = fmt(Number(input.value));
        handlers.onChange(opt.id, Number(input.value));
      });
      const row = h('div', { class: 'opt' },
        h('div', { class: 'opt-head' }, h('label', { class: 'opt-label', for: id, text: labelText }), badge),
        h('div', { class: 'range-row' }, input, out),
        descEl, msg);
      return {
        opt, row,
        sync(sel) {
          setState(row, sel, [input]);
          const locked = sel.minimix_kit === true;
          input.disabled = locked;
          row.classList.toggle('is-disabled', locked);
          const v = Number(sel[opt.id]);
          if (document.activeElement !== input || Number(input.value) !== v) input.value = String(v);
          input.setAttribute('aria-valuetext', fmt(v));
          out.textContent = fmt(v);
        },
      };
    }
    case 'color': {
      const radios: HTMLInputElement[] = [];
      const wrap = h('div', { class: 'swatches', role: 'radiogroup', 'aria-labelledby': `${id}-label`, 'aria-describedby': describedBy });
      for (const p of opt.presets ?? []) {
        const preset = cfg.colors.custom_color_presets.find((c) => c.id === p)!;
        const r = h('input', { type: 'radio', name: opt.id, value: p, id: `${id}-${p}` }) as HTMLInputElement;
        r.addEventListener('change', () => r.checked && handlers.onChange(opt.id, p));
        radios.push(r);
        const i = h('i', { 'aria-hidden': 'true' });
        i.style.background = preset.hex;
        wrap.append(h('label', { class: 'swatch', for: `${id}-${p}` }, r, h('span', {}, i, t(cfg, `options.${opt.id}.values.${p}`))));
      }
      const hint = h('span', { class: 'badge' });
      const row = h('div', { class: 'opt' },
        h('div', { class: 'opt-head' }, h('span', { class: 'opt-label', id: `${id}-label`, text: labelText }), hint),
        wrap, descEl, msg);
      return {
        opt, row,
        sync(sel) {
          for (const r of radios) r.checked = r.value === String(sel[opt.id]);
          const pr = cfg.pricing.options[opt.id];
          hint.textContent = pr?.price && sel[opt.id] !== cfg.defaults[opt.id] ? moneyDelta(cfg, pr.price) : '';
          hint.hidden = !hint.textContent;
        },
      };
    }
  }
}

