import { expect, test } from '@playwright/test';
import { act, waitViewer } from './helpers';

/** Las cuatro máquinas nuevas: URL ?maquina=, selector, pasos, rendimiento, Campo, y el lead con "machine". */
const MACHINES = [
  { slug: 'cabezal', family: 'header', short: 'Cabezal', play: 'Ver cosechando' },
  { slug: 'pulverizadora', family: 'sprayer', short: 'Pulverizadora', play: 'Ver pulverizando' },
  { slug: 'tolva', family: 'cart', short: 'Tolva', play: 'Ver descargando' },
  { slug: 'mixer', family: 'mixer', short: 'Mixer', play: 'Ver mezclando' },
];

test.describe('máquinas nuevas', () => {
  for (const m of MACHINES) {
    test(`?maquina=${m.slug}: configura, calcula y manda la consulta`, async ({ page }) => {
      const errors: string[] = [];
      page.on('pageerror', (e) => errors.push(e.message));
      let lead: Record<string, unknown> | null = null;
      await page.route('**/api/lead', async (route) => {
        lead = JSON.parse(route.request().postData() ?? '{}');
        await route.fulfill({ status: 201, body: '{"ok":true}', contentType: 'application/json' });
      });
      await page.goto(`/?maquina=${m.slug}`);
      await waitViewer(page);
      expect(await page.evaluate(() => (window as unknown as { __sp: { store: { getState: () => { config: { family: string } } } } }).__sp.store.getState().config.family)).toBe(m.family);
      await expect(page.locator(`[data-testid="machine-${m.family}"]`)).toHaveAttribute('aria-checked', 'true');
      await expect(page.locator('.bb-amount').first()).toContainText('USD');
      // la URL en vivo conserva la máquina
      await expect.poll(() => page.url()).toContain(`maquina=${m.slug}`);
      // cada paso del panel se abre sin errores
      const steps = page.locator('.step-tab');
      const n = await steps.count();
      expect(n).toBeGreaterThan(3);
      for (let i = 0; i < n; i++) await steps.nth(i).click();
      // rendimiento con sus parámetros editables
      await page.getByRole('tab', { name: 'Rendimiento' }).click();
      await expect(page.locator('.kpi-grid .kpi')).toHaveCount(4);
      await expect(page.locator('.slider').first()).toBeVisible();
      await page.getByRole('tab', { name: 'Configurar' }).click();
      // Campo: la animación de la máquina
      await page.getByRole('button', { name: m.play }).first().click();
      await page.waitForTimeout(2500);
      expect(await page.evaluate(() => (window as unknown as { __sp: { store: { getState: () => { scene: string } } } }).__sp.store.getState().scene)).toBe('field');
      await expect(page.locator('.sim')).toBeVisible();
      await act(page, "window.__sp.store.getState().setScene('studio')", 800);
      // consulta: el lead lleva la máquina
      await page.getByRole('button', { name: 'Pedir cotización' }).first().click();
      await page.getByLabel(/Nombre y apellido/).fill('Ana Test');
      await page.getByRole('radio', { name: '500–2000 ha' }).click();
      const popup = page.waitForEvent('popup');
      await page.getByRole('button', { name: /Enviar por WhatsApp/ }).click();
      const p = await popup;
      const text = decodeURIComponent(p.url()).replace(/\+/g, ' ');
      expect(text).toContain(`maquina=${m.slug}`);
      await expect.poll(() => lead?.machine).toBe(m.slug);
      expect(lead!.hectares).toBeTruthy();
      expect(errors).toEqual([]);
    });
  }

  test('el selector cambia de máquina y vuelve a la sembradora con su configuración', async ({ page, viewport }) => {
    test.skip((viewport?.width ?? 0) < 900, 'escritorio');
    await page.goto('/');
    await waitViewer(page);
    await act(page, 'window.__sp.store.getState().setRows(20)', 300);
    await page.locator('[data-testid="machine-sprayer"]').click();
    await page.waitForTimeout(1500);
    await expect(page.locator('.step-tab').nth(1)).toContainText('Tanque y botalón');
    await page.locator('[data-testid="machine-seeder"]').click();
    await page.waitForTimeout(1500);
    expect(await page.evaluate(() => (window as unknown as { __sp: { store: { getState: () => { config: { rows: number; family: string } } } } }).__sp.store.getState().config.rows)).toBe(20);
    expect(page.url()).not.toContain('maquina=');
  });
});
