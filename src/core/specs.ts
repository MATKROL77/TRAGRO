/**
 * Ficha técnica estimada: dimensiones, tara (suma de componentes del catálogo),
 * capacidad legal, carga útil y validación contra los límites de legal.json.
 *
 * IMPORTANTE: son cálculos orientativos de demo. No reemplazan la homologación del fabricante.
 */
import { groupsForType, legal, typeDef } from './catalog';
import { moduleIssues, modularTankLiters } from './equipo';
import { combinationLength, computeLayout, type Layout } from './layout';
import { compartments, tankGeometry } from './tank';
import { counts, isGroupVisible } from './rules';
import { equipSpecs } from './equipSpecs';
import type { Config, Level, Per, Tx } from './types';

export interface TareLine {
  key: string;
  label: Tx;
  kg: number;
}

export interface LegalCheck {
  id: 'ancho' | 'alto' | 'largo' | 'peso' | 'carga';
  level: Level;
  value: number;
  limit: number;
  unit: 'm' | 't';
  /** Clave i18n del mensaje y parámetros para interpolar. */
  msg: string;
  params: Record<string, string | number>;
  /** Clave i18n del título cuando no es el de siempre (tipos nuevos: "Tanque lleno de…"). */
  titulo?: string;
}

/** Aviso técnico (no legal): no cambia el semáforo, se muestra en el grupo que lo causa. */
export interface TechAviso {
  id: string;
  level: 'warn' | 'bad';
  /** Grupos del configurador donde se muestra. */
  grupos: string[];
  msg: string;
  params: Record<string, string | number>;
}

/** Dato propio de un tipo para la ficha (capacidad, pallets, rompeolas…). */
export interface SpecExtra {
  key: string;
  value: number;
  /** `txt`: fila de texto (equipamiento agregado): el valor sale de `tec.extra.<key>.valor` con `params`. */
  unit: 'L' | 'm3' | 'u' | 't' | 'mm' | 'm' | 'txt';
  params?: Record<string, string | number>;
  /** Nombre de la opción elegida (se pone en `{nombre}`). */
  tx?: Tx;
}

export interface Specs {
  layout: Layout;
  largoCajaM: number;
  largoTotalM: number;
  anchoM: number;
  altoTotalM: number;
  largoConjuntoM: number;
  volumenM3: number | null;
  superficieM2: number;
  ejes: number;
  ruedas: number;
  taraKg: number;
  taraLines: TareLine[];
  /** Tope legal del grupo de ejes del semi (t). */
  capacidadEjesSemiT: number;
  /** Peso bruto máximo del conjunto tractor + semi (t). */
  pesoBrutoConjuntoT: number;
  taraTractorKg: number;
  cargaUtilKg: number;
  /** Peso de la caja llena con el producto elegido (tolva y batea) o de lo que lleva un tipo nuevo. */
  cargaLlenaKg: number | null;
  densidadKgM3: number | null;
  plazoDias: number;
  checks: LegalCheck[];
  level: Level;
  /** Solo en los tipos nuevos. */
  avisos?: TechAviso[];
  extra?: SpecExtra[];
}

function perMultiplier(por: Per | undefined, c: { ejes: number; ruedas: number }): number {
  if (por === 'eje') return c.ejes;
  if (por === 'rueda') return c.ruedas;
  return 1;
}

const tx = (es: string, pt: string): Tx => ({ es, pt });
/** Peso de cada rompeolas de la cisterna (kg). */
const BAFFLE_KG = 45;

