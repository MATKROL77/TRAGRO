// Sonda de la secuencia "See it in action": duración, fases y cartel de etapas por equipo.
import { launch, open, shot, sleep, set } from './lib.mjs';
const b = await launch();
const { page } = await open(b);
for (const u of ['tailgate', 'reloading_auger', 'manure_spreader', 'manure_spreader_discs', 'beet_clamp', 'beet_reloader']) {
  await set(page, { model: 'TZP-39', rear_unit: u }, 1500);
  await page.evaluate(() => window.__kz.action.seek(0));
  await sleep(500);
  const d = await page.evaluate(() => window.__kz.action.duration);
  const rows = [];
  for (let t = 0; t <= d + 0.01; t += 1.5) {
    await page.evaluate((tt) => window.__kz.action.seek(tt), t);
    await sleep(350);
    rows.push(await page.evaluate(() => {
      const a = window.__kz.action;
      const cap = [...document.querySelectorAll('[class*=action], [id*=action], [class*=stage], [class*=phase], [id*=stage]')].filter((e) => e.offsetParent !== null).map((e) => (e.id || e.className) + '=' + e.innerText.replace(/\s+/g, ' ').slice(0, 90));
      return `${a.time.toFixed(1)} ${a.state} ${a.phase} | ${[...new Set(cap)].join(' ; ').slice(0, 260)}`;
    }));
  }
  console.log(u, 'duration', d, 'pile', JSON.stringify(await page.evaluate(() => window.__kz.plan().pile)));
  console.log(rows.join('\n'));
  if (u === 'tailgate') { await page.evaluate(() => window.__kz.action.seek(8)); await sleep(1500); await shot(page, '05-action/probe-ui-tailgate-8s.jpg'); }
}
await page.evaluate(() => window.__kz.action.stop());
await b.close();
