import catalogJson from '../config/catalog.json';
import headerJson from '../config/families/header.json';
import sprayerJson from '../config/families/sprayer.json';
import cartJson from '../config/families/cart.json';
import mixerJson from '../config/families/mixer.json';
import type { CatalogDef, Configuration, GroupDef, ModelDef } from './types';

/**
 * Catálogos por familia de máquina. Cada uno define modelos, pasos, grupos de opciones, reglas, precios
 * orientativos y parámetros de rendimiento (ver src/config/families/*.json). La sembradora conserva sus
 * archivos de siempre (catalog.json, rules.json, pricing.json, agronomy.json).
 */
export const catalog = catalogJson as unknown as CatalogDef;
export const CATALOGS: Record<string, CatalogDef> = {
  seeder: catalog,
  header: headerJson as unknown as CatalogDef,
  sprayer: sprayerJson as unknown as CatalogDef,
  cart: cartJson as unknown as CatalogDef,
  mixer: mixerJson as unknown as CatalogDef,
};
export type Family = 'seeder' | 'header' | 'sprayer' | 'cart' | 'mixer';
export const FAMILIES = Object.keys(CATALOGS) as Family[];
/** nombre en la URL (?maquina=) → familia */
export const SLUGS: Record<string, Family> = { sembradora: 'seeder', cabezal: 'header', pulverizadora: 'sprayer', tolva: 'cart', mixer: 'mixer' };
export const slugOf = (family: string) => Object.entries(SLUGS).find(([, f]) => f === family)?.[0] ?? 'sembradora';

export function catalogOf(x: string | Pick<Configuration, 'family'> | undefined): CatalogDef {
  const f = typeof x === 'string' ? x : x?.family;
  return (f && CATALOGS[f]) || catalog;
}

/** ¿La familia se configura por surcos × distancia? */
export const usesRows = (family: string) => (catalogOf(family).dims ?? 'rows') === 'rows';

const modelIndex = new Map<string, ModelDef>();
const modelFamily = new Map<string, string>();
const groupIndex = new Map<string, GroupDef>();
for (const [f, c] of Object.entries(CATALOGS)) {
  for (const m of c.models) {
    modelIndex.set(m.id, m);
    modelFamily.set(m.id, f);
  }
  for (const g of c.groups) groupIndex.set(g.id, g);
}

/** Modelo por id (los ids son únicos entre familias); si no existe, el primero de la familia. */
export function getModel(id: string, family?: string): ModelDef {
  const m = modelIndex.get(id);
  if (m && (!family || modelFamily.get(id) === family)) return m;
  return catalogOf(family).models[0];
}

export function familyOfModel(id: string): string | undefined {
  return modelFamily.get(id);
}

export function getGroup(id: string): GroupDef | undefined {
  return groupIndex.get(id);
}

export function attrOf(cfg: Configuration, group: string, attr: string): number {
  const g = getGroup(group);
  const o = g?.options.find((x) => x.id === cfg.selections[group]) ?? g?.options.find((x) => x.id === g.default);
  return o?.attrs?.[attr] ?? 0;
}

export function widthM(cfg: Pick<Configuration, 'rows' | 'spacingCm'> & Partial<Pick<Configuration, 'family' | 'selections'>>): number {
  const c = catalogOf(cfg.family);
  if (c.workWidth && cfg.selections) return attrOf(cfg as Configuration, c.workWidth.group, c.workWidth.attr);
  if ((c.dims ?? 'rows') !== 'rows') return 0;
  return Math.round(cfg.rows * cfg.spacingCm) / 100;
}

/** Rango de surcos efectivo: el del modelo, limitado por su ancho máximo para la distancia elegida. */
export function rowsRange(model: ModelDef, spacingCm: number): { min: number; max: number } {
  if (!spacingCm) return { min: model.rowsMin, max: model.rowsMax };
  const byWidth = Math.floor((model.maxWidthM * 100 + 1e-6) / spacingCm);
  const max = Math.max(model.rowsMin, Math.min(model.rowsMax, byWidth));
  return { min: model.rowsMin, max };
}

export function defaultSelections(family = 'seeder'): Record<string, string> {
  const s: Record<string, string> = {};
  for (const g of catalogOf(family).groups) s[g.id] = g.default;
  return s;
}

export function createDefaultConfig(family = 'seeder'): Configuration {
  const c = catalogOf(family);
  const d = c.defaultConfig;
  return {
    family: c.family,
    model: d.model,
    rows: d.rows,
    spacingCm: d.spacingCm,
    selections: { ...defaultSelections(c.family), ...d.selections },
    colors: { ...d.colors },
    text: d.text,
  };
}

/** Normaliza cualquier objeto (por ejemplo, venido de una URL) a una configuración válida estructuralmente. */
export function sanitizeConfig(input: Partial<Configuration> | null | undefined): Configuration {
  const family = input && typeof input === 'object' && typeof input.family === 'string' && CATALOGS[input.family] ? input.family : 'seeder';
  const cat = catalogOf(family);
  const base = createDefaultConfig(family);
  if (!input || typeof input !== 'object') return base;
  const model = cat.models.find((m) => m.id === input.model) ?? getModel(base.model, family);
  const rowsFamily = (cat.dims ?? 'rows') === 'rows';
  const spacing = !rowsFamily ? 0 : cat.spacingsCm.includes(Number(input.spacingCm)) ? Number(input.spacingCm) : model.defaultSpacingCm;
  const range = rowsRange(model, spacing);
  const rowsIn = Number.isFinite(Number(input.rows)) ? Math.round(Number(input.rows)) : model.defaultRows;
  const rows = Math.min(range.max, Math.max(range.min, rowsIn));
  const selections: Record<string, string> = { ...base.selections };
  if (input.selections && typeof input.selections === 'object') {
    for (const g of cat.groups) {
      const v = (input.selections as Record<string, unknown>)[g.id];
      if (typeof v === 'string' && g.options.some((o) => o.id === v)) selections[g.id] = v;
    }
  }
  const hex = /^#[0-9a-fA-F]{6}$/;
  const c = input.colors ?? base.colors;
  return {
    family: cat.family,
    model: model.id,
    rows,
    spacingCm: spacing,
    selections,
    colors: {
      main: hex.test(c.main ?? '') ? c.main : base.colors.main,
      accent: hex.test(c.accent ?? '') ? c.accent : base.colors.accent,
      mainRal: typeof c.mainRal === 'string' ? c.mainRal.slice(0, 16) : base.colors.mainRal,
      accentRal: typeof c.accentRal === 'string' ? c.accentRal.slice(0, 16) : base.colors.accentRal,
    },
    text: typeof input.text === 'string' ? input.text.slice(0, 28) : '',
  };
}

/** Selecciones "estándar" (sin opcionales pagos) de cada grupo. */
export function standardSelections(family = 'seeder'): Record<string, string> {
  const s: Record<string, string> = {};
  for (const g of catalogOf(family).groups) s[g.id] = g.options.find((o) => o.standard)?.id ?? g.default;
  return s;
}

/** ¿La configuración usa exactamente las selecciones recomendadas de fábrica? */
export function isRecommended(cfg: Configuration): boolean {
  const d = createDefaultConfig(cfg.family).selections;
  return catalogOf(cfg).groups.every((g) => cfg.selections[g.id] === d[g.id]);
}

/** ¿Todas las selecciones están en su opción estándar? */
export function isBasic(cfg: Configuration): boolean {
  const s = standardSelections(cfg.family);
  return catalogOf(cfg).groups.every((g) => cfg.selections[g.id] === s[g.id]);
}