export function tareBreakdown(cfg: Config): { lines: TareLine[]; totalKg: number; plazoDias: number } {
  const t = typeDef(cfg.tipo);
  const c = counts(cfg);
  const lines: TareLine[] = [];
  let plazoExtra = 0;

  const estructura = t.tara.baseKg + (Number(cfg.sel.largo) - t.tara.largoRef) * t.tara.kgPorMetroLargo + (Number(cfg.sel.alto) - t.tara.altoRef) * t.tara.kgPorMetroAlto;
  lines.push({ key: 'estructura', label: tx('Chasis y caja', 'Chassi e caixa'), kg: Math.round(estructura) });

  for (const g of groupsForType(cfg.tipo)) {
    if (g.tipo === 'rango') {
      // Rangos con peso propio (mástil, tambor, módulos): kg por unidad del valor.
      if (g.id === 'largo' || g.id === 'alto' || !g.pesoKg || !isGroupVisible(g, cfg)) continue;
      const kg = g.pesoKg * Number(cfg.sel[g.id] ?? 0);
      if (kg !== 0) lines.push({ key: g.id, label: g.name, kg: Math.round(kg) });
      continue;
    }
    if (g.tipo === 'reparto' || g.paso === 'tecnico' || !isGroupVisible(g, cfg)) continue;
    const value = cfg.sel[g.id];
    if (value === undefined) continue;
    let kg = 0;
    let plazo = 0;
    if (g.tipo === 'seleccion') {
      const opt = g.opciones?.find((o) => o.id === value);
      if (!opt) continue;
      kg = (opt.pesoKg ?? 0) * perMultiplier(opt.por, c);
      plazo = opt.plazoDias ?? 0;
    } else if (g.tipo === 'interruptor') {
      if (value !== true) continue;
      kg = (g.pesoKg ?? 0) * perMultiplier(g.por, c);
      plazo = g.plazoDias ?? 0;
    } else if (g.tipo === 'cantidad') {
      kg = (g.pesoKg ?? 0) * Number(value);
      plazo = Number(value) > 0 ? (g.plazoDias ?? 0) : 0;
    }
    plazoExtra = Math.max(plazoExtra, plazo);
    if (kg !== 0) lines.push({ key: g.id, label: g.name, kg: Math.round(kg) });
  }

  if (cfg.tipo === 'cisterna') {
    const n = compartments(tankGeometry(cfg.sel), cfg.sel).reduce((s, c) => s + c.baffles.length, 0);
    if (n > 0) lines.push({ key: 'rompeolas', label: tx('Rompeolas', 'Quebra-ondas'), kg: n * BAFFLE_KG });
  }

  const totalKg = Math.round(lines.reduce((s, l) => s + l.kg, 0) / 10) * 10;
  return { lines, totalKg, plazoDias: t.plazoBaseDias + plazoExtra };
}

/** Tope legal (t) del grupo de ejes del semi según disposición y rodado. */
export function semiAxleCapacityT(axleConfig: string, dual: boolean): number {
  const k = dual ? 'duales' : 'single';
  const g = legal.pesoPorGrupoDeEjesT;
  switch (axleConfig) {
    case 'dos':
      return g.simple[k] * 2;
    case 'tandem':
      return g.tandem[k];
    case 'tridem':
      return g.tridem[k];
    default:
      return g.simple[k] * 3;
  }
}

/** Peso bruto máximo del conjunto (t): suma de grupos con tope general o tope por configuración. */
export function combinationMaxT(tractorId: string, axleConfig: string, dual: boolean): number {
  const tractor = legal.tractores[tractorId] ?? legal.tractores['6x2'];
  const sum = tractor.ejesT.reduce((s, v) => s + v, 0) + semiAxleCapacityT(axleConfig, dual);
  const special = dual ? legal.pesoBrutoCombinacionT.porConfiguracion[`${tractorId}+${axleConfig}`] : undefined;
  if (special !== undefined) return Math.min(sum, special);
  return Math.min(sum, legal.pesoBrutoCombinacionT.general);
}

function levelFor(value: number, limit: number): Level {
  if (value > limit + 1e-6) return 'bad';
  if (value >= limit * legal.umbralAmarillo) return 'warn';
  return 'ok';
}

const worst = (a: Level, b: Level): Level => (a === 'bad' || b === 'bad' ? 'bad' : a === 'warn' || b === 'warn' ? 'warn' : 'ok');

