// Pestaña "Technical data": datos de la configuración actual con su estado (publicado / estimado).
import type { FiboConfig, Selection, Status } from '../config/types';
import { valueLabel } from '../core/price';
import { familyOf, inlinerOf, modelOf, optionById } from '../core/rules';
import { len, num, t } from '../core/text';
import { h } from './dom';

export function statusPill(cfg: FiboConfig, s: Status) {
  return h('span', { class: `status st-${s.replace(' ', '-')}`, text: t(cfg, `tech.status.${s}`) });
}

export function mountTech(root: HTMLElement, cfg: FiboConfig) {
  const tbody = h('tbody');
  root.replaceChildren(
    h('div', { class: 'step-head' },
      h('h2', { class: 'step-title', text: t(cfg, 'tech.heading') }),
      h('p', { class: 'step-sub', text: t(cfg, 'tech.intro') })),
    h('table', { class: 'tech-table' },
      h('thead', {}, h('tr', {},
        h('th', { scope: 'col', text: t(cfg, 'tech.col_item') }),
        h('th', { scope: 'col', text: t(cfg, 'tech.col_value') }),
        h('th', { scope: 'col', class: 'st-col', text: t(cfg, 'tech.col_status') }))),
      tbody),
    h('div', { class: 'tech-foot' },
      h('p', { text: t(cfg, 'app.demo_note') }),
      h('p', { text: `${t(cfg, 'footer.sources')} ${t(cfg, 'footer.privacy')}` })),
  );
  const S = (k: string, v: Record<string, string | number>) => t(cfg, `summary.${k}`, v);
  return {
    update(sel: Selection) {
      const m = modelOf(cfg, sel);
      const fam = familyOf(cfg, sel);
      const rows: [string, string, Status][] = [];
      const dim = (d: { w: number; h: number; l: number }) => S('dimensions_format', { w: len(cfg, d.w), h: len(cfg, d.h), l: len(cfg, d.l) });
      rows.push(['dims_working', dim(m.dimensions.working), m.dimensions.working.status]);
      if (m.dimensions.extended_sides && fam !== 'FP') rows.push(['dims_extended', dim(m.dimensions.extended_sides), m.dimensions.extended_sides.status]);
      if (m.dimensions.transport) rows.push(['dims_transport', dim(m.dimensions.transport), m.dimensions.transport.status]);
      rows.push(['weight', t(cfg, 'tech.kg_format', { value: num(cfg, m.weight_kg.value) }), m.weight_kg.status]);
      rows.push(['power', S('power_format', { kva: num(cfg, m.power.kva), amps: num(cfg, m.power.amps), voltage: m.power.voltage }), m.power.status]);
      rows.push(['generator', t(cfg, 'tech.kva_format', { value: num(cfg, m.recommended_generator_kva.value) }), m.recommended_generator_kva.status]);
      rows.push(['site', S('footprint_format', { w: num(cfg, m.min_site_m.w), l: num(cfg, m.min_site_m.l), area: num(cfg, m.min_site_m.area_m2) }), m.min_site_m.status]);
      rows.push(['mixer', S('mixer_format', { gross: num(cfg, m.mixer.gross_l), net: num(cfg, m.mixer.net_l) }), m.mixer.status]);
      rows.push(['motor', t(cfg, 'tech.motor_format', { value: num(cfg, m.mixer.motor_kw) }), m.mixer.status]);
      rows.push(['output', S('output_format', { min: num(cfg, m.mixer.output_m3h[0]), max: num(cfg, m.mixer.output_m3h[1]) }), m.mixer.status]);
      const inl = inlinerOf(cfg, sel);
      if (inl) rows.push(['storage', t(cfg, `inliner_configs.${inl.id}`), optionById(cfg, 'inliner_config')!.status]);
      else {
        const vol = sel.hopper_extended_sides === true ? m.aggregate_hoppers.extended_volume_m3 : m.aggregate_hoppers.volume_m3;
        rows.push(['storage', S('hoppers_format', { count: m.aggregate_hoppers.count, volume: num(cfg, vol ?? 0) }), m.aggregate_hoppers.status]);
      }
      rows.push(['water', t(cfg, 'tech.litres_format', { value: num(cfg, m.water_tank_l.value) }), m.water_tank_l.status]);
      const ct = optionById(cfg, 'conveyor_type')!;
      rows.push(['conveyor', t(cfg, 'tech.belt_format', { type: valueLabel(cfg, ct, sel.conveyor_type), length: num(cfg, Number(sel.conveyor_length)) }), cfg.parts.conveyor.types[String(sel.conveyor_type)].status]);
      rows.push(['silo', t(cfg, `options.silo_size.values.${String(sel.silo_size)}`), optionById(cfg, 'silo_size')!.status]);
      const frag = document.createDocumentFragment();
      for (const [k, v, s] of rows) {
        frag.append(h('tr', { 'data-row': k },
          h('th', { scope: 'row', text: t(cfg, `tech.${k}`) }),
          h('td', { text: v }),
          h('td', { class: 'st-col' }, statusPill(cfg, s))));
      }
      tbody.replaceChildren(frag);
    },
  };
}
