// Servidor de archivos estáticos embebidos (ver scripts/embed-assets.mjs).
import { ASSETS } from './assets.generated';

/** b64: embebido en el módulo. kv: clave en el namespace ASSETS_KV (archivos pesados). */
export interface EmbeddedAsset { type: string; etag: string; immutable: boolean; b64?: string; kv?: string }

const decoded = new Map<string, Uint8Array>();
function bytes(path: string, a: EmbeddedAsset): Uint8Array {
  let b = decoded.get(path);
  if (!b) {
    const bin = atob(a.b64 ?? '');
    b = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) b[i] = bin.charCodeAt(i);
    decoded.set(path, b);
  }
  return b;
}

export const COMMON_HEADERS: Record<string, string> = {
  'X-Robots-Tag': 'noindex, nofollow',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
};

export function hasEmbeddedAssets(): boolean {
  return Object.keys(ASSETS).length > 0;
}

/** Sirve un archivo embebido o de KV; rutas sin extensión caen en index.html (SPA). */
export async function serveEmbedded(request: Request, kv?: KVNamespace): Promise<Response> {
  const url = new URL(request.url);
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    return new Response('Method Not Allowed', { status: 405, headers: { Allow: 'GET, HEAD', ...COMMON_HEADERS } });
  }
  let path = url.pathname === '/' ? '/index.html' : url.pathname;
  let asset = ASSETS[path];
  if (!asset && !/\.[a-z0-9]+$/i.test(path)) { path = '/index.html'; asset = ASSETS[path]; }
  if (!asset) return new Response('Not found', { status: 404, headers: { 'Content-Type': 'text/plain; charset=utf-8', ...COMMON_HEADERS } });

  const headers: Record<string, string> = {
    'Content-Type': asset.type,
    ETag: asset.etag,
    'Cache-Control': asset.immutable ? 'public, max-age=31536000, immutable' : 'no-cache',
    ...COMMON_HEADERS,
  };
  if (path === '/sw.js') headers['Service-Worker-Allowed'] = '/';
  if (asset.kv) headers['Cache-Control'] = 'public, max-age=604800';
  if (request.headers.get('If-None-Match') === asset.etag) return new Response(null, { status: 304, headers });
  if (asset.kv) {
    if (!kv) return new Response('Not found', { status: 404, headers: { 'Content-Type': 'text/plain; charset=utf-8', ...COMMON_HEADERS } });
    const body = request.method === 'HEAD' ? null : await kv.get(asset.kv, 'arrayBuffer');
    if (request.method !== 'HEAD' && !body) return new Response('Not found', { status: 404, headers: { 'Content-Type': 'text/plain; charset=utf-8', ...COMMON_HEADERS } });
    return new Response(body, { status: 200, headers });
  }
  return new Response(request.method === 'HEAD' ? null : bytes(path, asset), { status: 200, headers });
}
