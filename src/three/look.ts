/**
 * Aspecto del semi según la configuración: colores de la pintura y la lona, y rotulado (logo y texto).
 * Lo usan el visor y el video automático, que muestra configuraciones intermedias sin tocar el estado.
 */
import type * as THREE from 'three';
import { groupDef, ral } from '@/core/catalog';
import type { Config } from '@/core/types';
import type { BuildCtx } from './build';
import { composeLivery, liveryTexture } from './livery';
import type { LiveryUniforms } from './materials';

function lonaHex(id: unknown): string {
  const opt = groupDef('colorLona')?.opciones?.find((o) => o.id === id);
  return opt?.hex ?? '#1b1c1e';
}

/** Color del contenedor de muestra del portacontenedor. */
function containerHex(id: unknown): string {
  return groupDef('colorContenedor')?.opciones?.find((o) => o.id === id)?.hex ?? '#1f4f8a';
}

/** Color del producto de la cisterna (se ve en la vista de corte). */
const LIQUID: Record<string, string> = { combustible: '#c7962a', agua: '#3d7fb6', leche: '#f0eee6', aceite: '#d9b336', quimico: '#62b45c' };

export function colorTargets(cfg: Config): { chasis: string; caja: string; lona: string; contenedor: string; liquido: string } {
  return { chasis: ral(cfg.colores.chasis).hex, caja: ral(cfg.colores.caja).hex, lona: lonaHex(cfg.sel.colorLona), contenedor: containerHex(cfg.sel.colorContenedor), liquido: LIQUID[String(cfg.sel.producto)] };
}

/** Color de fondo del lateral, sobre el que va el rotulado. */
function sideHex(cfg: Config): string {
  if (cfg.tipo === 'furgon' && cfg.sel.variante === 'sider') return lonaHex(cfg.sel.colorLona);
  return cfg.sel.colorContenedor !== undefined ? containerHex(cfg.sel.colorContenedor) : ral(cfg.colores.caja).hex;
}

/** Rotulado listo para el shader de pintura: texturas (null si no hay nada que dibujar) y dónde van. */
export interface Look {
  side: THREE.Texture | null;
  front: THREE.Texture | null;
  rect: [number, number, number, number];
  frontRect: [number, number, number, number] | null;
}

export async function composeLook(cfg: Config, livery: BuildCtx['livery'], aniso: number): Promise<Look> {
  const { logo, texto } = cfg;
  const [, , w, h] = livery.side;
  const front = livery.front;
  const baseHex = sideHex(cfg);
  const side = await composeLivery({ logo, texto, w, h, baseHex });
  const frontCanvas = logo.frente && front ? await composeLivery({ logo: { ...logo, x: 0, y: 0, escala: Math.min(1, logo.escala * 1.2) }, texto: null, w: front[2], h: front[3], baseHex }) : null;
  return {
    side: side ? liveryTexture(side, aniso) : null,
    front: frontCanvas ? liveryTexture(frontCanvas, aniso) : null,
    rect: livery.side,
    frontRect: front ?? null,
  };
}

export function setLook(u: LiveryUniforms, look: Look): void {
  u.uLivMap.value = look.side;
  u.uLivOn.value = look.side ? 1 : 0;
  u.uLivRect.value.set(...look.rect);
  u.uLivFrontMap.value = look.front;
  u.uLivFrontOn.value = look.front ? 1 : 0;
  if (look.frontRect) u.uLivFrontRect.value.set(...look.frontRect);
}