export function computeSpecs(cfg: Config): Specs {
  const layout = computeLayout(cfg);
  const c = counts(cfg);
  const tare = tareBreakdown(cfg);
  const tractorId = String(cfg.sel.tractor ?? '6x2');
  const tractor = legal.tractores[tractorId] ?? legal.tractores['6x2'];
  const capSemi = semiAxleCapacityT(layout.axleConfig, layout.dual);
  const pbt = combinationMaxT(tractorId, layout.axleConfig, layout.dual);
  const cargaUtilKg = Math.max(0, Math.round((pbt * 1000 - tractor.taraKg - tare.totalKg) / 10) * 10);
  const largoConjunto = combinationLength(layout, tractor.largoDelanteDelPernoM);

  const cargaId = cfg.sel.carga !== undefined ? String(cfg.sel.carga) : null;
  const densidad = cargaId && layout.volumeM3 !== null && (cfg.tipo === 'tolva' || cfg.tipo === 'batea') ? (legal.densidadesKgM3[cargaId] ?? null) : null;
  const cargaLlenaKg = densidad !== null && layout.volumeM3 !== null ? Math.round((layout.volumeM3 * densidad) / 10) * 10 : null;

  const d = legal.dimensiones;
  const checks: LegalCheck[] = [];

  const lvAncho = layout.totalWidth > d.anchoMaxM + 1e-6 ? 'bad' : 'ok';
  checks.push({ id: 'ancho', level: lvAncho, value: layout.totalWidth, limit: d.anchoMaxM, unit: 'm', msg: `legal.ancho.${lvAncho}`, params: {} });

  const lvAlto = levelFor(layout.totalHeight, d.altoMaxM);
  checks.push({
    id: 'alto',
    level: lvAlto,
    value: layout.totalHeight,
    limit: d.altoMaxM,
    unit: 'm',
    msg: `legal.alto.${lvAlto}`,
    params: { exceso: Math.round((layout.totalHeight - d.altoMaxM) * 100), margen: Math.round((d.altoMaxM - layout.totalHeight) * 100) },
  });

  const lvLargo = levelFor(largoConjunto, d.largoMaxTractorSemiM);
  checks.push({
    id: 'largo',
    level: lvLargo,
    value: largoConjunto,
    limit: d.largoMaxTractorSemiM,
    unit: 'm',
    msg: `legal.largo.${lvLargo}`,
    params: { tractor: tractorId, exceso: Math.round((largoConjunto - d.largoMaxTractorSemiM) * 100), margen: Math.round((d.largoMaxTractorSemiM - largoConjunto) * 100) },
  });

  // Peso: informativo (el tope depende de la disposición de ejes y del tractor).
  checks.push({
    id: 'peso',
    level: 'ok',
    value: pbt,
    limit: pbt,
    unit: 't',
    msg: 'legal.peso.ok',
    params: { tractor: tractorId, ejes: layout.axleConfig, semi: capSemi },
  });

  if (cargaLlenaKg !== null) {
    const ratio = cargaLlenaKg / Math.max(1, cargaUtilKg);
    const lv: Level = ratio > 1.02 ? 'bad' : ratio > 0.97 ? 'warn' : 'ok';
    checks.push({
      id: 'carga',
      level: lv,
      value: cargaLlenaKg / 1000,
      limit: cargaUtilKg / 1000,
      unit: 't',
      msg: `legal.carga.${lv}`,
      params: {
        producto: cargaId ?? '',
        exceso: Math.round((cargaLlenaKg - cargaUtilKg) / 100) / 10,
        margen: Math.round((cargaUtilKg - cargaLlenaKg) / 100) / 10,
        // Porcentaje de la caja que se puede llenar sin pasarse del peso legal.
        llenado: Math.min(100, Math.round((cargaUtilKg / Math.max(1, cargaLlenaKg)) * 100)),
      },
    });
  }

  const nuevo = newTypeSpecs(cfg, layout, cargaUtilKg, pbt * 1000 - tractor.taraKg - tare.totalKg);
  if (nuevo) {
    const peso = checks.find((ch) => ch.id === 'peso');
    if (peso && nuevo.sobrepeso > 0) {
      peso.level = 'bad';
      peso.msg = 'legal.peso.bad';
      peso.params = { ...peso.params, exceso: Math.round(nuevo.sobrepeso / 100) / 10 };
    }
    if (nuevo.carga) checks.push(nuevo.carga);
  }

  const level = checks.reduce<Level>((acc, ch) => worst(acc, ch.level), 'ok');
  // Equipamiento agregado: solo suma campos si hay algo elegido (los tipos de siempre no cambian).
  const eq = equipSpecs(cfg, layout, checks);
  const eqFields: Partial<Specs> = {};
  if (eq.extra.length || eq.avisos.length) {
    eqFields.extra = [...(nuevo?.extra ?? []), ...eq.extra];
    eqFields.avisos = [...(nuevo?.avisos ?? []), ...eq.avisos];
  }

  return {
    layout,
    largoCajaM: layout.L,
    largoTotalM: layout.totalLength,
    anchoM: layout.totalWidth,
    altoTotalM: layout.totalHeight,
    largoConjuntoM: largoConjunto,
    volumenM3: layout.volumeM3,
    superficieM2: layout.areaM2,
    ejes: c.ejes,
    ruedas: c.ruedas,
    taraKg: tare.totalKg,
    taraLines: tare.lines,
    capacidadEjesSemiT: capSemi,
    pesoBrutoConjuntoT: pbt,
    taraTractorKg: tractor.taraKg,
    cargaUtilKg,
    cargaLlenaKg,
    densidadKgM3: densidad,
    plazoDias: tare.plazoDias,
    checks,
    level,
    ...(nuevo ? { cargaLlenaKg: nuevo.cargaLlenaKg, densidadKgM3: nuevo.densidad, avisos: nuevo.avisos, extra: nuevo.extra } : {}),
    ...eqFields,
  };
}

