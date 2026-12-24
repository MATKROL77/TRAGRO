// Utilidades comunes de la auditoría funcional (ronda 2). Solo lectura del JSON; nada del código de la app.
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
export const { chromium, devices, webkit } = require('playwright');

export const HERE = path.dirname(fileURLToPath(import.meta.url));
export const OUT = path.resolve(HERE, '..');
export const CAP = path.join(OUT, 'capturas', 'r3');
export const RES = path.join(OUT, 'resultados-r3');
fs.mkdirSync(CAP, { recursive: true });
fs.mkdirSync(RES, { recursive: true });

export const V = '9ae1fd7327';
export const ORIGIN = 'https://kobzarenko-tzp-demo.matiascolimodio.workers.dev';
export const BASE = `${ORIGIN}/?v=${V}`;
export const CFG = JSON.parse(fs.readFileSync('/home/user/tragro/docs/kobzarenko/kobzarenko-tzp-config.json', 'utf8'));

export const MODELS = CFG.models.map((m) => m.id);
export const OPTS = CFG.options.filter((o) => o.id !== 'model');
export const DEFAULTS = CFG.defaults;
export const wheels = (model) => CFG.models.find((m) => m.id === model).axles * 2;

// --- Oráculo ---------------------------------------------------------------
export function optionApplies(optId, model) {
  const o = CFG.options.find((x) => x.id === optId);
  return !o.applies_to || o.applies_to.includes(model);
}
export function valueAllowed(optId, value, model) {
  const o = CFG.options.find((x) => x.id === optId);
  if (!optionApplies(optId, model)) return false;
  if (o.type === 'boolean') return true;
  if (!o.values.some((v) => v.id === value)) return false;
  const lim = o.value_applies_to && o.value_applies_to[value];
  return !lim || lim.includes(model);
}
/** Normaliza una selección cruda a lo que un cliente esperaría según el JSON. */
export function normalize(raw = {}) {
  const s = { ...DEFAULTS, ...raw };
  if (!MODELS.includes(s.model)) s.model = DEFAULTS.model;
  for (const o of OPTS) {
    if (!optionApplies(o.id, s.model)) { s[o.id] = DEFAULTS[o.id]; continue; }
    if (o.type === 'boolean') { s[o.id] = s[o.id] === true; continue; }
    if (!valueAllowed(o.id, s[o.id], s.model)) s[o.id] = DEFAULTS[o.id];
  }
  for (const r of CFG.rules) {
    const hit = Object.entries(r.when).every(([k, vals]) => vals.includes(s[k]));
    if (hit) Object.assign(s, r.set);
  }
  return s;
}
/** Líneas de precio esperadas (solo las que suman) y total. */
export function price(raw = {}) {
  const s = normalize(raw);
  const P = CFG.pricing;
  const lines = [{ id: 'model', amount: P.models[s.model].base }];
  const add = (id, amount) => { if (amount) lines.push({ id, amount }); };
  add('rear_unit', P.options.rear_unit.values[s.rear_unit]);
  if (s.shaft_set) add('shaft_set', P.options.shaft_set.price);
  if (s.extensions) add('extensions', P.options.extensions.by_model[s.model]);
  add('cover', P.options.cover.values_by_model[s.model][s.cover]);
  add('tyres', P.options.tyres.values[s.tyres] * wheels(s.model));
  if (optionApplies('suspension', s.model)) add('suspension', P.options.suspension.values[s.suspension]);
  if (optionApplies('steering_axle', s.model) && s.steering_axle) add('steering_axle', P.options.steering_axle.price);
  return { selection: s, lines, total: lines.reduce((a, l) => a + l.amount, 0) };
}
export function selfCheck() {
  const out = [];
  for (const c of CFG.pricing.checks) {
    const got = price(c.config).total;
    out.push({ name: c.name, expected: c.total, got, ok: got === c.total });
  }
  return out;
}

