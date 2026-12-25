/** Configuración válida al azar (repetible) de un tipo, para pruebas de cobertura. */
import { groupsForType, optionsFor, ralColors, rangeFor } from '@/core/catalog';
import { applyChange, defaultConfig } from '@/core/rules';
import type { Config, TypeId, Value } from '@/core/types';

/** Números al azar repetibles. */
function rng(seed: number): () => number {
  let s = seed;
  return () => ((s = (s * 48271) % 2147483647) / 2147483647);
}

export function randomConfig(tipo: TypeId, seed: number): Config {
  const r = rng(seed);
  let cfg = defaultConfig(tipo);
  for (const g of groupsForType(tipo)) {
    let v: Value | undefined;
    if (g.tipo === 'seleccion') {
      const o = optionsFor(g, tipo);
      v = o[Math.floor(r() * o.length)].id;
    } else if (g.tipo === 'interruptor') v = r() > 0.4;
    else if (g.tipo === 'cantidad') v = Math.floor(r() * ((g.max ?? 1) + 1));
    else if (g.tipo === 'rango') {
      const d = rangeFor(tipo, g.id);
      if (d) v = d.min + r() * (d.max - d.min);
    }
    if (v !== undefined) cfg = applyChange(cfg, g.id, v).config;
  }
  cfg.colores = { chasis: ralColors[Math.floor(r() * ralColors.length)].codigo, caja: ralColors[Math.floor(r() * ralColors.length)].codigo };
  cfg.logo = { ...cfg.logo, data: r() > 0.5 ? 'data:image/png;base64,AAAA' : null };
  cfg.texto = { ...cfg.texto, valor: r() > 0.5 ? 'Transporte' : '' };
  return cfg;
}
