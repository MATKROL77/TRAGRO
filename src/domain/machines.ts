/**
 * Rendimiento, pesos, potencia sugerida, transporte y avisos de las máquinas nuevas (cabezal, pulverizadora,
 * tolva, mixer). Puro: lo usan el panel, la tarjeta de precio, el resumen, el PDF y las pruebas.
 * La sembradora sigue usando src/domain/agronomy.ts (sin cambios).
 */
import { attrOf, catalogOf, getModel, widthM } from './catalog';
import { computePerformance, type FieldParams } from './agronomy';
import type { Configuration, ParamDef } from './types';
import type { Quantity } from './units';
import { headerLayout } from '../machines/header/layout';
import { sprayerLayout } from '../machines/sprayer/layout';
import { cartLayout } from '../machines/cart/layout';
import { mixerLayout } from '../machines/mixer/layout';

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

const r5 = (x: number) => Math.round(x / 5) * 5;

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

export function machinePerf(cfg: Configuration, p: Params): MachinePerf {
  const P = { ...defaultParams(cfg.family), ...p };
  const empty = emptyWeightKg(cfg);
  switch (cfg.family) {
    case 'header': {
      const w = widthM(cfg);
      const haH = haPerHour(w, P.speedKmh, P.efficiency);
      const haD = haH * P.hoursPerDay;
      const k = Math.sqrt(cfg.spacingCm / 52.5);
      const hp = { min: r5(150 + 20 * cfg.rows * k), max: r5((150 + 20 * cfg.rows * k) * 1.2) };
      const width: Kpi = { id: 'width', value: w, q: 'length', digits: 2 };
      const hk: Kpi = { id: 'combineHp', value: hp.min, hp: [hp.min, hp.max] };
      return {
        headline: [width, { id: 'haH', value: haH, q: 'areaRate', digits: 2 }, hk],
        kpis: [width, { id: 'haH', value: haH, q: 'areaRate', digits: 2 }, { id: 'haDay', value: haD, q: 'area', digits: 0 }, hk],
        results: [
          { id: 'harvestTH', value: haH * P.yieldTHa, q: 'massRate', digits: 1 },
          { id: 'harvestTDay', value: haD * P.yieldTHa, q: 'massT', digits: 0 },
          { id: 'weightEmpty', value: empty, q: 'mass', digits: 0 },
        ],
        haPerHour: haH,
        haPerDay: haD,
        weight: { emptyKg: empty, loadedKg: empty },
        hp,
        hpKey: 'perf.k.combineHp',
      };
    }
    case 'sprayer': {
      const L = sprayerLayout(cfg);
      const haH = haPerHour(L.boom, P.speedKmh, P.efficiency);
      const haD = haH * P.hoursPerDay;
      const haTank = L.tankL / P.rateLHa;
      const hpMin = 60 + (14 * L.tankL) / 1000 + 1.4 * L.boom;
      const hp = { min: r5(hpMin), max: r5(hpMin * 1.25) };
      return {
        headline: [{ id: 'boom', value: L.boom, q: 'length', digits: 0 }, { id: 'haH', value: haH, q: 'areaRate', digits: 1 }, { id: 'haTank', value: haTank, q: 'area', digits: 1 }],
        kpis: [{ id: 'haH', value: haH, q: 'areaRate', digits: 1 }, { id: 'haDay', value: haD, q: 'area', digits: 0 }, { id: 'haTank', value: haTank, q: 'area', digits: 1 }, { id: 'tractorHp', value: hp.min, hp: [hp.min, hp.max] }],
        results: [
          { id: 'nozzles', value: L.nozzles, unit: 'perf.u.nozzles' },
          { id: 'tanksDay', value: haD / haTank, digits: 1, unit: 'perf.u.loads' },
          { id: 'litersDay', value: haD * P.rateLHa, q: 'volume', digits: 0 },
          { id: 'weightEmpty', value: empty, q: 'mass', digits: 0 },
          { id: 'weightLoaded', value: empty + L.tankL, q: 'mass', digits: 0 },
        ],
        haPerHour: haH,
        haPerDay: haD,
        weight: { emptyKg: empty, loadedKg: empty + L.tankL },
        hp,
        hpKey: 'perf.k.tractorHp',
      };
    }
    case 'cart': {
      const L = cartLayout(cfg);
      const fill = L.capacity / P.fillTpm;
      const travel = ((2 * P.distanceKm) / P.speedKmh) * 60;
      const unload = L.capacity / L.auger.tpm;
      const cycle = fill + travel + unload + 2;
      const trips = 60 / cycle;
      const tH = trips * L.capacity;
      const hpMin = 60 + 7.2 * L.capacity + (L.axles === 2 ? 20 : 0);
      const hp = { min: r5(hpMin), max: r5(hpMin * 1.2) };
      return {
        headline: [{ id: 'capacity', value: L.capacity, q: 'massT', digits: 0 }, { id: 'tripsH', value: trips, digits: 1, unit: 'perf.u.tripsH' }, { id: 'tH', value: tH, q: 'massRate', digits: 0 }],
        kpis: [{ id: 'tripsH', value: trips, digits: 1, unit: 'perf.u.tripsH' }, { id: 'tH', value: tH, q: 'massRate', digits: 0 }, { id: 'tDay', value: tH * P.hoursPerDay, q: 'massT', digits: 0 }, { id: 'tractorHp', value: hp.min, hp: [hp.min, hp.max] }],
        results: [
          { id: 'cycle', value: cycle, digits: 1, unit: 'perf.u.min' },
          { id: 'travel', value: travel, digits: 1, unit: 'perf.u.min' },
          { id: 'unload', value: unload, digits: 1, unit: 'perf.u.min' },
          { id: 'augerReach', value: L.augerPts.reach, q: 'length', digits: 1 },
          { id: 'augerHeight', value: L.auger.h, q: 'length', digits: 1 },
          { id: 'weightEmpty', value: empty, q: 'mass', digits: 0 },
          { id: 'weightLoaded', value: empty + L.capacity * 1000, q: 'mass', digits: 0 },
        ],
        haPerHour: null,
        haPerDay: null,
        weight: { emptyKg: empty, loadedKg: empty + L.capacity * 1000 },
        hp,
        hpKey: 'perf.k.tractorHp',
      };
    }
    case 'mixer':
    default: {
      const L = mixerLayout(cfg);
      const kgLoad = L.volume * P.densityKgM3 * 0.8;
      const heads = Math.floor(kgLoad / P.kgPerHead);
      const loads = Math.ceil(P.heads / Math.max(1, heads));
      const hpMin = (L.vertical ? 30 + 4.1 * L.volume + (L.augers - 1) * 12 : 40 + 4.6 * L.volume) + (L.discharge !== 'doorSide' ? 10 : 0);
      const hp = { min: r5(hpMin), max: r5(hpMin * 1.25) };
      return {
        headline: [{ id: 'volume', value: L.volume, q: 'volumeM3', digits: 0 }, { id: 'kgLoad', value: kgLoad, q: 'mass', digits: 0 }, { id: 'headsLoad', value: heads, unit: 'perf.u.heads' }],
        kpis: [{ id: 'kgLoad', value: kgLoad, q: 'mass', digits: 0 }, { id: 'headsLoad', value: heads, unit: 'perf.u.heads' }, { id: 'loadsDay', value: loads, unit: 'perf.u.loads' }, { id: 'tractorHp', value: hp.min, hp: [hp.min, hp.max] }],
        results: [
          { id: 'hoursDay', value: (loads * P.loadTimeMin) / 60, digits: 1, unit: 'perf.u.h' },
          { id: 'weightEmpty', value: empty, q: 'mass', digits: 0 },
          { id: 'weightLoaded', value: empty + kgLoad, q: 'mass', digits: 0 },
        ],
        haPerHour: null,
        haPerDay: null,
        weight: { emptyKg: empty, loadedKg: Math.round(empty + kgLoad) },
        hp,
        hpKey: 'perf.k.tractorHp',
      };
    }
  }
}

