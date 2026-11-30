/** Tipos nuevos: cisterna, térmico, portacontenedor y equipos montados. */
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { isTypeId } from '@/core/catalog';
import { ISO } from '@/core/equipo';
import { computeLayout } from '@/core/layout';
import { priceBreakdown } from '@/core/pricing';
import { applyChange, changeType, defaultConfig, optionState, sanitize } from '@/core/rules';
import { computeSpecs } from '@/core/specs';
import { BAFFLE_SPACING, compartmentLiters, compartments, parseReparto, setCompartment, tankGeometry } from '@/core/tank';
import type { Config, Value } from '@/core/types';
import { avisoText, checkTexts } from '@/lead/quote';
import { actionAllowedInRoute } from '@/ui/mainAction';
import { buildTrailer } from '@/three/model';
import type { MaterialSet } from '@/three/materials';

const set = (cfg: Config, ...pairs: [string, Value][]) => pairs.reduce((c, [k, v]) => applyChange(c, k, v).config, cfg);
const check = (cfg: Config, id: string) => computeSpecs(cfg).checks.find((c) => c.id === id)!;

describe('cisterna', () => {
  it('leche 45.000 L en 2 ejes: fuerza inoxidable con aislación y avisa cuántos litros entran', () => {
    const r = applyChange(defaultConfig('cisterna'), 'producto', 'leche');
    expect(r.notices.map((n) => n.id)).toContain('leche-requiere-inox');
    const cfg = set(r.config, ['capacidad', 45000], ['ejes', 'dos']);
    expect(cfg.sel.materialTanque).toBe('inox');
    expect(cfg.sel.aislacion).toBe(true);
    const c = check(cfg, 'carga');
    expect(c.level).toBe('bad');
    expect(c.msg).toBe('legal.cisterna.bad');
    expect(Number(c.params.litros)).toBeGreaterThan(10000);
    expect(Number(c.params.litros)).toBeLessThan(45000);
    const txt = checkTexts(cfg, 'es').find((x) => x.id === 'carga')!;
    expect(txt.message).toMatch(/^Con leche podés cargar hasta [\d.]+ litros/);
    expect(txt.title).toBe('Tanque lleno de leche');
  });

  it('químico en aluminio: se fuerza inoxidable con aviso y el aluminio queda bloqueado', () => {
    const alu = applyChange(defaultConfig('cisterna'), 'materialTanque', 'aluminio').config;
    expect(alu.sel.materialTanque).toBe('aluminio');
    const r = applyChange(alu, 'producto', 'quimico');
    expect(r.config.sel.materialTanque).toBe('inox');
    expect(r.notices.map((n) => n.id)).toContain('quimico-requiere-inox');
    const st = optionState(r.config, 'materialTanque', 'aluminio');
    expect(st.disabled).toBe(true);
    expect(st.motivo?.es).toMatch(/inoxidable/);
    // Desde un link manipulado tampoco queda en aluminio.
    expect(sanitize({ tipo: 'cisterna', sel: { producto: 'quimico', materialTanque: 'aluminio' } }).sel.materialTanque).toBe('inox');
  });

  it('el largo y el alto se calculan solos con la capacidad y la sección', () => {
    const a = set(defaultConfig('cisterna'), ['capacidad', 45000]);
    const b = set(defaultConfig('cisterna'), ['capacidad', 45000], ['aislacion', true]);
    expect(Number(a.sel.largo)).toBeGreaterThan(Number(defaultConfig('cisterna').sel.largo));
    // Con aislación se pierde sección interior: el tanque se alarga.
    expect(Number(b.sel.largo)).toBeGreaterThan(Number(a.sel.largo));
    const g = tankGeometry(a.sel);
    const V = (Math.PI / 4) * g.wi * g.hi * (g.shell + (4 / 3) * g.head);
    expect(V).toBeCloseTo(45, 1);
    // El usuario no lo puede mover a mano.
    expect(applyChange(a, 'largo', 9).config.sel.largo).toBe(a.sel.largo);
    expect(priceBreakdown(a).lines.some((l) => l.key === 'largo')).toBe(false);
    expect(priceBreakdown(a).lines.find((l) => l.key === 'capacidad')!.usd).toBe(Math.round(15000 * 1.25));
  });

  it('los litros por compartimento siempre suman la capacidad', () => {
    let cfg = set(defaultConfig('cisterna'), ['compartimentos', '4'], ['capacidad', 32000]);
    let sh = parseReparto(cfg.sel.reparto, 4);
    expect(compartmentLiters(sh, 32000).reduce((s, v) => s + v, 0)).toBe(32000);
    sh = setCompartment(sh, 1, 14000, 32000);
    cfg = applyChange(cfg, 'reparto', sh.join(',')).config;
    const liters = compartmentLiters(parseReparto(cfg.sel.reparto, 4), 32000);
    expect(liters[1]).toBeGreaterThan(13500);
    expect(liters.reduce((s, v) => s + v, 0)).toBe(32000);
    expect(Math.min(...liters)).toBeGreaterThanOrEqual(1000);
    // Al cambiar la capacidad se conservan las proporciones; al cambiar la cantidad, reparto parejo.
    const big = applyChange(cfg, 'capacidad', 40000).config;
    expect(big.sel.reparto).toBe(cfg.sel.reparto);
    expect(applyChange(cfg, 'compartimentos', '2').config.sel.reparto).toBe('500,500');
  });

  it('rompeolas automáticos: ninguno separado más de 1,5 m', () => {
    const cfg = set(defaultConfig('cisterna'), ['capacidad', 44000], ['compartimentos', '2']);
    const g = tankGeometry(cfg.sel);
    for (const c of compartments(g, cfg.sel)) {
      const pts = [c.x0, ...c.baffles, c.x1];
      for (let i = 1; i < pts.length; i++) expect(pts[i] - pts[i - 1]).toBeLessThanOrEqual(BAFFLE_SPACING + 1e-9);
    }
    expect(computeSpecs(cfg).taraKg).toBeGreaterThan(computeSpecs(set(cfg, ['capacidad', 20000])).taraKg);
  });
});

