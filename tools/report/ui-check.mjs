import { chromium } from 'playwright';
const b = await chromium.launch();
for (const [w, h, scene, name] of [[800, 900, 'field', 'campo-800'], [1000, 760, 'field', 'campo-1000'], [390, 844, 'road', 'ruta-390'], [700, 900, 'road', 'ruta-700']]) {
  const page = await (await b.newContext({ viewport: { width: w, height: h } })).newPage();
  await page.goto('http://localhost:4173/?q=low&glb=0');
  await page.waitForFunction(() => window.__sp?.store.getState().viewerReady === true, null, { timeout: 300000 });
  await page.evaluate(() => { window.__sp.runtime.timeScale = 6; });
  await page.evaluate((s) => window.__sp.store.getState().setScene(s), scene);
  if (scene === 'field') {
    await page.waitForFunction(() => window.__sp.runtime.distance > 3, null, { timeout: 300000, polling: 500 }).catch(() => {});
  } else {
    await page.waitForFunction(() => window.__sp.runtime.model?.state.poseT > 0.99, null, { timeout: 200000 }).catch(() => {});
    await page.waitForTimeout(4000);
  }
  await page.waitForTimeout(2500);
  await page.screenshot({ path: `/tmp/claude-0/gen/ui-${name}.png` });
  await page.close();
}
await b.close();
