// Barra flotante del visor (abajo al centro): Cameras, Site/Studio, cotas, vehículo, menú "···"
// (auto-rotación y calidad), captura PNG y pantalla completa. Una fila; se compacta por niveles (CSS).
import type { KzConfig } from '../config/types';
import { t } from '../core/text';
import type { ActionEvent } from '../three/action-types';
import type { ViewState } from '../three/scene';
import { h } from './dom';
import { icon } from './icons';

export interface ToolbarHandlers {
  onCamera(name: string): void;
  onToggle(key: 'show_dimensions' | 'show_vehicle' | 'auto_rotate', value: boolean): void;
  onEnvironment(env: ViewState['environment']): void;
  onQuality(q: ViewState['quality']): void;
  onCapture(): void;
  /** Video de la configuración. */
  onVideo(opener: HTMLElement): void;
  onFullscreen(): void;
  onCredits(opener: HTMLElement): void;
  /** "See it in action": arranca, corta o repite la secuencia de carga. */
  onAction(): void;
  /** Puntos de interés sobre el 3D: prender o apagar. */
  onHotspots(on: boolean): void;
}



/** Popover anclado a un botón: abre/cierra, Esc devuelve el foco, se cierra al hacer clic afuera o abrir otro. */
export function popover(trigger: HTMLButtonElement, panel: HTMLElement) {
  const close = () => { panel.hidden = true; trigger.setAttribute('aria-expanded', 'false'); };
  trigger.addEventListener('click', (e) => {
    e.stopPropagation();
    const open = panel.hidden;
    document.dispatchEvent(new CustomEvent('kz:close-popovers'));
    panel.hidden = !open;
    trigger.setAttribute('aria-expanded', String(open));
    if (open) panel.querySelector<HTMLElement>('button')?.focus();
  });
  panel.addEventListener('keydown', (e) => { if (e.key === 'Escape') { close(); trigger.focus(); } });
  // Al salir con Tab (el foco pasa a otro control) el menú se cierra: no queda abierto sobre el visor.
  const left = (e: FocusEvent) => {
    const to = e.relatedTarget as Node | null;
    if (to && to !== trigger && !panel.contains(to)) close();
  };
  panel.addEventListener('focusout', left);
  trigger.addEventListener('focusout', left);
  document.addEventListener('kz:close-popovers', close);
  document.addEventListener('click', (e) => { if (!panel.contains(e.target as Node)) close(); });
  return close;
}

