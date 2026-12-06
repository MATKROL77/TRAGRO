// Entrada del shell: panel por pasos, tarjeta de precio, barra del visor y barra móvil funcionan sin
// esperar al 3D. La escena se importa después (chunk diferido); cotización y modales al abrirlos.
import './styles.css';
import { CONFIG } from './config';
import type { OptionValue, Selection } from './config/types';
import { computePrice, type PriceResult } from './core/price';
import { normalize } from './core/rules';
import { setStrictText, t } from './core/text';
import { h } from './ui/dom';
import { icon } from './ui/icons';
import { mountPriceCard } from './ui/price-card';
import { mountSteps } from './ui/steps-panel';
import { mountSummary } from './ui/summary-view';
import { mountToolbar } from './ui/toolbar';
import { decodeSelection, encodeSelection } from './ui/url-state';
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

let sel: Selection = normalize(CONFIG, decodeSelection(CONFIG, location.search)).selection;
let price: PriceResult = computePrice(sel, CONFIG);
const view: ViewState = { ...CONFIG.defaults.view, environment: 'site', quality: storedQuality() } as ViewState;
let scene: FiboScene | null = null;
const state = () => ({ sel, price });

// ---------- Acciones compartidas ----------
function openQuote(opener: HTMLElement) {
  void import('./ui/quote').then(({ openQuote: open }) => open(CONFIG, state, opener));
}
function shareUrl() { return `${location.origin}${location.pathname}${encodeSelection(CONFIG, sel)}`; }
function openShare(opener: HTMLElement) {
  void import('./ui/dialogs').then((d) => d.openShare(CONFIG, shareUrl(), opener, toast));
}
function openSummary(opener: HTMLElement) {
  void import('./ui/dialogs').then((d) => d.openSummary(CONFIG, state, { onQuote: openQuote, onShare: openShare }, opener, toast));
}
function openCompare(opener: HTMLElement) {
  void import('./ui/dialogs').then((d) => d.openCompare(CONFIG, state, (m) => setOption('model', m), opener));
}

// ---------- Panel por pasos ----------
const steps = mountSteps($('panel'), CONFIG, {
  onChange: setOption,
  onStep(_i, camera) {
    view.camera = camera;
    scene?.setCameraPreset(camera);
    toolbar.setCamera(camera);
    syncBarPrimary();
  },
  onQuote: openQuote,
});
const summaryView = mountSummary(steps.summaryRoot, CONFIG, toast);

// ---------- Precio ----------
const viewer = $('viewer');
const priceCard = mountPriceCard($('overlay'), CONFIG, live, {
  onSummary: openSummary,
  onQuote: openQuote,
  onBarPrimary(opener) {
    if (steps.current < steps.count - 1) steps.go(steps.current + 1);
    else openQuote(opener);
  },
});
function syncBarPrimary() {
  priceCard.setBarPrimary(steps.current < steps.count - 1 ? t(CONFIG, 'nav.next') : t(CONFIG, 'quote.button'));
}
steps.onStepChange(syncBarPrimary);
syncBarPrimary();

// ---------- Barra del visor ----------
const toolbar = mountToolbar($('view-tools'), CONFIG, view, {
  onCamera(name) { view.camera = name; scene?.setCameraPreset(name); },
  onToggle(key, value) { view[key] = value; scene?.update(sel, view); },
  onEnvironment(env) { view.environment = env; scene?.update(sel, view); },
  onQuality(q) {
    view.quality = q;
    try { localStorage.setItem(QUALITY_KEY, q); } catch { /* sin storage */ }
    scene?.update(sel, view);
  },
  onCapture() {
    if (!scene) return;
    const a = h('a', { href: scene.capture(), download: `fibo-collect-${String(sel.model)}.png` });
    document.body.append(a);
    a.click();
    a.remove();
  },
  onFullscreen() {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void viewer.requestFullscreen?.().catch(() => undefined);
  },
});
document.addEventListener('fullscreenchange', () => toolbar.setFullscreen(document.fullscreenElement === viewer));

// Comparar (FAB) y compartir (cabecera)
const compareBtn = $('compare-fab') as HTMLButtonElement;
compareBtn.innerHTML = `${icon('compare', 18)}<span>${t(CONFIG, 'compare.button')}</span>`;
compareBtn.addEventListener('click', () => openCompare(compareBtn));
const shareBtn = $('share-button') as HTMLButtonElement;
shareBtn.innerHTML = `${icon('share', 18)}<span>${t(CONFIG, 'share.button')}</span>`;
shareBtn.addEventListener('click', () => openShare(shareBtn));

// Ayuda de gestos hasta la primera interacción
const help = $('help-pill');
const hideHelp = () => help.classList.add('is-gone');
viewer.addEventListener('wheel', hideHelp, { once: true, passive: true });

// ---------- Estado ----------
let urlTimer = 0;
/** Precio, panel y resumen se actualizan en el mismo frame del input; el 3D después. */
function refresh() {
  price = computePrice(sel, CONFIG);
  priceCard.update(price, sel);
  summaryView.update(sel, price);
  steps.update(sel);
  scene?.update(sel, view);
  clearTimeout(urlTimer);
  urlTimer = window.setTimeout(() => {
    try { history.replaceState(null, '', `${location.pathname}${encodeSelection(CONFIG, sel)}`); } catch { /* sin history */ }
  }, 250);
}

function setOption(id: string, value: OptionValue) {
  const r = normalize(CONFIG, { ...sel, [id]: value }, sel);
  sel = r.selection;
  if (r.notices.length) {
    const msg = r.notices.map((n) => n.message).join(' ');
    live.textContent = msg;
    toast(msg);
  }
  refresh();
}

refresh();

// Gancho de pruebas (e2e): aplicar selección/vista y leer estado.
(window as unknown as { __fibo: unknown }).__fibo = {
  set(input: Partial<Selection>) { sel = normalize(CONFIG, { ...sel, ...input }, sel).selection; refresh(); },
  view(v: Partial<ViewState>) { Object.assign(view, v); refresh(); },
  camera(name: string) { scene?.setCameraPreset(name); },
  step(i: number) { steps.go(i); },
  debug() { return scene?.debug(); },
  pose() { return scene?.cameraPose(); },
  collisions() { return scene?.collisions(); },
  get selection() { return sel; },
  get total() { return price.total; },
};

// ---------- Escena 3D diferida ----------
const stage = $('stage');
const placeholder = $('placeholder');
const bar = $('load-bar');
const progress = (pct: number) => {
  bar.style.setProperty('--p', String(pct / 100));
  bar.setAttribute('aria-valuenow', String(Math.round(pct)));
};
function fallback() {
  placeholder.classList.add('is-fallback');
  placeholder.querySelector('.placeholder-text')!.textContent = t(CONFIG, 'app.webgl_fallback');
  bar.hidden = true;
  toolbar.hide();
  help.hidden = true;
  document.documentElement.dataset.scene = 'fallback';
}
function load3d() {
  progress(12);
  import('./three/scene-entry')
    .then(({ mountScene }) => {
      progress(45);
      return mountScene(stage, CONFIG, sel, view, {
        onFirstFrame() {
          progress(100);
          placeholder.classList.add('is-hidden');
          document.documentElement.dataset.scene = 'ready';
        },
        onCameraChange(name) { toolbar.setCamera(name); },
        onInteract: hideHelp,
      });
    })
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
