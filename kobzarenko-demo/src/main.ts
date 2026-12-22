// Entrada del shell: panel por pasos, tarjeta de precio, barra del visor y barra móvil funcionan sin
// esperar al 3D. La escena se importa después (chunk diferido); cotización y modales al abrirlos.
import './styles.css';
import { CONFIG } from './config';
import type { OptionValue, Selection } from './config/types';
import { computePrice, type PriceResult } from './core/price';
import { normalize } from './core/rules';
import { setStrictText, t } from './core/text';
import { h } from './ui/dom';
import { mountActionHud } from './ui/action-hud';
import { icon } from './ui/icons';
import { mountPriceCard } from './ui/price-card';
import { mountSteps } from './ui/steps-panel';
import { mountSummary } from './ui/summary-view';
import { mountToolbar } from './ui/toolbar';
import { decodeSelection, encodeSelection } from './ui/url-state';
import { browserStorage, createCompareStore } from './core/compare-store';
import { clearLast, loadLast, saveLast, urlHasConfig } from './core/last-config';
import type { ActionApi, ActionEvent } from './three/action-types';
import type { KzScene, ViewState } from './three/scene-entry';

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

const QUALITY_KEY = 'kobzarenko-tzp-quality';
function storedQuality(): ViewState['quality'] {
  try {
    const q = localStorage.getItem(QUALITY_KEY);
    return q === 'low' || q === 'high' || q === 'auto' ? q : 'auto';
  } catch { return 'auto'; }
}

// Última configuración en este navegador: si la URL no trae configuración, se recupera la guardada.
const lastStorage = browserStorage();
const lastSaved = urlHasConfig(CONFIG, location.search) ? null : loadLast(CONFIG, lastStorage, CONFIG.steps.length);
const restored = !!lastSaved && (lastSaved.query !== '' || lastSaved.step > 0);
let sel: Selection = restored ? lastSaved!.selection : normalize(CONFIG, decodeSelection(CONFIG, location.search)).selection;
let price: PriceResult = computePrice(sel, CONFIG);
const view: ViewState = { ...CONFIG.view_defaults, environment: 'site', quality: storedQuality() } as ViewState;
let scene: KzScene | null = null;
const action = (): ActionApi | undefined => scene?.action;
const state = () => ({ sel, price });

// ---------- Acciones compartidas ----------
function openQuote(opener: HTMLElement) {
  void import('./ui/quote').then(({ openQuote: open }) => open(CONFIG, state, opener)).catch(lazyFail);
}
function shareUrl() { return `${location.origin}${location.pathname}${encodeSelection(CONFIG, sel)}`; }
function openShare(opener: HTMLElement) {
  void import('./ui/dialogs').then((d) => d.openShare(CONFIG, shareUrl(), opener, toast)).catch(lazyFail);
}
function openSummary(opener: HTMLElement) {
  void import('./ui/dialogs').then((d) => d.openSummary(CONFIG, state, { onQuote: openQuote, onShare: openShare }, opener, toast)).catch(lazyFail);
}

// ---------- Versión nueva publicada mientras la pestaña estaba abierta ----------
// Un chunk perezoso de la versión anterior ya no existe (404): aviso corto con "Reload" (una vez por sesión, sin bucle).
let updateShown = false;
function showUpdate() {
  if (updateShown) return;
  updateShown = true;
  const btn = h('button', { type: 'button', class: 'btn btn-primary btn-sm', text: t(CONFIG, 'app.update_reload') }) as HTMLButtonElement;
  btn.addEventListener('click', () => location.reload());
  document.body.append(h('div', { class: 'update-banner', role: 'alert' }, h('span', { text: t(CONFIG, 'app.update_available') }), btn));
}
const CHUNK_ERR = /dynamically imported module|Importing a module script failed|error loading dynamically imported|Failed to fetch dynamically/i;
function lazyFail(err: unknown) {
  if (CHUNK_ERR.test(String((err as Error)?.message ?? err))) showUpdate();
  else console.error(err);
}
window.addEventListener('vite:preloadError', (e) => { e.preventDefault(); showUpdate(); });
window.addEventListener('unhandledrejection', (e) => { if (CHUNK_ERR.test(String((e.reason as Error)?.message ?? e.reason))) { e.preventDefault(); showUpdate(); } });