/** Medidas de transporte por ruta y si el "tren" ya incluye al vehículo que lleva la máquina. */
export function machineTransport(cfg: Configuration): { dims: { width: number; height: number; length: number }; mode: string; withVehicle: boolean } {
  switch (cfg.family) {
    case 'header': {
      const L = headerLayout(cfg);
      return { dims: L.transportDims, mode: L.mode, withVehicle: L.trainIncludesVehicle };
    }
    case 'sprayer':
      return { dims: sprayerLayout(cfg).transportDims, mode: 'sprayerFolded', withVehicle: false };
    case 'cart':
      return { dims: cartLayout(cfg).transportDims, mode: 'towed', withVehicle: false };
    default:
      return { dims: mixerLayout(cfg).transportDims, mode: 'towed', withVehicle: false };
  }
}

/** Avisos que no bloquean (los bloqueos los manejan las reglas). */
export function machineWarnings(cfg: Configuration): MachineWarning[] {
  const out: MachineWarning[] = [];
  if (cfg.family === 'sprayer') {
    const L = sprayerLayout(cfg);
    if (L.boom >= 36 && L.tankL >= 5000) out.push({ id: 'sprayMax', level: 'info', group: 'sprayBoom', vars: { hp: machinePerf(cfg, {}).hp.min } });
  }
  if (cfg.family === 'mixer') {
    const L = mixerLayout(cfg);
    if (L.vertical && L.augers === 1 && L.volume > 18) out.push({ id: 'mixOneAugerLarge', level: 'warn', group: 'mixType', vars: { max: 18 }, suggest: { group: 'mixType', option: 'v2' } });
    if (L.vertical && L.augers === 2 && L.volume > 27) out.push({ id: 'mixTwoAugerLarge', level: 'info', group: 'mixType', vars: { max: 27 }, suggest: { group: 'mixType', option: 'v3' } });
  }
  if (cfg.family === 'cart' && attrOf(cfg, 'cartCapacity', 't') >= 32 && cfg.selections.cartTires !== 'dual') {
    out.push({ id: 'cartDualAdvice', level: 'info', group: 'cartTires', suggest: { group: 'cartTires', option: 'dual' } });
  }
  return out;
}

