// Hito 2: shell + precio/resumen por defecto + escena 3D diferida.
import './styles.css';
import { CONFIG } from './config';
import type { Selection } from './config/types';
import { computePrice } from './core/price';
import { normalize } from './core/rules';
import { t } from './core/text';
import { mountPrice } from './ui/price-view';
import { mountSummary } from './ui/summary-view';
import type { FiboScene, ViewState } from './three/scene-entry';

const live = document.getElementById('live')!;
const toastEl = document.getElementById('toast')!;
let toastTimer = 0;
const toast = (msg: string) => {
  toastEl.textContent = msg;
  toastEl.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => { toastEl.hidden = true; }, 2600);
};

let sel: Selection = normalize(CONFIG, {}).selection;
const QUALITY_KEY = 'fibo-collect-quality';
function storedQuality(): ViewState['quality'] {
  try {
    const q = localStorage.getItem(QUALITY_KEY);
    return q === 'low' || q === 'high' || q === 'auto' ? q : 'auto';
  } catch { return 'auto'; }
}
const view: ViewState = { ...CONFIG.defaults.view, quality: storedQuality() } as ViewState;
const priceView = mountPrice(document.getElementById('pricebox')!, CONFIG, live);
const summaryView = mountSummary(document.getElementById('summary')!, CONFIG, toast);
let scene: FiboScene | null = null;

function refresh() {
  const price = computePrice(sel, CONFIG);
  priceView.update(price);
  summaryView.update(sel, price);
  scene?.update(sel, view);
}
refresh();

// Gancho de pruebas: aplicar una selección desde la consola o el e2e.
(window as unknown as { __fibo: unknown }).__fibo = {
  set(input: Partial<Selection>) { sel = normalize(CONFIG, { ...sel, ...input }, sel).selection; refresh(); },
  camera(name: string) { scene?.setCameraPreset(name); },
  debug() { return scene?.debug(); },
  view(v: Partial<ViewState>) { Object.assign(view, v); refresh(); },
  get selection() { return sel; },
};

const stage = document.getElementById('stage')!;
const placeholder = document.getElementById('placeholder')!;
function load3d() {
  import('./three/scene-entry')
    .then(({ mountScene }) => mountScene(stage, CONFIG, sel, view, {
      onFirstFrame() {
        placeholder.classList.add('is-hidden');
        document.documentElement.dataset.scene = 'ready';
      },
    }))
    .then((s) => {
      if (!s) {
        placeholder.classList.add('is-fallback');
        placeholder.querySelector('.placeholder-text')!.textContent = t(CONFIG, 'app.webgl_fallback');
        document.documentElement.dataset.scene = 'fallback';
        return;
      }
      scene = s;
      scene.update(sel, view);
      document.documentElement.dataset.sceneApi = 'ready';
    })
    .catch((e) => {
      console.error(e);
      placeholder.classList.add('is-fallback');
      placeholder.querySelector('.placeholder-text')!.textContent = t(CONFIG, 'app.webgl_fallback');
    });
}
if (document.readyState === 'complete') requestAnimationFrame(() => setTimeout(load3d, 0));
else addEventListener('load', () => requestAnimationFrame(() => setTimeout(load3d, 0)), { once: true });
