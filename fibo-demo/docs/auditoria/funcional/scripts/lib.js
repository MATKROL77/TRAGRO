// Utilidades comunes de la auditoría funcional (caja negra contra la URL pública).
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
const BASE = process.env.FIBO_URL || 'https://fibo-collect-demo.matiascolimodio.workers.dev/';
const CFG = require('./config-snapshot.json');
const OUT = path.join(__dirname, '..', 'out');
const SHOTS = path.join(__dirname, '..', 'capturas');
fs.mkdirSync(OUT, { recursive: true }); fs.mkdirSync(SHOTS, { recursive: true });

async function launch() { return chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }); }

/** Abre una página con registro de errores de consola, pageerror y respuestas >=400. */
async function open(browser, { url = BASE, viewport = { width: 1920, height: 1080 }, ctx = {}, wait = true, init } = {}) {
  const context = await browser.newContext({ viewport, serviceWorkers: 'block', acceptDownloads: true, ...ctx });
  if (init) await context.addInitScript(init);
  const page = await context.newPage();
  const log = { console: [], pageerror: [], bad: [], failed: [] };
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') log.console.push(`[${m.type()}] ${m.text()}`.slice(0, 400)); });
  page.on('pageerror', (e) => log.pageerror.push(String(e.message || e).slice(0, 400)));
  page.on('response', (r) => { if (r.status() >= 400) log.bad.push(`${r.status()} ${r.request().method()} ${r.url()}`); });
  page.on('requestfailed', (r) => log.failed.push(`${r.failure()?.errorText} ${r.url()}`));
  await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 });
  if (wait) await ready(page);
  return { context, page, log };
}
async function ready(page, timeout = 90000) {
  await page.waitForFunction(() => document.documentElement.dataset.scene === 'ready' && document.documentElement.dataset.sceneApi === 'ready' && !!window.__fibo, null, { timeout });
}
/** Espera a que el 3D termine de reconstruir (pastilla oculta y escena estable). */
async function settle(page, ms = 150) { await page.waitForTimeout(ms); }

