// Segunda reproducción de hallazgos vistos una sola vez (cierre de ronda 1). Una sola instancia de navegador.
import { launch, open, shot, sleep, hideUI, showUI, canvasShot, log } from './lib.mjs';
import { views } from './views.mjs';
const D = '11-confirm';
const b = await launch();
const kzOf = (page) => (fn, arg) => page.evaluate(fn, arg);
const dimsTextOf = (page) => () => page.evaluate(() => [...document.querySelectorAll('[class*=dim] , [id*=dim]')].filter((e) => e.offsetParent !== null && e.children.length === 0 && e.innerText.trim()).map((e) => { const r = e.getBoundingClientRect(); return `${e.innerText.trim()}@${Math.round(r.left)},${Math.round(r.top)}`; }));
const hudOf = (page) => () => page.evaluate(() => document.querySelector('[class*=action-hud],#action-hud')?.innerText?.replace(/\s+/g, ' ').slice(0, 160));
try {
  const { ctx, page, logs } = await open(b);
  const kz = kzOf(page), dimsText = dimsTextOf(page), hud = hudOf(page);
  const setc = async (c) => { await kz((x) => window.__kz.set(x), c); await sleep(2200); return kz(() => ({ sel: window.__kz.selection, total: window.__kz.total, plan: window.__kz.plan(), col: window.__kz.collisions() })); };
  const lookShot = async (name, v, extra = {}) => { await kz(([p, t]) => window.__kz.look(p, t), v); await sleep(1600); await canvasShot(page, `${D}/${name}.jpg`); log(`${D}/log.jsonl`, { name, look: v, ...extra }); };

  // 1) Cotas con equipo trasero (interfaz visible)
  for (const [m, unit] of [['TZP-27', 'reloading_auger'], ['TZP-35', 'beet_clamp']]) {
    const s = await setc({ model: m, rear_unit: unit, extensions: false, cover: 'none' });
    await kz(() => window.__kz.view({ environment: 'site', show_vehicle: true, show_dimensions: true }));
    await kz(() => window.__kz.camera('overview')); await sleep(3000);
    await shot(page, `${D}/dims-${m}-${unit}-overview.jpg`);
    const t1 = await dimsText();
    await kz(() => window.__kz.camera('rear')); await sleep(2800);
    await shot(page, `${D}/dims-${m}-${unit}-rear.jpg`);
    const t2 = await dimsText();
    log(`${D}/log.jsonl`, { name: `dims-${m}-${unit}`, sel: s.sel, total: s.total, rearX: s.plan.rear, dims: s.plan.dims, labelsOverview: t1, labelsRear: t2 });
    console.log('dims', m, unit, JSON.stringify(s.plan.dims), JSON.stringify(s.plan.rear), JSON.stringify(t1), JSON.stringify(t2));
  }
  await kz(() => window.__kz.view({ show_dimensions: false }));

  // 2) Cartel de la secuencia con equipos sin portón
  for (const [m, unit] of [['TZP-27', 'beet_clamp'], ['TZP-46', 'manure_spreader'], ['TZP-35', 'manure_spreader_discs']]) {
    const s = await setc({ model: m, rear_unit: unit });
    await kz(() => window.__kz.camera('rear')); await sleep(1500);
    await kz(() => window.__kz.action.seek(1.5)); await sleep(2500);
    const h = await hud();
    await shot(page, `${D}/hud-${m}-${unit}-1.5s.jpg`);
    await kz(() => window.__kz.action.stop()); await sleep(900);
    log(`${D}/log.jsonl`, { name: `hud-${m}-${unit}`, sel: s.sel, hud: h });
    console.log('hud', m, unit, s.sel.rear_unit, '|', h);
  }

  // 3) Sin interfaz: secuencias y piezas
  await hideUI(page);
  {
    const s = await setc({ model: 'TZP-27', rear_unit: 'manure_spreader', extensions: false, cover: 'none' });
    const V = views(s.plan);
    for (const t of [6, 9]) {
      await kz((x) => window.__kz.action.seek(x), t); await sleep(2600);
      await lookShot(`spreader-27-t${t}__actRearClose`, V.actRearClose, { act: t, sel: s.sel });
      await lookShot(`spreader-27-t${t}__actSide`, V.actSide, { act: t });
      await lookShot(`spreader-27-t${t}__actFan`, V.actFan, { act: t });
    }
    await kz(() => window.__kz.action.seek(21.0)); await sleep(2600);
    await lookShot('spreader-27-t21__actFan', V.actFan, { act: 21 });
    await kz(() => window.__kz.action.stop()); await sleep(900);
  }
  {
    const s = await setc({ model: 'TZP-27', rear_unit: 'tailgate' });
    const V = views(s.plan);
    for (const t of [3, 3.5, 5]) {
      await kz((x) => window.__kz.action.seek(x), t); await sleep(2600);
      await lookShot(`tailgate-27-t${t}__actSide`, V.actSide, { act: t, sel: s.sel });
    }
    await kz(() => window.__kz.action.stop()); await sleep(900);
  }
  {
    const s = await setc({ model: 'TZP-22', rear_unit: 'tailgate', cover: 'platform', extensions: false });
    const V = views(s.plan);
    await kz(() => window.__kz.view({ show_vehicle: false })); await sleep(1200);
    await lookShot('ladder-22-platform__frontTopClose', V.frontTopClose, { sel: s.sel });
    await lookShot('ladder-22-platform__frontFace', V.frontFace, {});
    await lookShot('ladder-22-platform__frontTopCloseR', V.frontTopCloseR, {});
  }
  {
    const s = await setc({ model: 'TZP-35', rear_unit: 'manure_spreader_discs', cover: 'none' });
    const V = views(s.plan);
    await lookShot('discs-35__rearBack', V.rearBack, { sel: s.sel });
    await lookShot('discs-35__rearCloseR', V.rearCloseR, {});
    await lookShot('discs-35__rearSideL', V.rearSideL, {});
  }
  console.log('logs', logs.slice(0, 5));
  await ctx.close();
} catch (e) { console.log('ERR A', String(e).slice(0, 300)); }

