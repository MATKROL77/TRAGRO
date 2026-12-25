import { create } from 'zustand';
import { createDefaultConfig, getGroup, getModel, rowsRange, standardSelections } from '../domain/catalog';
import { applySelection, resolve } from '../domain/rules';
import { defaultFieldParams, getCrop, type FieldParams } from '../domain/agronomy';
import { defaultParams, type Params } from '../domain/machines';
import { FAMILIES } from '../domain/catalog';
import type { Destination } from '../domain/pricing';
import type { Configuration, Lang, Notice, UnitSystem } from '../domain/types';
import { transportDef } from '../domain/transport';
import brand from '../config/brand.json';
import { quickGuess, type QualityLevel } from '../render-kit/quality';

export type SceneId = 'studio' | 'field' | 'road';
export type CamPreset = 'front34' | 'front' | 'coupling' | 'belts' | 'side' | 'rear' | 'top' | 'rowUnit' | 'hoppers' | 'ground';
export type ModalId = null | 'summary' | 'quote' | 'compare';
export type Quality = QualityLevel;

export interface NoticeEvent { id: number; items: Notice[] }

export interface AppState {
  /** vista del acople: la cosechadora se separa del cabezal para ver la máscara y el embocador */
  couplingOpen: boolean;
  /** se recuperó la última configuración guardada en este navegador (aviso con «Empezar de nuevo») */
  restored: boolean;
  config: Configuration;
  notice: NoticeEvent | null;
  /** lo que el cliente había elegido antes de que un cambio de ancho lo ajustara (se recupera al volver) */
  forced: Record<string, string>;
  lang: Lang;
  langReady: boolean;
  units: UnitSystem;
  destination: Destination;
  /** el usuario eligió el destino a mano (si no, se sigue el idioma) */
  destinationTouched: boolean;
  /** surcos que eligió el usuario (se restauran si vuelve a un espaciado donde entran) */
  desiredRows: number;
  transportProfile: string;
  field: FieldParams;
  /** parámetros de rendimiento editables de cada máquina nueva (velocidad, caudal, distancia, kg por cabeza…) */
  machineParams: Record<string, Params>;
  /** última configuración de cada máquina (al volver a una máquina se recupera) */
  configsByFamily: Record<string, Configuration>;
  logoUrl: string | null;
  step: number;
  scene: SceneId;
  pose: 'work' | 'transport';
  /** el usuario plegó a mano ("Plegar para transporte"): al cambiar de escena no se despliega sola */
  poseManual: boolean;
  /** botón de cotas: mostrar las medidas de transporte también fuera de Ruta */
  showDims: boolean;
  sowing: boolean;
  detail: boolean;
  exploded: boolean;
  camRequest: { preset: CamPreset; n: number; instant?: boolean } | null;
  /** cámara a una posición/objetivo exactos (video de la configuración) */
  shotRequest: { pos: [number, number, number]; target: [number, number, number]; dur: number; n: number } | null;
  focusRequest: { zone: string; n: number } | null;
  autoFocus: boolean;
  showTractor: boolean;
  showHotspots: boolean;
  stubble: 'wheat' | 'soy' | 'maize';
  quality: Quality;
  /** nivel máximo permitido (por GPU detectada) */
  qualityMax: Quality;
  /** true: el nivel se ajusta solo (false si se fijó con ?q=) */
  qualityAuto: boolean;
  gpu: string;
  setQualityInfo: (p: { max?: Quality; auto?: boolean; gpu?: string }) => void;
  modal: ModalId;
  slots: { A?: Configuration; B?: Configuration };
  feria: boolean;
  embed: boolean;
  hidePrices: boolean;
  demo: boolean;
  viewerReady: boolean;
  webgl: boolean;
  hotspot: string | null;
  panelTab: 'config' | 'perf';
  /** renderizar con la escena Estudio sin cambiar la escena elegida (vistas del resumen/PDF) */
  studioOverride: boolean;
  setStudioOverride: (b: boolean) => void;
  setPanelTab: (t: 'config' | 'perf') => void;

