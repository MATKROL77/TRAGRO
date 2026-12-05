/**
 * Los cuatro tipos originales (tolva, batea, plataforma, furgón) no cambian: precio, ficha,
 * validaciones legales y geometría se comparan contra una referencia tomada antes de sumar
 * los tipos nuevos. Regenerar (solo si un cambio en ellos es intencional): ACTUALIZAR=1 npx vitest run regresion
 */
import { describe, expect, it } from 'vitest';
import * as fs from 'node:fs';
import * as path from 'node:path';
import * as THREE from 'three';
import { EQUIP_GROUP_IDS, groupsForType, optionsFor } from '@/core/catalog';
import { priceBreakdown } from '@/core/pricing';
import { applyChange, defaultConfig } from '@/core/rules';
import { computeSpecs } from '@/core/specs';
import type { Config, TypeId } from '@/core/types';
import { buildTrailer } from '@/three/model';
import type { MaterialSet } from '@/three/materials';

const FILE = path.resolve(__dirname, 'fixtures', 'tipos-originales.json');
const ORIGINALES: TypeId[] = ['tolva', 'batea', 'plataforma', 'furgon'];
const mat = new THREE.MeshBasicMaterial();
const mats = new Proxy({}, { get: () => mat }) as unknown as MaterialSet;

/** Una configuración por opción de cada grupo (más las de por defecto). */
function variants(): [string, Config][] {
  const out: [string, Config][] = [];
  for (const tipo of ORIGINALES) {
    const base = defaultConfig(tipo);
    out.push([`${tipo}`, base]);
    for (const g of groupsForType(tipo)) {
      if (g.tipo === 'seleccion') for (const o of optionsFor(g, tipo)) out.push([`${tipo}.${g.id}=${o.id}`, applyChange(base, g.id, o.id).config]);
      else if (g.tipo === 'interruptor') out.push([`${tipo}.${g.id}=on`, applyChange(base, g.id, true).config]);
      else if (g.tipo === 'cantidad') out.push([`${tipo}.${g.id}=${g.max ?? 1}`, applyChange(base, g.id, g.max ?? 1).config]);
      else if (g.tipo === 'rango') for (const v of [-100, 100]) out.push([`${tipo}.${g.id}=${v}`, applyChange(base, g.id, v).config]);
    }
  }
  return out;
}

function geoHash(cfg: Config): string {
  const m = buildTrailer(cfg, mats);
  let h = 0;
  let n = 0;
  for (const [k, mesh] of [...m.buckets.entries()].sort((a, b) => a[0].localeCompare(b[0]))) {
    const p = mesh.geometry.getAttribute('position');
    for (let i = 0; i < p.count; i += 7) h = (h * 31 + Math.round(p.getX(i) * 1000) + Math.round(p.getY(i) * 1000) * 3 + Math.round(p.getZ(i) * 1000) * 7) % 2147483647;
    n += p.count;
    h = (h * 17 + k.length) % 2147483647;
  }
  m.dispose();
  return `${n}:${h}:${m.stats.triangles}`;
}

function snapshot(): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [name, cfg] of variants()) {
    const p = priceBreakdown(cfg);
    const s = computeSpecs(cfg);
    // El equipamiento agregado (equipamiento.json) suma claves propias en su valor de serie: no cuentan.
    const sel = Object.fromEntries(Object.entries(cfg.sel).filter(([k]) => !EQUIP_GROUP_IDS.includes(k)));
    out[name] = {
      sel,
      precio: Math.round(p.totalUsd * 100) / 100,
      lineas: p.lines.map((l) => [l.key, Math.round(l.usd * 100) / 100, l.label.es]),
      specs: JSON.parse(JSON.stringify(s)),
    };
  }
  for (const tipo of ORIGINALES) out[`geo.${tipo}`] = geoHash(defaultConfig(tipo));
  const sider = applyChange(defaultConfig('furgon'), 'variante', 'sider').config;
  out['geo.sider'] = geoHash(sider);
  out['geo.tolva3'] = geoHash(applyChange(applyChange(defaultConfig('tolva'), 'bocas', '3').config, 'largo', 11.5).config);
  return out;
}

describe('tipos originales sin cambios', () => {
  it('precio, ficha, validaciones y geometría iguales a la referencia', () => {
    const now = snapshot();
    if (process.env.ACTUALIZAR === '1' || !fs.existsSync(FILE)) {
      fs.writeFileSync(FILE, JSON.stringify(now));
      return;
    }
    const ref = JSON.parse(fs.readFileSync(FILE, 'utf8')) as Record<string, unknown>;
    // Precio, ficha y validaciones: idénticos siempre. La geometría (claves geo.*) solo cambia con
    // mejoras visuales pedidas a propósito, y entonces se regenera la referencia.
    for (const k of Object.keys(ref)) expect([k, now[k]]).toEqual([k, ref[k]]);
  }, 120000);
});
