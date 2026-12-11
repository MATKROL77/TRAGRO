/**
 * Rendimiento, peso, cosechadora y transporte del draper DF2100. Puro: lo usan el panel, la tarjeta de precio,
 * el resumen, el PDF y las pruebas.
 */
import { attrOf, catalogOf, getModel } from './catalog';
import type { FieldParams } from './agronomy';
import type { Configuration, ParamDef } from './types';
import type { Quantity } from './units';
import { draperLayout } from '../machines/draper/layout';

/** Un dato para mostrar: `id` → etiqueta perf.k.<id>; con `q` se formatea con unidades, si no con `unit` (i18n). */
export interface Kpi { id: string; value: number; q?: Quantity; digits?: number; unit?: string; hp?: [number, number] }

export interface MachinePerf {
  /** tres datos de la tarjeta de precio */
  headline: Kpi[];
  /** cuatro datos principales del panel de rendimiento */
  kpis: Kpi[];
  /** resultados detallados */
  results: Kpi[];
  haPerHour: number | null;
  haPerDay: number | null;
  weight: { emptyKg: number; loadedKg: number };
  hp: { min: number; max: number };
  /** clave i18n de a qué equipo se refiere la potencia (tractor o cosechadora) */
  hpKey: string;
}

export type Params = Record<string, number>;

export interface MachineWarning { id: string; level: 'info' | 'warn'; group: string; vars?: Record<string, string | number>; suggest?: { group: string; option: string } }

export function paramDefs(family: string): Record<string, ParamDef> {
  return catalogOf(family).params ?? {};
}

export function defaultParams(family: string): Params {
  const out: Params = {};
  for (const [k, d] of Object.entries(paramDefs(family))) out[k] = d.default;
  return out;
}


/** Peso vacío: base del modelo + por surco + opciones (igual que la sembradora). */
export function emptyWeightKg(cfg: Configuration): number {
  const m = getModel(cfg.model, cfg.family);
  let kg = m.baseWeightKg + m.weightPerRowKg * (catalogOf(cfg).dims === 'rows' ? cfg.rows : 0);
  for (const g of catalogOf(cfg).groups) {
    const o = g.options.find((x) => x.id === cfg.selections[g.id]);
    if (!o) continue;
    kg += o.weightKg + (o.weightPerRowKg ?? 0) * (catalogOf(cfg).dims === 'rows' ? cfg.rows : 0);
  }
  return Math.round(kg);
}

/** ha/h = ancho (m) × velocidad (km/h) × eficiencia / 10 */
export const haPerHour = (w: number, kmh: number, eff: number) => (w * kmh * eff) / 10;

/** Cosechadora elegida (marca y modelo) con su clase y potencia. */
export function selectedCombine(cfg: Configuration): { brand: string; model: string; cls: number; hp: number; feederMm: number } {
  const brand = cfg.selections.combineBrand ?? '';
  const group = `combine_${brand}`;
  const model = cfg.selections[group] ?? '';
  return { brand, model, cls: attrOf(cfg, group, 'cls'), hp: attrOf(cfg, group, 'hp'), feederMm: attrOf(cfg, group, 'feederMm') };
}

export function machinePerf(cfg: Configuration, p: Params): MachinePerf {
  const P = { ...defaultParams(cfg.family), ...p };
  const empty = emptyWeightKg(cfg);
  const L = draperLayout(cfg);
  const w = L.cutWidth;
  const haH = haPerHour(w, P.speedKmh, P.efficiency);
  const haD = haH * P.hoursPerDay;
  const c = selectedCombine(cfg);
  const hp = { min: c.hp, max: c.hp };
  const width: Kpi = { id: 'cutWidth', value: w, q: 'length', digits: 2 };
  const hk: Kpi = { id: 'combineHp', value: c.hp, hp: [c.hp, c.hp] };
  return {
    headline: [width, { id: 'haH', value: haH, q: 'areaRate', digits: 1 }, { id: 'weightEmpty', value: empty, q: 'mass', digits: 0 }],
    kpis: [width, { id: 'haH', value: haH, q: 'areaRate', digits: 1 }, { id: 'haDay', value: haD, q: 'area', digits: 0 }, hk],
    results: [
      { id: 'harvestTH', value: haH * P.yieldTHa, q: 'massRate', digits: 1 },
      { id: 'harvestTDay', value: haD * P.yieldTHa, q: 'massT', digits: 0 },
      { id: 'totalWidth', value: L.totalWidth, q: 'length', digits: 2 },
      { id: 'weightEmpty', value: empty, q: 'mass', digits: 0 },
    ],
    haPerHour: haH,
    haPerDay: haD,
    weight: { emptyKg: empty, loadedKg: empty },
    hp,
    hpKey: 'perf.k.combineHp',
  };
}

/** Medidas de transporte: el cabezal viaja a lo largo sobre su carro (de serie). */
export function machineTransport(cfg: Configuration): { dims: { width: number; height: number; length: number }; mode: string; withVehicle: boolean } {
  return { dims: draperLayout(cfg).transportDims, mode: 'trailer', withVehicle: false };
}

/** Avisos que no bloquean (los bloqueos los manejan las reglas). */
export function machineWarnings(_cfg: Configuration): MachineWarning[] {
  return [];
}

/** Claves de traducción que usan las máquinas (para la prueba de textos). */
export function machineKeys(): string[] {
  const k = new Set<string>();
  for (const m of catalogOf('draper').models) {
    const cfg = { family: 'draper', model: m.id, rows: 1, spacingCm: 0, selections: Object.fromEntries(catalogOf('draper').groups.map((g) => [g.id, g.default])) } as unknown as Configuration;
    const p = machinePerf(cfg, {});
    for (const x of [...p.headline, ...p.kpis, ...p.results]) {
      k.add(`perf.k.${x.id}`);
      if (x.unit) k.add(x.unit);
    }
    k.add(p.hpKey);
  }
  k.add('families.draper.title');
  return [...k];
}

/** Datos comunes para comparar configuraciones de cualquier máquina. */
export function perfSummary(cfg: Configuration, field: FieldParams, params: Params = {}): { width: number; haH: number | null; weight: number; hp: { min: number; max: number } } {
  void field;
  const p = machinePerf(cfg, params);
  const width = draperLayout(cfg).cutWidth;
  return { width, haH: p.haPerHour, weight: p.weight.emptyKg, hp: p.hp };
}
