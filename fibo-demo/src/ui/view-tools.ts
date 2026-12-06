// Barra de vista: presets de cámara, cotas, vehículo, auto-rotación y calidad gráfica.
import type { FiboConfig } from '../config/types';
import { t } from '../core/text';
import type { ViewState } from '../three/scene';
import { h } from './dom';

export interface ViewHandlers {
  onCamera(name: string): void;
  onToggle(key: 'show_dimensions' | 'show_vehicle' | 'auto_rotate', value: boolean): void;
  onQuality(q: ViewState['quality']): void;
}

const PRESETS = ['overview', 'plant', 'conveyor', 'kiosk', 'silo'];

export function mountViewTools(root: HTMLElement, cfg: FiboConfig, view: ViewState, handlers: ViewHandlers) {
  const cams = h('fieldset', { class: 'cam-group' }, h('legend', { text: t(cfg, 'view.camera_presets') }));
  const buttons = PRESETS.map((p) => {
    const b = h('button', { type: 'button', class: 'chip', 'data-camera': p, 'aria-pressed': String(view.camera === p), text: t(cfg, `view.${p}`) });
    b.addEventListener('click', () => {
      for (const x of buttons) x.setAttribute('aria-pressed', String(x === b));
      handlers.onCamera(p);
    });
    cams.append(b);
    return b;
  });
  const toggle = (key: 'show_dimensions' | 'show_vehicle' | 'auto_rotate', label: string) => {
    const input = h('input', { type: 'checkbox', checked: view[key], 'data-view': key }) as HTMLInputElement;
    input.addEventListener('change', () => handlers.onToggle(key, input.checked));
    return h('label', { class: 'mini-check' }, input, label);
  };
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const quality = h('select', { id: 'quality', 'aria-label': t(cfg, 'view.quality') }) as HTMLSelectElement;
  for (const q of ['auto', 'low', 'high'] as const) quality.append(h('option', { value: q, text: t(cfg, `view.quality_${q}`) }));
  quality.value = view.quality;
  quality.addEventListener('change', () => handlers.onQuality(quality.value as ViewState['quality']));
  root.replaceChildren(
    cams,
    h('div', { class: 'view-toggles' },
      toggle('show_dimensions', t(cfg, 'view.show_dimensions')),
      toggle('show_vehicle', t(cfg, 'view.show_vehicle')),
      reduced ? null : toggle('auto_rotate', t(cfg, 'view.auto_rotate')),
      h('label', { class: 'quality', for: 'quality' }, h('span', { text: t(cfg, 'view.quality') }), quality)),
  );
  root.setAttribute('role', 'group');
  root.setAttribute('aria-label', t(cfg, 'view.toolbar_label'));
  return {
    /** Marca el preset activo sin mover la cámara. */
    setCamera(name: string | null) {
      for (const b of buttons) b.setAttribute('aria-pressed', String(b.dataset.camera === name));
    },
    hide() { root.hidden = true; },
  };
}
