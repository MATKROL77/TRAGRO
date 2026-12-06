#!/usr/bin/env node
/**
 * Tabla por acción (Markdown) de un resultado del benchmark, y comparación con otro.
 * Uso: node bench/tabla.cjs bench/results-B.json [bench/results-A.json]
 * Agrupa las acciones (cambios de opción, de paso, de tipo, Ver en acción, escenas, Ruta, Manejar,
 * refinado) y da por grupo: fps promedio, fps del 1 % más lento, cuadro más largo del navegador,
 * CPU por cuadro (promedio y máximo) y la tarea de JavaScript más larga.
 */
const fs = require('node:fs');

const [fb, fa] = process.argv.slice(2);
const B = JSON.parse(fs.readFileSync(fb, 'utf8'));
const A = fa ? JSON.parse(fs.readFileSync(fa, 'utf8')) : null;

const GROUPS = [
  ['Estudio: órbita de cámara', (a) => a === 'estudio: órbita de cámara 3 s'],
  ['Estudio: refinado (se activa quieto)', (a) => a.startsWith('estudio: refinado')],
  ['Estudio: corte del refinado al mover', (a) => a.startsWith('estudio: corte del refinado')],
  ['Cambio de tipo', (a) => a.startsWith('tipo → ') || a === 'furgon: variante sider'],
  ['Cambio de paso', (a) => /: paso /.test(a)],
  ['Cambios de opción (medidas, opciones, colores)', (a) => /^[a-z]+\/[a-z]+: /.test(a) && !a.startsWith('nueva/')],
  ['Opciones nuevas: activar (elevadora y equipamiento)', (a) => /^nueva\/[a-z]+: /.test(a)],
  ['Opciones nuevas: Ver en acción / volver (Estudio)', (a) => /^nueva\/[a-z]+ estudio: /.test(a)],
  ['Opciones nuevas: Ver en acción / volver (Exterior)', (a) => /^nueva\/[a-z]+ exterior: /.test(a)],
  ['Ver en acción / volver (Estudio)', (a) => / estudio: (Ver en acción|volver a cerrar)/.test(a) && !a.startsWith('nueva/')],
  ['Ver en acción / volver (Exterior)', (a) => / exterior: (Ver en acción|volver a cerrar)/.test(a) && !a.startsWith('nueva/')],
  ['Escena → Exterior', (a) => a === 'escena → exterior'],
  ['Exterior: órbita', (a) => a === 'exterior: órbita de cámara 3 s'],
  ['Escena → Ruta', (a) => a === 'escena → ruta'],
  ['Ruta: órbita', (a) => a === 'ruta: órbita de cámara 3 s'],
  ['Escena → Estudio', (a) => a === 'escena → estudio'],
  ['Ruta: circulando', (a) => /^ruta: \d+ s circulando/.test(a)],
  ['Ruta: frenar + abrir', (a) => a.startsWith('ruta: Ver en acción')],
  ['Ruta: cerrar + arrancar', (a) => a.startsWith('ruta: volver a cerrar')],
  ['Ruta: Manejar', (a) => a.startsWith('ruta: Manejar')],
  ['Ruta: Tu marca (apaga Manejar)', (a) => a.startsWith('ruta: Tu marca')],
];

const f1 = (v) => (v === null || v === undefined || Number.isNaN(v) ? '–' : Number(v).toFixed(1).replace(/\.0$/, ''));
const avg = (xs) => (xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : null);

function group(perfil, test) {
  const rs = perfil.acciones.filter((r) => !r.omitida && !r.error && test(r.accion));
  if (!rs.length) return null;
  const fps = rs.map((r) => r.fpsPromedio).filter((v) => v != null);
  const p1 = rs.map((r) => r.fps1PorCiento).filter((v) => v != null);
  return {
    n: rs.length,
    fps: avg(fps),
    p1: p1.length ? Math.min(...p1) : null,
    max: Math.max(...rs.map((r) => r.cuadroMaxMs || 0)),
    cpuProm: avg(rs.map((r) => r.cpuCuadroPromMs).filter((v) => v != null)),
    cpuMax: rs.some((r) => r.cpuCuadroMaxMs != null) ? Math.max(...rs.map((r) => r.cpuCuadroMaxMs || 0)) : null,
    js: rs.some((r) => r.tareaJsMaxMs != null) ? Math.max(...rs.map((r) => r.tareaJsMaxMs || 0)) : null,
    escena: rs.find((r) => r.cambioEscena)?.cambioEscena ?? null,
  };
}

for (const [nombre, perfil] of Object.entries(B.perfiles)) {
  const antes = A?.perfiles?.[nombre];
  console.log(`\n#### ${nombre === 'celular' ? 'Celular (375 × 812, CPU 4×)' : 'Escritorio (1920 × 1080)'}\n`);
  const head = ['Acción', 'n', 'fps prom.', 'fps 1 %', 'cuadro máx. (ms)', 'CPU/cuadro prom. / máx. (ms)', 'tarea JS máx. (ms)'];
  if (antes) head.push('antes: fps prom. · cuadro máx.');
  console.log(`| ${head.join(' | ')} |`);
  console.log(`| ${head.map(() => '---').join(' | ')} |`);
  for (const [label, test] of GROUPS) {
    const g = group(perfil, test);
    if (!g) continue;
    const cells = [label + (g.escena ? ` (clic → escena: ${g.escena.ms} ms)` : ''), g.n, f1(g.fps), f1(g.p1), f1(g.max), `${f1(g.cpuProm)} / ${f1(g.cpuMax)}`, f1(g.js)];
    if (antes) {
      const a = group(antes, test);
      cells.push(a ? `${f1(a.fps)} · ${f1(a.max)}` : '–');
    }
    console.log(`| ${cells.join(' | ')} |`);
  }
  const r = perfil.resumen;
  console.log(`\nAcciones: ${r.acciones} · tarea JS más larga: ${f1(r.tareaJsMaxMs)} ms · CPU por cuadro máx.: ${f1(r.cpuCuadroMaxMs)} ms · acciones con JS > 50 ms: ${(r.accionesConJsMayor50 || []).length} · errores de consola: ${(r.erroresConsola || []).length}`);
  console.log(`Carga: primer cuadro con el modelo ${perfil.carga.primerCuadroConModeloMs} ms · ${perfil.carga.transferidoKB} KB · precarga en segundo plano ${perfil.carga.precargaMs ?? '–'} ms (${perfil.carga.transferidoConPrecargaKB ?? '–'} KB en total)`);
}
