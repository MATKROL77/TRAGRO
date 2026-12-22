// Genera src/config/kobzarenko-config.json a partir de:
//   docs/kobzarenko/kobzarenko-tzp-config.json  (datos: modelos, opciones, reglas, precios, marca; fuente única de verdad)
//   src/config/demo-additions.json              (textos de interfaz, pasos y vista por defecto)
//   src/config/visual-details.json              (medidas no publicadas con las que se dibuja el 3D)
// Los nombres de opciones y valores salen del archivo de datos y se copian a ui.options / ui.models.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const read = (p) => JSON.parse(readFileSync(resolve(here, p), 'utf8'));
const data = read('../../docs/kobzarenko/kobzarenko-tzp-config.json');
const additions = read('../src/config/demo-additions.json');
const visual = read('../src/config/visual-details.json');

const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);
function merge(a, b) {
  if (!isObj(a) || !isObj(b)) return b;
  const out = { ...a };
  for (const [k, v] of Object.entries(b)) out[k] = k in a ? merge(a[k], v) : v;
  return out;
}

// Textos derivados de los datos (los de demo-additions pisan o completan).
const ui = { options: {}, models: {} };
for (const o of data.options) {
  if (o.id === 'model') continue;
  const e = { label: o.label };
  if (o.detail) e.description = o.detail;
  if (o.values) {
    e.values = Object.fromEntries(o.values.map((v) => [v.id, v.label]));
    const det = o.values.filter((v) => v.detail).map((v) => [v.id, v.detail]);
    if (det.length) e.value_descriptions = Object.fromEntries(det);
  }
  ui.options[o.id] = e;
}
for (const m of data.models) ui.models[m.id] = { label: m.name };

const merged = merge({ ...data, ui, visual_details: visual }, additions);
writeFileSync(resolve(here, '../src/config/kobzarenko-config.json'), JSON.stringify(merged, null, 2) + '\n');
console.log('Config sincronizada.');