describe('furgón térmico', () => {
  it('congelado con panel de 60 mm: aviso técnico (no bloquea)', () => {
    const cfg = set(defaultConfig('termico'), ['temperatura', 'congelado'], ['espesorPanel', '60']);
    expect(cfg.sel.espesorPanel).toBe('60');
    const s = computeSpecs(cfg);
    expect(s.avisos?.map((a) => a.id)).toEqual(['panel']);
    expect(avisoText(s.avisos![0], 'es')).toMatch(/60 mm.*Congelado.*100 mm/);
    expect(computeSpecs(set(cfg, ['espesorPanel', '100'])).avisos).toEqual([]);
    // No es una validación legal: el semáforo no cambia por esto.
    expect(s.level).toBe('ok');
  });

  it('volumen útil y pallets bajan con paneles más gruesos', () => {
    const fino = computeSpecs(set(defaultConfig('termico'), ['espesorPanel', '60']));
    const grueso = computeSpecs(set(defaultConfig('termico'), ['espesorPanel', '120']));
    const pal = (s: typeof fino) => s.extra!.find((e) => e.key === 'pallets')!.value;
    expect(grueso.volumenM3!).toBeLessThan(fino.volumenM3!);
    expect(pal(grueso)).toBeLessThanOrEqual(pal(fino));
    expect(pal(fino)).toBeGreaterThanOrEqual(26);
  });
});