// ---------- Comparar: configuraciones guardadas en este navegador (A y B) + todos los modelos ----------
const compareStore = createCompareStore(CONFIG, browserStorage());
const compareDeps = {
  state,
  store: compareStore,
  capture: () => { try { return scene?.capture() ?? null; } catch { return null; } },
  onLoad(next: Selection) { sel = normalize(CONFIG, next).selection; refresh(); },
  onSelectModel(id: string) { setOption('model', id); },
  onStoreChange: () => updateCompareCount(),
  toast,
};
function openCompare(opener: HTMLElement, opts: { replace?: boolean } = {}) {
  void import('./ui/compare').then((c) => c.openCompare(CONFIG, compareDeps, opener, opts)).catch(lazyFail);
}
/** "Save to compare": primer hueco libre (A, después B); con los dos ocupados se elige cuál reemplazar. */
function saveToCompare(opener: HTMLElement) {
  if (!compareStore.firstFree()) { openCompare(opener, { replace: true }); return; }
  void import('./ui/compare').then((c) => c.saveCurrent(CONFIG, compareDeps)).catch(lazyFail);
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
  onSaveCompare: saveToCompare,
});
function syncBarPrimary() {
  priceCard.setBarPrimary(steps.current < steps.count - 1 ? t(CONFIG, 'nav.next') : t(CONFIG, 'quote.button'));
}
steps.onStepChange(syncBarPrimary);
syncBarPrimary();

// ---------- Barra del visor ----------
const toolbar = mountToolbar($('view-tools'), CONFIG, view, {
  onAction() { hideHelp(); action()?.toggle(); },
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
    const a = h('a', { href: scene.capture(), download: `kobzarenko-tzp-${String(sel.model)}.png` });
    document.body.append(a);
    a.click();
    a.remove();
  },
  onCredits(opener) { void import('./ui/dialogs').then((d) => d.openCredits(CONFIG, opener)).catch(lazyFail); },
  onFullscreen() {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void viewer.requestFullscreen?.().catch(() => undefined);
  },
});
document.addEventListener('fullscreenchange', () => toolbar.setFullscreen(document.fullscreenElement === viewer));

// See it in action: aviso del visor + región viva propia. Escape corta la secuencia si no hay un diálogo o popover que lo use.
const hud = mountActionHud(viewer, CONFIG);
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape' || e.defaultPrevented || action()?.state !== 'playing') return;
  if ((e.target as Element | null)?.closest?.('.popover') || document.querySelector('dialog[open], .popover:not([hidden])')) return;
  action()?.stop();
});

// Comparar (FAB) y compartir (cabecera)
const compareBtn = $('compare-fab') as HTMLButtonElement;
function updateCompareCount() {
  const n = compareStore.count();
  compareBtn.innerHTML = `${icon('compare', 18)}<span>${n ? t(CONFIG, 'compare.button_count', { count: n }) : t(CONFIG, 'compare.button')}</span>`;
}
updateCompareCount();
compareBtn.addEventListener('click', () => openCompare(compareBtn));
const shareBtn = $('share-button') as HTMLButtonElement;
shareBtn.innerHTML = `${icon('share', 18)}<span>${t(CONFIG, 'share.button')}</span>`;
shareBtn.addEventListener('click', () => openShare(shareBtn));

// Ayuda de gestos: hasta la primera interacción con el visor o 6 s; no vuelve en la sesión.
const help = $('help-pill');
const HELP_KEY = 'kobzarenko-tzp-help-seen';
const hideHelp = () => {
  help.classList.add('is-gone');
  try { sessionStorage.setItem(HELP_KEY, '1'); } catch { /* sin storage */ }
};
try { if (sessionStorage.getItem(HELP_KEY)) help.hidden = true; } catch { /* sin storage */ }
for (const ev of ['pointerdown', 'wheel', 'keydown'] as const) viewer.addEventListener(ev, hideHelp, { once: true, passive: true });
document.addEventListener('kz:close-popovers', hideHelp);
setTimeout(hideHelp, 6000);

