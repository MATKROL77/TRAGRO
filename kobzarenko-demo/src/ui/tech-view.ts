// Pestaña "Technical data": datos de la configuración actual con su estado (publicado / estimado).
import type { KzConfig, Selection, Status } from '../config/types';
import { trailerDimensions } from '../core/dimensions';
import { valueLabel } from '../core/price';
import { availability, modelOf, optionById } from '../core/rules';
import { num, t } from '../core/text';
import { h } from './dom';

export function statusPill(cfg: KzConfig, s: Status) {
  return h('span', { class: `status st-${s.replace(' ', '-')}`, text: t(cfg, `tech.status.${s}`) });
}

export function mountTech(root: HTMLElement, cfg: KzConfig) {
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
    h('h3', { class: 'tech-sub', text: t(cfg, 'tech.rows.unloading') }),
    h('p', { class: 'tech-text', 'data-row': 'unloading' }, cfg.shared.how_it_works.text, ' ', statusPill(cfg, cfg.shared.how_it_works.status)),
    h('h3', { class: 'tech-sub', text: t(cfg, 'tech.included') }),
    h('ul', { class: 'tech-included' }, ...cfg.shared.included.map((x) => h('li', { text: x.label }))),
    h('div', { class: 'tech-foot' },
      h('p', { text: t(cfg, 'app.demo_note') }),
      h('p', { text: `${t(cfg, 'footer.sources')} ${t(cfg, 'footer.privacy')}` })),
  );
  const F = (k: string, v: Record<string, string | number> = {}) => t(cfg, `tech.formats.${k}`, v);
  const mm = (v: number) => num(cfg, Math.round(v * 1000));
  return {
    update(sel: Selection) {
      const m = modelOf(cfg, sel);
      const sh = cfg.shared;
      const opt = (id: string) => optionById(cfg, id)!;
      const P: Status = 'publicado';
      const rows: [string, string, Status][] = [];
      rows.push(['gross', F('kg', { value: num(cfg, m.gross_kg) }), m.status]);
      rows.push(['own', F('kg', { value: num(cfg, m.own_kg) }), m.status]);
      rows.push(['payload', F('kg', { value: num(cfg, m.payload_kg) }), m.status]);
      if (m.homologation) rows.push(['homologation', F('homologation', m.homologation), m.status]);
      rows.push(['volume', F('m3', { value: num(cfg, m.volume_m3) }), m.status]);
      rows.push(['volume_ext', F('m3', { value: num(cfg, m.volume_ext_m3) }), m.status]);
      // Medidas totales: el dato publicado del remolque base y, si el armado lo cambia (suplementos o cubiertas),
      // el valor estimado del armado: el mismo que muestran Summary, Copy, el comparador y la cota del 3D.
      const d = trailerDimensions(cfg, sel);
      rows.push(['dims', F('dims', { l: mm(d.published.l), w: mm(d.published.w), h: mm(d.published.h) }), m.status]);
      if (d.estimated) rows.push(['dims_configured', F('dims', { l: mm(d.l), w: mm(d.w), h: mm(d.h) }), 'estimado']);
      rows.push(['body', F('dims', { l: mm(m.body.length_m), w: mm(m.body.width_m), h: mm(m.body.height_m) }), m.status]);
      rows.push(['sheet', F('sheet', { floor: sh.sheet_mm.floor, sides: sh.sheet_mm.sides, wall: sh.sheet_mm.sliding_wall, tailgate: sh.sheet_mm.tailgate }), sh.sheet_mm.status]);
      rows.push(['axles', F('axles', { count: m.axles }), m.status]);
      rows.push(['axle_spacing', F('mm', { value: mm(m.axle_spacing_m.value) }), m.axle_spacing_m.status]);
      const steer = [m.steering_std, availability(cfg, opt('steering_axle'), sel).available && sel.steering_axle === true ? t(cfg, 'options.steering_axle.label') : ''].filter(Boolean).join(' + ');
      if (steer) rows.push(['steering', steer, P]);
      if (availability(cfg, opt('suspension'), sel).available) rows.push(['suspension', valueLabel(cfg, opt('suspension'), sel.suspension), P]);
      const ty = sh.tyres[String(sel.tyres)];
      rows.push(['tyres', ty.load ? F('tyres', { label: ty.label, load: ty.load }) : ty.label, ty.status]);
      rows.push(['oil', F('l', { value: num(cfg, m.oil_l) }), m.status]);
      rows.push(['tractor', F('hp', { min: m.tractor_hp[0], max: m.tractor_hp[1] }), m.status]);
      rows.push(['rear_unit', valueLabel(cfg, opt('rear_unit'), sel.rear_unit), P]);
      rows.push(['low_building', F('m', { value: num(cfg, sh.low_building_m.value) }), sh.low_building_m.status]);
      rows.push(['paint', F('paint', { body: sh.paint.body.ral, frame: sh.paint.frame_tailgate.ral }), sh.paint.body.status]);
      const frag = document.createDocumentFragment();
      for (const [k, v, s] of rows) {
        frag.append(h('tr', { 'data-row': k },
          h('th', { scope: 'row', text: t(cfg, `tech.rows.${k}`) }),
          h('td', { text: v }),
          h('td', { class: 'st-col' }, statusPill(cfg, s))));
      }
      tbody.replaceChildren(frag);
    },
  };
}
