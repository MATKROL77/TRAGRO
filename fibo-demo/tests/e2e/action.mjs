// e2e de "See it in action": botón accesible, ciclo completo, 0 frames en reposo, cancelaciones, vehículo oculto,
// movimiento reducido, los 8 modelos, cintas extremas, Site/Studio, low/medium/high, y capturas accion-*.jpg.
// Lo llama run.mjs con el navegador y sus utilidades.
const seqState = (page) => page.evaluate(() => window.__fibo.action.state);
const dbg = (page) => page.evaluate(() => window.__fibo.debug().action.join());
const frames = (page) => page.evaluate(() => Number(window.__fibo.debug().frames[0]));
const idle = (page) => page.waitForFunction(() => /busy:false/.test(window.__fibo.debug().state.join()) && !/queued:true/.test(window.__fibo.debug().state.join()), null, { timeout: 60000 });

export async function actionSuite(browser, { BASE, shots, check, watch, ready, settle }) {
  console.log('\nSee it in action');
  const open = async (opts, quality, init) => {
    const ctx = await browser.newContext(opts);
    await ctx.addInitScript((q) => { try { localStorage.setItem('fibo-collect-quality', q); sessionStorage.setItem('fibo-collect-help-seen', '1'); } catch { /* */ } }, quality);
    const page = await ctx.newPage();
    const errors = [];
    watch(page, errors);
    await page.goto(BASE + '/' + (init ?? ''));
    await ready(page);
    await page.waitForFunction(() => window.__fibo.debug()?.media?.[0] === 'true', null, { timeout: 90000 });
    await idle(page);
    await settle(page, 2000);
    return { ctx, page, errors };
  };
  const shot = async (page, name, t) => {
    await page.evaluate((x) => window.__fibo.action.seek(x === 'final' ? window.__fibo.action.duration : x), t);
    await settle(page, 2800);
    await page.screenshot({ path: `${shots}/accion-${name}.jpg`, type: 'jpeg', quality: 86 });
  };

  // ---------- Escritorio, calidad alta ----------
  {
    const { ctx, page, errors } = await open({ viewport: { width: 1440, height: 900 } }, 'high');
    const btn = page.locator('#action-btn');
    check(await btn.isVisible() && (await btn.getAttribute('aria-label')) === 'See it in action' && (await btn.getAttribute('aria-pressed')) === 'false', 'botón "See it in action" en la barra, sin presionar');
    const priceLive = await page.locator('#live').textContent();
    // teclado: foco + Enter arranca; Escape corta
    await btn.focus();
    await page.keyboard.press('Enter');
    await page.waitForFunction(() => window.__fibo.action.state === 'playing', null, { timeout: 5000 });
    check((await btn.getAttribute('aria-pressed')) === 'true' && (await btn.getAttribute('aria-label')) === 'Stop', 'con Enter arranca: el botón pasa a "Stop" (presionado)');
    check(/0\.8 m³/.test(await page.locator('#action-live').textContent()) && (await page.locator('#live').textContent()) === priceLive, 'aviso en su propia región aria-live, con el volumen del mezclador (0.8 m³); la del precio no se toca');
    check(await page.locator('#action-hud').isVisible(), 'indicador de etapa visible durante la secuencia');
    const f0 = await frames(page);
    await settle(page, 1500);
    check(await frames(page) > f0, 'la secuencia pide frames mientras corre');
    await page.keyboard.press('Escape');
    await settle(page, 300);
    check(await seqState(page) === 'idle' && /group:false/.test(await dbg(page)), 'Escape corta la secuencia y no queda ningún objeto en la escena');
    check((await btn.getAttribute('aria-pressed')) === 'false' && !(await page.locator('#action-hud').isVisible()), 'tras cortar: botón e indicador vuelven al reposo');

    // ciclo completo en tiempo real: termina solo, la cámara vuelve y la escena queda en 0 frames
    const pose0 = await page.evaluate(() => window.__fibo.pose().join());
    await settle(page, 1500);
    await btn.click();
    const t0 = Date.now();
    await page.waitForFunction(() => window.__fibo.action.state === 'done', null, { timeout: 90000 });
    const took = (Date.now() - t0) / 1000;
    const dur = await page.evaluate(() => window.__fibo.action.duration);
    check(dur >= 10 && dur <= 14 && took < dur + 6, `ciclo completo: ${dur.toFixed(2)} s de secuencia (en ${took.toFixed(1)} s de reloj)`);
    check((await btn.getAttribute('aria-label')) === 'Play again' && /loaded with 0\.8 m³/.test(await page.locator('#action-live').textContent()), 'al terminar: botón "Play again" y aviso de fin');
    await settle(page, 4000);
    await page.waitForFunction(() => !window.__fiboScene?.refining, null, { timeout: 60000 }).catch(() => {});
    const f1 = await frames(page);
    await settle(page, 1500);
    check(await frames(page) === f1, 'terminada la secuencia la escena vuelve a 0 frames en reposo');
    check(/done,done,group:true/.test(await dbg(page)), 'el montón queda en la caja');
    check(await page.evaluate(() => window.__fibo.pose().join()) === pose0, 'la cámara vuelve a donde estaba');
    // cambiar de paso con el montón: sigue; cambiar una opción: se quita
    await page.evaluate(() => window.__fibo.step(3));
    await settle(page, 1200);
    check(await seqState(page) === 'done', 'cambiar de paso con la carga terminada conserva el montón');
    await page.evaluate(() => window.__fibo.step(0));
    await page.locator('label[for="opt-model-F1800"]').click();
    await settle(page, 500);
    check(await seqState(page) === 'idle' && /group:false/.test(await dbg(page)), 'cambiar la configuración quita el montón');
    await page.locator('label[for="opt-model-F1200"]').click();
    await idle(page);

    // cancelaciones en curso: opción, paso, escena
    for (const [name, act] of [
      ['cambiar una opción', () => page.evaluate(() => window.__fibo.set({ vibrators: 2 }))],
      ['cambiar de paso', () => page.locator('[data-step=cement]').click()],
      ['cambiar de escena (Studio)', () => page.locator('[data-env=studio]').click()],
      ['el botón Stop', () => btn.click()],
    ]) {
      await idle(page);
      await page.evaluate(() => window.__fibo.action.play());
      await settle(page, 1200);
      await act();
      await settle(page, 400);
      check(await seqState(page) === 'idle' && /group:false/.test(await dbg(page)), `${name} corta la secuencia sin dejar objetos`);
    }
    await page.evaluate(() => window.__fibo.set({ vibrators: 0 }));
    await page.evaluate(() => window.__fibo.step(0));
    // en Studio también funciona
    await idle(page);
    await page.evaluate(() => window.__fibo.action.seek(window.__fibo.action.duration));
    await settle(page, 2500);
    check(await seqState(page) === 'done', 'en Studio la secuencia llega al estado final');
    await page.locator('[data-env=site]').click();
    await settle(page, 600);
    check(await seqState(page) === 'done', 'volver a Site conserva el montón');
    await page.evaluate(() => window.__fibo.action.stop());

    // vehículo oculto: se muestra durante la secuencia y mientras quede el montón
    await page.locator('[data-view=show_vehicle]').click();
    await settle(page, 800);
    check(/vehicle:false/.test(await dbg(page)), 'vehículo oculto con el botón Vehicle');
    await page.evaluate(() => window.__fibo.action.seek(8));
    await settle(page, 1500);
    check(/vehicle:true/.test(await dbg(page)), 'con el vehículo oculto, la secuencia lo muestra');
    await page.evaluate(() => window.__fibo.action.stop());
    await settle(page, 500);
    check(/vehicle:false/.test(await dbg(page)), 'al quitar el montón el vehículo vuelve a ocultarse');
    await page.locator('[data-view=show_vehicle]').click();
    await idle(page);
    await settle(page, 1200);

    // capturas: 6 cuadros en F1200 high
    const d = await page.evaluate(() => window.__fibo.action.duration);
    for (const [name, t] of [['1-inicio', 0.7], ['2-mezcla', 2.8], ['3-banda-cargada', 6.4], ['4-caida', 7.25], ['5-monton-medio', 9.4], ['6-final', 'final']]) await shot(page, `desktop-${name}`, t);
    check(d >= 10 && d <= 14, `capturas de los 6 cuadros (F1200 high, ${d.toFixed(2)} s)`);
    await page.evaluate(() => window.__fibo.action.stop());
    // estado final en FS y FP
    for (const m of ['FS1200', 'FP1200']) {
      await page.evaluate((id) => window.__fibo.set({ model: id }), m);
      await idle(page);
      await settle(page, 2500);
      await shot(page, `desktop-final-${m.toLowerCase()}`, 'final');
      check(await seqState(page) === 'done', `${m}: estado final`);
      await page.evaluate(() => window.__fibo.action.stop());
    }
    check(errors.length === 0, `escritorio high: cero errores de consola${errors.length ? ': ' + errors.slice(0, 2).join(' | ') : ''}`);
    await ctx.close();
  }

  // ---------- Los 8 modelos y cintas extremas, en low y medium ----------
  {
    const { ctx, page, errors } = await open({ viewport: { width: 1280, height: 800 } }, 'low');
    const bad = [];
    const models = await page.evaluate(() => ['FS1200', 'FS1800', 'F1200', 'F1800', 'F2200', 'FP1200', 'FP1800', 'FP2200']);
    const variants = [{ conveyor_type: 'hydraulic_1000', conveyor_length: 10, discharge_height: 2.2 }, { conveyor_type: 'fixed_800', conveyor_length: 6, discharge_height: 4.6 }, { conveyor_type: 'hydraulic_1000', conveyor_length: 14, discharge_height: 1.4 }, { conveyor_type: 'fixed_1000', conveyor_length: 14, discharge_height: 3 }];
    let n = 0;
    for (const [i, m] of models.entries()) {
      for (const v of i % 4 === 0 ? variants : [variants[i % variants.length]]) {
        await page.evaluate((s) => window.__fibo.set(s), { model: m, ...v });
        await idle(page);
        for (const t of [6.5, 9]) { await page.evaluate((x) => window.__fibo.action.seek(x), t); await settle(page, 350); }
        await page.evaluate(() => window.__fibo.action.seek(window.__fibo.action.duration));
        await settle(page, 350);
        const dur = await page.evaluate(() => window.__fibo.action.duration);
        if (await seqState(page) !== 'done' || !(dur >= 10 && dur <= 14)) bad.push(`${m} ${JSON.stringify(v)}`);
        await page.evaluate(() => window.__fibo.action.stop());
        n++;
      }
    }
    check(bad.length === 0, `los 8 modelos con cintas fijas e hidráulicas, 6–14 m, salida 1,4–4,6 m (${n} combinaciones, low)${bad.length ? ' — ' + bad.join(' | ') : ''}`);
    await page.evaluate(() => window.__fibo.set({ model: 'F1200', conveyor_type: 'hydraulic_1000', conveyor_length: 10, discharge_height: 2.2 }));
    await page.evaluate(() => window.__fibo.view({ quality: 'medium' }));
    await idle(page);
    await settle(page, 2500);
    await page.evaluate(() => window.__fibo.action.seek(9));
    await settle(page, 1500);
    await page.evaluate(() => window.__fibo.action.seek(window.__fibo.action.duration));
    await settle(page, 1500);
    check(await seqState(page) === 'done' && (await page.evaluate(() => window.__fibo.debug().tier[0])) === 'medium', 'medium: la secuencia llega al estado final');
    // cambiar la calidad quita el montón (se rehace todo con materiales nuevos)
    await page.evaluate(() => window.__fibo.view({ quality: 'low' }));
    await settle(page, 400);
    check(await seqState(page) === 'idle', 'cambiar la calidad quita el montón');
    check(errors.length === 0, `modelos y tiers: cero errores de consola${errors.length ? ': ' + errors.slice(0, 2).join(' | ') : ''}`);
    await ctx.close();
  }

  // ---------- Celular ----------
  {
    const { ctx, page, errors } = await open({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }, 'auto');
    const btn = page.locator('#action-btn');
    const box = await btn.boundingBox();
    check(!!box && box.width >= 44 && box.height >= 44 && box.x >= 0 && box.x + box.width <= 390, 'celular: botón visible, de 44 px o más');
    await btn.tap();
    await page.waitForFunction(() => window.__fibo.action.state === 'playing', null, { timeout: 5000 });
    await settle(page, 800);
    await btn.tap();
    await settle(page, 300);
    check(await seqState(page) === 'idle', 'celular: tocar arranca y volver a tocar corta');
    await settle(page, 1500);
    for (const [name, t] of [['1-banda-cargada', 6.4], ['2-caida', 8.6], ['3-final', 'final']]) await shot(page, `movil-${name}`, t);
    check(await seqState(page) === 'done', 'celular: capturas de 3 cuadros');
    check(errors.length === 0, `celular: cero errores de consola${errors.length ? ': ' + errors.slice(0, 2).join(' | ') : ''}`);
    await ctx.close();
  }

  // ---------- Movimiento reducido ----------
  {
    const { ctx, page, errors } = await open({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' }, 'low');
    await settle(page, 1500);
    const f0 = await frames(page);
    await page.locator('#action-btn').click();
    await settle(page, 1200);
    const f1 = await frames(page);
    check(await seqState(page) === 'done' && /group:true/.test(await dbg(page)), 'movimiento reducido: el botón muestra directamente el estado final');
    check(f1 - f0 <= 3, `movimiento reducido: sin animación (${f1 - f0} frames)`);
    check(/Animation skipped/.test(await page.locator('#action-live').textContent()), 'movimiento reducido: aviso accesible');
    await settle(page, 1000);
    check(await frames(page) === f1, 'movimiento reducido: 0 frames en reposo');
    await page.locator('#action-btn').click();
    await settle(page, 300);
    check(await seqState(page) === 'done', 'movimiento reducido: "Play again" vuelve a mostrar el estado final');
    await page.keyboard.press('Escape');
    check(errors.length === 0, `movimiento reducido: cero errores de consola${errors.length ? ': ' + errors.slice(0, 2).join(' | ') : ''}`);
    await ctx.close();
  }
}
