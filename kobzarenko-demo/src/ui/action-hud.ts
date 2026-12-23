// "See it in action": aviso del visor (etapa + carga + barrita de 4 etapas) y región viva propia.
// El chip es solo visual (aria-hidden); los lectores de pantalla reciben inicio, fin y corte por #action-live.
import type { KzConfig } from '../config/types';
import { num, t } from '../core/text';
import type { ActionEvent, ActionPhase, ActionState } from '../three/action-types';
import { h } from './dom';

const PHASES = ['opening', 'stage1', 'stage2', 'returning'] as unknown as ActionPhase[];

export function mountActionHud(viewer: HTMLElement, cfg: KzConfig) {
  const main = h('b', { class: 'ah-main' });
  const segs = PHASES.map(() => h('i'));
  const chip = h('div', { class: 'action-hud', id: 'action-hud', 'aria-hidden': 'true', hidden: true },
    h('div', { class: 'ah-chip' }, main, h('span', { class: 'ah-sub', text: t(cfg, 'action.illustrative') }), h('span', { class: 'ah-bar' }, ...segs)));
  // Separada de #live (precio): un anuncio no pisa al otro.
  const liveEl = h('div', { class: 'sr-only', id: 'action-live', 'aria-live': 'polite', 'aria-atomic': 'true' });
  viewer.append(chip, liveEl);
  let prev: ActionState = 'idle';

  return {
    update(e: ActionEvent) {
      const volume = num(cfg, e.volumeM3);
      chip.hidden = e.state === 'idle';
      chip.dataset.state = e.state;
      if (e.state !== 'idle') {
        const done = e.state === 'done';
        const at = PHASES.indexOf(e.phase);
        main.textContent = `${t(cfg, `action.phase_${done || at < 0 ? 'done' : e.phase}`)} · ${t(cfg, 'action.load', { volume })}`;
        segs.forEach((s, i) => { s.className = done || (at >= 0 && i < at) ? 'is-done' : i === at ? 'is-on' : ''; });
      }
      // Solo inicio, fin y corte: las etapas no se anuncian.
      if (e.state !== prev) {
        if (e.state === 'done') liveEl.textContent = t(cfg, e.reduced ? 'action.live_reduced' : 'action.live_done', { volume });
        else if (e.state === 'playing') { if (!e.reduced) liveEl.textContent = t(cfg, 'action.live_start', { volume }); }
        else liveEl.textContent = prev === 'playing' ? t(cfg, 'action.live_stopped') : '';
        prev = e.state;
      }
    },
  };
}