// Encuadre sobre el rectángulo libre: cada elemento flotante recorta el lado que menos área quita.
/** Rectángulo libre del visor. `cardSide` fuerza de qué lado se esquiva la tarjeta de precio (arriba o a la izquierda). */
function freeInsets(cardSide?: 'top' | 'left') {
  const v = viewer.getBoundingClientRect();
  let x0 = 0, y0 = 0, x1 = v.width, y1 = v.height;
  const pad = 8;
  for (const el of [$('view-tools').firstElementChild, $('compare-fab'), document.getElementById('pricebox')]) {
    if (!(el instanceof HTMLElement) || !el.offsetParent) continue;
    const r = el.getBoundingClientRect();
    const a = { l: r.left - v.left - pad, t: r.top - v.top - pad, r: r.right - v.left + pad, b: r.bottom - v.top + pad };
    if (a.r <= x0 || a.l >= x1 || a.b <= y0 || a.t >= y1) continue;
    const cands = [
      { k: 'top', area: (x1 - x0) * (y1 - Math.max(y0, a.b)) },
      { k: 'bottom', area: (x1 - x0) * (Math.min(y1, a.t) - y0) },
      { k: 'left', area: (x1 - Math.max(x0, a.r)) * (y1 - y0) },
      { k: 'right', area: (Math.min(x1, a.l) - x0) * (y1 - y0) },
    ].sort((p, q) => q.area - p.area);
    const forced = el.id === 'pricebox' && cardSide ? cands.find((c) => c.k === cardSide && c.area > 0) : undefined;
    const k = (forced ?? cands[0]).k;
    if (k === 'top') y0 = Math.max(y0, a.b); else if (k === 'bottom') y1 = Math.min(y1, a.t);
    else if (k === 'left') x0 = Math.max(x0, a.r); else x1 = Math.min(x1, a.l);
  }
  return { top: y0, left: x0, right: v.width - x1, bottom: v.height - y1 };
}
/** Dos maneras de esquivar la tarjeta de precio: la escena elige, para cada vista, la que deja la máquina más grande. */
const insetOptions = () => [freeInsets('left'), freeInsets('top')];
let insetRaf = 0;
const syncInsets = () => {
  cancelAnimationFrame(insetRaf);
  insetRaf = requestAnimationFrame(() => scene?.setInsets(insetOptions()));
};
const insetRo = new ResizeObserver(syncInsets);
insetRo.observe(viewer);

// ---------- Estado ----------
let urlTimer = 0;
/** Precio, panel y resumen se actualizan en el mismo frame del input; el 3D después. */
// Reconstrucción lenta del 3D (> 1,5 s, p. ej. cambio de modelo en tier bajo): pastilla sobre el visor mientras dura.
let rebuildTimer = 0;
const rebuildPill = h('div', { class: 'rebuild-pill', role: 'status', hidden: true }, h('span', { class: 'spinner', 'aria-hidden': 'true' }), h('span', { text: t(CONFIG, 'app.updating_3d') }));
viewer.append(rebuildPill);
function watchRebuild() {
  clearTimeout(rebuildTimer);
  rebuildTimer = window.setTimeout(function poll() {
    const busy = !!scene?.rebuilding;
    rebuildPill.hidden = !busy;
    if (busy) rebuildTimer = window.setTimeout(poll, 200);
  }, 1500);
}
function refresh(notice = '') {
  price = computePrice(sel, CONFIG);
  priceCard.update(price, sel, notice);
  summaryView.update(sel, price);
  steps.update(sel);
  scene?.update(sel, view);
  watchRebuild();
  clearTimeout(urlTimer);
  urlTimer = window.setTimeout(() => {
    try { history.replaceState(null, '', `${location.pathname}${encodeSelection(CONFIG, sel)}`); } catch { /* sin history */ }
  }, 250);
  rememberLast();
}

let lastTimer = 0;
function rememberLast() {
  clearTimeout(lastTimer);
  lastTimer = window.setTimeout(() => {
    if (encodeSelection(CONFIG, sel) === '' && steps.current === 0) clearLast(lastStorage);
    else saveLast(CONFIG, lastStorage, sel, steps.current);
  }, 300);
}
function restoreNote() {
  let timer = 0;
  const close = () => { clearTimeout(timer); note.remove(); };
  const startNew = h('button', { type: 'button', class: 'btn btn-ghost', id: 'restore-start-new', text: t(CONFIG, 'app.restore_start_new') });
  const x = h('button', { type: 'button', class: 'restore-x', 'aria-label': t(CONFIG, 'app.restore_dismiss'), text: '✕' });
  const note = h('div', { class: 'restore-note', id: 'restore-note', role: 'status' }, h('span', { text: t(CONFIG, 'app.restored') }), startNew, x);
  startNew.addEventListener('click', () => {
    sel = normalize(CONFIG, {}).selection;
    clearLast(lastStorage);
    steps.go(0);
    refresh();
    close();
  });
  x.addEventListener('click', close);
  document.body.append(note);
  timer = window.setTimeout(close, 12000);
}

function setOption(id: string, value: OptionValue) {
  const r = normalize(CONFIG, { ...sel, [id]: value }, sel);
  sel = r.selection;
  let msg = '';
  if (r.notices.length) {
    msg = r.notices.map((n) => n.message).join(' ');
    live.textContent = msg;
    toast(msg);
  }
  refresh(msg);
}

if (restored && lastSaved!.step > 0) steps.go(lastSaved!.step);
steps.onStepChange(() => rememberLast());
refresh();
if (restored) restoreNote();

