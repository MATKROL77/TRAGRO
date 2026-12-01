#!/usr/bin/env node
/**
 * Une corridas del benchmark en un solo archivo.
 * Uso: node bench/unir.cjs salida.json escritorio.json celular.json [--ruta-celular=ruta.json]
 * Con --ruta-celular, las acciones "ruta: …" del celular se reemplazan por las de esa corrida (mismo build
 * y perfil, solo la sección de la Ruta) y se recalcula el resumen.
 */
const fs = require('node:fs');

const args = process.argv.slice(2);
const opt = Object.fromEntries(args.filter((a) => a.startsWith('--')).map((a) => a.replace(/^--/, '').split('=')));
const [out, ...files] = args.filter((a) => !a.startsWith('--'));
const runs = files.map((f) => JSON.parse(fs.readFileSync(f, 'utf8')));
const merged = { meta: { ...runs[0].meta, corridas: files.map((f, i) => ({ archivo: f, ...runs[i].meta })) }, perfiles: {} };
for (const r of runs) Object.assign(merged.perfiles, r.perfiles);

function resumen(p) {
  const medidas = p.acciones.filter((r) => !r.omitida && !r.error);
  const tally = {};
  for (const r of medidas) for (const l of r.largos || []) for (const c of l.causas) {
    const k = c.replace(/\d+(\.\d+)?/g, 'N');
    tally[k] = (tally[k] || 0) + 1;
  }
  return {
    ...p.resumen,
    acciones: medidas.length,
    cuadroMaxMs: Math.max(...medidas.map((r) => r.cuadroMaxMs || 0)),
    accionesConCuadrosMayores50: medidas.filter((r) => r.cuadrosMayores50 > 0).length,
    cuadrosMayores50: medidas.reduce((s, r) => s + (r.cuadrosMayores50 || 0), 0),
    fpsOrbitaRuta: medidas.find((r) => r.accion.startsWith('ruta: órbita'))?.fpsPromedio ?? p.resumen.fpsOrbitaRuta ?? null,
    causas: tally,
    cpuCuadroMaxMs: Math.max(...medidas.map((r) => r.cpuCuadroMaxMs || 0)),
    tareaJsMaxMs: Math.max(...medidas.map((r) => r.tareaJsMaxMs || 0)),
    accionesConJsMayor50: medidas.filter((r) => (r.tareaJsMaxMs || 0) > 50).map((r) => `${r.accion}: ${r.tareaJsMaxMs} ms (${(r.tareaJsTop || []).join('; ')})`),
  };
}

if (opt['ruta-celular']) {
  const ruta = JSON.parse(fs.readFileSync(opt['ruta-celular'], 'utf8')).perfiles.celular;
  const cel = merged.perfiles.celular;
  const nuevas = ruta.acciones.filter((r) => r.accion.startsWith('ruta: ') && !r.accion.startsWith('ruta: órbita'));
  const sinRuta = cel.acciones.filter((r) => !(r.accion.startsWith('ruta: ') && !r.accion.startsWith('ruta: órbita')));
  cel.acciones = [...sinRuta, ...nuevas.map((r) => ({ ...r, corrida: 'solo ruta (mismo build y perfil)' }))];
  cel.resumen = resumen(cel);
  merged.meta.nota = 'Celular: la sección de la Ruta viene de una corrida aparte (--solo=ruta) con el mismo build y perfil; en la corrida completa se había recorrido con el paso "Tu marca" activo, donde el camión queda estacionado.';
}
fs.writeFileSync(out, JSON.stringify(merged, null, 2) + '\n');
console.log(`Guardado en ${out}`);
