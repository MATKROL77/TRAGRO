/**
 * Recorrido completo del configurador DF2100 con clics reales: cada ancho, cada marca y modelo de cosechadora,
 * cada opción; el precio visible se compara con un oráculo (computePrice sobre la configuración del store,
 * más un cálculo independiente desde datos-df2100.json). Pedido interceptado (sin escribir en D1).
 * Uso: npx playwright test --trace off   (BASE_URL=https://… para correrlo contra la URL pública)
 */
import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
const datos = JSON.parse(readFileSync(new URL('../docs/piersanti/datos-df2100.json', import.meta.url), 'utf8')) as typeof import('../docs/piersanti/datos-df2100.json');
import { waitViewer } from './helpers';

const env = (globalThis as unknown as { process?: { env: Record<string, string | undefined> } }).process?.env ?? {};
test.use({ baseURL: env.BASE_URL ?? 'http://localhost:4173' });

interface Cfg { model: string; selections: Record<string, string> }
const state = (p: Page) => p.evaluate(() => (window as unknown as { __sp: { store: { getState: () => { config: Cfg; step: number } } } }).__sp.store.getState()) as Promise<{ config: Cfg; step: number }>;

/** Oráculo independiente: precio desde el archivo de datos (no usa el código de la app). */
function oracle(c: Cfg): number {
  const w = datos.widths.find((x) => x.id === c.model)!;
  let sum = w.priceUsd;
  for (const g of datos.options) {
    const o = g.options.find((x) => x.id === c.selections[g.id]) as { priceUsd?: number; priceByModel?: Record<string, number> } | undefined;
    if (!o) continue;
    sum += o.priceByModel?.[c.model] ?? o.priceUsd ?? 0;
  }
  return sum;
}

async function shownTotal(p: Page): Promise<number> {
  // el número animado tarda en converger: se lee el valor final de data-total y se espera el texto
  const el = p.locator('[data-total]').first();
  const v = Number(await el.getAttribute('data-total'));
  await expect.poll(async () => Number(((await el.locator('.ph-amount, .mbar-amount').first().textContent()) ?? '').replace(/\D/g, '')), { timeout: 8000 }).toBe(v);
  return v;
}

const exact = (t: string) => new RegExp(`^${t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`);
/** Tarjeta de opción por su nombre exacto (no por subcadena: "Sinfín" ⊂ "Sin sinfín"). */
const optCard = (scope: ReturnType<Page['locator']>, name: string) => scope.locator('.opt').filter({ has: scope.page().locator('.opt-name', { hasText: exact(name) }) }).first();

async function goStep(p: Page, i: number, mobile: boolean) {
  if (mobile) await p.locator('.step-tab').nth(i).tap();
  else await p.locator('.step-tab').nth(i).click();
  await p.waitForTimeout(350);
}

