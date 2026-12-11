#!/usr/bin/env node
/**
 * Generador paramétrico de máquinas — `npm run models:build -- --spec specs/umbral-ux.json`
 *
 * 1. Valida el spec (specs/schema.json, chequeo de campos obligatorios y tipos básicos).
 * 2. Genera el atlas de calcomanías desde el spec (advertencias, franja reflectiva, chapa de serie, logo).
 * 3. Corre el generador de Blender sin interfaz (tools/generator/build.py): geometría, LODs, UV, horneado de máscaras.
 * 4. Comprime (meshopt + KTX2/WebP) y escribe public/models/<marca>/ + manifest.json.
 *
 * Opciones: --only row_unit,tanks,frame,tractor · --lods 0,1,2 · --fast (horneado rápido) · --skip-blender
 * Blender: variable BLENDER (ruta al ejecutable `blender`) o un Python con el módulo bpy en tools/.venv311 o BPY_PYTHON.
 */
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { ensureDir } from './lib/model-post.mjs';
import { finalize, finalizeMachine, makeDecals, validate } from './lib/pipeline.mjs';

const args = process.argv.slice(2);
const arg = (k, d) => (args.includes(k) ? args[args.indexOf(k) + 1] : d);
const specPath = arg('--spec');
const only = arg('--only', '');
const lods = arg('--lods', '0,1,2');
const fast = args.includes('--fast');
const skipBlender = args.includes('--skip-blender');
if (!specPath) {
  console.error('Uso: npm run models:build -- --spec specs/<cliente>.json');
  process.exit(1);
}
const spec = JSON.parse(readFileSync(specPath, 'utf8'));
// spec de máquina nueva (cabezal, pulverizadora, tolva, mixer): piezas de referencia en la biblioteca de la marca
const machine = spec.machine ?? null;
if (!machine) validate(spec, JSON.parse(readFileSync('specs/schema.json', 'utf8')));
const brand = spec.brand.id;
const RAW = join('models/gen', brand);
const OUT = join('public/models', brand);
ensureDir(RAW);
ensureDir(OUT);
const t0 = Date.now();


/* 2. atlas de calcomanías (las máquinas nuevas usan el de la marca) */
const cells = machine ? JSON.parse(readFileSync(join(RAW, 'decals.json'), 'utf8')).cells : await makeDecals(spec, RAW, OUT);

/* ---------------------------------------------------------------- 3. Blender */
function blenderCmd() {
  const script = resolve('tools/generator/build.py');
  const rest = ['--spec', resolve(specPath), '--out', resolve(RAW), '--lods', lods, ...(only ? ['--only', only] : []), ...(fast ? ['--fast'] : []), ...(machine ? ['--machine', machine] : [])];
  if (process.env.BLENDER) return [process.env.BLENDER, ['-b', '--factory-startup', '--python-exit-code', '1', '-P', script, '--', ...rest]];
  const py = process.env.BPY_PYTHON ?? (existsSync('tools/.venv311/bin/python') ? 'tools/.venv311/bin/python' : 'python3.11');
  return [py, [script, ...rest]];
}
if (!skipBlender) {
  const [cmd, a] = blenderCmd();
  console.log(`▶ Blender: ${cmd} ${a.slice(0, 2).join(' ')} …`);
  const r = spawnSync(cmd, a, { stdio: ['ignore', 'pipe', 'inherit'], encoding: 'utf8', maxBuffer: 1 << 28 });
  for (const l of (r.stdout ?? '').split('\n')) if (l.startsWith('[gen]')) console.log('  ' + l.slice(6));
  if (r.status !== 0) {
    console.error(`El generador de Blender falló (código ${r.status}). ¿Está instalado bpy 5.x (pip install bpy en Python 3.11) o la variable BLENDER?`);
    process.exit(1);
  }
}

/* 4. compresión + manifest (una máquina nueva se suma al manifest existente de la marca) */
if (machine) await finalizeMachine({ spec, specPath, RAW, OUT, machine, t0 });
else await finalize({ spec, specPath, RAW, OUT, cells, t0 });

/* 5. control de calidad: mismos colores en LOD0/1/2 (falla el build) e imagen de carga desde el LOD0 */
if (!args.includes('--no-check')) {
  const slug = machine ? spec.slug : 'sembradora';
  const r = spawnSync('node', ['scripts/lod-check.mjs', '--only', slug], { stdio: 'inherit' });
  if (r.status !== 0) {
    console.error('✗ LODs inconsistentes: el build de modelos falla.');
    process.exit(1);
  }
  const p = spawnSync('node', ['tools/report/posters.mjs', '--only', slug], { stdio: 'inherit' });
  if (p.status !== 0) console.warn('⚠ no se pudo generar la imagen de carga');
}
