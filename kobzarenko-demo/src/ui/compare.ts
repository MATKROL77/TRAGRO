// Comparador: "My configurations" (Current | Configuration A | Configuration B, guardadas en este navegador)
// y "All models" (la tabla de los 8 modelos base). Chunk diferido junto con los demás modales.
import type { KzConfig, Selection } from '../config/types';
import { column, compareSections, type CmpColumn } from '../core/compare-rows';
import { SLOTS, type CompareStore, type Slot } from '../core/compare-store';
import { moneyDelta, t } from '../core/text';
import { h } from './dom';
import { modelsTable } from './dialogs';
import { copyText, createModal, type Modal } from './modal';
import { pricesHidden, totalText } from './prices';
import { encodeSelection } from './url-state';
import type { PriceResult } from '../core/price';

export interface CompareDeps {
  state(): { sel: Selection; price: PriceResult };
  store: CompareStore;
  /** Captura del visor (data URL) o null. */
  capture(): string | null;
  onLoad(sel: Selection): void;
  onSelectModel(id: string): void;
  onStoreChange(): void;
  toast(msg: string): void;
  /** Aviso largo (no una confirmación breve), con acción opcional. */
  warn(msg: string, action?: { label: string; run(): void }): void;
}

let modal: Modal | null = null;
let tab: 'mine' | 'models' = 'mine';
let diffOnly = false;

/** Miniatura JPEG ≤ 320 px y ≤ 25 KB a partir de la captura del visor (null si no se puede). */
export async function makeThumb(dataUrl: string | null): Promise<string | null> {
  if (!dataUrl) return null;
  try {
    const img = new Image();
    img.src = dataUrl;
    await img.decode();
    const k = Math.min(1, 320 / Math.max(img.width, img.height));
    const c = document.createElement('canvas');
    c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
    c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
    for (const q of [0.72, 0.55, 0.4]) {
      const out = c.toDataURL('image/jpeg', q);
      if (out.length <= 25 * 1024 * 1.37) return out;
    }
  } catch { /* sin miniatura */ }
  return null;
}

/** Guarda la configuración actual en `slot` (o en el primer hueco libre). Devuelve el slot o null si no hay. */
export async function saveCurrent(cfg: KzConfig, deps: CompareDeps, slot?: Slot): Promise<Slot | null> {
  const target = slot ?? deps.store.firstFree();
  if (!target) return null;
  const thumb = await makeThumb(deps.capture());
  const e = deps.store.save(target, deps.state().sel, thumb);
  deps.onStoreChange();
  // Con el almacenamiento bloqueado o lleno queda solo en esta pestaña: se dice, no se promete "Saved".
  if (deps.store.persistent) deps.toast(t(cfg, 'compare.saved', { name: e.name }));
  else deps.warn(t(cfg, 'compare.saved_memory_only', { name: e.name }));
  return target;
}

export function openCompare(cfg: KzConfig, deps: CompareDeps, opener: HTMLElement, opts: { tab?: 'mine' | 'models'; replace?: boolean } = {}) {
  if (!modal) modal = createModal({ id: 'compare', title: t(cfg, 'compare.mine.title'), closeLabel: t(cfg, 'compare.close'), cls: 'wide' });
  if (opts.tab) tab = opts.tab;
  render(cfg, deps, !!opts.replace);
  modal.open(opener);
}

/** Otra pestaña cambió lo guardado: si el comparador está abierto, se vuelve a dibujar. */
export function refreshCompare(cfg: KzConfig, deps: CompareDeps) {
  if (modal?.dialog.open) render(cfg, deps);
}

