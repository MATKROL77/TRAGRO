/// <reference types="vitest" />
import { defineConfig, type Plugin } from 'vitest/config';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { validateConfig } from './src/config/validate';
import type { FiboConfig, UiTree } from './src/config/types';

const CONFIG_PATH = resolve(__dirname, 'src/config/fibo-collect-config.json');
const readConfig = () => JSON.parse(readFileSync(CONFIG_PATH, 'utf8')) as FiboConfig;

/** Campos que solo documentan el origen del dato: no viajan al cliente. */
const STRIP_KEYS = new Set(['ref', 'method', 'note', 'method_es', 'basis_es', 'definition_es', 'description_es', 'sources', 'anchors', 'alternatives', 'demo_additions', 'demo_copy_note', 'status_legend', 'page_citation_note', 'single_source_of_truth', 'collect_package_breakdown', 'fx_assumptions', 'model_reason', 'unit_prices', 'base_includes', 'range_source', 'collect_range', 'applications']);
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
function uiText(cfg: FiboConfig, path: string): string {
  let cur: string | UiTree | undefined = cfg.ui;
  for (const k of path.split('.')) cur = typeof cur === 'object' ? cur[k] : undefined;
  if (typeof cur !== 'string') throw new Error(`index.html usa un texto inexistente: ui.${path}`);
  return cur;
}

/** Valida el JSON (el build falla si no es válido) y lo adelgaza para el cliente. */
function fiboConfig(): Plugin {
  return {
    name: 'fibo-config',
    enforce: 'pre',
    buildStart() {
      this.addWatchFile(CONFIG_PATH);
      const errors = validateConfig(readConfig());
      if (errors.length) this.error(`fibo-collect-config.json inválido:\n- ${errors.join('\n- ')}`);
    },
    transform(code, id, options) {
      if (!id.endsWith('fibo-collect-config.json') || options?.ssr) return;
      if (process.env.VITEST) return;
      return { code: JSON.stringify(strip(JSON.parse(code))), map: null };
    },
  };
}

/** Textos y colores del shell desde el JSON: %ui.app.title% y %brand-css%. */
function shellFromConfig(): Plugin {
  return {
    name: 'fibo-shell',
    transformIndexHtml: {
      order: 'pre',
      handler(html) {
        const cfg = readConfig();
        const b = cfg.colors.brand;
        const v = cfg.visual_details.colors;
        const vars = Object.entries(b).map(([k, c]) => `--c-${k.replace(/_/g, '-')}:${c.hex}`).join(';')
          + `;--c-scene-bg:${v.background};--c-paint:${cfg.colors.materials.plant_paint.hex}`;
        const logo = readFileSync(resolve(__dirname, 'src/assets/brand/fibointercon_globe-square.min.svg'), 'utf8')
          .replace(/cls-/g, 'fibo-logo-')
          .replace(/ id="[^"]*"| data-name="[^"]*"/g, '')
          .replace('<svg ', '<svg aria-hidden="true" focusable="false" ');
        return html
          .replace('%brand-css%', `:root{${vars}}`)
          .replaceAll('%logo-svg%', () => logo)
          .replace(/%ui\.([\w.]+)%/g, (_m, p: string) => esc(uiText(cfg, p)));
      },
    },
  };
}

/** CSS crítico inline: el CSS entero (≤ 20 KB gzip) va dentro del HTML. */
function inlineCss(): Plugin {
  return {
    name: 'fibo-inline-css',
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
        }
      }
      html.source = src;
    },
  };
}

/** Service worker con precache versionado del build. */
function serviceWorker(): Plugin {
  return {
    name: 'fibo-sw',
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
  plugins: [fiboConfig(), shellFromConfig(), inlineCss(), serviceWorker()],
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