// --- Navegador -------------------------------------------------------------
export const GL_ARGS = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
export async function launch(extraArgs = [], opts = {}) {
  return chromium.launch({ args: [...GL_ARGS, ...extraArgs], ...opts });
}
/** Página con registro de consola, errores y red. */
export async function newPage(browser, ctxOpts = {}, { quality = 'low', seenHelp = true } = {}) {
  const { __allowQuote, ...ctxClean } = ctxOpts;
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 800 }, ...ctxClean });
  if (quality || seenHelp) {
    await ctx.addInitScript(([q, h]) => {
      try {
        if (q && !localStorage.getItem('kobzarenko-tzp-quality')) localStorage.setItem('kobzarenko-tzp-quality', q);
        if (h && !localStorage.getItem('kobzarenko-tzp-help-seen')) localStorage.setItem('kobzarenko-tzp-help-seen', '1');
      } catch {}
    }, [quality, seenHelp]);
  }
  const log = { console: [], pageerror: [], bad: [], failed: [], third: [], guard: [] };
  // Resguardo (ronda 2): ningún POST a /api/quote sale de un guion salvo que el guion lo intercepte él mismo o pida allowQuote.
  if (!ctxOpts.__allowQuote) await ctx.route('**/api/quote', (route) => { if (route.request().method() === 'POST') { log.guard.push(route.request().postData()?.slice(0, 200)); return route.abort('internetdisconnected'); } return route.continue(); });
  const page = await ctx.newPage();
  page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) log.console.push({ type: m.type(), text: m.text().slice(0, 400), url: page.url() }); });
  page.on('pageerror', (e) => log.pageerror.push(String(e).slice(0, 400)));
  page.on('response', (r) => { if (r.status() >= 400) log.bad.push({ status: r.status(), url: r.url() }); });
  page.on('requestfailed', (r) => log.failed.push({ url: r.url(), err: r.failure()?.errorText }));
  page.on('request', (r) => { try { const u = new URL(r.url()); if (!['data:', 'blob:', 'about:'].includes(u.protocol) && u.origin !== ORIGIN) log.third.push(r.url()); } catch {} });
  return { ctx, page, log };
}
export async function waitReady(page, timeout = 150000) {
  await page.waitForFunction(() => document.documentElement.dataset.scene === 'ready' && !!window.__kz, null, { timeout });
}
export async function open(page, url = BASE, { ready = true, timeout = 150000 } = {}) {
  await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 90000 });
  if (ready) await waitReady(page, timeout);
}
export function urlFor(params = {}) {
  const u = new URL(BASE);
  for (const [k, v] of Object.entries(params)) u.searchParams.set(k, String(v));
  return u.toString();
}
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export const money = (n) => new Intl.NumberFormat('en-IE', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }).format(n);
export const parseMoney = (t) => { const m = String(t).replace(/[^\d-]/g, ''); return m ? Number(m) : NaN; };

// --- Contador de verificaciones -------------------------------------------
export class Tally {
  constructor(name) { this.name = name; this.n = 0; this.fails = []; this.notes = []; this.t0 = Date.now(); }
  ok(cond, label, detail) {
    this.n++;
    if (!cond) { this.fails.push({ label, detail }); if (this.fails.length <= 400) console.log('  FAIL', label, detail !== undefined ? JSON.stringify(detail).slice(0, 500) : ''); }
    return !!cond;
  }
  eq(a, b, label) { return this.ok(a === b, label, { got: a, expected: b }); }
  note(text, data) { this.notes.push({ text, data }); console.log('  NOTE', text, data !== undefined ? JSON.stringify(data).slice(0, 700) : ''); }
  save(extra = {}) {
    const o = { name: this.name, checks: this.n, failed: this.fails.length, seconds: Math.round((Date.now() - this.t0) / 1000), fails: this.fails, notes: this.notes, ...extra };
    fs.writeFileSync(path.join(RES, `${this.name}.json`), JSON.stringify(o, null, 2));
    console.log(`== ${this.name}: ${this.n} verificaciones, ${this.fails.length} fallas, ${o.seconds}s`);
    return o;
  }
}
export const BAD_TEXT = /\bundefined\b|\bNaN\b|\bnull\b|\[object |\b[a-z]+_[a-z_]+\b/;
