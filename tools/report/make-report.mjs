#!/usr/bin/env node
/**
 * Página antes/después del reporte de realismo (Parte E):
 *   node tools/report/make-report.mjs --dir reports/realism-2026-11-28 --before bench/results-A.json --after bench/results-B.json
 * Lee <dir>/antes/*.png, <dir>/despues/*.png, <dir>/cad/*.png y los resultados del benchmark, y escribe <dir>/index.html
 * (imágenes con rutas relativas: se abre directo desde la carpeta o desde el deploy).
 */
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const args = process.argv.slice(2);
const opt = (k, d) => (args.includes(`--${k}`) ? args[args.indexOf(`--${k}`) + 1] : d);
const DIR = opt('dir', 'reports/realism-2026-11-28');
const before = opt('before');
const after = opt('after');
const notes = opt('notes', join(DIR, 'notas.md'));

const SHOTS = [
  ['1-estudio-34', 'Estudio 3/4, refinado, sin hotspots'],
  ['2-cuerpo-de-cerca', 'Cuerpo de siembra de cerca'],
  ['3-tolva-central', 'Tolva central con calcos'],
  ['4-campo-tractor', 'Campo sembrando, con tractor'],
  ['5-ruta-plegada', 'Ruta, plegada'],
  ['6-resumen', 'Resumen'],
];
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');

function benchTable() {
  if (!before || !after || !existsSync(before) || !existsSync(after)) return '<p class="muted">Sin resultados de benchmark.</p>';
  const A = JSON.parse(readFileSync(before, 'utf8'));
  const B = JSON.parse(readFileSync(after, 'utf8'));
  const sum = (acts, f) => acts.reduce((s, a) => s + (f(a) ?? 0), 0);
  const mx = (acts, f) => acts.reduce((s, a) => Math.max(s, f(a) ?? 0), 0);
  let html = '';
  for (const ra of A.runs) {
    const rb = B.runs.find((r) => r.profile === ra.profile);
    if (!rb) continue;
    const rows = [
      ['Primer cuadro con la máquina', `${ra.load.firstModelFrameMs} ms`, `${rb.load.firstModelFrameMs} ms`],
      ['Transferido hasta ver la máquina', `${(ra.load.transferredBytesUntilModel / 1048576).toFixed(2)} MB`, `${(rb.load.transferredBytesUntilModel / 1048576).toFixed(2)} MB`],
      ['Programas de shader compilados durante las acciones', sum(ra.actions, (a) => Math.max(0, a.newPrograms)), sum(rb.actions, (a) => Math.max(0, a.newPrograms))],
      ['Compilación de shaders (total)', `${sum(ra.actions, (a) => a.gl?.compile?.ms).toFixed(0)} ms`, `${sum(rb.actions, (a) => a.gl?.compile?.ms).toFixed(0)} ms`],
      ['Subida de texturas (total)', `${sum(ra.actions, (a) => a.gl?.texture?.ms).toFixed(0)} ms`, `${sum(rb.actions, (a) => a.gl?.texture?.ms).toFixed(0)} ms`],
      ['Draw calls / triángulos (último cuadro medido)', `${ra.drawStatsLastFrame?.calls} / ${(ra.drawStatsLastFrame?.triangles / 1000).toFixed(0)} k`, `${rb.drawStatsLastFrame?.calls} / ${(rb.drawStatsLastFrame?.triangles / 1000).toFixed(0)} k`],
      ['fps promedio (todas las acciones, sin GPU)', (sum(ra.actions, (a) => a.fpsAvg) / ra.actions.length).toFixed(1), (sum(rb.actions, (a) => a.fpsAvg) / rb.actions.length).toFixed(1)],
      ['Cuadro máximo (peor acción)', `${ra.summary.maxFrameMs} ms (${esc(ra.summary.worstAction)})`, `${rb.summary.maxFrameMs} ms (${esc(rb.summary.worstAction)})`],
      ['Tarea larga máxima', `${mx(ra.actions, (a) => a.longestTaskMs).toFixed(0)} ms`, `${mx(rb.actions, (a) => a.longestTaskMs).toFixed(0)} ms`],
    ];
    html += `<h3>${esc(ra.profile)}${ra.cpuThrottle > 1 ? ` (CPU ${ra.cpuThrottle}× más lenta)` : ''}</h3><table><thead><tr><th>Métrica</th><th>Antes</th><th>Después</th></tr></thead><tbody>${rows.map((r) => `<tr><td>${r[0]}</td><td>${r[1]}</td><td>${r[2]}</td></tr>`).join('')}</tbody></table>`;
    html += `<details><summary>Por acción (fps prom. / p1 / cuadro máx. / llamadas de dibujo / tarea larga máx.)</summary><table><thead><tr><th>Acción</th><th>Antes</th><th>Después</th></tr></thead><tbody>`;
    for (const a of ra.actions) {
      const b = rb.actions.find((x) => x.action === a.action);
      if (!b) continue;
      const f = (x) => `${x.fpsAvg ?? '–'} / ${x.fpsP1 ?? '–'} / ${x.maxFrameMs ?? '–'} ms / ${x.gl?.draw?.calls ?? '–'} / ${x.longestTaskMs ?? '–'} ms`;
      html += `<tr><td>${esc(a.action)}</td><td>${f(a)}</td><td>${f(b)}</td></tr>`;
    }
    html += '</tbody></table></details>';
  }
  return html;
}

