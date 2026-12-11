#!/usr/bin/env node
/**
 * Genera src/config/families/draper.json (catálogo, reglas y precios de referencia del DF2100) y los textos
 * de src/i18n/locales/es-AR.json a partir de docs/piersanti/datos-df2100.json.
 *
 * Para cambiar un precio, un texto o una regla: editar docs/piersanti/datos-df2100.json y correr
 *   node scripts/draper-catalog.mjs
 * (también se puede editar draper.json directamente: es el archivo que usa la app).
 */
import { readFileSync, writeFileSync } from 'node:fs';

const src = JSON.parse(readFileSync(new URL('../docs/piersanti/datos-df2100.json', import.meta.url)));
const out = new URL('../src/config/families/draper.json', import.meta.url);
const i18nPath = new URL('../src/i18n/locales/es-AR.json', import.meta.url);

const tierOf = (ft) => (ft <= 30 ? 'compact' : ft <= 37 ? 'medium' : ft <= 40 ? 'large' : 'xl');

const models = src.widths.map((w) => ({
  id: w.id,
  tier: tierOf(w.ft),
  rowsMin: 1,
  rowsMax: 1,
  defaultRows: 1,
  defaultSpacingCm: 0,
  maxWidthM: w.cutMm / 1000,
  baseWeightKg: w.weightKg,
  weightPerRowKg: 0,
  leadTimeDays: 0,
}));

const brands = src.combines.brands;
const groups = [];
groups.push({
  id: 'combineBrand',
  type: 'single',
  default: src.combines.defaultBrand,
  geometric: true,
  focus: 'coupling',
  options: brands.map((b) => ({ id: b.id, standard: true, weightKg: 0, attrs: { mask: src.combines.masks.indexOf(b.mask) } })),
});
for (const b of brands) {
  groups.push({
    id: `combine_${b.id}`,
    type: 'single',
    default: b.default,
    geometric: true,
    focus: 'coupling',
    visibleIf: { sel: { combineBrand: [b.id] } },
    collapse: true,
    options: b.models.map((m) => ({ id: m.id, standard: true, weightKg: 0, attrs: { cls: m.cls, hp: m.hp, feederMm: m.feederMm ?? 0 } })),
  });
}
for (const g of src.options) {
  groups.push({
    id: g.id,
    type: g.type,
    default: g.default,
    geometric: g.geometric !== false,
    focus: g.focus,
    options: g.options.map((o) => ({ id: o.id, standard: !!o.standard, weightKg: o.weightKg ?? 0 })),
  });
}

// ---------------- reglas ----------------
const rules = [];
// 1) ancho mínimo de clase de cosechadora (por marca, solo cuando esa marca está elegida)
for (const b of brands) {
  // clase < mínima: nunca (el DF2100 es para clase 5 o superior)
  const always = b.models.filter((m) => m.cls >= src.combines.minClass).map((m) => m.id);
  if (always.length < b.models.length) {
    rules.push({ id: 'combineMinClass', if: { sel: { combineBrand: [b.id] } }, then: { group: `combine_${b.id}`, allowed: always, nearest: true } });
  }
  for (const w of src.widths) {
    const need = src.combines.minClassByWidth[String(w.ft)];
    const allowed = b.models.filter((m) => m.cls >= Math.max(need, src.combines.minClass)).map((m) => m.id);
    if (allowed.length && allowed.length < always.length) {
      rules.push({ id: 'combineClassForWidth', if: { model: [w.id], sel: { combineBrand: [b.id] } }, then: { group: `combine_${b.id}`, allowed, nearest: true } });
    }
  }
}
for (const r of src.rules) rules.push(r);

// ---------------- precios ----------------
const pricing = { models: {}, options: {} };
for (const w of src.widths) pricing.models[w.id] = { base: w.priceUsd, perRow: 0 };
for (const g of src.options) {
  for (const o of g.options) {
    if (o.priceUsd) pricing.options[`${g.id}.${o.id}`] = { base: o.priceUsd, perRow: 0 };
    for (const [modelId, p] of Object.entries(o.priceByModel ?? {})) {
      pricing.options[`${g.id}.${o.id}@${modelId}`] = { base: p, perRow: 0, ifModel: modelId };
    }
  }
}

const catalog = {
  _demo: 'Catálogo de la demo Piersanti DF2100. GENERADO por scripts/draper-catalog.mjs desde docs/piersanti/datos-df2100.json. Precios de REFERENCIA en USD sin IVA (ver la fuente de cada uno en ese archivo).',
  family: 'draper',
  slug: 'draper',
  dims: 'none',
  spacingsCm: [],
  models,
  steps: src.steps.map((s) => ({ id: s.id, groups: s.groups, focus: s.focus })),
  groups,
  rules,
  defaultConfig: {
    model: src.defaults.model,
    rows: 1,
    spacingCm: 0,
    selections: src.defaults.selections,
    colors: { main: '#9A9E9F', accent: '#F2C200', mainRal: 'brand', accentRal: 'brand-accent' },
    text: '',
  },
  pricing,
  params: src.params,
};
writeFileSync(out, JSON.stringify(catalog, null, 2) + '\n');

// ---------------- textos (es-AR) ----------------
const t = JSON.parse(readFileSync(i18nPath));
t.families ??= {};
t.families.draper = src.texts.family;
t.models ??= {};
for (const w of src.widths) t.models[w.id] = { name: w.name, tier: w.tierLabel, desc: w.desc };
t.groups ??= {};
t.options ??= {};
t.groups.combineBrand = { name: src.texts.combineBrand.name, hint: src.texts.combineBrand.hint };
t.options.combineBrand = {};
for (const b of brands) {
  t.options.combineBrand[b.id] = { name: b.name, desc: b.desc };
  t.groups[`combine_${b.id}`] = { name: `${src.texts.combineModel.name} ${b.name}`, hint: src.texts.combineModel.hint };
  t.options[`combine_${b.id}`] = {};
  for (const m of b.models) t.options[`combine_${b.id}`][m.id] = { name: m.name, desc: m.desc };
}
for (const g of src.options) {
  t.groups[g.id] = { name: g.name, ...(g.hint ? { hint: g.hint } : {}) };
  t.options[g.id] = {};
  for (const o of g.options) t.options[g.id][o.id] = { name: o.name, desc: o.desc };
}
t.steps ??= {};
for (const s of src.steps) t.steps[s.id] = { name: s.name, hint: s.hint };
t.rules ??= {};
Object.assign(t.rules, src.texts.rules);
const ui = JSON.parse(readFileSync(new URL('../docs/piersanti/textos-ui.json', import.meta.url)));
delete ui._que_es;
const merge = (a, b) => {
  for (const [k, v] of Object.entries(b)) {
    if (v && typeof v === 'object' && !Array.isArray(v)) a[k] = merge(a[k] && typeof a[k] === 'object' ? a[k] : {}, v);
    else a[k] = v;
  }
  return a;
};
merge(t, ui);
writeFileSync(i18nPath, JSON.stringify(t, null, 2) + '\n');

console.log(`draper.json: ${models.length} anchos, ${groups.length} grupos, ${rules.length} reglas, ${Object.keys(pricing.options).length} precios de opciones`);