// Gancho de pruebas (e2e): aplicar selección/vista y leer estado.
(window as unknown as { __kz: unknown }).__kz = {
  set(input: Partial<Selection>) { sel = normalize(CONFIG, { ...sel, ...input }, sel).selection; refresh(); },
  /** view({...}) cambia el estado de la vista; view('rear') es un atajo de camera('rear'). */
  compareCount() { return compareStore.count(); },
  state() { return { query: encodeSelection(CONFIG, sel), total: price.total, step: steps.current }; },
  view(v: Partial<ViewState> | string) { if (typeof v === 'string') { scene?.setCameraPreset(v); return; } Object.assign(view, v); refresh(); },
  paintProbe() { return scene?.paintProbe(); },
  look(pos: number[], target: number[]) { scene?.lookAt(pos, target); },
  plan() { return scene?.planInfo(); },
  camera(name: string) { scene?.setCameraPreset(name); },
  actionRunning() { return !!scene?.actionRunning; },
  step(i: number) { steps.go(i); },
  debug() { return scene?.debug(); },
  pose() { return scene?.cameraPose(); },
  collisions() { return scene?.collisions(); },
  frame() { return scene?.frameCheck(); },
  action: {
    play() { action()?.play(); },
    stop() { action()?.stop(); },
    seek(s: number) { action()?.seek(s); },
    get state() { return action()?.state ?? 'idle'; },
    get phase() { return action()?.phase ?? 'idle'; },
    get time() { return action()?.time ?? 0; },
    get duration() { return action()?.duration ?? 0; },
  },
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
// ---------- Pérdida del contexto WebGL: nunca un rectángulo en blanco ----------
const posterImg = h('img', { class: 'gpu-poster', alt: '', hidden: true }) as HTMLImageElement;
const gpuPanel = h('div', { class: 'gpu-panel', role: 'alert', hidden: true });
stage.after(posterImg, gpuPanel);
function gpuLost(kind: 'lost' | 'released', poster: string | null) {
  stage.classList.add('is-gpu-lost');
  gpuPanel.hidden = true;
  if (poster) { posterImg.src = poster; posterImg.hidden = false; }
  if (kind === 'released') return; // al volver a la pestaña se ve el póster y se reconstruye detrás
  document.documentElement.dataset.scene = 'restoring';
  if (!poster) {
    gpuPanel.replaceChildren(h('span', { class: 'spinner', 'aria-hidden': 'true' }), h('p', { text: t(CONFIG, 'app.restoring_3d') }));
    gpuPanel.hidden = false;
  }
}
function gpuRestored() {
  stage.classList.remove('is-gpu-lost');
  posterImg.hidden = true; posterImg.removeAttribute('src');
  gpuPanel.hidden = true;
  document.documentElement.dataset.scene = 'ready';
}
function gpuFatal() {
  const btn = h('button', { type: 'button', class: 'btn btn-primary', id: 'gpu-retry', text: t(CONFIG, 'app.gpu_retry') }) as HTMLButtonElement;
  btn.addEventListener('click', () => {
    gpuPanel.replaceChildren(h('span', { class: 'spinner', 'aria-hidden': 'true' }), h('p', { text: t(CONFIG, 'app.restoring_3d') }));
    scene?.retryGpu();
  });
  gpuPanel.replaceChildren(h('p', { text: t(CONFIG, 'app.gpu_fatal') }), btn);
  gpuPanel.hidden = false;
  document.documentElement.dataset.scene = 'gpu-fatal';
}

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
        onGpuLost(kind, poster) { gpuLost(kind, poster); },
        onGpuRestored() { gpuRestored(); },
        onGpuFatal() { gpuFatal(); },
        onVehicleAvailable(ok) { toolbar.setVehicleAvailable(ok); },
        onInteract: hideHelp,
        onAction(e: ActionEvent) { toolbar.setAction(e); hud.update(e); },
      });
    })
    .then((s) => {
      if (!s) { fallback(); return; }
      scene = s;
      scene.setInsets(insetOptions());
      for (const el of [$('view-tools'), document.getElementById('pricebox')]) if (el) insetRo.observe(el);
      scene.update(sel, view);
      document.documentElement.dataset.sceneApi = 'ready';
    })
    .catch((e: unknown) => {
      console.warn('3D view unavailable', e);
      if (CHUNK_ERR.test(String((e as Error)?.message ?? e))) showUpdate();
      fallback();
    });
}
// El shell ya está pintado: el 3D se pide en el frame siguiente, sin esperar al evento load.
requestAnimationFrame(() => setTimeout(load3d, 0));

// Service worker: precache del shell, chunks, fuente y logo. La segunda visita abre sin red.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  addEventListener('load', () => { navigator.serviceWorker.register('/sw.js').catch(() => undefined); }, { once: true });
}