const has = (sub, f) => existsSync(join(DIR, sub, f));
let pairs = '';
for (const prof of ['desktop', 'mobile']) {
  pairs += `<h2>${prof === 'desktop' ? 'Escritorio 1920×1080' : 'Celular 390×844'}</h2>`;
  for (const [id, title] of SHOTS) {
    const f = `${prof}-${id}.png`;
    if (!has('antes', f) && !has('despues', f)) continue;
    pairs += `<figure class="cmp ${prof}"><figcaption>${title}</figcaption><div class="ba" style="--p:50%">
      <img src="despues/${f}" alt="${title}, después" loading="lazy"><div class="before"><img src="antes/${f}" alt="${title}, antes" loading="lazy"></div>
      <input type="range" min="0" max="100" value="50" aria-label="Antes / después"><span class="tag l">Antes</span><span class="tag r">Después</span></div></figure>`;
  }
}
let cad = '';
if (existsSync(join(DIR, 'cad'))) {
  const imgs = readdirSync(join(DIR, 'cad')).filter((f) => /\.(png|jpg)$/.test(f)).sort();
  cad = imgs.map((f) => `<figure><img src="cad/${f}" alt="${f}" loading="lazy"><figcaption>${esc(f.replace(/\.(png|jpg)$/, '').replace(/^\d+-/, '').replace(/-/g, ' '))}</figcaption></figure>`).join('');
}
/** Markdown mínimo: títulos, párrafos, listas (anidadas, con viñeta o numeradas), **negrita** y `código`. */
function md(src) {
  const inline = (t) => esc(t).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/`([^`]+)`/g, '<code>$1</code>');
  let out = '';
  const stack = [];
  const close = (lvl) => {
    while (stack.length > lvl) out += `</li></${stack.pop()}>`;
  };
  for (const line of src.split('\n')) {
    const m = line.match(/^(\s*)(- |\d+\. )(.*)$/);
    if (m) {
      const lvl = Math.floor(m[1].length / 2) + 1;
      const tag = m[2] === '- ' ? 'ul' : 'ol';
      if (stack.length < lvl) {
        out += `<${tag}>`;
        stack.push(tag);
      } else {
        close(lvl);
        out += '</li>';
      }
      out += `<li>${inline(m[3])}`;
      continue;
    }
    close(0);
    if (/^#+\s/.test(line)) out += `<h2>${inline(line.replace(/^#+\s*/, ''))}</h2>`;
    else if (line.trim()) out += `<p>${inline(line)}</p>`;
  }
  close(0);
  return out;
}
const notesHtml = existsSync(notes) ? md(readFileSync(notes, 'utf8')) : '';

const html = `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta.action="viewport" content="width=device-width,initial-scale=1">
<title>Realismo: antes y después</title>
<style>
:root{--bg:#f6f4f0;--ink:#1b2747;--muted:#6b7280;--card:#fff;--line:#e5e1d8}
@media (prefers-color-scheme:dark){:root:not([data-theme=light]){--bg:#14171c;--ink:#e8ecf3;--muted:#9aa3af;--card:#1d2128;--line:#2c323b}}
body{margin:0;background:var(--bg);color:var(--ink);font:15px/1.5 system-ui,-apple-system,Segoe UI,Roboto,sans-serif}
main{max-width:1200px;margin:0 auto;padding:24px 16px 64px}
h1{font-size:28px;margin:0 0 4px}h2{margin:40px 0 12px;font-size:21px}h3{margin:20px 0 8px}
.muted{color:var(--muted)}
.cmp{margin:0 0 28px}.cmp figcaption{font-weight:600;margin-bottom:6px}
.ba{position:relative;overflow:hidden;border-radius:10px;border:1px solid var(--line);background:#ddd;line-height:0}
.ba img{width:100%;display:block}.ba .before{position:absolute;inset:0;width:var(--p);overflow:hidden;border-right:2px solid #fff}
.ba .before img{width:auto;height:100%;max-width:none}
.cmp.mobile .ba{max-width:420px}
.ba input{position:absolute;inset:0;width:100%;height:100%;opacity:0;cursor:ew-resize;margin:0}
.tag{position:absolute;top:10px;padding:2px 10px;border-radius:999px;background:rgba(0,0,0,.6);color:#fff;font:600 12px/20px system-ui;pointer-events:none}.tag.l{left:10px}.tag.r{right:10px}
table{border-collapse:collapse;width:100%;background:var(--card);border-radius:8px;overflow:hidden;margin:8px 0 16px}
code{font:13px ui-monospace,monospace;background:var(--card);padding:1px 5px;border-radius:4px;border:1px solid var(--line)}
th,td{padding:7px 10px;border-bottom:1px solid var(--line);text-align:left;font-variant-numeric:tabular-nums}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(320px,1fr));gap:16px}.grid figure{margin:0}.grid img{width:100%;border-radius:8px;border:1px solid var(--line)}
details{margin:6px 0 20px}summary{cursor:pointer;color:var(--muted)}
</style></head><body><main>
<h1>Realismo del configurador: antes y después</h1>
<p class="muted">Geometría propia: generador paramétrico en Blender + importador CAD. Arrastrá sobre cada imagen para comparar.</p>
${notesHtml}
${pairs}
<h2>Prueba de punta a punta del importador CAD</h2>
<p class="muted">STEP generado a partir del cuerpo de siembra del propio generador (4 cuerpos a 0,70 m + tubo + 2 bulones internos ocultos) → <code>npm run cad:import</code> → configurador con <code>?brand=cliente-demo</code>.</p>
<div class="grid">${cad}</div>
<h2>Benchmark (mismo entorno, sin GPU: sirven compilaciones, subidas, tareas largas y peso)</h2>
${benchTable()}
</main><script>
for (const ba of document.querySelectorAll('.ba')) {
  const r = ba.querySelector('input');
  const bimg = ba.querySelector('.before img');
  const fit = () => (bimg.style.width = ba.clientWidth + 'px');
  new ResizeObserver(fit).observe(ba); fit();
  r.addEventListener('input', () => ba.style.setProperty('--p', r.value + '%'));
}
</script></body></html>`;
writeFileSync(join(DIR, 'index.html'), html);
console.log(`✓ ${join(DIR, 'index.html')}`);
