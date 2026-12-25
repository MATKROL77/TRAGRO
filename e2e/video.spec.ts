import { expect, test } from '@playwright/test';
import { waitViewer } from './helpers';

/** Video de la configuración: arranca del estándar, recorre cada agregado y se descarga solo. */
test('video de la configuración: se graba, se descarga y deja la configuración como estaba', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop', 'una vez alcanza (el renderizador por software es lento)');
  test.setTimeout(600_000);
  await page.goto('/?maquina=sembradora');
  await waitViewer(page);
  await page.evaluate(() => {
    const s = (window as any).__sp.store.getState();
    s.applyBasic();
    s.select('seedHopper', 'central');
    s.select('coulter', 'wavy');
  });
  const before = await page.evaluate(() => JSON.stringify((window as any).__sp.store.getState().config));
  const dl = page.waitForEvent('download', { timeout: 540_000 });
  await page.getByTestId('video-btn').click();
  await expect(page.getByRole('dialog', { name: 'Grabando el video…' })).toBeVisible();
  const d = await dl;
  expect(d.suggestedFilename()).toMatch(/\.(mp4|webm)$/);
  const size = await page.evaluate(() => (window as any).__sp.video.getState().file?.size ?? 0);
  expect(size).toBeGreaterThan(50_000);
  await expect(page.getByRole('dialog', { name: 'Video listo' })).toBeVisible();
  const after = await page.evaluate(() => JSON.stringify((window as any).__sp.store.getState().config));
  expect(after).toBe(before);
  await page.getByRole('button', { name: 'Cerrar' }).click();
  await expect(page.getByRole('dialog', { name: 'Video listo' })).toHaveCount(0);
});
