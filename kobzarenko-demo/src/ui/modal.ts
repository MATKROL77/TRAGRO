// Modal sobre <dialog> nativo: foco atrapado, Esc, clic en el fondo y foco de vuelta al que lo abrió.
import { h } from './dom';
import { icon } from './icons';

export interface Modal {
  dialog: HTMLDialogElement;
  body: HTMLElement;
  foot: HTMLElement;
  open(opener?: HTMLElement | null): void;
  close(): void;
}

export function createModal(opts: { id: string; title: string; closeLabel: string; cls?: string; intro?: string }): Modal {
  const titleId = `${opts.id}-title`;
  const close = h('button', { type: 'button', class: 'icon-btn modal-close', 'aria-label': opts.closeLabel }) as HTMLButtonElement;
  close.innerHTML = icon('close', 20);
  const body = h('div', { class: 'modal-body' });
  const foot = h('div', { class: 'modal-foot' });
  const dialog = h('dialog', { class: `modal ${opts.cls ?? ''}`.trim(), id: opts.id, 'aria-labelledby': titleId },
    h('div', { class: 'modal-card' },
      h('div', { class: 'modal-head' },
        h('div', {}, h('h2', { id: titleId, text: opts.title }), opts.intro ? h('p', { class: 'modal-intro', text: opts.intro }) : null),
        close),
      body, foot)) as HTMLDialogElement;
  document.body.append(dialog);
  let returnTo: HTMLElement | null = null;
  const doClose = () => { if (dialog.open) dialog.close(); };
  close.addEventListener('click', doClose);
  dialog.addEventListener('click', (e) => { if (e.target === dialog) doClose(); });
  dialog.addEventListener('close', () => { if (returnTo?.isConnected) returnTo.focus(); returnTo = null; });
  // Cuerpo con desplazamiento: se puede enfocar y mover con el teclado (flechas, AvPág), con rol y nombre.
  // Solo mientras desplaza: un cuerpo que entra entero no suma una parada de Tab.
  const syncScroll = () => {
    if (!dialog.open) return;
    const scrolls = body.scrollHeight > body.clientHeight + 1 || body.scrollWidth > body.clientWidth + 1;
    if (scrolls === body.hasAttribute('tabindex')) return;
    if (scrolls) { body.tabIndex = 0; body.setAttribute('role', 'region'); body.setAttribute('aria-labelledby', titleId); }
    else { body.removeAttribute('tabindex'); body.removeAttribute('role'); body.removeAttribute('aria-labelledby'); }
  };
  if (typeof ResizeObserver !== 'undefined') new ResizeObserver(syncScroll).observe(body);
  new MutationObserver(syncScroll).observe(body, { childList: true, subtree: true, characterData: true });
  return {
    dialog, body, foot,
    open(opener) {
      returnTo = opener ?? (document.activeElement as HTMLElement | null);
      if (!dialog.open) dialog.showModal();
      close.focus();
      syncScroll();
    },
    close: doClose,
  };
}

/** Copia texto al portapapeles (con alternativa para contextos sin Clipboard API). Devuelve si se pudo copiar de verdad. */
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const ta = h('textarea', { class: 'sr-only' }) as HTMLTextAreaElement;
    ta.value = text;
    // dentro del diálogo abierto: fuera de él, un modal no deja enfocar ni seleccionar
    (document.querySelector('dialog[open]') ?? document.body).append(ta);
    ta.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch { ok = false; }
    ta.remove();
    return ok;
  }
}
