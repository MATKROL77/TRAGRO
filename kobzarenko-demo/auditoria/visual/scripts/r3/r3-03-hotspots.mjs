// Ronda 3 — puntos de interés («Key features»): que cada punto caiga sobre la pieza que nombra. Escritorio y celular, con clic/toque real.
import { launch, open, set, shot, sleep, log, sheet, OUT } from './lib.mjs';
import { MODELS, DEF } from './common.mjs';
import fs from 'node:fs';
const ex = (n) => fs.existsSync(`${OUT}/${n}`);
const D = '03-hotspots';
const LABELS = `.hotspot::after{content:attr(data-hotspot);position:absolute;left:105%;top:-2px;font:700 11px/1.2 sans-serif;background:#fff;color:#000;padding:1px 4px;border-radius:3px;white-space:nowrap;pointer-events:none}`;
const rects = (page) => page.evaluate(() => ({ on: (() => { try { return window.__kz.hotspotsOn; } catch { return null; } })(), api: (() => { try { return window.__kz.hotspots(); } catch (e) { return String(e); } })(), dom: [...document.querySelectorAll('.hotspot')].map((e) => { const r = e.getBoundingClientRect(); const cs = getComputedStyle(e); return { id: e.dataset.hotspot, x: Math.round(r.x + r.width / 2), y: Math.round(r.y + r.height / 2), w: Math.round(r.width), vis: cs.visibility, disp: cs.display, op: cs.opacity, hidden: e.hidden, label: e.getAttribute('aria-label') || e.innerText.trim() }; }), frame: window.__kz.frame(), card: document.querySelector('#hotspot-card')?.innerText?.replace(/\n/g, ' | ').slice(0, 300) || null }));
const labelsOn = (page, on) => page.evaluate(([css, on]) => { document.getElementById('audit-lbl')?.remove(); if (on) { const s = document.createElement('style'); s.id = 'audit-lbl'; s.textContent = css; document.head.appendChild(s); } }, [LABELS, on]);
const b = await launch();
try {
  // Escritorio
  if (!ex(`${D}/_sheet-escritorio-tarjetas.jpg`)) {
    const { ctx, page, logs } = await open(b);
    const CLIP = { x: 0, y: 61, width: 1020, height: 839 };
    const turnOn = async () => { const on = await page.evaluate(() => { try { return typeof window.__kz.hotspotsOn === 'function' ? window.__kz.hotspotsOn() : window.__kz.hotspotsOn; } catch { return null; } }); const n = await page.locator('.hotspot:visible').count(); if (n === 0) { await page.locator('#hotspots-btn').click({ timeout: 10000 }); await sleep(1800); } };
    const f = [];
    const CASES = [...MODELS.map((m) => [m, { model: m, ...DEF }]), ['TZP-39-auger', { model: 'TZP-39', ...DEF, rear_unit: 'reloading_auger' }], ['TZP-39-clamp', { model: 'TZP-39', ...DEF, rear_unit: 'beet_clamp' }], ['TZP-27-discs', { model: 'TZP-27', ...DEF, rear_unit: 'manure_spreader_discs' }], ['TZP-46-spreader-all', { model: 'TZP-46', ...DEF, rear_unit: 'manure_spreader', extensions: true, cover: 'platform' }], ['TZP-22-auger', { model: 'TZP-22', ...DEF, rear_unit: 'reloading_auger' }]];
    for (const [id, cfg] of CASES) {
      await set(page, cfg, 2200); await page.evaluate(() => { window.__kz.step(0); window.__kz.camera('overview'); }); await sleep(2000);
      await turnOn(); await labelsOn(page, true); await sleep(400);
      const r = await rects(page); log(`${D}/log.jsonl`, { dev: 'desk', id, cam: 'overview', ...r });
      f.push(await shot(page, `${D}/desk-${id}__overview.jpg`, { clip: CLIP }));
      if (['TZP-39', 'TZP-22', 'TZP-46'].includes(id)) for (const c of ['side', 'rear', 'axles', 'top']) { await page.evaluate((c) => window.__kz.camera(c), c); await sleep(2200); await turnOn(); log(`${D}/log.jsonl`, { dev: 'desk', id, cam: c, ...(await rects(page)) }); f.push(await shot(page, `${D}/desk-${id}__${c}.jpg`, { clip: CLIP })); }
      console.log('desk', id, r.dom.length);
    }
    sheet(f, `${D}/_sheet-escritorio.jpg`, { tile: '6x', geom: '510x420+3+3' });
    // tarjetas con clic real en cada punto
    const g = [];
    for (const [id, cfg] of [['TZP-39', { model: 'TZP-39', ...DEF }], ['TZP-22-auger', { model: 'TZP-22', ...DEF, rear_unit: 'reloading_auger' }], ['TZP-27-discs', { model: 'TZP-27', ...DEF, rear_unit: 'manure_spreader_discs' }]]) {
      await set(page, cfg, 2200); await page.evaluate(() => { window.__kz.step(0); window.__kz.camera('overview'); }); await sleep(2000); await turnOn(); await labelsOn(page, false);
      for (const h of ['front_wall', 'floor', 'rear_unit', 'drawbar', 'running_gear']) {
        let how = 'click';
        try { await page.locator(`.hotspot[data-hotspot=${h}]`).click({ timeout: 6000 }); } catch (e) { how = 'no-click: ' + String(e).split('\n')[0].slice(0, 90); }
        await sleep(2600); const r = await rects(page); log(`${D}/log.jsonl`, { dev: 'desk-card', id, h, how, card: r.card, pose: await page.evaluate(() => window.__kz.pose()), dom: r.dom });
        g.push(await shot(page, `${D}/card-${id}__${h}.jpg`, { clip: CLIP })); console.log('card', id, h, how, (r.card || '').slice(0, 70));
        await page.keyboard.press('Escape').catch(() => {}); await sleep(500); await page.evaluate(() => window.__kz.camera('overview')); await sleep(1500); await turnOn();
      }
    }
    sheet(g, `${D}/_sheet-escritorio-tarjetas.jpg`, { tile: '5x', geom: '510x420+3+3' });
    // atajo H apaga
    await page.keyboard.press('h'); await sleep(1200); log(`${D}/log.jsonl`, { dev: 'desk', test: 'tecla H', visibles: await page.locator('.hotspot:visible').count() });
    console.log('desk console errors', logs.length, logs.slice(0, 3)); await ctx.close();
  }
  // Celular vertical
  if (!ex(`${D}/_sheet-celular.jpg`)) {
    const { ctx, page, logs } = await open(b, { w: 390, h: 844, touch: true, dpr: 2 });
    const f = [];
    const turnOn = async () => { if (await page.locator('.hotspot:visible').count()) return 'ya'; try { if (await page.locator('#hotspots-btn:visible').count()) { await page.locator('#hotspots-btn').tap({ timeout: 6000 }); await sleep(1500); return 'boton'; } await page.locator('#more-btn').tap({ timeout: 6000 }); await sleep(700); await page.locator('#hotspots-switch').tap({ timeout: 6000 }); await sleep(900); await page.keyboard.press('Escape').catch(() => {}); await sleep(900); return 'menu'; } catch (e) { return 'fallo ' + String(e).split('\n')[0].slice(0, 90); } };
    const CASES = [...MODELS.map((m) => [m, { model: m, ...DEF }]), ['TZP-39-auger', { model: 'TZP-39', ...DEF, rear_unit: 'reloading_auger' }], ['TZP-27-reloader', { model: 'TZP-27', ...DEF, rear_unit: 'beet_reloader' }]];
    for (const [id, cfg] of CASES) {
      await set(page, cfg, 2200); await page.evaluate(() => { window.__kz.step(0); window.__kz.camera('overview'); window.scrollTo(0, 0); }); await sleep(2000);
      const how = await turnOn(); await labelsOn(page, true); await sleep(400);
      const r = await rects(page); log(`${D}/log.jsonl`, { dev: 'cel', id, how, ...r });
      f.push(await shot(page, `${D}/cel-${id}__overview.jpg`, { clip: { x: 0, y: 0, width: 390, height: 420 } })); console.log('cel', id, how, r.dom.filter((d) => d.disp !== 'none').length);
    }
    await labelsOn(page, false);
    for (const h of ['rear_unit', 'running_gear', 'front_wall']) {
      let how = 'tap'; try { await page.locator(`.hotspot[data-hotspot=${h}]`).tap({ timeout: 6000 }); } catch (e) { how = 'no-tap: ' + String(e).split('\n')[0].slice(0, 90); }
      await sleep(2600); const r = await rects(page); log(`${D}/log.jsonl`, { dev: 'cel-card', h, how, card: r.card }); f.push(await shot(page, `${D}/cel-card__${h}.jpg`)); console.log('cel card', h, how, (r.card || '').slice(0, 60));
      await page.keyboard.press('Escape').catch(() => {}); await sleep(600); await page.evaluate(() => window.__kz.camera('overview')); await sleep(1500); await turnOn();
    }
    sheet(f, `${D}/_sheet-celular.jpg`, { tile: '6x', geom: '390x420+3+3' });
    console.log('cel console errors', logs.length, logs.slice(0, 3)); await ctx.close();
  }
} finally { await b.close(); console.log('FIN03'); }