test('recorrido completo: anchos, cosechadoras, opciones, precio = oráculo, pedido', async ({ page, isMobile }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.goto('/?v=e2e');
  await waitViewer(page);
  let checks = 0;
  const check = async (label: string) => {
    const st = await state(page);
    const shown = await shownTotal(page);
    expect(shown, label).toBe(oracle(st.config));
    expect(await page.locator('body').innerText()).not.toMatch(/undefined|NaN|\bperf\.k\.|\bgroups\.|\boptions\./);
    const sw = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(sw, `${label}: desborde horizontal`).toBeLessThanOrEqual(0);
    checks++;
  };

  // 1) anchos
  await goStep(page, 0, isMobile);
  for (const w of datos.widths) {
    await page.locator('.model', { hasText: w.name }).evaluate((e) => e.scrollIntoView({ block: 'center' }));
    await page.locator('.model', { hasText: w.name }).click();
    await page.waitForTimeout(250);
    expect((await state(page)).config.model).toBe(w.id);
    await check(`ancho ${w.id}`);
  }
  // 2) cosechadoras: cada marca y cada modelo habilitado; los bloqueados no cambian la selección
  await goStep(page, 1, isMobile);
  for (const b of datos.combines.brands) {
    await optCard(page.locator('[role=radiogroup][aria-label="Marca de tu cosechadora"]'), b.name).click();
    await page.waitForTimeout(200);
    for (const m of b.models) {
      const card = optCard(page.locator(`[role=radiogroup][aria-label="Modelo ${b.name}"]`), m.name);
      const disabled = (await card.getAttribute('aria-disabled')) === 'true';
      await card.evaluate((e) => e.scrollIntoView({ block: 'center' }));
      await card.click({ force: disabled });
      await page.waitForTimeout(150);
      const sel = (await state(page)).config.selections[`combine_${b.id}`];
      if (disabled) {
        expect(sel, `${m.id} bloqueada no se elige`).not.toBe(m.id);
        await expect(card.locator('.opt-why')).toBeVisible();
      } else expect(sel).toBe(m.id);
      // nunca una cosechadora de clase menor a la mínima del ancho
      const curModel = (await state(page)).config.model;
      const ft = datos.widths.find((x) => x.id === curModel)!.ft;
      const cls = b.models.find((x) => x.id === sel)!.cls;
      expect(cls).toBeGreaterThanOrEqual(Math.max(5, (datos.combines.minClassByWidth as Record<string, number>)[String(ft)]));
    }
    await check(`marca ${b.id}`);
  }
  // 3) opciones, en dos anchos (con ruedas opcionales y de serie)
  for (const model of ['df2135', 'df2140']) {
    await goStep(page, 0, isMobile);
    await page.locator('.model', { hasText: datos.widths.find((x) => x.id === model)!.name }).click();
    for (const step of [2, 3]) {
      await goStep(page, step, isMobile);
      for (const g of datos.options) {
        const group = page.locator(`[role=radiogroup][aria-label="${g.name}"]`);
        if (!(await group.count())) continue;
        for (const o of g.options) {
          const card = optCard(group, o.name);
          const disabled = (await card.getAttribute('aria-disabled')) === 'true';
          await card.evaluate((e) => e.scrollIntoView({ block: 'center' }));
          await card.click({ force: disabled });
          await page.waitForTimeout(150);
          const sel = (await state(page)).config.selections[g.id];
          if (disabled) expect(sel).not.toBe(o.id);
          else expect(sel).toBe(o.id);
          await check(`${model} ${g.id}=${o.id}`);
        }
      }
    }
  }
  // ruedas de apoyo: en 40 pies no se pueden quitar
  expect((await state(page)).config.selections.gaugeWheels).toBe('on');

  // 4) link compartido: recargar reproduce el total
  const total = await shownTotal(page);
  const url = page.url();
  await page.goto(url);
  await waitViewer(page);
  expect(await shownTotal(page)).toBe(total);

  // 5) pedido (interceptado): validación, doble clic = un envío, éxito con el pedido completo
  let posts = 0;
  await page.route('**/api/pedido', async (r) => {
    posts++;
    await new Promise((res) => setTimeout(res, 400));
    await r.fulfill({ status: 201, contentType: 'application/json', body: JSON.stringify({ ok: true, ref: 'PS-E2E-TEST' }) });
  });
  if (isMobile) {
    await goStep(page, 4, true);
    await page.locator('.mbar-cta').tap();
  } else await page.locator('.ph-actions .btn-accent').click();
  const dlg = page.getByRole('dialog');
  await expect(dlg).toBeVisible();
  await dlg.getByRole('button', { name: 'Enviar pedido' }).click();
  await expect(dlg.locator('.error').first()).toBeVisible();
  expect(posts).toBe(0);
  await dlg.locator('#q-name').fill('AUDIT TEST');
  await dlg.locator('#q-email').fill('audit@example.com');
  await dlg.locator('#q-consent').check();
  await dlg.getByRole('button', { name: 'Enviar pedido' }).dblclick();
  await expect(page.getByText('PS-E2E-TEST').first()).toBeVisible();
  expect(posts).toBe(1);
  await expect(page.locator('.order-sheet')).toContainText('DF2140');

  expect(errors, errors.join('\n')).toEqual([]);
  console.log(`verificaciones de precio: ${checks}`);
});
