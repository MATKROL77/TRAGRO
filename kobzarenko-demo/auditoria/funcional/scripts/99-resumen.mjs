// Suma las verificaciones de todas las tandas válidas (sin navegador). Uso: node 99-resumen.mjs
import fs from 'node:fs';
import path from 'node:path';
import { RES } from './lib.mjs';
const TANDAS = [
  ['00-oraculo', 'Oráculo propio vs `pricing.checks` del JSON'],
  ['10-matriz', '1 · Matriz modelo × paso × control, clics reales (7 modelos)'],
  ['11-links', '1 · Links compartidos: 131 URLs recargadas en contexto limpio'],
  ['20-modales', '2 · Modales y menús con teclado (4 tamaños de ventana)'],
  ['30-summary-share', '3 · Summary, Copy y Share (21 configuraciones)'],
  ['40-comparador', '4 · Comparador'],
  ['45-repro', '3/4/9 · Reproducciones: comparador Load/Remove, portapapeles, dimensiones'],
  ['46-comparador-carga', '4 · Reproducción: aviso al cargar una guardada (pasada 2 cortada)'],
  ['50-visor', '5 · Barra del visor y «See it in action»'],
  ['55-visor-extra', '5 · Visor: tractor oculto verificado por imagen'],
  ['60a-urls', '6 · URLs inválidas (46 casos) y rutas raras'],
  ['60b-robustez-all', '6 · Storage bloqueado/lleno/basura, chunk 404, contexto WebGL, offline, red lenta'],
  ['60b-robustez-motion', '6 · prefers-reduced-motion (repetición)'],
  ['60c-sinwebgl-pestanas', '6 · Sin WebGL y 8 pestañas'],
  ['70-form', '7 · Formulario de pedido (todo interceptado)'],
  ['75-envio-real', '7 · Envíos reales (2) y validación del servidor'],
  ['80-movil', '8 · Celular: iPhone 13 y 320/360/390/412 px con toques'],
  ['85-repro-movil', '8 · Reproducción: toques con aviso visible'],
  ['90-tech', '9 · Datos técnicos vs JSON, modelo por modelo'],
  ['100-aleatorio-run1', '10 · Al azar con semilla: 300 selecciones (las 100 recorridas con clics quedaron sin completar)'],
  ['110-a11y', '11 · Accesibilidad: axe-core, contraste, foco, roles, zoom'],
  ['115-a11y-repro', '11 · Reproducciones de accesibilidad'],
  ['120-cabeceras', '12 · Cabeceras y privacidad'],
];
let tot = 0, fail = 0; const rows = [];
for (const [name, label] of TANDAS) {
  const p = path.join(RES, name + '.json');
  if (!fs.existsSync(p)) { rows.push(`| ${label} | \`${name}\` | — | — | no hay resultado |`); continue; }
  const r = JSON.parse(fs.readFileSync(p, 'utf8'));
  tot += r.checks; fail += r.failed;
  rows.push(`| ${label} | \`${name.replace('-all', '').replace('-run1', '')}\` | ${r.checks.toLocaleString('es-AR')} | ${r.failed.toLocaleString('es-AR')} | ${r.seconds} s |`);
}
console.log('| Tanda (ítem de la matriz) | Script | Verificaciones | No pasaron | Duración |\n|---|---|---:|---:|---:|');
console.log(rows.join('\n'));
console.log(`| **Total** | | **${tot.toLocaleString('es-AR')}** | **${fail.toLocaleString('es-AR')}** | |`);
