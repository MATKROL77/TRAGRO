// Menú general de la cabecera ("···", "More options"): reiniciar, ocultar precios, atajos, créditos y privacidad.
import type { KzConfig } from '../config/types';
import { t } from '../core/text';
import { h } from './dom';
import { icon } from './icons';
import { popover } from './toolbar';

export interface AppMenuHandlers {
  onRestart(): void;
  onTogglePrices(): void;
  onShortcuts(opener: HTMLElement): void;
  onCredits(opener: HTMLElement): void;
  onPrivacy(opener: HTMLElement): void;
}

export function mountAppMenu(btn: HTMLButtonElement, cfg: KzConfig, hidden: boolean, handlers: AppMenuHandlers) {
  btn.innerHTML = icon('more', 22);
  const pop = h('div', { class: 'popover pop-down', id: 'menu-pop', hidden: true, role: 'group', 'aria-label': t(cfg, 'app.menu') });
  let close = () => undefined as void;
  const item = (id: string, ico: string, label: string, key: string, run: () => void, dialog = false) => {
    const text = h('span', { class: 'pop-label', text: label });
    const b = h('button', { type: 'button', class: 'pop-item', id, 'aria-haspopup': dialog ? 'dialog' : null },
      h('span', { class: 'pop-ico' }), text, key ? h('kbd', { class: 'pop-kbd', 'aria-hidden': 'true', text: key }) : null) as HTMLButtonElement;
    b.firstElementChild!.innerHTML = icon(ico, 18);
    b.addEventListener('click', () => { close(); btn.focus(); run(); });
    pop.append(b);
    return { b, text };
  };
  const K = (k: string) => t(cfg, `shortcuts.keys.${k}`);
  item('menu-restart', 'rotate', t(cfg, 'app.restart'), K('restart'), handlers.onRestart);
  const prices = item('menu-prices', 'tag', '', K('prices'), handlers.onTogglePrices);
  item('menu-shortcuts', 'keyboard', t(cfg, 'app.shortcuts'), K('help'), () => handlers.onShortcuts(btn), true);
  item('menu-credits', 'info', t(cfg, 'view.credits'), '', () => handlers.onCredits(btn), true);
  item('menu-privacy', 'shield', t(cfg, 'app.privacy'), '', () => handlers.onPrivacy(btn), true);
  btn.after(pop);
  close = popover(btn, pop);
  const setPricesHidden = (on: boolean) => {
    prices.text.textContent = t(cfg, on ? 'app.show_prices' : 'app.hide_prices');
    prices.b.firstElementChild!.innerHTML = icon(on ? 'tag' : 'tagOff', 18);
    prices.b.dataset.hidden = String(on);
  };
  setPricesHidden(hidden);
  return { setPricesHidden, close };
}
