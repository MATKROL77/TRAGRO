// Panel por pasos: pestañas Configure / Technical data, 6 pasos numerados, título y bajada,
// pie con Previous / Next (en el último, Request a quote). El DOM se crea una vez; update() sincroniza.
import type { KzConfig, OptionValue, Selection } from '../config/types';
import { t } from '../core/text';
import { buildControl, type Binding } from './controls';
import { h } from './dom';
import { icon } from './icons';
import { mountTech } from './tech-view';

export interface StepsHandlers {
  onChange(id: string, value: OptionValue): void;
  onStep(index: number, camera: string): void;
  onQuote(opener: HTMLElement): void;
}

export function mountSteps(root: HTMLElement, cfg: KzConfig, handlers: StepsHandlers) {
  const steps = cfg.steps;
  const bindings: Binding[] = [];
  let current = 0;

  // Pestañas
  const tabConf = h('button', { type: 'button', role: 'tab', id: 'tab-configure', 'aria-controls': 'pane-configure', 'aria-selected': 'true', class: 'tab', text: t(cfg, 'tabs.configure') }) as HTMLButtonElement;
  const tabTech = h('button', { type: 'button', role: 'tab', id: 'tab-technical', 'aria-controls': 'pane-technical', 'aria-selected': 'false', tabindex: -1, class: 'tab', text: t(cfg, 'tabs.technical') }) as HTMLButtonElement;
  const tabs = h('div', { class: 'tabs', role: 'tablist', 'aria-label': t(cfg, 'app.title') }, tabConf, tabTech);

  // Navegación de pasos
  const nav = h('ol', { class: 'steps-nav' });
  const navButtons = steps.map((s, i) => {
    const b = h('button', { type: 'button', class: 'step-btn', 'data-step': s.id },
      h('span', { class: 'step-num', 'aria-hidden': 'true', text: String(i + 1) }),
      h('span', { class: 'step-label', text: t(cfg, `steps.${s.id}.label`) })) as HTMLButtonElement;
    b.addEventListener('click', () => go(i, true));
    nav.append(h('li', {}, b));
    return b;
  });

  // Cuerpo de cada paso
  const kicker = h('p', { class: 'step-kicker' });
  const title = h('h2', { class: 'step-title', id: 'step-title', tabindex: -1 });
  const sub = h('p', { class: 'step-sub' });
  const form = h('form', { id: 'options', class: 'step-body', novalidate: true, tabindex: -1, 'aria-labelledby': 'step-title' }) as HTMLFormElement;
  form.addEventListener('submit', (e) => e.preventDefault());
  const sections = steps.map((s) => {
    const sec = h('div', { class: 'step-sec', 'data-step-sec': s.id, hidden: true });
    for (const g of s.groups) {
      const opts = cfg.options.filter((o) => o.group === g);
      if (!opts.length) continue;
      const fs = h('fieldset', { class: 'grp' });
      // Sin título de grupo cuando solo repetiría el nombre de su única opción.
      const title = t(cfg, `groups.${g}`);
      const repeats = opts.length === 1 && title.toLowerCase() === opts[0].label.toLowerCase();
      if ((s.groups.length > 1 || g !== s.id) && !repeats) fs.append(h('legend', { class: 'grp-title', text: title }));
      for (const opt of opts) {
        const b = buildControl(cfg, opt, handlers);
        fs.append(b.row);
        bindings.push(b);
      }
      sec.append(fs);
    }
    form.append(sec);
    return sec;
  });
  const finishExtra = h('section', { id: 'summary', class: 'summary', tabindex: -1, 'aria-labelledby': 'summary-heading' });
  sections[sections.length - 1].append(finishExtra);

  const prev = h('button', { type: 'button', class: 'btn btn-ghost', id: 'step-prev' }) as HTMLButtonElement;
  prev.innerHTML = `${icon('chevronLeft', 18)}<span>${t(cfg, 'nav.previous')}</span>`;
  const next = h('button', { type: 'button', class: 'btn btn-primary', id: 'step-next' }) as HTMLButtonElement;
  const counter = h('span', { class: 'step-count' });
  prev.addEventListener('click', () => go(current - 1, true));
  next.addEventListener('click', () => {
    if (current < steps.length - 1) go(current + 1, true);
    else handlers.onQuote(next);
  });
  const foot = h('div', { class: 'steps-foot' }, prev, counter, next);

  const scroll = h('div', { class: 'pane-scroll' }, h('div', { class: 'step-head' }, kicker, title, sub), form);
  const paneConf = h('div', { class: 'pane', role: 'tabpanel', id: 'pane-configure', 'aria-labelledby': 'tab-configure' }, nav, scroll, foot);
  const paneTech = h('div', { class: 'pane pane-tech', role: 'tabpanel', id: 'pane-technical', 'aria-labelledby': 'tab-technical', hidden: true, tabindex: 0 });
  const tech = mountTech(paneTech, cfg);
  root.replaceChildren(tabs, paneConf, paneTech);

  const selectTab = (techOn: boolean, focus = false) => {
    tabConf.setAttribute('aria-selected', String(!techOn));
    tabTech.setAttribute('aria-selected', String(techOn));
    tabConf.tabIndex = techOn ? -1 : 0;
    tabTech.tabIndex = techOn ? 0 : -1;
    paneConf.hidden = techOn;
    paneTech.hidden = !techOn;
    if (focus) (techOn ? tabTech : tabConf).focus();
  };
  tabConf.addEventListener('click', () => selectTab(false));
  tabTech.addEventListener('click', () => selectTab(true));
  tabs.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); selectTab(paneTech.hidden, true); }
  });

  const listeners: ((i: number) => void)[] = [];
  function go(i: number, user: boolean) {
    if (i < 0 || i >= steps.length) return;
    current = i;
    const s = steps[i];
    selectTab(false);
    sections.forEach((sec, k) => { sec.hidden = k !== i; });
    navButtons.forEach((b, k) => {
      b.classList.toggle('is-done', k < i);
      if (k === i) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current');
    });
    kicker.textContent = t(cfg, 'nav.step_of', { n: i + 1, total: steps.length });
    title.textContent = t(cfg, `steps.${s.id}.title`);
    sub.textContent = t(cfg, `steps.${s.id}.sub`);
    counter.textContent = `${i + 1} / ${steps.length}`;
    prev.disabled = i === 0;
    const last = i === steps.length - 1;
    next.innerHTML = last
      ? `<span>${t(cfg, 'quote.button')}</span>`
      : `<span>${t(cfg, 'nav.next_to', { step: t(cfg, `steps.${steps[i + 1].id}.label`) })}</span>${icon('chevronRight', 18)}`;
    next.id = 'step-next';
    scroll.scrollTop = 0;
    if (user) {
      handlers.onStep(i, s.camera);
      navButtons[i].scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }
    for (const l of listeners) l(i);
  }
  go(0, false);

  return {
    /** noteOf: nota fija de la fila de una opción que cambió sola ('' si no hay). */
    update(sel: Selection, noteOf: (id: string) => string = () => '') {
      for (const b of bindings) b.sync(sel, noteOf(b.opt.id));
      tech.update(sel);
    },
    summaryRoot: finishExtra,
    go: (i: number) => go(i, true),
    get current() { return current; },
    get count() { return steps.length; },
    onStepChange(fn: (i: number) => void) { listeners.push(fn); },
    stepLabel: (i: number) => t(cfg, `steps.${steps[i].id}.label`),
  };
}