/** Claves de traducción que usan las máquinas nuevas (para la prueba de idiomas). */
export function machineKeys(): string[] {
  const k = new Set<string>();
  const fams = ['header', 'sprayer', 'cart', 'mixer'];
  for (const f of fams) {
    for (const m of catalogOf(f).models) {
      const cfg = { family: f, model: m.id, rows: m.defaultRows, spacingCm: f === 'header' ? 52.5 : 0, selections: {} } as unknown as Configuration;
      const c = { ...cfg, selections: Object.fromEntries(catalogOf(f).groups.map((g) => [g.id, g.default])) };
      const p = machinePerf(c, {});
      for (const x of [...p.headline, ...p.kpis, ...p.results]) {
        k.add(`perf.k.${x.id}`);
        if (x.unit) k.add(x.unit);
      }
      k.add(p.hpKey);
    }
  }
  for (const id of ['sprayMax', 'mixOneAugerLarge', 'mixTwoAugerLarge', 'cartDualAdvice']) k.add(`warnings.${id}`);
  for (const m of ['trailer', 'combine', 'sprayerFolded', 'towed']) k.add(`transport.mode.${m}`);
  for (const f of ['seeder', ...fams]) k.add(`families.${f}.title`);
  for (const x of ['families.label', 'warnings.title', 'warnings.info', 'sim.inCart', 'sim.inTruck', 'sim.augerRate', 'sim.mixing', 'sim.on', 'sim.off']) k.add(x);
  for (const h of ['hdSnouts', 'hdChopper', 'hdFold', 'spTank', 'spBoom', 'spCab', 'ctAuger', 'ctScale', 'ctAxle', 'mxAugers', 'mxDischarge', 'mxScale']) k.add(`hotspots.${h}.title`).add(`hotspots.${h}.body`);
  return [...k];
}

/** Datos comunes para comparar configuraciones de cualquier máquina. */
export function perfSummary(cfg: Configuration, field: FieldParams, params: Params = {}): { width: number; haH: number | null; weight: number; hp: { min: number; max: number } } {
  if (cfg.family === 'seeder') {
    const p = computePerformance(cfg, field);
    return { width: p.widthM, haH: p.haPerHour, weight: p.weight.emptyKg, hp: p.hp };
  }
  const p = machinePerf(cfg, params);
  const width = cfg.family === 'header' || cfg.family === 'sprayer' ? widthM(cfg) : NaN;
  return { width, haH: p.haPerHour, weight: p.weight.emptyKg, hp: p.hp };
}
