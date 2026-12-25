// Entrada del shell: panel por pasos, tarjeta de precio, barra del visor y barra móvil funcionan sin
// esperar al 3D. La escena se importa después (chunk diferido); cotización y modales al abrirlos.
import './styles.css';
import { CONFIG } from './config';
import type { OptionValue, Selection } from './config/types';
import { configNumber } from './core/config-id';
import { hotspotTexts, type HotspotPoint } from './core/hotspots';
import { computePrice, type PriceResult } from './core/price';
import { chosenByHand, normalize, type Notice } from './core/rules';
import { setStrictText, t } from './core/text';
import { h } from './ui/dom';
import { mountActionHud } from './ui/action-hud';
import { mountAppMenu } from './ui/app-menu';
import { mountHotspots } from './ui/hotspots';
import { icon } from './ui/icons';
import { mountNotices } from './ui/notices';
import { pricesHidden, setPricesHidden } from './ui/prices';
import { mountPriceCard } from './ui/price-card';
import { mountSteps } from './ui/steps-panel';
import { longDate } from './ui/summary-parts';
import { mountSummary } from './ui/summary-view';
import { mountToolbar } from './ui/toolbar';
import { decodeSelection, encodeSelection, linkAdjusted } from './ui/url-state';
import { COMPARE_KEY, browserStorage, createCompareStore } from './core/compare-store';
import { clearLast, loadLast, saveLast, urlHasConfig } from './core/last-config';
import type { ActionApi, ActionEvent } from './three/action-types';
import MEDIA_TIERS from './three/media-tiers.json';
import type { SceneEvents } from './three/scene';
import type { KzScene, ViewState } from './three/scene-entry';

if (import.meta.env.PROD) setStrictText(false);

const $ = (id: string) => document.getElementById(id)!;
const live = $('live');
// Avisos apilados (#toast): los que cambian el pedido duran ≥ 6 s; las confirmaciones cortas, menos.
const notices = mountNotices($('toast'), live, t(CONFIG, 'app.notice_dismiss'), {
  summary: (count) => t(CONFIG, 'app.notice_summary', { count }),
  showAll: t(CONFIG, 'app.notice_show_all'),
  title: t(CONFIG, 'app.notice_all_title'),
  close: t(CONFIG, 'app.notice_all_close'),
});
const toast = (msg: string) => { notices.show(msg, { brief: true }); };

const QUALITY_KEY = 'kobzarenko-tzp-quality';
function storedQuality(): ViewState['quality'] {
  try {
    const q = localStorage.getItem(QUALITY_KEY);
    return q === 'low' || q === 'medium' || q === 'high' || q === 'auto' ? q : 'auto';
  } catch { return 'auto'; }
}

// Última configuración en este navegador: si la URL no trae configuración, se recupera la guardada.
const lastStorage = browserStorage();
const lastSaved = urlHasConfig(CONFIG, location.search) ? null : loadLast(CONFIG, lastStorage, CONFIG.steps.length);
const restored = !!lastSaved && (lastSaved.query !== '' || lastSaved.step > 0);
let sel: Selection = restored ? lastSaved!.selection : normalize(CONFIG, decodeSelection(CONFIG, location.search)).selection;
// El link traía algo que este modelo no admite o un valor desconocido: se avisa una vez, al cargar.
const linkFixed = !restored && linkAdjusted(CONFIG, location.search, sel);
// Opciones que una regla también fija pero que eligió la persona (p. ej. cardanes con el portón): no se quitan solas.
let byHand = chosenByHand(CONFIG, sel);
let price: PriceResult = computePrice(sel, CONFIG);
const view: ViewState = { ...CONFIG.view_defaults, environment: 'site', quality: storedQuality() } as ViewState;
let scene: KzScene | null = null;
const action = (): ActionApi | undefined => scene?.action;
const state = () => ({ sel, price });

// ---------- Acciones compartidas ----------
/** Número de configuración (estable: sale de la selección) y fecha de hoy en formato largo. */
const number = () => configNumber(CONFIG, sel);
const modelLabel = () => t(CONFIG, `models.${String(sel.model)}.label`);
function openQuote(opener: HTMLElement) {
  void import('./ui/quote').then(({ openQuote: open }) => open(CONFIG, state, opener, { number: number(), onPdf: downloadPdf })).catch(lazyFail);
}
function shareUrl() { return `${location.origin}${location.pathname}${encodeSelection(CONFIG, sel)}`; }
function openShare(opener: HTMLElement) {
  void import('./ui/dialogs').then((d) => d.openShare(CONFIG, { url: shareUrl(), number: number(), model: modelLabel() }, opener, toast)).catch(lazyFail);
}
function openSummary(opener: HTMLElement) {
  void import('./ui/dialogs').then((d) => d.openSummary(CONFIG, state, { onQuote: openQuote, onShare: openShare, onPdf: downloadPdf, onVideo: openVideo, views: configViews, number, date: () => longDate(CONFIG), url: shareUrl }, opener, toast)).catch(lazyFail);
}

