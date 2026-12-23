/// <reference types="vitest" />
import { defineConfig, type Plugin } from 'vitest/config';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { validateConfig } from './src/config/validate';
import type { KzConfig, UiTree } from './src/config/types';

const CONFIG_PATH = resolve(__dirname, 'src/config/kobzarenko-config.json');
const readConfig = () => JSON.parse(readFileSync(CONFIG_PATH, 'utf8')) as KzConfig;

/** Campos que solo documentan el origen del dato: no viajan al cliente. */
const STRIP_KEYS = new Set(['note', 'basis', 'source', 'sources', 'status_legend', 'availability_note', 'rear_units_published', 'checks', 'scope', 'demo_additions', 'legal_name', 'fonts', 'logo']);
function strip(v: unknown, depth = 0): unknown {
  if (Array.isArray(v)) return v.map((x) => strip(x, depth + 1));
  if (v && typeof v === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, x] of Object.entries(v)) {
      if (depth === 0 && k === 'ui') out[k] = x; // los textos de interfaz viajan completos
      else if (!STRIP_KEYS.has(k)) out[k] = strip(x, depth + 1);
    }
    return out;
  }
  return v;
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
function uiText(cfg: KzConfig, path: string): string {
  let cur: string | UiTree | undefined = cfg.ui;
  for (const k of path.split('.')) cur = typeof cur === 'object' ? cur[k] : undefined;
  if (typeof cur !== 'string') throw new Error(`index.html usa un texto inexistente: ui.${path}`);
  return cur;
}

/** Valida el JSON (el build falla si no es válido) y lo adelgaza para el cliente. */
function kzConfig(): Plugin {
  return {
    name: 'kz-config',
    enforce: 'pre',
    buildStart() {
      this.addWatchFile(CONFIG_PATH);
      const errors = validateConfig(readConfig());
      if (errors.length) this.error(`kobzarenko-config.json inválido:\n- ${errors.join('\n- ')}`);
    },
    transform(code, id, options) {
      if (!id.endsWith('kobzarenko-config.json') || options?.ssr) return;
      if (process.env.VITEST) return;
      return { code: JSON.stringify(strip(JSON.parse(code))), map: null };
    },
  };
}

/** Textos y colores del shell desde el JSON: %ui.app.title% y %brand-css%. */
function shellFromConfig(): Plugin {
  return {
    name: 'kz-shell',
    transformIndexHtml: {
      order: 'pre',
      handler(html) {
        const cfg = readConfig();
        let logoN = 0;
        const v = cfg.visual_details.colors;
        const vars = Object.entries(cfg.theme).map(([k, c]) => `--c-${k}:${c}`).join(';')
          + `;--c-scene-bg:${v.background};--c-paint:${cfg.shared.paint.body.screen}`;
        const logo = readFileSync(resolve(__dirname, 'src/assets/brand/kobzarenko-logo.min.svg'), 'utf8')
          .replace('<svg ', '<svg aria-hidden="true" focusable="false" ');
        return html
          .replace('%brand-css%', `:root{${vars}}`)
          .replaceAll('%logo-svg%', () => logo.replaceAll('clipPath18', `kz-logo-clip-${logoN++}`))
          .replace(/%ui\.([\w.]+)%/g, (_m, p: string) => esc(uiText(cfg, p)));
      },
    },
  };
}

/** CSS crítico inline: el CSS entero (≤ 20 KB gzip) va dentro del HTML. */
function inlineCss(): Plugin {
  const inlined: string[] = [];
  return {
    name: 'kz-inline-css',
    apply: 'build',
    enforce: 'post',
    generateBundle(_o, bundle) {
      const html = bundle['index.html'];
      if (!html || html.type !== 'asset') return;
      let src = String(html.source);
      for (const [name, file] of Object.entries(bundle)) {
        if (file.type !== 'asset' || !name.endsWith('.css')) continue;
        const tag = new RegExp(`<link rel="stylesheet"[^>]*href="/${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}"[^>]*>`);
        if (tag.test(src)) {
          src = src.replace(tag, () => `<style>${String(file.source)}</style>`);
          delete bundle[name];
          inlined.push(name);
        }
      }
      html.source = src;
    },
    // Los import() listan la hoja entre lo que precargan (Vite lo escribe después de generateBundle). Ya no existe
    // como archivo: en su lugar va el propio chunk de entrada, que ya está cargado, y el navegador no pide nada.
    writeBundle(o, bundle) {
      const entry = Object.values(bundle).find((c) => c.type === 'chunk' && c.isEntry);
      if (!entry || !o.dir) return;
      for (const c of Object.values(bundle)) {
        if (c.type !== 'chunk') continue;
        const file = resolve(o.dir, c.fileName);
        let code = readFileSync(file, 'utf8'), changed = false;
        for (const name of inlined) if (code.includes(`"${name}"`)) { code = code.split(`"${name}"`).join(`"${entry.fileName}"`); changed = true; }
        if (changed) writeFileSync(file, code);
      }
    },
  };
}

/** Service worker con precache versionado del build. */
function serviceWorker(): Plugin {
  return {
    name: 'kz-sw',
    apply: 'build',
    enforce: 'post',
    generateBundle(_o, bundle) {
      const files = Object.keys(bundle).filter((f) => !f.endsWith('.map') && f !== 'index.html' && !f.startsWith('.vite') && f !== 'robots.txt' && f !== '_headers');
      const precache = ['/', ...files.map((f) => `/${f}`)];
      const version = createHash('sha256').update(precache.join('|') + JSON.stringify(Object.values(bundle).map((b) => (b.type === 'chunk' ? b.code.length : String(b.source).length)))).digest('hex').slice(0, 12);
      const template = readFileSync(resolve(__dirname, 'src/sw-template.js'), 'utf8');
      this.emitFile({
        type: 'asset',
        fileName: 'sw.js',
        source: template.replace('__VERSION__', version).replace('__PRECACHE__', JSON.stringify(precache)),
      });
    },
  };
}

export default defineConfig({
  plugins: [kzConfig(), shellFromConfig(), inlineCss(), serviceWorker()],
  build: {
    target: 'es2022',
    manifest: true,
    modulePreload: { polyfill: false },
    assetsInlineLimit: 0,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/three/examples/jsm/postprocessing/') || id.includes('node_modules/three/examples/jsm/shaders/') || id.includes('node_modules/three/examples/jsm/math/SimplexNoise')) return 'three-post';
          if (id.includes('node_modules/three/examples/')) return 'three-addons';
          if (id.includes('node_modules/three/')) return 'three';
          return undefined;
        },
      },
    },
  },
  test: {
    include: ['tests/**/*.test.ts'],
    environment: 'node',
  },
});
