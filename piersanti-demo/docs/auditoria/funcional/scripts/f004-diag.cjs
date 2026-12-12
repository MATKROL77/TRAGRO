// F-004 ronda 2: qué apaga el aviso. Registra cada segundo: restored (store), viewerReady, visible en pantalla.
const L=require('./lib.cjs');
(async()=>{ const b=await L.launch(); const out=[];
 for(let run=1;run<=2;run++){ const ctx=await b.newContext({viewport:{width:1440,height:900}}); let p=await ctx.newPage(); await p.goto(L.BASE); await L.ready(p,true);
  await p.locator('.model',{hasText:'DF2142 · 42 pies'}).click(); await p.waitForTimeout(2000); await p.close(); p=await ctx.newPage();
  await p.addInitScript(()=>{ window.__log=[]; const t0=performance.now(); const iv=setInterval(()=>{ const s=window.__sp?.store.getState(); if(!s) return; if(!window.__sub){ window.__sub=1; window.__sp.store.subscribe((n,o)=>{ if(n.restored!==o.restored||n.viewerReady!==o.viewerReady) window.__log.push({t:Math.round(performance.now()-t0),restored:n.restored,ready:n.viewerReady}); }); window.__log.push({t:Math.round(performance.now()-t0),init:true,restored:s.restored,ready:s.viewerReady}); clearInterval(iv);} },20); });
  await p.goto(L.BASE); await p.waitForTimeout(30000); const log=await p.evaluate(()=>window.__log); out.push({run,log}); console.log(JSON.stringify({run,log})); await ctx.close(); }
 L.save('f004-diag.json',out); await b.close(); })();
