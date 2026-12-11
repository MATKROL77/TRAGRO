export type Lang = 'es-AR' | 'en' | 'pt-BR' | 'ru';
export type UnitSystem = 'metric' | 'imperial';
export type Tier = 'compact' | 'medium' | 'large' | 'xl';

/** Configuración serializable (objeto plano). Es lo que viaja en el link compartible. */
export interface Configuration {
  family: string;
  model: string;
  rows: number;
  spacingCm: number;
  selections: Record<string, string>;
  colors: { main: string; accent: string; mainRal: string; accentRal: string };
  text: string;
}

export interface ModelDef {
  id: string;
  tier: Tier;
  rowsMin: number;
  rowsMax: number;
  defaultRows: number;
  defaultSpacingCm: number;
  maxWidthM: number;
  baseWeightKg: number;
  weightPerRowKg: number;
  leadTimeDays: number;
}

export interface OptionDef {
  id: string;
  standard: boolean;
  weightKg: number;
  weightPerRowKg?: number;
  leadTimeDays?: number;
  attrs?: Record<string, number>;
}

export interface Condition {
  tier?: string[];
  model?: string[];
  widthGt?: number;
  widthLte?: number;
  rowsGt?: number;
  rowsLte?: number;
  sel?: Record<string, string[]>;
}

export interface GroupDef {
  id: string;
  type: 'single' | 'toggle';
  default: string;
  geometric: boolean;
  focus?: string;
  visibleIf?: Condition;
  /** si no es visible no ocupa lugar (por ejemplo, los modelos de otra marca de cosechadora) */
  collapse?: boolean;
  /** las opciones cambian cómo va la máquina por ruta (aviso de transporte en cada tarjeta) */
  road?: boolean;
  options: OptionDef[];
}

export interface StepDef {
  id: string;
  groups: string[];
  focus?: string;
}

export interface PriceEntry { base: number; perRow: number; ifSel?: Record<string, string>; ifModel?: string }
export interface ParamDef { min: number; max: number; step: number; default: number }

export interface CatalogDef {
  family: string;
  /** nombre de la máquina en la URL (?maquina=) */
  slug?: string;
  /** "rows": se configura por surcos × distancia (sembradora, cabezal); "none": por opciones */
  dims?: 'rows' | 'none';
  /** de dónde sale el ancho de trabajo si no es surcos × distancia (p. ej. el botalón) */
  workWidth?: { group: string; attr: string };
  spacingsCm: number[];
  models: ModelDef[];
  steps: StepDef[];
  groups: GroupDef[];
  defaultConfig: Omit<Configuration, 'family'>;
  /** reglas propias de la familia (la sembradora usa src/config/rules.json) */
  rules?: RuleDef[];
  /** precios orientativos en USD (la sembradora usa src/config/pricing.json) */
  pricing?: { models: Record<string, { base: number; perRow: number }>; options: Record<string, PriceEntry> };
  /** parámetros editables de rendimiento (la sembradora usa src/config/agronomy.json) */
  params?: Record<string, ParamDef>;
}

export interface RuleDef {
  id: string;
  if: Condition;
  /** nearest: al ajustar, el primer permitido de la lista (ordenada de menor a mayor), no el default del grupo */
  then: { group: string; allowed: string[]; nearest?: boolean };
  revert?: { group: string; to: string };
}

export interface Notice {
  ruleId: string;
  group: string;
  from: string;
  to: string;
}

export type OptionStatus =
  | { state: 'ok' }
  | { state: 'disabled'; ruleIds: string[] }
  | { state: 'adjusts'; notices: Notice[] };