function render(cfg: KzConfig, deps: CompareDeps, replace = false) {
  const m = modal!;
  const M = (k: string, v?: Record<string, string | number>) => t(cfg, `compare.mine.${k}`, v);
  const rerender = (r = false) => render(cfg, deps, r);

  // pestañas
  const tabs = h('div', { class: 'cmpx-tabs', role: 'tablist', 'aria-label': t(cfg, 'compare.button') });
  const mk = (id: 'mine' | 'models', label: string) => {
    const b = h('button', { type: 'button', role: 'tab', id: `cmpx-tab-${id}`, 'aria-selected': String(tab === id), 'aria-controls': `cmpx-panel-${id}`, tabindex: tab === id ? 0 : -1, class: 'cmpx-tab', text: label }) as HTMLButtonElement;
    b.addEventListener('click', () => { tab = id; rerender(); document.getElementById(`cmpx-tab-${id}`)?.focus(); });
    b.addEventListener('keydown', (e) => { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { tab = tab === 'mine' ? 'models' : 'mine'; rerender(); document.getElementById(`cmpx-tab-${tab}`)?.focus(); } });
    return b;
  };
  tabs.append(mk('mine', t(cfg, 'compare.tab_mine')), mk('models', t(cfg, 'compare.tab_models')));

  if (tab === 'models') {
    const panel = h('div', { role: 'tabpanel', id: 'cmpx-panel-models', 'aria-labelledby': 'cmpx-tab-models' },
      h('p', { class: 'modal-intro', text: t(cfg, 'compare.intro') }),
      ...modelsTable(cfg, deps.state, (id) => { deps.onSelectModel(id); m.close(); }));
    m.body.replaceChildren(tabs, panel);
    return;
  }

  const store = deps.store;
  const hide = pricesHidden();
  const saved = store.list();
  const cur = deps.state();
  const panel = h('div', { role: 'tabpanel', id: 'cmpx-panel-mine', 'aria-labelledby': 'cmpx-tab-mine', class: 'cmpx' });
  panel.append(h('p', { class: 'modal-intro', text: M('intro') }));
  if (!store.persistent) panel.append(h('p', { class: 'cmpx-note', role: 'status', text: M('memory_only') }));

  // A y B ocupados: elegir cuál reemplazar (nunca se pisa en silencio)
  if (replace) {
    const box = h('div', { class: 'cmpx-replace', role: 'group', 'aria-label': M('replace_title') }, h('p', { text: M('replace_title') }));
    for (const s of SLOTS) {
      const b = h('button', { type: 'button', class: 'btn btn-primary btn-sm', 'data-replace': s, text: M('replace', { name: saved[s]?.name ?? M('slot', { slot: s }) }) }) as HTMLButtonElement;
      b.addEventListener('click', async () => { await saveCurrent(cfg, deps, s); rerender(); });
      box.append(b);
    }
    const c = h('button', { type: 'button', class: 'btn btn-ghost btn-sm', text: M('cancel') }) as HTMLButtonElement;
    c.addEventListener('click', () => rerender());
    box.append(c);
    panel.append(box);
  }

  if (!store.count()) {
    const empty = h('div', { class: 'cmpx-empty' },
      h('h3', { text: M('empty_title') }),
      h('ol', {}, h('li', { text: M('empty_1') }), h('li', { text: M('empty_2') }), h('li', { text: M('empty_3') })));
    const b = h('button', { type: 'button', class: 'btn btn-primary', 'data-save-slot': 'A', text: M('save_here') }) as HTMLButtonElement;
    b.addEventListener('click', async () => { await saveCurrent(cfg, deps, 'A'); rerender(); });
    empty.append(b);
    panel.append(empty);
    m.body.replaceChildren(tabs, panel);
    return;
  }

  // columnas: Current + A + B (los huecos vacíos son columnas de "guardar aquí")
  const cols: (CmpColumn & { slot?: Slot })[] = [column(cfg, 'current', M('current'), cur.sel)];
  for (const s of SLOTS) {
    const sel = store.selection(s);
    if (sel) cols.push({ ...column(cfg, s, saved[s]!.name, sel), slot: s });
  }
  const order: (Slot | 'current')[] = ['current', ...SLOTS];
  const curQuery = encodeSelection(cfg, cur.sel);
  const curSaved = SLOTS.some((s) => saved[s]?.query === curQuery);

  const sw = h('label', { class: 'cmpx-switch' },
    h('input', { type: 'checkbox', id: 'cmpx-diff', ...(diffOnly ? { checked: true } : {}) }),
    h('span', { text: M('diff_only') }));
  (sw.firstElementChild as HTMLInputElement).addEventListener('change', (e) => { diffOnly = (e.target as HTMLInputElement).checked; rerender(); });
  panel.append(sw);

  const thead = h('tr', {}, h('th', { scope: 'col', class: 'sticky' }, h('span', { class: 'sr-only', text: M('specs') })));
  const actions = h('tr', { class: 'cmp-actions' }, h('th', { scope: 'row', class: 'sticky' }, h('span', { class: 'sr-only', text: M('load') })));
  for (const key of order) {
    const col = cols.find((c) => c.key === key);
    if (key === 'current') {
      const c = col!;
      const live = h('span', { class: 'cmpx-thumb is-blank', 'aria-hidden': 'true' });
      void makeThumb(deps.capture()).then((src) => {
        if (src) live.replaceWith(h('img', { class: 'cmpx-thumb', src, alt: M('thumb_alt', { name: c.label }), width: 160, height: 100 }));
      });
      thead.append(h('th', { scope: 'col', class: 'is-current', 'data-col': 'current' },
        live,
        h('span', { class: 'cmpx-name', text: c.label }),
        h('span', { class: 'cmpx-total', 'data-total': totalText(cfg, c.price.total), text: totalText(cfg, c.price.total) })));
      const td = h('td', { class: 'is-current' });
      for (const s of SLOTS) {
        const b = h('button', { type: 'button', class: 'btn btn-ghost btn-sm', 'data-save-slot': s, text: M('save_as', { slot: s }) }) as HTMLButtonElement;
        b.addEventListener('click', async () => { await saveCurrent(cfg, deps, s); rerender(); });
        td.append(b);
      }
      actions.append(td);
      continue;
    }
    const slot = key as Slot;
    if (!col) {
      thead.append(h('th', { scope: 'col', class: 'is-empty', 'data-col': slot },
        h('span', { class: 'cmpx-name', text: M('slot', { slot }) }),
        h('small', { class: 'cmpx-empty-note', text: M('empty_slot', { slot }) })));
      const b = h('button', { type: 'button', class: 'btn btn-primary btn-sm', 'data-save-slot': slot, text: M('save_here') }) as HTMLButtonElement;
      b.addEventListener('click', async () => { await saveCurrent(cfg, deps, slot); rerender(); });
      actions.append(h('td', { class: 'is-empty' }, b));
      continue;
    }
    const e = saved[slot]!;
    const delta = col.price.total - cols[0].price.total;
    const thumb = e.thumb
      ? h('img', { class: 'cmpx-thumb', src: e.thumb, alt: M('thumb_alt', { name: e.name }), width: 160, height: 100 })
      : h('span', { class: 'cmpx-thumb is-blank', 'aria-hidden': 'true', text: slot });
    const name = h('span', { class: 'cmpx-name', text: e.name });
    thead.append(h('th', { scope: 'col', 'data-col': slot },
      thumb,
      h('span', { class: 'cmpx-slot', text: slot }),
      name,
      h('span', { class: 'cmpx-total', 'data-total': totalText(cfg, col.price.total), text: totalText(cfg, col.price.total) }),
      hide ? null : h('span', { class: `cmpx-delta${delta > 0 ? ' up' : delta < 0 ? ' down' : ''}`, 'data-delta': String(delta), text: delta ? M('vs_current', { delta: moneyDelta(cfg, delta) }) : M('same_as_current') })));
    const td = h('td', { 'data-col': slot });
    const load = h('button', { type: 'button', class: 'btn btn-primary btn-sm', 'data-load': slot, text: M('load') }) as HTMLButtonElement;
    load.addEventListener('click', () => {
      const sel = store.selection(slot)!;
      if (curSaved || curQuery === e.query) { deps.onLoad(sel); m.close(); return; }
      // la actual no está guardada: avisar y ofrecer guardarla antes
      // Con un hueco libre se ofrece guardar ahí. Con A y B ocupados no se pisa nada sin decirlo: el botón
      // nombra la configuración que se reemplazaría y deja de ser el principal.
      const empty = store.firstFree();
      const free = empty ?? (slot === 'A' ? 'B' : 'A');
      const question = empty ? M('load_unsaved', { name: e.name }) : M('load_unsaved_full', { name: e.name });
      panel.querySelector('.cmpx-ask')?.remove();
      const ask = h('div', { class: 'cmpx-replace cmpx-ask', role: 'alertdialog', 'aria-label': question }, h('p', { text: question }));
      const save = h('button', { type: 'button', class: `btn ${empty ? 'btn-primary' : 'btn-ghost'} btn-sm`, 'data-load-save': free, text: empty ? M('load_save_first', { slot: free }) : M('load_replace_first', { name: saved[free]?.name ?? M('slot', { slot: free }) }) }) as HTMLButtonElement;
      save.addEventListener('click', async () => { await saveCurrent(cfg, deps, free); deps.onLoad(sel); m.close(); });
      const anyway = h('button', { type: 'button', class: `btn ${empty ? 'btn-ghost' : 'btn-primary'} btn-sm`, 'data-load-anyway': slot, text: M('load_anyway') }) as HTMLButtonElement;
      anyway.addEventListener('click', () => { deps.onLoad(sel); m.close(); });
      const cancel = h('button', { type: 'button', class: 'btn btn-ghost btn-sm', text: M('cancel') }) as HTMLButtonElement;
      cancel.addEventListener('click', () => ask.remove());
      ask.append(save, anyway, cancel);
      panel.prepend(ask);
      save.focus();
    });
    const rename = h('button', { type: 'button', class: 'link-btn', text: M('rename') }) as HTMLButtonElement;
    rename.addEventListener('click', () => {
      const input = h('input', { type: 'text', class: 'cmpx-rename', value: e.name, maxlength: 40, 'aria-label': M('rename_label', { slot }) }) as HTMLInputElement;
      name.replaceWith(input);
      input.focus(); input.select();
      const done = () => { store.rename(slot, input.value); deps.onStoreChange(); rerender(); };
      input.addEventListener('keydown', (k) => { if (k.key === 'Enter') { k.preventDefault(); done(); } if (k.key === 'Escape') { k.stopPropagation(); rerender(); } });
      input.addEventListener('blur', done);
    });
    const remove = h('button', { type: 'button', class: 'link-btn', 'data-remove': slot, text: M('remove') }) as HTMLButtonElement;
    remove.addEventListener('click', () => {
      // Sin diálogo de confirmación: el aviso trae "Undo" y el foco queda en un control del comparador.
      store.remove(slot);
      deps.onStoreChange();
      rerender();
      (m.body.querySelector<HTMLElement>(`[data-save-slot="${slot}"]`) ?? m.body.querySelector<HTMLElement>('[role=tab][aria-selected=true]'))?.focus();
      deps.warn(M('removed', { name: e.name }), { label: t(cfg, 'app.undo'), run() { store.restore(e); deps.onStoreChange(); refreshCompare(cfg, deps); } });
    });
    const link = h('button', { type: 'button', class: 'link-btn', text: M('copy_link') }) as HTMLButtonElement;
    link.addEventListener('click', async () => {
      const ok = await copyText(`${location.origin}${location.pathname}${e.query}`);
      deps.toast(ok ? M('link_copied') : t(cfg, 'share.copy_failed_plain'));
    });
    td.append(load, h('span', { class: 'cmpx-links' }, rename, remove, link));
    actions.append(td);
  }

  const tbody = h('tbody');
  const n = cols.length;
  for (const sec of compareSections(cfg, cols, hide)) {
    const visible = sec.rows.filter((r) => !diffOnly || (n > 1 && r.differs));
    if (!visible.length) continue;
    tbody.append(h('tr', { class: 'cmpx-sec' }, h('th', { scope: 'rowgroup', colspan: order.length + 1 }, h('span', { class: 'cmpx-sec-label', text: sec.title }))));
    for (const r of visible) {
      const tr = h('tr', { class: n > 1 && r.differs ? 'is-diff-row' : null, 'data-row': r.key }, h('th', { scope: 'row', class: 'sticky', text: r.label }));
      for (const key of order) {
        const i = cols.findIndex((c) => c.key === key);
        if (i < 0) { tr.append(h('td', { class: 'is-empty' })); continue; }
        const text = r.cells[i];
        tr.append(h('td', { class: [key === 'current' ? 'is-current' : '', text === '—' ? 'is-none' : '', r.included?.[i] ? 'is-included' : ''].filter(Boolean).join(' ') || null }, text));
      }
      tbody.append(tr);
    }
  }
  tbody.append(actions);
  const scroller = h('div', { class: 'cmp-scroll', tabindex: 0, role: 'region', 'aria-label': M('title') },
    h('table', { class: 'cmp cmpx-table' }, h('thead', {}, thead), tbody));
  panel.append(h('div', { class: 'cmp-wrap' }, scroller), h('p', { class: 'cmp-legend', text: t(cfg, hide ? 'price.hidden_note' : 'price.disclaimer') }));
  m.body.replaceChildren(tabs, panel);
}
