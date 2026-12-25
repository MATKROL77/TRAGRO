/** Carteles del video: qué se agregó, el valor elegido y para qué sirve, en el idioma y las unidades activas. */
import { quoteGroups, quoteSubtitle, typeName, type QuoteRow } from '@/lead/quote';
import { formatNumber, translate, translateTx } from '@/i18n';
import { groupDef } from './catalog';
import { isGroupVisible } from './rules';
import { compartmentLiters, parseReparto } from './tank';
import type { Config, Lang, Units } from './types';
import { unitFormatters } from './units';
import type { VideoStep } from './videoPlan';

export interface Caption {
  title: string;
  /** Valor elegido ("11,50 m", "2 u."): va grande. Vacío si el nombre ya lo dice todo. */
  detail: string;
  /** Renglones chicos: explicación o valores que acompañan. */
  notes: string[];
}

function rows(cfg: Config, lang: Lang, units: Units): Map<string, QuoteRow> {
  return new Map(quoteGroups(cfg, lang, undefined, units).flatMap((g) => g.rows.map((r) => [r.key, r] as const)));
}

function litros(cfg: Config, lang: Lang, units: Units): string {
  const u = unitFormatters((v, d = 0) => formatNumber(lang, v, d), units);
  return compartmentLiters(parseReparto(cfg.sel.reparto, Number(cfg.sel.compartimentos ?? 1)), Number(cfg.sel.capacidad ?? 0))
    .map((l) => u.lit(l))
    .join(' + ');
}

/** `cfg`: la configuración que se está viendo (en un paso que crece, la intermedia). */
export function captionFor(step: VideoStep, cfg: Config, lang: Lang, units: Units): Caption {
  const r = rows(cfg, lang, units);
  const g = groupDef(step.key);
  const row = r.get(step.key);
  const title = row?.label ?? translateTx(lang, g?.name);
  if (step.removes) return { title, detail: translate(lang, 'video.noLleva'), notes: [] };

  const notes: string[] = [];
  const opt = g?.tipo === 'seleccion' ? g.opciones?.find((o) => o.id === cfg.sel[step.key]) : undefined;
  const desc = translateTx(lang, opt ? opt.desc : g?.desc);
  if (desc) notes.push(desc);
  // Medidas: cuánto traía de serie.
  if (g?.tipo === 'rango' && step.changed.includes(step.key)) {
    const before = rows(step.from, lang, units).get(step.key);
    if (before) notes.push(translate(lang, 'video.deSerie', { valor: before.detail }));
  }
  for (const k of step.changed) {
    if (k === step.key) continue;
    const e = groupDef(k);
    if (!e || !isGroupVisible(e, cfg)) continue;
    if (k === 'reparto') notes.push(litros(cfg, lang, units));
    else if (r.get(k)) notes.push(`${r.get(k)!.label}: ${r.get(k)!.detail}`);
  }
  // Cantidades: el nombre va grande, con el número al lado.
  const count = Number(cfg.sel[step.key]);
  if (g?.tipo === 'cantidad') return { title: count > 1 ? `${title} × ${count}` : title, detail: '', notes };
  const detail = g?.tipo === 'interruptor' ? '' : g?.tipo === 'reparto' ? litros(cfg, lang, units) : (row?.detail ?? '');
  return { title, detail, notes };
}

export function introCaption(cfg: Config, lang: Lang, units: Units): Caption {
  return { title: translate(lang, 'video.base'), detail: baseName(cfg, lang), notes: [quoteSubtitle(cfg, lang, units)] };
}

/** "Equipos montados" no dice cuál: se usa el nombre del equipo (perforadora, hormigonera…). */
export function baseName(cfg: Config, lang: Lang): string {
  const id = cfg.tipo === 'equipo' ? 'equipoTipo' : cfg.tipo === 'furgon' ? 'variante' : null;
  const o = id ? groupDef(id)?.opciones?.find((x) => x.id === cfg.sel[id]) : undefined;
  return o ? translateTx(lang, o.name) : typeName(cfg, lang);
}

export interface FinalCard {
  title: string;
  subtitle: string;
  items: { title: string; detail: string; off: boolean }[];
}

export function finalCard(cfg: Config, steps: VideoStep[], lang: Lang, units: Units): FinalCard {
  return {
    title: baseName(cfg, lang),
    subtitle: quoteSubtitle(cfg, lang, units),
    items: steps.map((s) => {
      const c = captionFor(s, s.to, lang, units);
      return { title: c.title, detail: c.detail, off: s.removes };
    }),
  };
}