// 4) Calidad baja, segundo modelo
try {
  const { ctx, page } = await open(b, { quality: 'low' });
  console.log('low tier', JSON.stringify(await page.evaluate(() => window.__kz.debug().tier)));
  await page.evaluate(() => window.__kz.set({ model: 'TZP-27' })); await sleep(2500);
  await shot(page, `${D}/quality-low-27-ui.jpg`);
  await hideUI(page);
  await page.evaluate(() => window.__kz.view({ show_vehicle: false })); await sleep(1200);
  const V = views(await page.evaluate(() => window.__kz.plan()));
  for (const n of ['q3frontL', 'axlesL', 'rearL']) {
    await page.evaluate(([p, t]) => window.__kz.look(p, t), V[n]); await sleep(1600);
    await canvasShot(page, `${D}/quality-low-27__${n}.jpg`); log(`${D}/log.jsonl`, { name: `quality-low-27__${n}`, look: V[n] });
  }
  await ctx.close();
} catch (e) { console.log('ERR B', String(e).slice(0, 300)); }

// 5) Celular horizontal, segunda carga (sin marcar la ayuda como vista)
try {
  const { ctx, page } = await open(b, { w: 844, h: 390, touch: true, helpSeen: false });
  await sleep(3000); await shot(page, `${D}/landscape-b-step0.jpg`);
  console.log('landscape frame', JSON.stringify(await page.evaluate(() => window.__kz.frame())));
  await page.evaluate(() => window.__kz.set({ model: 'TZP-27', rear_unit: 'reloading_auger' })); await page.evaluate(() => window.__kz.step(3)); await sleep(3000);
  await shot(page, `${D}/landscape-b-27-auger-step3.jpg`);
  console.log('landscape frame2', JSON.stringify(await page.evaluate(() => window.__kz.frame())));
  await ctx.close();
} catch (e) { console.log('ERR C', String(e).slice(0, 300)); }
await b.close();
console.log('fin');