export function mountToolbar(root: HTMLElement, cfg: KzConfig, view: ViewState, handlers: ToolbarHandlers) {
  const btn = (cls: string, ico: string, label: string, attrs: Record<string, string> = {}) => {
    const b = h('button', { type: 'button', class: `tb-btn ${cls}`, 'aria-label': label, title: label, ...attrs }) as HTMLButtonElement;
    b.innerHTML = `${icon(ico, 20)}<span class="tb-text">${label}</span>`;
    return b;
  };

  // See it in action (primero en la barra; setAction lo pasa a Stop / Play again)
  const actBtn = btn('tb-action', 'play', t(cfg, 'action.button'), { id: 'action-btn', 'aria-pressed': 'false', 'data-state': 'idle' });
  actBtn.addEventListener('click', () => handlers.onAction());

  // Cámaras
  const camBtn = btn('', 'camera', t(cfg, 'view.cameras'), { 'aria-haspopup': 'true', 'aria-expanded': 'false', 'aria-controls': 'cam-pop', id: 'cam-btn' });
  const camPop = h('div', { class: 'popover', id: 'cam-pop', hidden: true, role: 'group', 'aria-label': t(cfg, 'view.camera_presets') });
  const camButtons = cfg.cameras.map((p) => {
    const b = h('button', { type: 'button', class: 'pop-item', 'data-camera': p, 'aria-pressed': String(view.camera === p), text: t(cfg, `view.${p}`) }) as HTMLButtonElement;
    b.addEventListener('click', () => {
      for (const x of camButtons) x.setAttribute('aria-pressed', String(x === b));
      handlers.onCamera(p);
      closeCam();
      camBtn.focus();
    });
    camPop.append(b);
    return b;
  });
  const closeCam = popover(camBtn, camPop);

  // Site / Studio
  const seg = h('div', { class: 'tb-seg', role: 'group', 'aria-label': t(cfg, 'view.scene_label') });
  const envButtons = (['site', 'studio'] as const).map((env) => {
    const b = h('button', { type: 'button', class: 'seg-btn', 'data-env': env, 'aria-pressed': String(view.environment === env), text: t(cfg, `view.scene_${env}`) }) as HTMLButtonElement;
    b.addEventListener('click', () => {
      for (const x of envButtons) x.setAttribute('aria-pressed', String(x === b));
      handlers.onEnvironment(env);
    });
    seg.append(b);
    return b;
  });

  const toggle = (key: 'show_dimensions' | 'show_vehicle', ico: string, label: string) => {
    const b = btn('tb-toggle', ico, label, { 'data-view': key, 'aria-pressed': String(view[key]) });
    b.addEventListener('click', () => {
      const on = b.getAttribute('aria-pressed') !== 'true';
      b.setAttribute('aria-pressed', String(on));
      handlers.onToggle(key, on);
    });
    return b;
  };
  const dims = toggle('show_dimensions', 'ruler', t(cfg, 'view.dimensions'));
  const veh = toggle('show_vehicle', 'tractor', t(cfg, 'view.vehicle'));
  // Puntos de interés: botón en la barra y, cuando la barra no da (celular), interruptor en el menú "···".
  // Los dos quedan ocultos hasta que la escena avisa que los puede calcular.
  const hot = btn('tb-toggle tb-hot', 'spot', t(cfg, 'view.hotspots'), { 'data-view': 'show_hotspots', 'aria-pressed': 'false', id: 'hotspots-btn' });
  hot.hidden = true;
  hot.addEventListener('click', () => handlers.onHotspots(hot.getAttribute('aria-pressed') !== 'true'));
  const hotSwitch = h('button', { type: 'button', class: 'pop-item pop-switch pop-hot', role: 'switch', id: 'hotspots-switch', 'aria-checked': 'false', hidden: true },
    h('span', { class: 'pop-ico' }), h('span', { text: t(cfg, 'view.hotspots') }), h('span', { class: 'switch', 'aria-hidden': 'true' })) as HTMLButtonElement;
  hotSwitch.firstElementChild!.innerHTML = icon('spot', 18);
  hotSwitch.addEventListener('click', () => handlers.onHotspots(hotSwitch.getAttribute('aria-checked') !== 'true'));

  // Menú "···": auto-rotación y calidad
  const moreBtn = btn('tb-icon', 'more', t(cfg, 'view.more'), { 'aria-haspopup': 'true', 'aria-expanded': 'false', 'aria-controls': 'more-pop', id: 'more-btn' });
  const morePop = h('div', { class: 'popover pop-right', id: 'more-pop', hidden: true, role: 'group', 'aria-label': t(cfg, 'view.more') });
  morePop.append(hotSwitch);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!reduced) {
    const rot = h('button', { type: 'button', class: 'pop-item pop-switch', role: 'switch', 'data-view': 'auto_rotate', 'aria-checked': String(view.auto_rotate) },
      h('span', { class: 'pop-ico' }), h('span', { text: t(cfg, 'view.auto_rotate') }), h('span', { class: 'switch', 'aria-hidden': 'true' })) as HTMLButtonElement;
    rot.firstElementChild!.innerHTML = icon('rotate', 18);
    rot.addEventListener('click', () => {
      const on = rot.getAttribute('aria-checked') !== 'true';
      rot.setAttribute('aria-checked', String(on));
      handlers.onToggle('auto_rotate', on);
    });
    morePop.append(rot);
  }
  const qLabelId = 'quality-label';
  const qSeg = h('div', { class: 'pop-seg', role: 'radiogroup', 'aria-labelledby': qLabelId });
  const qButtons = (['auto', 'low', 'medium', 'high'] as const).map((q) => {
    const b = h('button', { type: 'button', class: 'seg-btn', role: 'radio', 'data-quality': q, 'aria-checked': String(view.quality === q), text: t(cfg, `view.quality_${q}`) }) as HTMLButtonElement;
    b.addEventListener('click', () => {
      for (const x of qButtons) x.setAttribute('aria-checked', String(x === b));
      handlers.onQuality(q);
    });
    qSeg.append(b);
    return b;
  });
  const qIco = h('span', { class: 'pop-ico' });
  qIco.innerHTML = icon('gauge', 18);
  morePop.append(h('div', { class: 'pop-row' }, qIco, h('span', { id: qLabelId, text: t(cfg, 'view.quality') })), qSeg);
  // en pantallas chicas el botón de la barra no entra: va en el menú
  const videoItem = h('button', { type: 'button', class: 'pop-item pop-video', id: 'video-item', 'aria-haspopup': 'dialog' }, h('span', { class: 'pop-ico' }), h('span', { text: t(cfg, 'video.button') })) as HTMLButtonElement;
  videoItem.firstElementChild!.innerHTML = icon('film', 18);
  videoItem.addEventListener('click', () => handlers.onVideo(moreBtn));
  morePop.append(videoItem);
  const credits = h('button', { type: 'button', class: 'pop-item', id: 'credits-btn', 'aria-haspopup': 'dialog' }, h('span', { class: 'pop-ico' }), h('span', { text: t(cfg, 'view.credits') })) as HTMLButtonElement;
  credits.firstElementChild!.innerHTML = icon('info', 18);
  credits.addEventListener('click', () => handlers.onCredits(moreBtn));
  morePop.append(credits);
  popover(moreBtn, morePop);

  const capture = btn('tb-icon', 'image', t(cfg, 'view.capture'), { id: 'capture-btn' });
  capture.addEventListener('click', () => handlers.onCapture());
  const video = btn('tb-icon tb-video', 'film', t(cfg, 'video.button'), { id: 'video-btn', 'aria-haspopup': 'dialog' });
  video.addEventListener('click', () => handlers.onVideo(video));
  const full = btn('tb-icon', 'fullscreen', t(cfg, 'view.fullscreen'), { id: 'fullscreen-btn', 'aria-pressed': 'false' });
  full.addEventListener('click', () => handlers.onFullscreen());
  if (!document.fullscreenEnabled) full.hidden = true;

  const bar = h('div', { class: 'tb', role: 'toolbar', 'aria-label': t(cfg, 'view.toolbar_label') },
    actBtn, h('span', { class: 'tb-sep', 'aria-hidden': 'true' }),
    h('div', { class: 'tb-anchor' }, camBtn, camPop),
    h('span', { class: 'tb-sep', 'aria-hidden': 'true' }), seg,
    h('span', { class: 'tb-sep', 'aria-hidden': 'true' }), dims, hot, veh,
    h('span', { class: 'tb-sep', 'aria-hidden': 'true' }),
    h('div', { class: 'tb-anchor' }, moreBtn, morePop), capture, video, full);
  root.replaceChildren(bar);

  return {
    /** Marca el preset activo sin mover la cámara. */
    setCamera(name: string | null) {
      for (const b of camButtons) b.setAttribute('aria-pressed', String(b.dataset.camera === name));
    },
    setFullscreen(on: boolean) {
      full.setAttribute('aria-pressed', String(on));
      const label = t(cfg, on ? 'view.exit_fullscreen' : 'view.fullscreen');
      full.setAttribute('aria-label', label);
      full.title = label;
      full.querySelector('.tb-text')!.textContent = label;
    },
    /** Refleja el estado de la secuencia en el botón: idle → See it in action · playing → Stop · done → Play again. */
    setAction(e: ActionEvent) {
      if (actBtn.dataset.state === e.state) return;
      const playing = e.state === 'playing';
      const label = t(cfg, playing ? 'action.stop' : e.state === 'done' ? 'action.replay' : 'action.button');
      actBtn.dataset.state = e.state;
      actBtn.setAttribute('aria-pressed', String(playing));
      actBtn.setAttribute('aria-label', label);
      actBtn.title = label;
      actBtn.innerHTML = `${icon(playing ? 'stop' : 'play', 20)}<span class="tb-text">${label}</span>`;
    },
    hide() { root.hidden = true; },
    /** Refleja si los puntos de interés están prendidos (botón de la barra e interruptor del menú). */
    setHotspots(on: boolean) {
      hot.setAttribute('aria-pressed', String(on));
      hotSwitch.setAttribute('aria-checked', String(on));
    },
    /** La escena puede (o no) calcular los puntos: sin eso el control no se muestra. */
    setHotspotsAvailable(ok: boolean) { hot.hidden = !ok; hotSwitch.hidden = !ok; },
    /** Sin camión real (GLB que no cargó): Vehicle y See it in action quedan deshabilitados. */
    setVehicleAvailable(ok: boolean) {
      for (const b of [veh, actBtn]) { b.disabled = !ok; b.setAttribute('aria-disabled', String(!ok)); }
      if (!ok) veh.setAttribute('aria-pressed', 'false');
      else veh.setAttribute('aria-pressed', String(view.show_vehicle));
    },
  };
}
