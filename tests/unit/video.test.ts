/** Guion del video automático: orden, cobertura y configuraciones intermedias. */
import { describe, expect, it } from 'vitest';
import { groups, TYPE_IDS } from '@/core/catalog';
import { applyChange, defaultConfig } from '@/core/rules';
import { between, LOOK_KEYS, planVideo, videoFile } from '@/core/videoPlan';
import { randomConfig } from './fixtures/configAlAzar';

const pos = (k: string) => videoFile.orden.findIndex((o) => o.claves.includes(k));

describe('guion del video', () => {
  it('todos los grupos del catálogo están en el guion (o declarados como que no se muestran)', () => {
    const known = new Set([...videoFile.base, ...videoFile.sinMostrar, ...videoFile.orden.flatMap((o) => o.claves)]);
    expect(groups.map((g) => g.id).filter((id) => !known.has(id))).toEqual([]);
  });

  it('el guion no nombra claves que no existen ni las repite', () => {
    const ids = new Set<string>([...groups.map((g) => g.id), ...LOOK_KEYS]);
    const all = [...videoFile.base, ...videoFile.sinMostrar, ...videoFile.orden.flatMap((o) => o.claves)];
    expect(all.filter((k) => !ids.has(k))).toEqual([]);
    expect(new Set(all).size).toBe(all.length);
  });

  it('lo que después queda tapado se muestra antes', () => {
    const antes: [string, string][] = [
      ['largo', 'ejes'], ['ejes', 'protLaterales'], ['suspension', 'ruedas'], ['ruedas', 'llantas'], ['bocas', 'sinfin'], ['piso', 'twistlocks'], ['piso', 'kitAmarre'], ['parantes', 'colorLona'], ['tablillas', 'colorLona'], ['kitAmarreSider', 'colorLona'],
      ['pisoTermico', 'puertasTermico'], ['pisoFurgon', 'puertas'], ['puertas', 'plataformaElevadora'], ['colorCaja', 'lona'], ['colorCaja', 'logo'], ['cobertor', 'logo'], ['compartimentos', 'pasarelaTanque'],
    ];
    for (const [a, b] of antes) expect(pos(a), `${a} antes que ${b}`).toBeLessThan(pos(b));
  });

  it('sin cambios no hay pasos y la base es la configuración de serie', () => {
    for (const tipo of TYPE_IDS) {
      const p = planVideo(defaultConfig(tipo));
      expect(p.steps, tipo).toEqual([]);
      expect(p.base.sel).toEqual(defaultConfig(tipo).sel);
    }
  });

  it('la perforadora, la hormigonera y el sider arrancan de su propio modelo base', () => {
    const h = applyChange(defaultConfig('equipo'), 'equipoTipo', 'hormigonera').config;
    expect(planVideo(h).base.sel.equipoTipo).toBe('hormigonera');
    const s = applyChange(defaultConfig('furgon'), 'variante', 'sider').config;
    expect(planVideo(s).base.sel.variante).toBe('sider');
    expect(planVideo(s).steps).toEqual([]);
  });

  it('un cambio que se elige se muestra una sola vez, con lo que tenía antes y lo que queda', () => {
    let c = applyChange(defaultConfig('tolva'), 'largo', 11.5).config;
    c = applyChange(c, 'cajon', 2).config;
    c = applyChange(c, 'matafuego', false).config;
    const p = planVideo(c);
    expect(p.steps.map((s) => s.key)).toEqual(['largo', 'cajon', 'matafuego']);
    expect(p.steps[0].grows).toBe(true);
    expect(p.steps[0].from.sel.largo).toBe(10);
    expect(between(p.steps[0], 0.5).sel.largo).toBeCloseTo(10.75);
    expect(p.steps[1].removes).toBe(false);
    expect(p.steps[2].removes).toBe(true);
  });

  it.each(TYPE_IDS)('%s: con combinaciones al azar termina exactamente en lo elegido y no se saltea nada', (tipo) => {
    for (let seed = 1; seed <= 25; seed++) {
      const target = randomConfig(tipo, seed * 7919);
      const p = planVideo(target);
      const last = p.steps.length ? p.steps[p.steps.length - 1].to : p.base;
      expect(last.sel, `semilla ${seed}`).toEqual(target.sel);
      expect(last.colores).toEqual(target.colores);
      expect(last.logo).toEqual(target.logo);
      expect(last.texto.valor).toBe(target.texto.valor);
      // Los pasos se encadenan.
      p.steps.forEach((s, i) => expect(s.from).toBe(i ? p.steps[i - 1].to : p.base));
    }
  });
});