describe('portacontenedor', () => {
  it('twistlocks en las esquinas ISO', () => {
    const L = computeLayout(defaultConfig('portacontenedor'));
    const xs = [...new Set(L.containers!.twistlocks.map((t) => t.x))].sort((a, b) => a - b);
    expect(xs.length).toBe(2);
    expect(xs[1] - xs[0]).toBeCloseTo(ISO.len40 - 2 * ISO.cornerX, 6);
    expect(L.containers!.twistlocks.every((t) => Math.abs(Math.abs(t.z) - ISO.cornerZ) < 1e-9)).toBe(true);
    const two = computeLayout(set(defaultConfig('portacontenedor'), ['configContenedor', '2x20']));
    expect(two.containers!.twistlocks.length).toBe(8);
    expect(two.containers!.boxes[0].x0 - two.containers!.boxes[1].x1).toBeCloseTo(ISO.gap, 6);
  });

  it('20 pies va con ejes agrupados; High Cube supera el alto; el peso del contenedor cuenta', () => {
    const r = applyChange(defaultConfig('portacontenedor'), 'configContenedor', '1x20');
    expect(r.config.sel.ejes).toBe('tandem');
    expect(r.config.sel.largo).toBe(8.4);
    expect(check(set(defaultConfig('portacontenedor'), ['contenedorAltura', 'hc']), 'alto').level).toBe('bad');
    const pesado = set(defaultConfig('portacontenedor'), ['configContenedor', '2x20'], ['pesoContenedor', 28]);
    expect(check(pesado, 'carga').level).toBe('bad');
    expect(check(set(defaultConfig('portacontenedor'), ['pesoContenedor', 10]), 'carga').level).toBe('ok');
  });
});

describe('equipos montados', () => {
  it('mástil de 20 m sobresale del tractor: el conjunto excede el largo', () => {
    expect(check(set(defaultConfig('equipo'), ['mastil', 20]), 'largo').level).toBe('bad');
    expect(check(set(defaultConfig('equipo'), ['mastil', 10]), 'largo').level).toBe('ok');
  });

  it('en la ruta la perforadora no levanta el mástil', () => {
    expect(actionAllowedInRoute(defaultConfig('equipo'))).toBe(false);
    expect(actionAllowedInRoute(set(defaultConfig('equipo'), ['equipoTipo', 'hormigonera']))).toBe(true);
    for (const t of ['tolva', 'batea', 'plataforma', 'furgon', 'cisterna', 'termico', 'portacontenedor'] as const) expect(actionAllowedInRoute(defaultConfig(t))).toBe(true);
  });

  it('hormigonera: el hormigón cuenta como carga; módulos superpuestos avisan', () => {
    const h = set(defaultConfig('equipo'), ['equipoTipo', 'hormigonera'], ['tambor', 12]);
    expect(computeSpecs(h).cargaLlenaKg).toBe(12 * 2400);
    const m = set(defaultConfig('equipo'), ['equipoTipo', 'modular'], ['genPos', 4]);
    const av = computeSpecs(m).avisos!;
    expect(av.some((a) => a.msg === 'aviso.modulo.solapa')).toBe(true);
    expect(avisoText(av[0], 'es')).toMatch(/grupo electrógeno/i);
  });
});

describe('comunes', () => {
  it('?tipo= acepta los cuatro tipos nuevos', () => {
    for (const t of ['cisterna', 'termico', 'portacontenedor', 'equipo']) expect(isTypeId(t)).toBe(true);
  });

  it('cambiar de un tipo nuevo a uno original no arrastra medidas calculadas', () => {
    const cis = set(defaultConfig('cisterna'), ['capacidad', 45000]);
    const r = changeType(cis, 'tolva');
    expect(r.config.sel.largo).toBe(defaultConfig('tolva').sel.largo);
    expect(r.adjusted.map((a) => a.key)).not.toContain('largo');
  });

  it('cada tipo nuevo se arma con un presupuesto de triángulos razonable', () => {
    const mat = new THREE.MeshBasicMaterial();
    const mats = new Proxy({}, { get: () => mat }) as unknown as MaterialSet;
    for (const cfg of [defaultConfig('cisterna'), defaultConfig('termico'), defaultConfig('portacontenedor'), defaultConfig('equipo'), set(defaultConfig('equipo'), ['equipoTipo', 'hormigonera']), set(defaultConfig('equipo'), ['equipoTipo', 'modular'])]) {
      const m = buildTrailer(cfg, mats);
      expect(m.stats.triangles).toBeLessThan(250_000);
      m.dispose();
    }
  });
});