// Tres vistas del armado (3/4, lateral, trasera) para el resumen y el PDF. Se guardan mientras no cambie el armado ni la escena.
const VIEW_PRESETS = ['overview', 'side', 'rear'].filter((c) => CONFIG.cameras.includes(c));
let viewsKey = '';
let viewsJob: Promise<string[]> | null = null;
function configViews(): Promise<string[]> {
  const key = `${encodeSelection(CONFIG, sel)}|${view.environment}|${String(view.show_vehicle)}`;
  if (viewsJob && key === viewsKey) return viewsJob;
  viewsKey = key;
  const job = (async () => {
    if (!scene) return [];
    // un cambio de modelo reconstruye el 3D en segundo plano: se espera a que termine
    for (let i = 0; i < 80 && scene.rebuilding; i++) await new Promise((r) => setTimeout(r, 100));
    try { return await scene.captureViews(VIEW_PRESETS, 880, 550); } catch { return []; }
  })();
  viewsJob = job;
  // sin imágenes (3D todavía cargando o sin WebGL) no se guarda: la próxima vez se intenta de nuevo
  void job.then((v) => { if (!v.length && viewsJob === job) viewsJob = null; });
  return job;
}

/** "Download PDF": A4 con logo, número, fecha, vistas, datos, desglose y link. jsPDF se carga recién acá. */
let pdfBusy = false;
const logoSvg = () => document.querySelector('.brand-logo svg')?.outerHTML ?? '';
async function downloadPdf() {
  if (pdfBusy) return;
  pdfBusy = true;
  const wait = notices.show(t(CONFIG, 'summary.pdf_preparing'), { brief: true, id: 'pdf-notice', duration: 30000 });
  try {
    const [views, mod] = await Promise.all([configViews(), import('./ui/pdf')]);
    const file = await mod.savePdf(CONFIG, { sel, price, number: number(), date: longDate(CONFIG), views, url: shareUrl(), hidePrices: pricesHidden(), logoSvg: logoSvg() });
    wait.close();
    notices.show(t(CONFIG, 'summary.pdf_ready', { file }), { brief: true, id: 'pdf-notice' });
  } catch (err) {
    wait.close();
    if (CHUNK_ERR.test(String((err as Error)?.message ?? err))) showUpdate();
    else { console.error(err); notices.show(t(CONFIG, 'summary.pdf_error'), { id: 'pdf-notice' }); }
  } finally { pdfBusy = false; }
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
// mientras carga el 3D, sus fallos los maneja load3d (reintento y mensaje con "Retry"): no se suma este aviso
let loading3d = false;
window.addEventListener('vite:preloadError', (e) => { e.preventDefault(); if (!loading3d) showUpdate(); });
window.addEventListener('unhandledrejection', (e) => { if (CHUNK_ERR.test(String((e.reason as Error)?.message ?? e.reason))) { e.preventDefault(); showUpdate(); } });

// ---------- Comparar: configuraciones guardadas en este navegador (A y B) + todos los modelos ----------
const compareStore = createCompareStore(CONFIG, browserStorage());
const compareDeps = {
  state,
  store: compareStore,
  capture: () => { try { return scene?.capture() ?? null; } catch { return null; } },
  onLoad(next: Selection) { sel = normalize(CONFIG, next).selection; rowNotes.clear(); dropRuleNotice(); refresh(); },
  onSelectModel(id: string) { setOption('model', id); },
  onStoreChange: () => updateCompareCount(),
  toast,
  warn(msg: string, action?: { label: string; run(): void }) { notices.show(msg, { id: 'compare-notice', action: action && { ...action, id: 'compare-undo' } }); },
};
// Otra pestaña guardó o quitó una configuración: esta se entera (contador y comparador abierto) y no la pisa.
window.addEventListener('storage', (e) => {
  if (e.key !== null && e.key !== COMPARE_KEY) return;
  compareStore.reload();
  updateCompareCount();
  void import('./ui/compare').then((c) => c.refreshCompare(CONFIG, compareDeps)).catch(() => undefined);
});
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
    stopAction();
    view.camera = camera;
    scene?.setCameraPreset(camera);
    toolbar.setCamera(camera);
    syncBarPrimary();
  },
  onQuote: openQuote,
  onAnnounce(text) { live.textContent = text; },
});
const summaryView = mountSummary(steps.summaryRoot, CONFIG, toast, { onPdf: () => void downloadPdf(), onVideo: (o) => openVideo(o) });
/** En el último paso el resumen muestra las tres vistas: se piden al entrar y cuando cambia el armado estando ahí. */
function syncSummaryViews() {
  if (steps.current !== steps.count - 1) return;
  const key = encodeSelection(CONFIG, sel);
  summaryView.setViews(null);
  void configViews().then((v) => { if (key === encodeSelection(CONFIG, sel)) summaryView.setViews(v); });
}
steps.onStepChange(syncSummaryViews);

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
  onEnvironment(env) { stopAction(); view.environment = env; scene?.update(sel, view); },
  onQuality(q) {
    view.quality = q;
    try { localStorage.setItem(QUALITY_KEY, q); } catch { /* sin storage */ }
    scene?.update(sel, view);
  },
  onCapture() {
    if (!scene) return;
    // PNG del visor sin la interfaz + franja inferior con el logo, el modelo y "Concept demo" (sin precio)
    const raw = scene.capture(), model = String(sel.model);
    const file = `kobzarenko-tzp-${model}.png`;
    const save = (href: string) => {
      const a = h('a', { href, download: file });
      document.body.append(a);
      a.click();
      a.remove();
      notices.show(t(CONFIG, 'app.image_saved', { file }), { brief: true, id: 'image-notice' });
    };
    import('./ui/brand-image')
      .then((m) => m.brandedCapture(raw, logoSvg(), `${t(CONFIG, `models.${model}.label`)} · ${t(CONFIG, 'app.concept')}`))
      .then(save, () => save(raw));
  },
  onVideo: openVideo,
  onCredits: openCredits,
  onFullscreen: toggleFullscreen,
  onHotspots: (on) => setHotspots(on),
});
/** Video de la configuración: el modelo de serie y cada agregado en su lugar (MP4 que se descarga solo). */
function openVideo(opener: HTMLElement) {
  hideHelp();
  void import('./ui/video').then((v) => v.openVideo(CONFIG, { sel: () => sel, scene: () => scene, number, logoSvg, toast }, opener)).catch(lazyFail);
}
function openCredits(opener: HTMLElement) { void import('./ui/dialogs').then((d) => d.openCredits(CONFIG, opener)).catch(lazyFail); }
function toggleFullscreen() {
  if (document.fullscreenElement) void document.exitFullscreen();
  else void viewer.requestFullscreen?.().catch(() => undefined);
}
document.addEventListener('fullscreenchange', () => toolbar.setFullscreen(document.fullscreenElement === viewer));

