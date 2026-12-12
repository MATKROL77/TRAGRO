// F-003 ronda 2: falla persistente de un chunk -> 1 recarga -> mensaje + Reintentar; falla transitoria -> recarga y carga
const L=require('./lib.cjs');
(async()=>{ const b=await L.launch(); const out=[];
 for(let run=1;run<=2;run++){
  for(const mode of ['persistente','transitoria']){ const ctx=await b.newContext({viewport:{width:1280,height:800}}); const p=await ctx.newPage(); const errs=L.watch(p); let navs=0, fails=0, allow=false;
   p.on('framenavigated',f=>{ if(f===p.mainFrame()) navs++; });
   await p.route(/assets\/three-.*\.js$/,r=>{ if(allow) return r.continue(); fails++; if(mode==='transitoria'&&fails>1) return r.continue(); return r.fulfill({status:404,body:''}); });
   await p.goto(L.BASE); await p.waitForTimeout(25000); const t=(await p.locator('body').innerText()).replace(/\s+/g,' ').slice(0,300); const btn=p.getByRole('button',{name:/Reintentar/}); const r={run,mode,navs,fails,body:t,reintentar:await btn.count(),viewerReady:await p.evaluate(()=>window.__sp?.store.getState().viewerReady??null).catch(()=>null)};
   await p.screenshot({path:L.CAP+`/F-003-r2-${mode}-${run}.png`});
   if(mode==='persistente'&&r.reintentar){ allow=true; await btn.first().click(); await p.waitForFunction(()=>window.__sp?.store.getState().viewerReady===true,null,{timeout:120000}).then(()=>r.trasReintentar='cargó').catch(()=>r.trasReintentar='no cargó'); }
   // ¿segunda visita dentro del minuto vuelve a recargar? (límite 1/min)
   if(mode==='persistente'){ allow=false; const n0=navs; await p.goto(L.BASE); await p.waitForTimeout(15000); r.segundaVisitaNavs=navs-n0; r.segundaVisitaBody=(await p.locator('body').innerText()).replace(/\s+/g,' ').slice(0,150); }
   r.errs=errs.filter(e=>!/Failed to load resource/.test(e)).slice(0,6); out.push(r); console.log(JSON.stringify(r).slice(0,500)); await ctx.close(); } }
 // preload falla (modulepreload) -> mismo
 L.save('chunk-r2.json',out); await b.close(); })();
