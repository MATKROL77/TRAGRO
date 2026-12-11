// Repros (x2): ruedas que quedan puestas al volver a 30 pies; aviso de ruedas visible; Empezar de nuevo; basura en piersanti:last; restauración silenciosa con ?utm
const L=require('./lib.cjs');
(async()=>{ const b=await L.launch(); const R=[];
 for(let run=1;run<=2;run++){ const r={run}; const ctx=await b.newContext({viewport:{width:1440,height:900}}); let p=await ctx.newPage(); const errs=L.watch(p); await p.goto(L.BASE); await L.ready(p,true);
  await p.locator('.model',{hasText:'DF2130 · 30 pies'}).click(); await p.locator('.step-tab').nth(3).click(); await L.optCard(p,'Ruedas de apoyo','Sin ruedas de apoyo').click(); await p.waitForTimeout(400); r.p30=(await L.shown(p)).attr;
  await p.locator('.step-tab').nth(0).click(); await p.locator('.model',{hasText:'DF2140 · 40 pies'}).click(); await p.waitForTimeout(700);
  r.avisoTexto40=await p.evaluate(()=>{ const t=document.body.innerText; const i=t.indexOf('Ajustamos'); return i>=0?t.slice(i,i+200).replace(/\s+/g,' '):null; }); await p.screenshot({path:L.CAP+`/F-ruedas-40-${run}.png`});
  await p.locator('.model',{hasText:'DF2130 · 30 pies'}).click(); await p.waitForTimeout(700); const s=await L.st(p); r.wheelsBack30=s.config.selections.gaugeWheels; r.p30back=(await L.shown(p)).attr; r.avisoTexto30=await p.evaluate(()=>{ const t=document.body.innerText; const i=t.indexOf('Ajustamos'); return i>=0?t.slice(i,i+200).replace(/\s+/g,' '):null; });
  await p.screenshot({path:L.CAP+`/F-ruedas-vuelta30-${run}.png`});
  // restauración silenciosa
  await p.waitForTimeout(1500); await p.close(); p=await ctx.newPage(); await p.goto(L.BASE+'?utm_source=whatsapp'); await L.ready(p,true); await p.waitForTimeout(1200); const su=await L.st(p);
  r.utm={model:su.config.model,wheels:su.config.selections.gaugeWheels,aviso:/Recuperamos/.test(await p.locator('body').innerText())}; await p.screenshot({path:L.CAP+`/F-restaura-silencioso-utm-${run}.png`}); await p.close();
  p=await ctx.newPage(); await p.goto(L.BASE); await L.ready(p,true); await p.waitForTimeout(1200); r.base={aviso:/Recuperamos/.test(await p.locator('body').innerText())};
  const btn=p.getByText('Empezar de nuevo',{exact:true}); r.empezarInfo=await btn.evaluateAll(es=>es.map(e=>e.tagName+'|'+e.getAttribute('role')+'|'+e.outerHTML.slice(0,160)));
  if(await btn.count()){ await btn.first().click(); await p.waitForTimeout(800); const s2=await L.st(p); r.trasEmpezar={model:s2.config.model,wheels:s2.config.selections.gaugeWheels,aviso:/Recuperamos/.test(await p.locator('body').innerText()),price:(await L.shown(p)).attr}; }
  // basura en piersanti:last
  await p.evaluate(()=>localStorage.setItem('piersanti:last','%%%basura')); const e0=errs.length; await p.reload(); await L.ready(p,true); await p.waitForTimeout(1000); r.basuraLast={errs:errs.slice(e0),model:(await L.st(p)).config.model,aviso:/Recuperamos/.test(await p.locator('body').innerText())};
  await p.screenshot({path:L.CAP+`/F-basura-last-${run}.png`});
  R.push(r); await ctx.close(); }
 L.save('f-varios.json',R); console.log(JSON.stringify(R,null,1)); await b.close(); })();
