// Avisos apilados (reemplazan al toast único): duran lo suficiente para leerse, se pausan con el mouse o el foco
// encima, tienen botón de cerrar y, si hace falta, una acción ("Undo", "Start new"). El texto va además a #live.
import { h } from './dom';
import { icon } from './icons';

export interface NoticeOptions {
  /** Clase extra del aviso (p. ej. 'restore-note'). */
  cls?: string;
  /** id del aviso: uno nuevo con el mismo id reemplaza al anterior. */
  id?: string;
  /** Botón de acción (va antes del de cerrar). */
  action?: { label: string; id?: string; run(): void };
  /** Confirmación breve ("Link copied"): dura menos que un aviso que cambia el pedido. */
  brief?: boolean;
  /** Duración fija en ms (si no, según el largo del texto). */
  duration?: number;
  /** No repite el texto en la región viva (aviso que solo se vuelve a dibujar). */
  quiet?: boolean;
}

/** Textos del aviso resumido de celular: cuando no entra entero en el visor, queda una línea y "Show all". */
export interface NoticeLabels {
  summary(count: number): string;
  showAll: string;
  title: string;
  close: string;
}

const MAX = 4;

export function mountNotices(stack: HTMLElement, live: HTMLElement, dismissLabel: string, labels?: NoticeLabels) {
  /** El aviso se ve siempre: dentro del diálogo abierto (capa superior), del visor en pantalla completa o del body. */
  // En celular (y en pantallas bajas) va dentro del visor, que queda fijo arriba: nunca encima de las opciones.
  const compact = matchMedia('(max-width: 899.98px), (max-height: 520px)');
  const home = () => {
    const dialogs = document.querySelectorAll<HTMLDialogElement>('dialog[open]');
    const host = dialogs[dialogs.length - 1] ?? document.fullscreenElement ?? (compact.matches ? document.getElementById('viewer') : null) ?? document.body;
    if (stack.parentElement !== host) host.append(stack);
  };
  compact.addEventListener('change', () => { if (stack.childElementCount) home(); });
  document.addEventListener('fullscreenchange', home);
  document.addEventListener('close', () => { if (stack.childElementCount) home(); }, true);

  /** Lista completa de un aviso resumido, en un diálogo (se puede desplazar y no se va sola). */
  function showAll(lines: string[], opener: HTMLElement | null) {
    void import('./modal').then(({ createModal }) => {
      document.getElementById('notice-all')?.remove();
      const m = createModal({ id: 'notice-all', title: labels!.title, closeLabel: labels!.close, cls: 'notice-all' });
      m.body.append(h('ul', { class: 'notice-all-list' }, ...lines.map((l) => h('li', { text: l }))));
      const ok = h('button', { type: 'button', class: 'btn btn-primary', text: labels!.close }) as HTMLButtonElement;
      ok.addEventListener('click', () => m.close());
      m.foot.append(ok);
      m.dialog.addEventListener('close', () => m.dialog.remove());
      m.open(opener?.isConnected ? opener : null);
    }).catch(() => undefined);
  }

  function show(text: string | string[], opts: NoticeOptions = {}): { close(): void } {
    const lines = (Array.isArray(text) ? text : [text]).filter(Boolean);
    const all = lines.join(' ');
    const chars = all.length;
    // Un aviso que cambia el pedido se lee entero: ≥ 6 s y unos 65 ms por letra (≈ 200 palabras por minuto), hasta 24 s.
    const total = opts.duration ?? (opts.brief ? Math.max(3500, 2000 + chars * 50) : Math.min(24000, Math.max(6000, 3000 + chars * 65)));
    let left = total, started = 0, timer = 0;
    const body = h('div', { class: 'toast-text' }, ...lines.map((l) => h('p', { text: l })));
    const x = h('button', { type: 'button', class: 'toast-x', 'aria-label': dismissLabel }) as HTMLButtonElement;
    x.innerHTML = icon('close', 18);
    const item = h('div', { class: `toast-item ${opts.cls ?? ''}`.trim(), id: opts.id ?? null }, body);
    if (opts.action) {
      const a = h('button', { type: 'button', class: 'btn toast-action', id: opts.action.id ?? null, text: opts.action.label }) as HTMLButtonElement;
      a.addEventListener('click', () => { close(); opts.action!.run(); });
      item.append(a);
    }
    item.append(x);
    const close = () => { clearTimeout(timer); item.remove(); };
    const run = () => { started = performance.now(); clearTimeout(timer); timer = window.setTimeout(close, left); };
    const pause = () => { clearTimeout(timer); left = Math.max(2500, left - (performance.now() - started)); };
    x.addEventListener('click', close);
    // Tocar el aviso (fuera de su botón de acción) también lo cierra: en celular no hace falta acertarle a la cruz.
    item.addEventListener('click', (e) => { if (!(e.target as Element).closest('.toast-action') && !String(getSelection?.() ?? '')) close(); });
    item.addEventListener('mouseenter', pause);
    item.addEventListener('mouseleave', run);
    item.addEventListener('focusin', pause);
    item.addEventListener('focusout', run);
    item.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.stopPropagation(); close(); } });
    if (opts.id) document.getElementById(opts.id)?.remove();
    home();
    stack.append(item);
    while (stack.childElementCount > MAX) stack.firstElementChild!.remove();
    // Dentro del visor (celular y apaisado) el aviso tiene que leerse entero: si no entra, primero se van los
    // avisos anteriores y, si sigue sin entrar y trae varias líneas, queda resumido con "Show all".
    if (stack.parentElement?.id === 'viewer') {
      // por cajas de layout (offset*): la animación de entrada desplaza el aviso y agrandaría scrollHeight
      const over = () => { const last = stack.lastElementChild as HTMLElement | null; return !!last && last.offsetTop + last.offsetHeight > stack.clientHeight + 1; };
      while (over() && stack.firstElementChild !== item) stack.firstElementChild!.remove();
      if (over() && lines.length > 1 && labels) {
        const more = h('button', { type: 'button', class: 'btn toast-action toast-more', text: labels.showAll }) as HTMLButtonElement;
        // al cerrar la lista el foco vuelve al título del paso (el aviso ya no está)
        more.addEventListener('click', () => { close(); showAll(lines, document.getElementById('step-title')); });
        body.replaceChildren(h('p', { text: labels.summary(lines.length) }));
        item.classList.add('is-summary');
        item.insertBefore(more, x);
      }
    }
    if (!opts.quiet) live.textContent = all;
    run();
    return { close };
  }

  return { show, clear() { stack.replaceChildren(); } };
}

export type Notices = ReturnType<typeof mountNotices>;
