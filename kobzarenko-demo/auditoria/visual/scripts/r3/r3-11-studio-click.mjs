import { launch, open, set, sleep } from '/home/user/tragro/kobzarenko-demo/auditoria/visual/scripts/r3/lib.mjs';
import { DEF } from '/home/user/tragro/kobzarenko-demo/auditoria/visual/scripts/r3/common.mjs';
const b = await launch();
try {
  const { page } = await open(b);
  await set(page, { model: 'TZP-35', ...DEF, cover: 'platform' }, 2200);
  try { await page.locator('[data-env=studio]').click({ timeout: 6000 }); console.log('click 1 ok'); } catch (e) { console.log('FALLO', String(e).replace(/\[\d+m/g, '').replace(/\s+/g, ' ').slice(300, 1400)); }
  await sleep(1500);
  try { await page.locator('[data-env=studio]').click({ timeout: 6000 }); console.log('click 2 ok'); } catch (e) { console.log('FALLO2', String(e).replace(/\s+/g, ' ').slice(-500)); }
  console.log(await page.evaluate(() => [...document.querySelectorAll('[data-env]')].map((e) => [e.dataset.env, e.getAttribute('aria-pressed')])));
} finally { await b.close(); }