  setLang: (l: Lang) => void;
  setLangReady: (b: boolean) => void;
  setUnits: (u: UnitSystem) => void;
  setDestination: (d: Destination) => void;
  setTransportProfile: (p: string) => void;
  setField: (p: Partial<FieldParams>) => void;
  setCrop: (id: string) => void;
  setParam: (k: string, v: number) => void;
  setFamily: (f: string) => void;
  setModel: (id: string) => void;
  applyBasic: () => void;
  applyRecommended: () => void;
  setRows: (n: number) => void;
  setSpacing: (cm: number) => void;
  select: (group: string, option: string) => void;
  setColors: (c: Partial<Configuration['colors']>) => void;
  setText: (t: string) => void;
  setLogo: (url: string | null) => void;
  loadConfig: (c: Configuration) => void;
  reset: () => void;
  setStep: (n: number) => void;
  setScene: (s: SceneId) => void;
  setPose: (p: 'work' | 'transport') => void;
  setPoseManual: (p: 'work' | 'transport') => void;
  setSowing: (b: boolean) => void;
  setDetail: (b: boolean) => void;
  setExploded: (b: boolean) => void;
  requestCam: (p: CamPreset, instant?: boolean) => void;
  focus: (zone: string) => void;
  requestShot: (pos: [number, number, number], target: [number, number, number], dur?: number) => void;
  toggle: (k: 'autoFocus' | 'showTractor' | 'showHotspots' | 'hidePrices' | 'showDims') => void;
  setStubble: (s: 'wheat' | 'soy' | 'maize') => void;
  setQuality: (q: Quality) => void;
  openModal: (m: ModalId) => void;
  saveSlot: (s: 'A' | 'B') => void;
  dismissNotice: () => void;
  setMode: (p: { feria?: boolean; embed?: boolean }) => void;
  setDemo: (b: boolean) => void;
  setViewerReady: (b: boolean) => void;
  setWebgl: (b: boolean) => void;
  setHotspot: (id: string | null) => void;
}

let noticeId = 0;
let camN = 0;

function withNotices(set: (p: Partial<AppState>) => void, r: { config: Configuration; notices: Notice[] }) {
  set({ config: r.config, notice: r.notices.length ? { id: ++noticeId, items: r.notices } : null });
}

