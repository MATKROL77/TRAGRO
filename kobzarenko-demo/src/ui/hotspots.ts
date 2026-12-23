// Puntos de interés sobre el 3D (capa #hotspots): la escena dice dónde cae cada punto; acá se dibujan los
// botones de 44 px y la ficha de cada uno. Tab llega a cada punto, Enter abre, Esc cierra y devuelve el foco.
import type { KzConfig } from '../config/types';
import type { HotspotPoint, HotspotText } from '../core/hotspots';
import { t } from '../core/text';
import { h } from './dom';
import { icon } from './icons';

export interface HotspotDeps {
  /** Textos de las fichas para el armado actual. */
  texts(): HotspotText[];
  /** Punto fuera de la vista al que se llegó con el teclado: la escena lleva la cámara hasta ahí. */
  onReveal(id: string): void;
}

export function mountHotspots(viewer: HTMLElement, cfg: KzConfig, deps: HotspotDeps) {
  const layer = h('div', { class: 'hotspots', id: 'hotspots', role: 'group', 'aria-label': t(cfg, 'hotspots.label'), hidden: true });
  const title = h('h3', { class: 'hs-title', id: 'hotspot-title' });
  const body = h('p', { class: 'hs-body' });
  const fact = h('p', { class: 'hs-fact' });
  const closeBtn = h('button', { type: 'button', class: 'icon-btn hs-close', 'aria-label': t(cfg, 'hotspots.close') }) as HTMLButtonElement;
  closeBtn.innerHTML = icon('close', 18);
  const card = h('div', { class: 'hs-card', id: 'hotspot-card', role: 'group', 'aria-labelledby': 'hotspot-title', tabindex: '-1', hidden: true },
    h('div', { class: 'hs-head' }, title, closeBtn), body, fact);
  viewer.append(layer, card);

  const buttons = new Map<string, HTMLButtonElement>();
  let list: HotspotPoint[] = [];
  let on = false, blocked = false, open: string | null = null;

  function ensure(id: string, label: string): HTMLButtonElement {
    let b = buttons.get(id);
    if (!b) {
      b = h('button', { type: 'button', class: 'hotspot is-hidden', 'data-hotspot': id, 'aria-expanded': 'false', 'aria-controls': 'hotspot-card' }, h('span', { class: 'hs-dot', 'aria-hidden': 'true' })) as HTMLButtonElement;
      b.addEventListener('click', () => (open === id ? close(false) : show(id)));
      // con teclado se llega también a los puntos que no se ven: la cámara va hasta ellos
      b.addEventListener('focus', () => { if (b!.classList.contains('is-hidden') && b!.matches(':focus-visible') && !blocked) deps.onReveal(id); });
      buttons.set(id, b);
      layer.append(b);
    }
    b.setAttribute('aria-label', label);
    return b;
  }

  function place() {
    if (!open || card.hidden) return;
    const p = list.find((x) => x.id === open);
    const vw = viewer.clientWidth, vh = viewer.clientHeight, pad = 8, gap = 26;
    const w = card.offsetWidth, ch = card.offsetHeight;
    // sin posición conocida (punto oculto): la ficha queda donde estaba, o centrada arriba
    const x = p ? p.x : vw / 2, y = p ? p.y : pad + ch / 2;
    let left = x + gap, top = y - ch / 2;
    if (left + w > vw - pad) left = x - gap - w;
    if (left < pad) {
      // no entra a los costados: centrada, debajo del punto (o arriba si abajo no hay lugar)
      left = Math.min(Math.max(pad, x - w / 2), Math.max(pad, vw - w - pad));
      top = y + gap;
      if (top + ch > vh - pad) top = y - gap - ch;
    }
    top = Math.min(Math.max(pad, top), Math.max(pad, vh - ch - pad));
    card.style.left = `${Math.round(left)}px`;
    card.style.top = `${Math.round(top)}px`;
  }

  function show(id: string) {
    const tx = deps.texts().find((x) => x.id === id);
    if (!tx) return;
    open = id;
    title.textContent = tx.title;
    body.textContent = tx.body;
    fact.textContent = tx.fact;
    fact.hidden = !tx.fact;
    card.hidden = false;
    for (const [k, b] of buttons) { b.setAttribute('aria-expanded', String(k === id)); b.classList.toggle('is-active', k === id); }
    place();
    card.focus({ preventScroll: true });
  }
  function close(refocus: boolean) {
    if (!open) return;
    const b = buttons.get(open);
    open = null;
    card.hidden = true;
    for (const x of buttons.values()) { x.setAttribute('aria-expanded', 'false'); x.classList.remove('is-active'); }
    if (refocus) b?.focus({ preventScroll: true });
  }
  closeBtn.addEventListener('click', () => close(true));
  card.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(true); } });
  layer.addEventListener('keydown', (e) => { if (e.key === 'Escape' && open) { e.preventDefault(); e.stopPropagation(); close(true); } });
  // clic fuera de la ficha y de los puntos: se cierra (arrastrar la vista no la cierra)
  document.addEventListener('click', (e) => {
    if (!open) return;
    const el = e.target as Node;
    if (!card.contains(el) && !layer.contains(el) && !(el instanceof HTMLCanvasElement)) close(false);
  });

  function render() {
    const texts = deps.texts();
    layer.hidden = !on || blocked;
    if (layer.hidden) { close(false); return; }
    for (const tx of texts) {
      const b = ensure(tx.id, tx.title);
      const p = list.find((x) => x.id === tx.id);
      const hidden = !p || p.hidden;
      b.classList.toggle('is-hidden', hidden);
      if (p) b.style.transform = `translate(${Math.round(p.x)}px, ${Math.round(p.y)}px) translate(-50%, -50%)`;
    }
    // un punto que la escena ya no informa (o sin texto) no queda colgado
    for (const [id, b] of buttons) if (!texts.some((x) => x.id === id)) { b.remove(); buttons.delete(id); }
    if (open) {
      // el armado cambió con la ficha abierta: se refresca el texto
      const tx = texts.find((x) => x.id === open);
      if (tx) { title.textContent = tx.title; body.textContent = tx.body; fact.textContent = tx.fact; fact.hidden = !tx.fact; place(); }
      else close(false);
    }
  }

  return {
    /** Prende o apaga la capa. */
    set(value: boolean) { on = value; render(); },
    get on() { return on; },
    /** Durante "See it in action" los puntos se esconden. */
    setBlocked(value: boolean) { if (blocked !== value) { blocked = value; render(); } },
    /** Lista nueva de la escena (cámara movida o modelo reconstruido). */
    update(next: HotspotPoint[]) { list = next; render(); },
    /** El armado cambió: títulos y datos de las fichas al día. */
    refresh() { if (on) render(); },
    list(): HotspotPoint[] { return list.map((p) => ({ ...p })); },
    get open() { return open; },
    close() { close(false); },
  };
}