// See it in action: aviso del visor + región viva propia. Escape corta la secuencia (o cierra su final) si no hay un diálogo o popover que lo use.
const hud = mountActionHud(viewer, CONFIG);
/** La secuencia se corta con Stop, Escape o al cambiar una opción, el paso o la escena; mover la cámara o elegir una vista no la corta. */
function stopAction() { if (action()?.state === 'playing') action()!.stop(); }

// ---------- Puntos de interés sobre el 3D ----------
// La escena calcula dónde cae cada punto (events.onHotspots) y acá se dibujan. Apagados por defecto; no van en el link.
interface HotspotScene { setHotspots(on: boolean): void; focusHotspot(id: string): void }
const hotScene = (): Partial<HotspotScene> | null => scene as unknown as Partial<HotspotScene> | null;
const hotspotsReal = () => typeof hotScene()?.setHotspots === 'function';
const hotspots = mountHotspots(viewer, CONFIG, {
  texts: () => hotspotTexts(CONFIG, sel),
  onReveal(id) { hotScene()?.focusHotspot?.(id); },
});
let simTimer = 0;
function setHotspots(on: boolean, announce = true) {
  if (on && !scene) return;
  hotspots.set(on);
  toolbar.setHotspots(on);
  hotScene()?.setHotspots?.(on);
  if (on) hideHelp();
  if (announce) live.textContent = t(CONFIG, on ? 'hotspots.shown' : 'hotspots.hidden');
  // Solo en desarrollo, mientras la escena no trae los puntos: lista simulada sobre el recuadro de la máquina.
  if (import.meta.env.DEV && !hotspotsReal()) {
    clearInterval(simTimer);
    const sim = () => {
      const f = scene?.frameCheck();
      if (!f) return;
      const [x0, y0, x1, y1] = f.subject, [fx0, fy0, fx1, fy1] = f.free;
      const at: [string, number, number][] = [['front_wall', 0.46, 0.3], ['floor', 0.62, 0.52], ['rear_unit', 0.94, 0.42], ['drawbar', 0.34, 0.7], ['running_gear', 0.74, 0.86]];
      hotspots.update(at.map(([id, u, v]) => {
        const x = x0 + (x1 - x0) * u, y = y0 + (y1 - y0) * v;
        return { id, x, y, hidden: action()?.state === 'playing' || x < fx0 || x > fx1 || y < fy0 || y > fy1 };
      }));
    };
    if (on) { sim(); simTimer = window.setInterval(sim, 300); }
  }
}
document.addEventListener('keydown', (e) => {
  // en marcha la corta; terminada, cierra el final (lo descargado y el camión) y devuelve la vista de partida
  if (e.key !== 'Escape' || e.defaultPrevented || !action() || action()!.state === 'idle') return;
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

// Menú general de la cabecera ("More options")
const menuBtn = $('menu-button') as HTMLButtonElement;
const openShortcuts = (opener: HTMLElement) => { void import('./ui/dialogs').then((d) => d.openShortcuts(CONFIG, opener)).catch(lazyFail); };
const appMenu = mountAppMenu(menuBtn, CONFIG, pricesHidden(), {
  onRestart: () => restart(),
  onTogglePrices: () => togglePrices(),
  onShortcuts: openShortcuts,
  onCredits: openCredits,
  onPrivacy(opener) { void import('./ui/dialogs').then((d) => d.openPrivacy(CONFIG, opener)).catch(lazyFail); },
});

// ---------- Atajos de teclado ----------
// Solo con el foco fuera de un campo de texto, sin Ctrl/Alt/Meta (no pisan los del navegador) y sin diálogos abiertos.
const TEXT_FIELD = 'input:not([type=radio]):not([type=checkbox]):not([type=range]), textarea, select, [contenteditable=""], [contenteditable="true"]';
const OWN_ARROWS = 'input, [role=tab], [role=radio], [role=slider], canvas';
const OWN_SPACE = 'button, a[href], input, select, textarea, summary, [role=tab], [role=switch], [role=radio]';
const clickIn = (selector: string) => {
  const b = document.querySelector<HTMLButtonElement>(`#view-tools:not([hidden]) ${selector}`);
  if (b && !b.disabled) b.click();
};
document.addEventListener('keydown', (e) => {
  if (e.defaultPrevented || e.ctrlKey || e.altKey || e.metaKey || e.isComposing) return;
  const el = e.target instanceof Element ? e.target : document.body;
  if (el.closest(TEXT_FIELD) || document.querySelector('dialog[open]')) return;
  const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
  let done = true;
  if (key === 'Escape') {
    // Esc cierra el menú o popover abierto (los diálogos ya lo hacen solos)
    if (document.querySelector('.popover:not([hidden])')) document.dispatchEvent(new CustomEvent('kz:close-popovers'));
    return;
  }
  if (key === '?') openShortcuts(menuBtn);
  else if (e.shiftKey && e.key !== '+' && e.key !== '_') done = false;
  else if (key >= '1' && key <= '9') {
    const name = CONFIG.cameras[Number(key) - 1];
    if (name && scene) { view.camera = name; scene.setCameraPreset(name); toolbar.setCamera(name); } else done = false;
  } else if (scene && el instanceof HTMLCanvasElement && el.closest('#stage') && /^(Arrow(Left|Right|Up|Down)|[+=\-_])$/.test(e.key)) {
    // Foco en el lienzo 3D: las flechas giran la cámara y + / − acercan y alejan.
    if (key === 'ArrowLeft' || key === 'ArrowRight') scene.orbit(key === 'ArrowRight' ? 10 : -10, 0);
    else if (key === 'ArrowUp' || key === 'ArrowDown') scene.orbit(0, key === 'ArrowUp' ? 6 : -6);
    else scene.dolly(key === '+' || key === '=' ? 0.88 : 1.14);
    hideHelp();
  } else if (key === 'ArrowLeft' || key === 'ArrowRight') {
    if (el.closest(OWN_ARROWS)) return;
    const to = steps.current + (key === 'ArrowRight' ? 1 : -1);
    if (to >= 0 && to < steps.count) steps.go(to); else done = false;
  } else if (key === 'a' || key === ' ') {
    if (key === ' ' && el.closest(OWN_SPACE)) return;
    clickIn('#action-btn');
  } else if (key === 'd') clickIn('[data-view=show_dimensions]');
  else if (key === 't') clickIn('[data-view=show_vehicle]');
  else if (key === 'h') { if (scene && (hotspotsReal() || import.meta.env.DEV)) setHotspots(!hotspots.on); else done = false; }
  else if (key === 'e') clickIn('[data-env][aria-pressed=false]');
  else if (key === 'f') { if (document.fullscreenEnabled) toggleFullscreen(); else done = false; }
  else if (key === 'p') togglePrices();
  // R borra el armado: solo con el foco en el documento o en el visor 3D, nunca sobre un control (tarjeta, botón, pestaña)
  else if (key === 'r') { if (el === document.body || el === document.documentElement || el.closest('#stage')) restart(); else done = false; }
  else done = false;
  if (done) e.preventDefault();
});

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
// la pista se va sola a los 6 s de tener la escena lista (no mientras carga: ahí está oculta)
const helpTimeout = () => setTimeout(hideHelp, 6000);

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
  byHand = chosenByHand(CONFIG, sel, byHand);
  price = computePrice(sel, CONFIG);
  pruneRowNotes();
  priceCard.update(price, sel, notice);
  summaryView.update(sel, price, number(), longDate(CONFIG), shareUrl());
  steps.update(sel, rowNoteText);
  hotspots.refresh();
  syncSummaryViews();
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
  notices.show(t(CONFIG, 'app.restored'), {
    cls: 'restore-note', id: 'restore-note', duration: 12000,
    action: { label: t(CONFIG, 'app.restore_start_new'), id: 'restore-start-new', run() { resetToBase(); clearLast(lastStorage); } },
  });
}

// Nota fija en la fila de la opción que cambió sola (regla o cambio de modelo): queda hasta que el usuario
// toque esa opción o vuelva a cambiar la que lo provocó.
const rowNotes = new Map<string, { message: string; cause: string; causeValue: string }>();
const rowNoteText = (id: string): string => rowNotes.get(id)?.message ?? '';
function pruneRowNotes() {
  for (const [id, n] of rowNotes) if (String(sel[n.cause]) !== n.causeValue) rowNotes.delete(id);
}
function noteRows(list: Notice[]) {
  for (const n of list) rowNotes.set(n.optionId, { message: n.message, cause: n.cause, causeValue: String(sel[n.cause]) });
}

function setOption(id: string, value: OptionValue) {
  stopAction();
  const r = normalize(CONFIG, { ...sel, [id]: value }, sel, { keep: byHand });
  sel = r.selection;
  rowNotes.delete(id);
  pruneRowNotes();
  noteRows(r.notices);
  let msg = '';
  if (r.notices.length) {
    msg = r.notices.map((n) => n.message).join(' ');
    ruleNotice = { ...notices.show(r.notices.map((n) => n.message), { id: 'rule-notice' }), list: r.notices };
  } else trimRuleNotice();
  refresh(msg);
}

// Aviso de reglas a la vista: cuando el usuario cambia a mano lo que lo originó (o la opción que el aviso nombra),
// las líneas que ya no valen se van; si no queda ninguna, se retira el aviso.
let ruleNotice: { close(): void; list: Notice[] } | null = null;
function trimRuleNotice() {
  if (!ruleNotice || !document.getElementById('rule-notice')) { ruleNotice = null; return; }
  const left = ruleNotice.list.filter((n) => rowNotes.get(n.optionId)?.message === n.message);
  if (left.length === ruleNotice.list.length) return;
  ruleNotice.close();
  ruleNotice = left.length ? { ...notices.show(left.map((n) => n.message), { id: 'rule-notice', quiet: true }), list: left } : null;
}
function dropRuleNotice() { ruleNotice?.close(); ruleNotice = null; }

/** Vuelve a la unidad base (modelo y opciones por defecto, paso 1). */
function resetToBase() {
  sel = normalize(CONFIG, {}).selection;
  rowNotes.clear();
  dropRuleNotice();
  steps.go(0);
  refresh();
}
/** "Restart configuration": sin diálogo; el aviso trae "Undo" para volver a lo que había. */
function restart() {
  const base = normalize(CONFIG, {}).selection;
  const model = t(CONFIG, `models.${String(base.model)}.label`);
  if (encodeSelection(CONFIG, sel) === '' && steps.current === 0) {
    notices.show(t(CONFIG, 'app.restart_nothing', { model }), { brief: true, id: 'restart-notice' });
    return;
  }
  const before = { sel, step: steps.current, notes: new Map(rowNotes), byHand };
  resetToBase();
  notices.show(t(CONFIG, 'app.restart_done', { model }), {
    id: 'restart-notice', duration: 15000,
    action: {
      label: t(CONFIG, 'app.undo'), id: 'restart-undo',
      run() {
        sel = before.sel;
        byHand = before.byHand;
        for (const [k, v] of before.notes) rowNotes.set(k, v);
        steps.go(before.step);
        refresh();
        notices.show(t(CONFIG, 'app.restart_undone'), { brief: true, id: 'restart-notice' });
      },
    },
  });
}

/** "Hide prices" (modo vendedor): se recuerda en este navegador, no viaja en el link. */
function togglePrices() {
  setPricesHidden(!pricesHidden());
  appMenu.setPricesHidden(pricesHidden());
  refresh();
  notices.show(t(CONFIG, pricesHidden() ? 'app.prices_hidden_on' : 'app.prices_hidden_off'), { brief: true, id: 'prices-notice' });
}

// La app arrancó: se apaga el cartel de "no se pudo iniciar" (CSS lo muestra solo si esto no llega a correr).
document.documentElement.dataset.boot = 'ok';
// "Skip to summary": lleva al paso Summary (siempre visible) y deja el foco en su título.
// Foco por teclado en una opción: el control real está oculto, así que se trae a la vista la tarjeta entera
// (respeta scroll-padding: no queda debajo del pie fijo ni del visor).
document.addEventListener('focusin', (e) => {
  const el = e.target;
  if (!(el instanceof HTMLInputElement) || !el.classList.contains('vh') || !el.matches(':focus-visible')) return;
  const card = el.closest('label') ?? (el.id ? document.querySelector(`label[for="${CSS.escape(el.id)}"]`) : null);
  card?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
});

$('skip-summary').addEventListener('click', (e) => {
  e.preventDefault();
  steps.go(steps.count - 1);
  const target = steps.summaryRoot.querySelector<HTMLElement>('h2, h3') ?? steps.summaryRoot;
  target.tabIndex = -1;
  target.focus();
});
if (restored && lastSaved!.step > 0) steps.go(lastSaved!.step);
steps.onStepChange(() => rememberLast());
refresh();
if (restored) restoreNote();
else if (linkFixed) notices.show(t(CONFIG, 'messages.link_adjusted', { model: modelLabel() }), { id: 'link-notice' });

// Gancho de pruebas (e2e): aplicar selección/vista y leer estado.
(window as unknown as { __kz: unknown }).__kz = {
  set(input: Partial<Selection>) { sel = normalize(CONFIG, { ...sel, ...input }, sel, { keep: byHand }).selection; refresh(); },
  /** view({...}) cambia el estado de la vista; view('rear') es un atajo de camera('rear'). */
  compareCount() { return compareStore.count(); },
  state() { return { query: encodeSelection(CONFIG, sel), total: price.total, step: steps.current }; },
  view(v: (Partial<ViewState> & { show_hotspots?: boolean }) | string) {
    if (typeof v === 'string') { scene?.setCameraPreset(v); return; }
    const { show_hotspots: hot, ...rest } = v;
    if (typeof hot === 'boolean') setHotspots(hot, false);
    Object.assign(view, rest);
    refresh();
  },
  /** Puntos de interés que la escena informó por última vez (px CSS del visor). */
  hotspots() { return hotspots.list(); },
  get hotspotsOn() { return hotspots.on; },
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
  number() { return number(); },
  /** La escena, para probar el video cuadro a cuadro. */
  get scene() { return scene; },
  views() { return configViews(); },
  rowNotes() { return Object.fromEntries([...rowNotes].map(([k, v]) => [k, v.message])); },
  get pricesHidden() { return pricesHidden(); },
  get selection() { return sel; },
  get total() { return price.total; },
};

// ---------- Escena 3D diferida ----------
const stage = $('stage');
const placeholder = $('placeholder');
const bar = $('load-bar');
const loadText = placeholder.querySelector<HTMLElement>('.placeholder-text')!;
const loadPct = $('load-pct');
// Imagen de la pantalla de carga: render propio del modelo elegido (public/tex/loading-<modelo>.webp).
// Si no llega (sin red en la primera visita), queda el dibujo lineal de la familia (2, 3 o 4 ejes).
const loadPhoto = $('load-photo') as HTMLImageElement;
const lineArt = () => {
  loadPhoto.hidden = true;
  $('load-art').innerHTML = icon(`axles${CONFIG.models.find((m) => m.id === sel.model)?.axles ?? 3}`, 46);
};
const photoSrc = `/tex/loading-${String(sel.model).toLowerCase()}.webp`;
loadPhoto.addEventListener('error', lineArt);
if (loadPhoto.getAttribute('src') !== photoSrc) loadPhoto.src = photoSrc;
else if (loadPhoto.complete && !loadPhoto.naturalWidth) lineArt();
let shownPct = 0, goalPct = 0, pctTimer = 0;
const paintPct = (pct: number) => {
  shownPct = pct;
  bar.style.setProperty('--p', String(pct / 100));
  bar.setAttribute('aria-valuenow', String(Math.round(pct)));
  loadPct.textContent = t(CONFIG, 'app.loading_percent', { pct: Math.round(pct) });
};
/** Etapa real del cargador: el porcentaje salta a `pct` y avanza de a poco hacia `next` mientras dura la etapa. */
const progress = (pct: number, text: string, next = pct) => {
  clearInterval(pctTimer);
  loadText.textContent = text;
  bar.setAttribute('aria-valuetext', `${text} ${Math.round(pct)}%`);
  paintPct(pct);
  goalPct = next;
  if (next > pct) pctTimer = window.setInterval(() => { paintPct(shownPct + (goalPct - shownPct) * 0.06); }, 180);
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

// ---------- Carga que tarda o falla: reintento y, si no se recupera, mensaje claro con "Retry" (nunca una carga infinita) ----------
/** Sin 3D listo en este tiempo (con la pestaña a la vista) aparece el aviso con "Retry"; la carga sigue por detrás. */
const LOAD_SLOW_MS = 25000;
/** Reintentos automáticos del módulo 3D antes de mostrar el error. */
const LOAD_RETRIES = 2;
const loadIssue = h('div', { class: 'load-issue', id: 'load-issue', role: 'alert', hidden: true });
placeholder.append(loadIssue);
let slowTimer = 0, loadTries = 0;
function showLoadIssue(key: 'load_slow' | 'load_failed') {
  const btn = h('button', { type: 'button', class: 'btn btn-primary btn-sm', id: 'load-retry', text: t(CONFIG, 'app.load_retry') }) as HTMLButtonElement;
  // recargar es el reintento que siempre sirve: un módulo que falló o quedó colgado no se puede volver a pedir
  // desde la misma página en todos los navegadores; el armado está en el link y en este navegador
  btn.addEventListener('click', () => location.reload());
  loadIssue.replaceChildren(h('p', { text: t(CONFIG, `app.${key}`) }), btn);
  loadIssue.dataset.kind = key;
  loadIssue.hidden = false;
}
function clearLoadWatch() {
  clearTimeout(slowTimer);
  document.removeEventListener('visibilitychange', armLoadWatch);
}
/** El reloj corre solo con la pestaña a la vista (oculta, el 3D no dibuja). */
function armLoadWatch() {
  clearTimeout(slowTimer);
  if (document.hidden) return;
  slowTimer = window.setTimeout(() => { if (document.documentElement.dataset.scene !== 'ready') showLoadIssue('load_slow'); }, LOAD_SLOW_MS);
}

function fallback(reason: 'webgl' | 'load' = 'webgl') {
  clearInterval(pctTimer);
  clearLoadWatch();
  loading3d = false;
  placeholder.classList.add('is-fallback');
  // Sin 3D: el cartel se anuncia solo (región de estado) y ya no queda una barra de progreso expuesta.
  loadText.setAttribute('role', 'status');
  loadText.textContent = reason === 'load' ? '' : t(CONFIG, 'app.webgl_fallback');
  if (reason === 'load') showLoadIssue('load_failed'); else loadIssue.hidden = true;
  bar.removeAttribute('role');
  bar.hidden = true;
  loadPct.hidden = true;
  toolbar.hide();
  help.hidden = true;
  document.documentElement.dataset.scene = 'fallback';
}
function load3d() {
  loading3d = true;
  if (!loadTries) {
    progress(8, t(CONFIG, 'app.loading_engine'), 42);
    document.addEventListener('visibilitychange', armLoadWatch);
    armLoadWatch();
  }
  import('./three/scene-entry')
    .then(({ mountScene }) => {
      progress(45, t(CONFIG, 'app.loading_model', { model: modelLabel() }), 94);
      // tipo propio: la escena puede todavía no declarar onHotspots ni onMediaError entre sus eventos
      const sceneEvents: SceneEvents & { onHotspots(list: HotspotPoint[]): void; onMediaError(what: string): void } = {
        onFirstFrame() {
          clearLoadWatch();
          loading3d = false;
          loadIssue.hidden = true;
          progress(100, t(CONFIG, 'app.loading_ready'));
          placeholder.classList.add('is-hidden');
          document.documentElement.dataset.scene = 'ready';
          helpTimeout();
        },
        // cielo o texturas que no llegaron después de los reintentos de la escena: aviso con "Retry"
        onMediaError() {
          notices.show(t(CONFIG, 'app.media_failed'), {
            id: 'media-notice',
            action: { label: t(CONFIG, 'app.load_retry'), id: 'media-retry', run() { const s = scene as (KzScene & { retryMedia?(): void }) | null; if (s?.retryMedia) s.retryMedia(); else location.reload(); } },
          });
        },
        onTierChange(tier) { precacheMedia(tier); },
        onCameraChange(name) { toolbar.setCamera(name); },
        onGpuLost(kind, poster) { gpuLost(kind, poster); },
        onGpuRestored() { gpuRestored(); },
        onGpuFatal() { gpuFatal(); },
        onVehicleAvailable(ok) { toolbar.setVehicleAvailable(ok); },
        onInteract: hideHelp,
        onAction(e: ActionEvent) { toolbar.setAction(e); hud.update(e); hotspots.setBlocked(e.state === 'playing'); },
        onHotspots(list: HotspotPoint[]) { hotspots.update(Array.isArray(list) ? list : []); },
      };
      return mountScene(stage, CONFIG, sel, view, sceneEvents);
    })
    .then((s) => {
      if (!s) { fallback(); return; }
      scene = s;
      scene.setInsets(insetOptions());
      for (const el of [$('view-tools'), document.getElementById('pricebox')]) if (el) insetRo.observe(el);
      scene.update(sel, view);
      document.documentElement.dataset.sceneApi = 'ready';
      toolbar.setHotspotsAvailable(hotspotsReal() || import.meta.env.DEV);
      precacheMedia(scene.tier);
      // resumen abierto antes de que el 3D estuviera listo (paso 5 recuperado): ahora sí hay vistas
      setTimeout(syncSummaryViews, 1200);
    })
    .catch((e: unknown) => {
      console.warn('3D view unavailable', e);
      // el módulo 3D no llegó (red, versión recién publicada): se vuelve a pedir solo un par de veces
      if (!scene && loadTries < LOAD_RETRIES) {
        loadTries++;
        loadText.textContent = t(CONFIG, 'app.load_retrying');
        setTimeout(load3d, 1500 * loadTries);
        return;
      }
      fallback('load');
    });
}
// El shell ya está pintado: el 3D se pide en el frame siguiente, sin esperar al evento load.
requestAnimationFrame(() => setTimeout(load3d, 0));

// Service worker: precache del shell, chunks, fuente y logo. La segunda visita abre sin red.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  addEventListener('load', () => { navigator.serviceWorker.register('/sw.js').catch(() => undefined); }, { once: true });
}
/** Cielo y texturas del tier activo: el service worker los guarda después del primer render (sin frenar la carga). */
function precacheMedia(tier: string) {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
  const list = (MEDIA_TIERS as unknown as Record<string, unknown>)[tier];
  const urls = Array.isArray(list) ? list.filter((u): u is string => typeof u === 'string') : [];
  if (!urls.length) return;
  // la imagen de la pantalla de carga del modelo abierto también queda para la próxima visita sin red
  urls.push(photoSrc);
  void navigator.serviceWorker.ready.then((reg) => {
    const send = () => reg.active?.postMessage({ type: 'precache-media', urls });
    if ('requestIdleCallback' in window) requestIdleCallback(send, { timeout: 4000 }); else setTimeout(send, 1500);
  }).catch(() => undefined);
}
