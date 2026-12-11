const L=require('./lib.cjs');
(async()=>{ const b=await L.launch(); const ctx=await b.newContext({viewport:{width:1440,height:900}}); let p=await ctx.newPage(); await p.goto(L.URL); await L.ready(p,true);
 await p.locator('.model',{hasText:'DF2135 · 35 pies'}).click(); await p.locator('.step-tab').nth(2).click(); await L.optCard(p,'Molinete','Molinete a levas').click(); await p.waitForTimeout(3000);
 console.log('ls',await p.evaluate(()=>Object.fromEntries(Object.keys(localStorage).map(k=>[k,localStorage.getItem(k).slice(0,80)]))), 'url', p.url());
 await p.close(); p=await ctx.newPage(); await p.goto(L.URL); await L.ready(p,true); await p.waitForTimeout(1500);
 const s=await L.st(p); console.log('model',s.config.model,s.config.selections.reel,'restored',await p.evaluate(()=>window.__sp.store.getState().restored),'notice',JSON.stringify(s.notice));
 const t=await p.locator('body').innerText(); console.log('aviso',/Recuperamos/.test(t), /Empezar de nuevo/.test(t)); await p.screenshot({path:L.CAP+'/06-reabrir.png'});
 // sin ?v=
 const p2=await ctx.newPage(); await p2.goto(L.BASE); await L.ready(p2,true); await p2.waitForTimeout(1500); const t2=await p2.locator('body').innerText(); console.log('sin v: model',(await L.st(p2)).config.model,'aviso',/Recuperamos/.test(t2)); await p2.screenshot({path:L.CAP+'/06-reabrir-sin-v.png'});
 await b.close(); })();