const lvCarga = (ratio: number): Level => (ratio > 1.02 ? 'bad' : ratio > 0.97 ? 'warn' : 'ok');

/**
 * Cálculos propios de los tipos nuevos: lo que cargan (producto, contenedores, hormigón, gasoil),
 * avisos técnicos y datos extra para la ficha. Devuelve null en los tipos originales.
 */
function newTypeSpecs(
  cfg: Config,
  layout: Layout,
  cargaUtilKg: number,
  margenBrutoKg: number,
): { carga: LegalCheck | null; cargaLlenaKg: number | null; densidad: number | null; avisos: TechAviso[]; extra: SpecExtra[]; sobrepeso: number } | null {
  const s = cfg.sel;
  const avisos: TechAviso[] = [];
  const extra: SpecExtra[] = [];
  let carga: LegalCheck | null = null;
  let cargaLlenaKg: number | null = null;
  let densidad: number | null = null;
  const sobrepeso = Math.max(0, Math.round(-margenBrutoKg));
  const util = Math.max(1, cargaUtilKg);
  const mk = (kg: number, base: string, titulo: string, params: Record<string, string | number>): LegalCheck => {
    const lv = lvCarga(kg / util);
    return {
      id: 'carga',
      level: lv,
      value: kg / 1000,
      limit: cargaUtilKg / 1000,
      unit: 't',
      msg: `${base}.${lv}`,
      titulo,
      params: { exceso: Math.round((kg - cargaUtilKg) / 100) / 10, margen: Math.round((cargaUtilKg - kg) / 100) / 10, ...params },
    };
  };

  switch (cfg.tipo) {
    case 'cisterna': {
      const g = layout.tank ?? tankGeometry(s);
      const producto = String(s.producto ?? 'agua');
      densidad = legal.densidadesKgM3[producto] ?? 1000;
      cargaLlenaKg = Math.round((g.litros * densidad) / 1000 / 10) * 10;
      // Litros que se pueden cargar sin pasarse (redondeado hacia abajo a 100 L).
      const litros = Math.max(0, Math.floor(((cargaUtilKg / densidad) * 1000) / 100) * 100);
      carga = mk(cargaLlenaKg, 'legal.cisterna', 'tec.tanqueLleno', { producto, litros: Math.min(litros, g.litros) });
      const comps = compartments(g, s);
      extra.push({ key: 'capacidad', value: g.litros, unit: 'L' });
      comps.forEach((c, i) => extra.push({ key: `compartimento.${i + 1}`, value: c.liters, unit: 'L' }));
      extra.push({ key: 'rompeolas', value: comps.reduce((n, c) => n + c.baffles.length, 0), unit: 'u' });
      extra.push({ key: 'largoTanque', value: Math.round(g.length * 100) / 100, unit: 'm' });
      break;
    }
    case 'termico': {
      const t = layout.termico;
      if (!t) break;
      const esp = Number(s.espesorPanel ?? 80);
      const minimo = s.temperatura === 'congelado' ? 100 : s.temperatura === 'fresco' ? 60 : 80;
      if (esp < minimo) avisos.push({ id: 'panel', level: 'bad', grupos: ['espesorPanel', 'temperatura'], msg: 'aviso.panel', params: { temperatura: String(s.temperatura), espesor: esp, minimo } });
      // Pallets 1,0 × 1,2 m: el mejor de los dos acomodos simples.
      const palets = Math.max(Math.floor(t.Wi / 1.2) * Math.floor(t.Li / 1.0), Math.floor(t.Wi / 1.0) * Math.floor(t.Li / 1.2));
      extra.push({ key: 'volumenUtil', value: Math.round((layout.volumeM3 ?? 0) * 10) / 10, unit: 'm3' });
      extra.push({ key: 'pallets', value: palets, unit: 'u' });
      extra.push({ key: 'espesor', value: esp, unit: 'mm' });
      extra.push({ key: 'anchoInterior', value: Math.round(t.Wi * 100) / 100, unit: 'm' });
      break;
    }
    case 'portacontenedor': {
      const c = layout.containers;
      if (!c) break;
      const peso = Number(s.pesoContenedor ?? 0);
      cargaLlenaKg = Math.round(peso * c.count * 1000);
      const max = Math.max(0, Math.floor(cargaUtilKg / c.count / 100) / 10);
      carga = mk(cargaLlenaKg, 'legal.contenedor', c.count > 1 ? 'tec.contenedores' : 'tec.contenedor', { peso, max, n: c.count });
      extra.push({ key: 'contenedores', value: c.count, unit: 'u' });
      extra.push({ key: 'twistlocks', value: c.twistlocks.length, unit: 'u' });
      break;
    }
    case 'equipo': {
      const e = layout.equipo;
      if (!e) break;
      if (e.tipo === 'hormigonera') {
        densidad = legal.densidadesKgM3.hormigon ?? 2400;
        const m3 = Number(s.tambor ?? 8);
        cargaLlenaKg = Math.round(m3 * densidad);
        const max = Math.max(0, Math.floor((cargaUtilKg / densidad) * 10) / 10);
        carga = mk(cargaLlenaKg, 'legal.hormigon', 'tec.tamborLleno', { m3: Math.min(max, m3) });
      } else if (e.tipo === 'modular') {
        const litros = modularTankLiters(s);
        if (litros > 0) {
          densidad = legal.densidadesKgM3.gasoil ?? 840;
          cargaLlenaKg = Math.round((litros * densidad) / 1000);
          carga = mk(cargaLlenaKg, 'legal.tanque', 'tec.tanqueGasoil', { litros: Math.max(0, Math.min(litros, Math.floor(((cargaUtilKg / densidad) * 1000) / 100) * 100)) });
          extra.push({ key: 'litrosTanque', value: litros, unit: 'L' });
        }
        for (const issue of moduleIssues(e.modules ?? [], layout.rearX, layout.frontX)) {
          avisos.push({
            id: `modulo-${issue.kind}-${issue.a}${issue.b ?? ''}`,
            level: 'bad',
            grupos: [`${issue.a}Pos`, ...(issue.b ? [`${issue.b}Pos`] : []), `${issue.a}Largo`],
            msg: `aviso.modulo.${issue.kind}`,
            params: { a: issue.a, b: issue.b ?? '' },
          });
        }
      } else if (e.mast) {
        extra.push({ key: 'mastil', value: e.mast.length, unit: 'm' });
      }
      break;
    }
    default:
      return null;
  }
  return { carga, cargaLlenaKg, densidad, avisos, extra, sobrepeso };
}

/**
 * Máximo legal de una medida (alto o largo de caja) con el resto de la configuración fija:
 * la medida total crece 1 a 1 con la de la caja, así que alcanza con el margen del chequeo.
 */
export function legalMaxFor(specs: Specs, key: string, current: number): { max: number; check: LegalCheck } | null {
  if (key !== 'alto' && key !== 'largo') return null;
  const check = specs.checks.find((c) => c.id === key);
  if (!check) return null;
  return { max: Math.floor((current + (check.limit - check.value)) * 100 + 1e-6) / 100, check };
}
