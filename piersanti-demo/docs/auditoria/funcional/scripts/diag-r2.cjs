// Ronda 2: (a) error 'isReady' con prefers-reduced-motion, con stack; (b) qué clave basura de localStorage tira "Failed to construct 'URL'"
const L=require('./lib.cjs');
(async()=>{ const b=await L.launch(); const R={isReady:[],basura:[]};
 for(let run=1;run<=3;run++){ for(const rm of ['reduce','no-preference']){ const ctx=await b.newContext({viewport:{width:1280,height:800},reducedMotion:rm}); const p=await ctx.newPage(); const errs=[]; p.on('pageerror',e=>errs.push({m:e.message,stack:(e.stack||'').split('\n').slice(0,5).join(' | ')}));
  const qs=[]; await p.goto(L.BASE); await p.waitForFunction(()=>window.__sp?.store.getState().viewerReady===true,null,{timeout:120000});
  const unsub=await p.evaluate(()=>{ window.__q=[]; window.__sp.store.subscribe((n,o)=>{ if(n.quality!==o.quality) window.__q.push(o.quality+'->'+n.quality+'@'+Math.round(performance.now())); }); return 1; });
  await p.locator('.model',{hasText:'DF2130 · 30 pies'}).click().catch(()=>{}); await p.waitForTimeout(8000);
  R.isReady.push({run,rm,errs,quality:await p.evaluate(()=>({q:window.__sp.store.getState().quality,changes:window.__q}))}); console.log(JSON.stringify(R.isReady[R.isReady.length-1]).slice(0,600)); await ctx.close(); } }
 const keys=['piersanti:family','piersanti:last','piersanti:cfg:draper','umbral:gpu'];
 for(let run=1;run<=2;run++){ for(const k of keys){ const ctx=await b.newContext({viewport:{width:1280,height:800}}); const p=await ctx.newPage(); await p.goto(L.BASE); await L.ready(p,true); await p.evaluate(k=>localStorage.setItem(k,'%%%basura'),k); const errs=[]; p.on('pageerror',e=>errs.push(e.message)); await p.reload(); await L.ready(p,true); const s=await L.st(p); R.basura.push({run,k,errs,model:s.config.model,rules:L.rules(s.config)}); console.log(JSON.stringify(R.basura[R.basura.length-1])); await ctx.close(); } }
 L.save('diag-r2.json',R); await b.close(); })();