export const useStore = create<AppState>((set, get) => ({
  config: createDefaultConfig(),
  restored: false,
  couplingOpen: false,
  notice: null,
  forced: {},
  lang: brand.defaultLanguage as Lang,
  langReady: true,
  units: 'metric',
  destination: brand.defaultLanguage === 'es-AR' ? 'local' : 'export',
  destinationTouched: false,
  desiredRows: createDefaultConfig().rows,
  transportProfile: transportDef.defaultProfile,
  field: defaultFieldParams(),
  machineParams: Object.fromEntries(FAMILIES.map((f) => [f, defaultParams(f)])),
  configsByFamily: {},
  logoUrl: null,
  step: 0,
  scene: 'studio',
  pose: 'work',
  poseManual: false,
  showDims: false,
  sowing: false,
  detail: false,
  exploded: false,
  camRequest: null,
  shotRequest: null,
  focusRequest: null,
  autoFocus: true,
  showTractor: true,
  showHotspots: true,
  stubble: 'wheat',
  quality: quickGuess(),
  qualityMax: 'high',
  qualityAuto: true,
  gpu: '',
  setQualityInfo: (p) => set({ qualityMax: p.max ?? get().qualityMax, qualityAuto: p.auto ?? get().qualityAuto, gpu: p.gpu ?? get().gpu }),
  modal: null,
  slots: {},
  feria: false,
  embed: false,
  hidePrices: false,
  demo: false,
  viewerReady: false,
  webgl: true,
  hotspot: null,
  panelTab: 'config',
  studioOverride: false,
  setStudioOverride: (studioOverride) => set({ studioOverride }),
  setPanelTab: (panelTab) => set({ panelTab }),

  setLang: (lang) => set(get().destinationTouched ? { lang } : { lang, destination: lang === 'es-AR' ? 'local' : 'export' }),
  setLangReady: (langReady) => set({ langReady }),
  setUnits: (units) => set({ units }),
  setDestination: (destination) => set({ destination, destinationTouched: true }),
  setTransportProfile: (transportProfile) => set({ transportProfile }),
  setField: (p) => set({ field: { ...get().field, ...p } }),
  setCrop: (id) => {
    const c = getCrop(id);
    set({ field: { ...get().field, crop: c.id, seedsPerM: c.seedsPerM } });
  },
  setParam: (k, v) => {
    const f = get().config.family;
    const mp = get().machineParams;
    set({ machineParams: { ...mp, [f]: { ...(mp[f] ?? defaultParams(f)), [k]: v } } });
  },
  setFamily: (f) => {
    const cur = get().config;
    if (cur.family === f) return;
    const saved = { ...get().configsByFamily, [cur.family]: cur };
    const next = saved[f] ?? createDefaultConfig(f);
    const config = resolve(next).config;
    set({ config, configsByFamily: saved, notice: null, desiredRows: config.rows, step: 0, scene: 'studio', pose: 'work', poseManual: false, sowing: false, detail: false, exploded: false, hotspot: null, panelTab: 'config' });
    get().requestCam('front34');
  },
  setModel: (id) => {
    const m = getModel(id);
    const cfg = get().config;
    const forced = { ...get().forced };
    // primero se intenta volver a lo que el cliente había elegido antes de un ajuste automático (F-002)
    const trySel = { ...cfg.selections, ...forced };
    const r = resolve({ ...cfg, model: m.id, rows: m.defaultRows, spacingCm: cfg.spacingCm, selections: trySel });
    const notices: Notice[] = [];
    for (const [g, to] of Object.entries(r.config.selections)) {
      const from = cfg.selections[g];
      if (from === to) continue;
      const restored = forced[g] === to;
      const byRule = r.notices.find((n) => n.group === g);
      notices.push({ ruleId: restored ? 'restored' : byRule?.ruleId ?? 'restored', group: g, from, to });
      if (restored) delete forced[g];
      else if (!(g in forced)) forced[g] = from;
    }
    withNotices(set, { config: r.config, notices });
    set({ desiredRows: r.config.rows, forced });
    get().focus('overview');
  },
  applyBasic: () => {
    const cfg = get().config;
    set({ config: resolve({ ...cfg, selections: standardSelections(cfg.family) }).config, notice: null });
  },
  applyRecommended: () => {
    const cfg = get().config;
    set({ config: resolve({ ...cfg, selections: createDefaultConfig(cfg.family).selections }).config, notice: null });
  },
  setRows: (n) => {
    const cfg = get().config;
    const range = rowsRange(getModel(cfg.model, cfg.family), cfg.spacingCm);
    const rows = Math.min(range.max, Math.max(range.min, Math.round(n)));
    if (rows === cfg.rows) return;
    set({ desiredRows: rows });
    withNotices(set, resolve({ ...cfg, rows }));
  },
  setSpacing: (spacingCm) => {
    const cfg = get().config;
    // si antes se recortaron surcos por el ancho, al volver a un espaciado donde entran se restauran
    const range = rowsRange(getModel(cfg.model, cfg.family), spacingCm);
    const want = Math.max(cfg.rows, Math.min(get().desiredRows, range.max));
    withNotices(set, resolve({ ...cfg, spacingCm, rows: want }));
  },
  select: (group, option) => {
    const cfg = get().config;
    if (cfg.selections[group] === option) return;
    withNotices(set, applySelection(cfg, group, option));
    // una elección explícita reemplaza a la que se guardaba para recuperar
    if (group in get().forced) {
      const forced = { ...get().forced };
      delete forced[group];
      set({ forced });
    }
    const g = getGroup(group);
    if (g?.focus) get().focus(g.focus);
  },
  setColors: (c) => set({ config: { ...get().config, colors: { ...get().config.colors, ...c } } }),
  setText: (text) => set({ config: { ...get().config, text: text.slice(0, 28) } }),
  setLogo: (logoUrl) => set({ logoUrl }),
  loadConfig: (c) => {
    const config = resolve(c).config;
    const cur = get().config;
    if (cur.family !== config.family) {
      set({ configsByFamily: { ...get().configsByFamily, [cur.family]: cur }, step: 0, scene: 'studio', pose: 'work', sowing: false, detail: false, exploded: false, hotspot: null });
      get().requestCam('front34');
    }
    set({ config, notice: null, desiredRows: config.rows, forced: {} });
  },
  reset: () => set({ forced: {}, config: createDefaultConfig(get().config.family), desiredRows: createDefaultConfig(get().config.family).rows, notice: null, step: 0, pose: 'work', sowing: false, detail: false, exploded: false, scene: 'studio' }),
  setStep: (step) => set({ step }),
  setScene: (scene) => {
    const s: Partial<AppState> = { scene, detail: false, exploded: false, couplingOpen: false };
    if (scene === 'road') {
      s.pose = 'transport';
      s.sowing = true; // en ruta, "sowing" = andando
    }
    if (scene === 'field') {
      s.pose = 'work';
      s.poseManual = false;
      s.sowing = true;
    } else if (scene !== 'road') {
      s.sowing = false;
      // de Ruta a Estudio: vuelve a posición de trabajo, salvo que el usuario haya plegado a mano
      if (!get().poseManual) s.pose = 'work';
    }
    set(s);
    get().requestCam(scene === 'field' ? 'ground' : 'front34');
  },
  setPoseManual: (pose) => {
    set({ poseManual: pose === 'transport' });
    get().setPose(pose);
  },
  setPose: (pose) => set({ pose, sowing: get().scene === 'road' ? pose === 'transport' && get().sowing : pose === 'transport' ? false : get().sowing }),
  setSowing: (sowing) => {
    if (sowing && get().scene === 'studio') {
      // un solo toque: pasa a Campo y arranca a cosechar
      get().setScene('field');
      set({ sowing: true });
      return;
    }
    set({ sowing });
  },
  setDetail: (detail) => {
    if (detail) set({ scene: 'studio', pose: 'work', sowing: false, hotspot: null });
    set({ detail, exploded: false });
    get().requestCam(detail ? 'rowUnit' : 'front34');
  },
  setExploded: (exploded) => set({ exploded }),
  requestCam: (preset, instant) => set({ camRequest: { preset, n: ++camN, instant }, couplingOpen: preset === 'coupling' }),
  requestShot: (pos, target, dur = 1.6) => set({ shotRequest: { pos, target, dur, n: ++camN }, couplingOpen: false }),
  focus: (zone) => {
    set({ couplingOpen: zone === 'coupling' && get().autoFocus && get().scene === 'studio' });
    if (!get().autoFocus) return;
    set({ focusRequest: { zone, n: ++camN } });
  },
  toggle: (k) => set({ [k]: !get()[k] } as Partial<AppState>),
  setStubble: (stubble) => set({ stubble }),
  setQuality: (quality) => set({ quality }),
  openModal: (modal) => set({ modal }),
  saveSlot: (s) => set({ slots: { ...get().slots, [s]: structuredClone(get().config) } }),
  dismissNotice: () => set({ notice: null }),
  setMode: (p) => set({ feria: p.feria ?? get().feria, embed: p.embed ?? get().embed }),
  setDemo: (demo) => set({ demo }),
  setViewerReady: (viewerReady) => set({ viewerReady }),
  setWebgl: (webgl) => set({ webgl }),
  setHotspot: (hotspot) => set({ hotspot }),
}));
