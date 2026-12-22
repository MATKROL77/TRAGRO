// "Hide prices" (modo vendedor): se recuerda en este navegador y nunca viaja en el link compartido.
// Todo lo que muestra importes consulta pricesHidden(); el cambio lo aplica main (vuelve a pintar).
import type { KzConfig } from '../config/types';
import { money, moneyDelta, t } from '../core/text';

export const PRICES_KEY = 'kobzarenko-tzp-hide-prices';

let hidden = false;
try { hidden = localStorage.getItem(PRICES_KEY) === '1'; } catch { /* sin storage */ }
const apply = () => { document.documentElement.dataset.prices = hidden ? 'hidden' : 'shown'; };
if (typeof document !== 'undefined') apply();

export const pricesHidden = (): boolean => hidden;

export function setPricesHidden(on: boolean): void {
  hidden = on;
  try { if (on) localStorage.setItem(PRICES_KEY, '1'); else localStorage.removeItem(PRICES_KEY); } catch { /* sin storage */ }
  apply();
}

/** Importe o, con los precios ocultos, cadena vacía. */
export const shownMoney = (cfg: KzConfig, value: number): string => (hidden ? '' : money(cfg, value));
export const shownDelta = (cfg: KzConfig, value: number): string => (hidden ? '' : moneyDelta(cfg, value));
/** Total o "Price on request". */
export const totalText = (cfg: KzConfig, value: number): string => (hidden ? t(cfg, 'price.on_request') : money(cfg, value));