// ---------- Oráculo independiente de precio (desde el JSON) ----------
const model = (sel) => CFG.models.find((m) => m.id === sel.model);
const fam = (sel) => model(sel).family;
function hoppers(sel) {
  if (CFG.inliner.applies_to.includes(fam(sel))) { const i = CFG.inliner.configs.find((c) => c.id === sel.inliner_config); if (i) return i.boxes; }
  return model(sel).aggregate_hoppers.count;
}
function maxDH(sel) {
  const dh = CFG.options.find((o) => o.id === 'discharge_height');
  const reach = CFG.parts.conveyor.inlet_y.value + Number(sel.conveyor_length) * Math.sin(24 * Math.PI / 180);
  return Math.min(dh.max, Math.floor(reach * 10 + 1e-6) / 10);
}
function avail(opt, sel) {
  if (opt.applies_to && !opt.applies_to.includes(fam(sel))) return false;
  for (const r of opt.requires || []) if (String(sel[r.option]) !== String(r.equals)) return false;
  return true;
}
/** Devuelve {total, lines:[{id,amount}]} calculado solo con el JSON y la selección normalizada de la app. */
function oracle(sel) {
  const lines = [{ id: 'base', amount: CFG.pricing.models[sel.model].base }];
  if (fam(sel) === 'FP') lines.push({ id: 'inliner', amount: CFG.pricing.inliner_configs[sel.inliner_config].price });
  for (const opt of CFG.options) {
    if (['model', 'inliner_config', 'fs_application', 'discharge_height'].includes(opt.id)) continue;
    const pr = CFG.pricing.options[opt.id]; if (!pr || pr.unit === 'included' || opt.type === 'included') continue;
    if (!avail(opt, sel)) continue;
    const v = sel[opt.id]; let unit = 0, qty = 1;
    if (opt.type === 'boolean') { if (v !== true) continue; unit = pr.values_by_kva ? pr.values_by_kva[String(opt.size_by_mixer[String(model(sel).mixer_size)])] : pr.price; }
    else if (opt.type === 'quantity') { qty = Number(v); unit = pr.price; }
    else if (opt.type === 'select') unit = pr.values ? pr.values[String(v)] : (pr.price || 0);
    else if (opt.type === 'color') { if (String(v) === String(CFG.defaults[opt.id])) continue; unit = pr.price || 0; }
    if (pr.unit === 'per_hopper') qty = (opt.type === 'quantity' ? qty : 1) * hoppers(sel);
    const amount = unit * qty; if (amount) lines.push({ id: opt.id, amount });
  }
  return { total: lines.reduce((s, l) => s + l.amount, 0), lines };
}
/** Invariantes de reglas sobre una selección normalizada. Devuelve lista de violaciones. */
function invariants(sel) {
  const bad = [];
  for (const opt of CFG.options) {
    if (opt.type === 'included') continue;
    const v = sel[opt.id], def = CFG.defaults[opt.id];
    if (v === undefined) { bad.push(`${opt.id} undefined`); continue; }
    if (!avail(opt, sel) && String(v) !== String(def)) bad.push(`${opt.id}=${v} no disponible pero != default`);
    if (opt.type === 'select') {
      if (!opt.values.map(String).includes(String(v))) bad.push(`${opt.id}=${v} fuera de values`);
      const f = opt.value_applies_to && opt.value_applies_to[String(v)]; if (f && !f.includes(fam(sel))) bad.push(`${opt.id}=${v} no aplica a ${fam(sel)}`);
      for (const [dep, map] of Object.entries(opt.allowed_by || {})) { const a = map[String(sel[dep])]; if (a && !a.map(String).includes(String(v))) bad.push(`${opt.id}=${v} no permitido con ${dep}=${sel[dep]}`); }
    }
    if (opt.type === 'quantity') { let max = opt.max ?? Infinity; if (opt.max_rule) max = Math.min(max, hoppers(sel)); if (v < (opt.min || 0) || v > max || !Number.isInteger(v)) bad.push(`${opt.id}=${v} fuera de [${opt.min || 0},${max}]`); }
    if (opt.type === 'range') { if (v < opt.min - 1e-9 || v > opt.max + 1e-9) bad.push(`${opt.id}=${v} fuera de rango`); }
    if (opt.type === 'color' && !opt.presets.includes(String(v))) bad.push(`${opt.id}=${v} color desconocido`);
  }
  if (Number(sel.discharge_height) > maxDH(sel) + 1e-9) bad.push(`discharge_height=${sel.discharge_height} > tope ${maxDH(sel)} (L=${sel.conveyor_length})`);
  if (sel.minimix_kit === true && Math.abs(Number(sel.discharge_height) - CFG.parts.conveyor.minimix_outlet_y.value) > 1e-9) bad.push('minimix sin altura fija');
  if (sel.minimix_kit === true && CFG.parts.conveyor.minimix_outlet_y.value > maxDH(sel) + 1e-9) bad.push('minimix con cinta corta');
  return bad;
}
const parseMoney = (s) => { const m = String(s).replace(/ /g, ' ').match(/(-|−)?\s*€\s*([\d.,]+)/); if (!m) return NaN; return (m[1] ? -1 : 1) * Number(m[2].replace(/[.,](?=\d{3}\b)/g, '').replace(',', '.')); };
function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function randomSelection(r) {
  const s = {};
  for (const opt of CFG.options) {
    if (opt.type === 'included' || r() < 0.35) continue;
    if (opt.type === 'select') s[opt.id] = opt.values[Math.floor(r() * opt.values.length)];
    else if (opt.type === 'boolean') s[opt.id] = r() < 0.5;
    else if (opt.type === 'quantity') s[opt.id] = Math.floor(r() * 10);
    else if (opt.type === 'range') s[opt.id] = Math.round((opt.min + r() * (opt.max - opt.min)) * 10) / 10;
    else if (opt.type === 'color') s[opt.id] = opt.presets[Math.floor(r() * opt.presets.length)];
  }
  return s;
}
const BAD_TEXT = /undefined|NaN|\[object Object\]|%[a-z_]+%|\{[a-z_]+\}/;
module.exports = { BASE, CFG, OUT, SHOTS, launch, open, ready, settle, oracle, invariants, parseMoney, rng, randomSelection, hoppers, maxDH, avail, fam, model, BAD_TEXT };
