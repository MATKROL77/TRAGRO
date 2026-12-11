const L=require('./lib.cjs');
(async()=>{ const b=await L.launch(); const out=[];
 for(let run=1;run<=2;run++){ const ctx=await b.newContext({viewport:{width:1440,height:900}}); let p=await ctx.newPage(); await p.goto(L.BASE); await L.ready(p,true);
  await p.locator('.model',{hasText:'DF2142 · 42 pies'}).click(); await p.locator('.step-tab').nth(2).click(); await L.optCard(p,'Molinete','Molinete a levas').click(); await p.waitForTimeout(1500); await p.close();
  p=await ctx.newPage(); const t0=Date.now(); await p.goto(L.BASE); await p.getByText('Empezar de nuevo',{exact:true}).waitFor({timeout:60000}).catch(()=>{}); const seenAt=Date.now()-t0; const ready=await p.evaluate(()=>window.__sp?.store.getState().viewerReady);
  await p.getByText('Empezar de nuevo',{exact:true}).click({timeout:5000}).catch(()=>{}); await L.ready(p,true); const s=await L.st(p);
  out.push({run,seenAtMs:seenAt,viewerReadyWhenSeen:ready,model:s.config.model,reel:s.config.selections.reel,price:(await L.shown(p)).attr,ls:await p.evaluate(()=>Object.keys(localStorage))}); await ctx.close(); }
 console.log(JSON.stringify(out)); L.save('f-empezar.json',out); await b.close(); })();
