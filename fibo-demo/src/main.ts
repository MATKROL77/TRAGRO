// Entrada del shell: panel, precio, resumen y barra de vista funcionan sin esperar al 3D.
// La escena se importa después (chunk diferido) y la cotización al abrir el diálogo.
import './styles.css';
import { CONFIG } from './config';
import type { OptionValue, Selection } from './config/types';
import { computePrice, type PriceResult } from './core/price';
import { normalize } from './core/rules';
import { setStrictText, t } from './core/text';
import { mountPanel } from './ui/panel';
import { mountPrice } from './ui/price-view';
import { mountSummary } from './ui/summary-view';
import { mountViewTools } from './ui/view-tools';
import type { FiboScene, ViewState } from './three/scene-entry';

if (import.meta.env.PROD) setStrictText(false);

const $ = (id: string) => document.getElementById(id)!;
const live = $('live');
const toastEl = $('toast');
let toastTimer = 0;
function toast(msg: string) {
  toastEl.textContent = msg;
  toastEl.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => { toastEl.hidden = true; }, 3200);
}

const QUALITY_KEY = 'fibo-collect-quality';
function storedQuality(): ViewState['quality'] {
  try {
    const q = localStorage.getItem(QUALITY_KEY);
    return q === 'low' || q === 'high' || q === 'auto' ? q : 'auto';
  } catch { return 'auto'; }
}

let sel: Selection = normalize(CONFIG, {}).selection;
let price: PriceResult = computePrice(sel, CONFIG);
const view: ViewState = { ...CONFIG.defaults.view, quality: storedQuality() } as ViewState;
let scene: FiboScene | null = null;

const panel = mountPanel($('options') as HTMLFormElement, CONFIG, { onChange: setOption });
const priceView = mountPrice($('pricebox'), CONFIG, live);
const summaryView = mountSummary($('summary'), CONFIG, toast);
const viewTools = mountViewTools($('view-tools'), CONFIG, view, {
  onCamera(name) { view.camera = name; scene?.setCameraPreset(name); },
  onToggle(key, value) { view[key] = value; scene?.update(sel, view); },
  onQuality(q) {
    view.quality = q;
    try { localStorage.setItem(QUALITY_KEY, q); } catch { /* sin storage */ }
    scene?.update(sel, view);
  },
});

/** Precio, desglose, resumen y panel se actualizan en el mismo frame del input; el 3D después. */
function refresh() {
  price = computePrice(sel, CONFIG);
  priceView.update(price);
  summaryView.update(sel, price);
  panel.update(sel);
  scene?.update(sel, view);
}

function setOption(id: string, value: OptionValue) {
  const prev = sel;
  const r = normalize(CONFIG, { ...sel, [id]: value }, prev);
  sel = r.selection;
  if (r.notices.length) {
    const msg = r.notices.map((n) => n.message).join(' ');
    live.textContent = msg;
    toast(msg);
  }
  refresh();
}

refresh();

// Cotización: el formulario se carga al abrir el diálogo.
const quoteButton = priceView.quoteButton;
quoteButton.addEventListener('click', () => {
  void import('./ui/quote').then(({ openQuote }) => openQuote(CONFIG, () => ({ sel, price }), quoteButton));
});

// Gancho de pruebas (e2e): aplicar selección/vista y leer estado.
(window as unknown as { __fibo: unknown }).__fibo = {
  set(input: Partial<Selection>) { sel = normalize(CONFIG, { ...sel, ...input }, sel).selection; refresh(); },
  view(v: Partial<ViewState>) { Object.assign(view, v); refresh(); },
  camera(name: string) { scene?.setCameraPreset(name); },
  debug() { return scene?.debug(); },
  pose() { return scene?.cameraPose(); },
  collisions() { return scene?.collisions(); },
  get selection() { return sel; },
  get total() { return price.total; },
};

// Escena 3D diferida.
const stage = $('stage');
const placeholder = $('placeholder');
function fallback() {
  placeholder.classList.add('is-fallback');
  placeholder.querySelector('.placeholder-text')!.textContent = t(CONFIG, 'app.webgl_fallback');
  viewTools.hide();
  document.documentElement.dataset.scene = 'fallback';
}
function load3d() {
  import('./three/scene-entry')
    .then(({ mountScene }) => mountScene(stage, CONFIG, sel, view, {
      onFirstFrame() {
        placeholder.classList.add('is-hidden');
        document.documentElement.dataset.scene = 'ready';
      },
      onCameraChange(name) { viewTools.setCamera(name); },
    }))
    .then((s) => {
      if (!s) { fallback(); return; }
      scene = s;
      scene.update(sel, view);
      document.documentElement.dataset.sceneApi = 'ready';
    })
    .catch((e: unknown) => {
      console.warn('3D view unavailable', e);
      fallback();
    });
}
// El shell ya está pintado: el 3D se pide en el frame siguiente, sin esperar al evento load.
requestAnimationFrame(() => setTimeout(load3d, 0));

// Service worker: precache del shell, chunks, fuente y logo. La segunda visita abre sin red.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  addEventListener('load', () => { navigator.serviceWorker.register('/sw.js').catch(() => undefined); }, { once: true });
}
