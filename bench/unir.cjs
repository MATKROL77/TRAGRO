#!/usr/bin/env node
/**
 * Une corridas del benchmark en un solo archivo.
 * Uso: node bench/unir.cjs salida.json escritorio.json celular.json [--ruta-celular=a.json] [--ruta-escritorio=b.json]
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

const notas = [];
for (const perfil of ['celular', 'escritorio']) {
  const f = opt[`ruta-${perfil}`];
  if (!f || !merged.perfiles[perfil]) continue;
  const ruta = JSON.parse(fs.readFileSync(f, 'utf8')).perfiles[perfil];
  const p = merged.perfiles[perfil];
  const esRuta = (r) => r.accion.startsWith('ruta: ') && !r.accion.startsWith('ruta: órbita');
  p.acciones = [...p.acciones.filter((r) => !esRuta(r)), ...ruta.acciones.filter(esRuta).map((r) => ({ ...r, corrida: 'solo ruta (mismo build y perfil)' }))];
  p.resumen = resumen(p);
  notas.push(`${perfil}: la sección de la Ruta viene de una corrida aparte (--solo=ruta, mismo build y perfil)`);
}
if (notas.length) merged.meta.nota = notas.join('; ') + '. En la corrida completa la Ruta se había recorrido con el paso "Tu marca" activo (camión estacionado) o, en escritorio, sin tiempo para completar el ciclo con dibujo por software.';
fs.writeFileSync(out, JSON.stringify(merged, null, 2) + '\n');
console.log(`Guardado en ${out}`);
