#!/usr/bin/env node
/**
 * Importador CAD — el cliente manda el STEP:
 *
 *   npm run cad:import -- --in cliente.step --spec specs/cliente.json
 *
 * Lee STEP/IGES (OpenCascade), limpia (vértices, piezas ocultas, simplificado), asigna piezas y materiales
 * (specs/<marca>.mapping.json: se sugiere solo la primera vez y se revisa) y escribe los mismos GLB + manifest
 * que el generador en public/models/<marca>/. Después: `npm run build` y deploy, y la página se abre con
 * `?brand=<marca>` (o VITE_BRAND=<marca> en el build).
 *
 * Python con OCP (cadquery-ocp) y bpy: tools/.venv311 o BPY_PYTHON. Ver docs/cad-import.md.
 */
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { ensureDir } from './lib/model-post.mjs';
import { finalize, makeDecals, validate } from './lib/pipeline.mjs';

const args = process.argv.slice(2);
const arg = (k, d) => (args.includes(k) ? args[args.indexOf(k) + 1] : d);
const src = arg('--in');
const specPath = arg('--spec');
if (!src || !specPath) {
  console.error('Uso: npm run cad:import -- --in cliente.step --spec specs/cliente.json');
  process.exit(1);
}
const t0 = Date.now();
const spec = JSON.parse(readFileSync(specPath, 'utf8'));
validate(spec, JSON.parse(readFileSync('specs/schema.json', 'utf8')));
const brand = spec.brand.id;
const RAW = join('models/gen', brand);
const OUT = join('public/models', brand);
ensureDir(RAW);
ensureDir(OUT);
const mapping = arg('--mapping', spec.cad?.mapping ?? `specs/${brand}.mapping.json`);
const report = join(RAW, 'cad-report.json');

const cells = await makeDecals(spec, RAW, OUT);
const py = process.env.BPY_PYTHON ?? (existsSync('tools/.venv311/bin/python') ? 'tools/.venv311/bin/python' : 'python3.11');
console.log(`▶ CAD: ${src}`);
const r = spawnSync(py, [resolve('tools/cad-import/cad_import.py'), '--in', resolve(src), '--spec', resolve(specPath), '--out', resolve(RAW), '--mapping', resolve(mapping), '--report', resolve(report)], {
  stdio: ['ignore', 'pipe', 'inherit'],
  encoding: 'utf8',
  maxBuffer: 1 << 28,
});
for (const l of (r.stdout ?? '').split('\n')) if (l.startsWith('[cad]')) console.log('  ' + l.slice(6));
if (r.status !== 0) {
  console.error(`El importador falló (código ${r.status}). ¿Python 3.11 con cadquery-ocp y bpy? Ver docs/cad-import.md.`);
  process.exit(1);
}
await finalize({ spec, specPath, RAW, OUT, cells, source: `tools/cad-import (${src.split('/').pop()})`, t0 });
console.log(`Mapeo usado: ${mapping} · reporte: ${report}`);
