import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { CONFIG } from '../src/config';
import { HOTSPOT_IDS, hotspotTexts } from '../src/core/hotspots';
import { availability, modelList, modelsWithValue, normalize, optionById } from '../src/core/rules';
import { t } from '../src/core/text';

describe('puntos de interés: textos por modelo', () => {
  it('los cinco ids del contrato, con título y texto, en los siete modelos', () => {
    expect([...HOTSPOT_IDS]).toEqual(['front_wall', 'floor', 'rear_unit', 'drawbar', 'running_gear']);
    for (const m of CONFIG.models) {
      const list = hotspotTexts(CONFIG, normalize(CONFIG, { model: m.id }).selection);
      expect(list.map((x) => x.id)).toEqual([...HOTSPOT_IDS]);
      for (const x of list) {
        expect(x.title, `${m.id} ${x.id}`).not.toBe('');
        expect(x.body, `${m.id} ${x.id}`).not.toBe('');
        // sin variables sin reemplazar
        expect(`${x.title} ${x.body} ${x.fact}`, `${m.id} ${x.id}`).not.toMatch(/[{}]/);
      }
    }
  });

  it('los datos que muestran salen de la configuración publicada', () => {
    const sel = normalize(CONFIG, { model: 'TZP-39', rear_unit: 'reloading_auger' }).selection;
    const by = Object.fromEntries(hotspotTexts(CONFIG, sel).map((x) => [x.id, x]));
    const sheet = CONFIG.shared.sheet_mm;
    expect(by.floor.fact).toContain(`${sheet.floor} mm`);
    expect(by.floor.fact).toContain(`${sheet.sides} mm`);
    expect(by.front_wall.fact).toContain(`${sheet.sliding_wall} mm`);
    expect(`${by.rear_unit.title} ${by.rear_unit.body} ${by.rear_unit.fact}`).toContain('Reloading auger');
    const m = CONFIG.models.find((x) => x.id === 'TZP-39')!;
    expect(`${by.running_gear.body} ${by.running_gear.fact}`).toContain(String(m.axles));
    expect(`${by.drawbar.body} ${by.drawbar.fact}`).toContain(String(m.tractor_hp[0]));
  });
});

describe('opción bloqueada: dice en qué modelos sí está', () => {
  it('modelList arma la lista en inglés con "and"', () => {
    expect(modelList(CONFIG, ['TZP-39'])).toBe('TZP-39');
    expect(modelList(CONFIG, ['TZP-35', 'TZP-39'])).toBe('TZP-35 and TZP-39');
    expect(modelList(CONFIG, ['TZP-27', 'TZP-35', 'TZP-39'])).toBe('TZP-27, TZP-35 and TZP-39');
  });

  it('el aviso de una opción que el modelo no admite nombra los modelos que sí (dato de applies_to)', () => {
    const opt = optionById(CONFIG, 'steering_axle')!;
    const sel = normalize(CONFIG, { model: 'TZP-22' }).selection;
    const a = availability(CONFIG, opt, sel);
    expect(a.available).toBe(false);
    expect(a.message).toBe(t(CONFIG, 'messages.option_only_on', { model: t(CONFIG, 'models.TZP-22.label'), models: modelList(CONFIG, opt.applies_to!) }));
    for (const id of opt.applies_to!) expect(a.message).toContain(id);
    expect(a.message).not.toContain('TZP-22,');
  });

  it('modelsWithValue: los modelos que ofrecen cada medida de cubierta (dato de value_applies_to)', () => {
    const tyres = optionById(CONFIG, 'tyres')!;
    for (const [value, models] of Object.entries(tyres.value_applies_to ?? {})) {
      expect(modelsWithValue(CONFIG, tyres, value)).toEqual(CONFIG.models.map((m) => m.id).filter((id) => models.includes(id)));
    }
  });
});

describe('pantalla de carga: un render propio por modelo', () => {
  it('cada modelo tiene su WebP de hasta 40 KB y el documento trae el del modelo por defecto', () => {
    for (const m of CONFIG.models) {
      const file = new URL(`../public/tex/loading-${m.id.toLowerCase()}.webp`, import.meta.url);
      expect(existsSync(file), m.id).toBe(true);
      expect(statSync(file).size, m.id).toBeLessThanOrEqual(40 * 1024);
      const head = readFileSync(file).subarray(0, 12).toString('latin1');
      expect(head.startsWith('RIFF') && head.endsWith('WEBP'), m.id).toBe(true);
    }
    const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
    expect(html).toContain(`src="/tex/loading-${String(CONFIG.defaults.model).toLowerCase()}.webp"`);
  });
});
