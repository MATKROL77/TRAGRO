// Hito 1: shell + precio y resumen de la configuración por defecto.
import './styles.css';
import { CONFIG } from './config';
import { computePrice } from './core/price';
import { normalize } from './core/rules';
import { mountPrice } from './ui/price-view';
import { mountSummary } from './ui/summary-view';

const live = document.getElementById('live')!;
const toastEl = document.getElementById('toast')!;
let toastTimer = 0;
const toast = (msg: string) => {
  toastEl.textContent = msg;
  toastEl.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => { toastEl.hidden = true; }, 2600);
};

const sel = normalize(CONFIG, {}).selection;
const price = computePrice(sel, CONFIG);
mountPrice(document.getElementById('pricebox')!, CONFIG, live).update(price);
mountSummary(document.getElementById('summary')!, CONFIG, toast).update(sel, price);
