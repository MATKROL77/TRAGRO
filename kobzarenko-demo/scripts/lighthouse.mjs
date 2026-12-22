// Lighthouse (mobile por defecto) contra una URL. Uso: node scripts/lighthouse.mjs [url] [--desktop]
// En este contenedor no hay GPU: los tiempos son peores que en un equipo real (sirven para comparar).
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync } from 'node:fs';

const url = process.argv.find((a) => a.startsWith('http')) ?? 'https://kobzarenko-tzp-demo.matiascolimodio.workers.dev/';
const desktop = process.argv.includes('--desktop');
const chrome = process.env.CHROME_PATH ?? '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome';
mkdirSync('docs/lighthouse', { recursive: true });
const out = `docs/lighthouse/${desktop ? 'desktop' : 'mobile'}.json`;
execFileSync('node', ['node_modules/lighthouse/cli/index.js', url, `--chrome-path=${chrome}`,
  '--chrome-flags=--headless=new --no-sandbox --use-gl=angle --use-angle=swiftshader --enable-unsafe-swiftshader',
  '--only-categories=performance,accessibility,best-practices', '--output=json', `--output-path=${out}`, '--quiet',
  ...(desktop ? ['--preset=desktop'] : [])], { stdio: 'inherit' });
const r = JSON.parse(readFileSync(out, 'utf8'));
const scores = Object.fromEntries(Object.entries(r.categories).map(([k, v]) => [k, Math.round(v.score * 100)]));
console.log(desktop ? 'Desktop' : 'Mobile', scores);
for (const k of ['first-contentful-paint', 'largest-contentful-paint', 'total-blocking-time', 'cumulative-layout-shift', 'speed-index']) console.log(`  ${k}: ${r.audits[k].displayValue}`);
for (const [k, v] of Object.entries(r.audits)) if (v.score !== null && v.score < 0.9 && ['binary', 'numeric', 'metricSavings'].includes(v.scoreDisplayMode)) console.log(`  - ${k}: ${v.score} ${v.displayValue ?? ''}`);
