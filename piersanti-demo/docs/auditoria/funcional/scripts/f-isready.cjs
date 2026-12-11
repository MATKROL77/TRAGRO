const L=require('./lib.cjs');
(async()=>{ const b=await L.launch(); const out=[];
 for(let run=1;run<=3;run++){ const ctx=await b.newContext({viewport:{width:1440,height:900}}); const p=await ctx.newPage(); const errs=[]; p.on('pageerror',e=>errs.push({t:Date.now(),m:e.message,stack:(e.stack||'').split('\n').slice(0,4).join(' | ')}));
  await p.goto(L.BASE); await L.ready(p); const marks=[];
  for(const w of ['DF2145 · 45 pies','DF2130 · 30 pies','DF2142 · 42 pies','DF2145 · 45 pies']){ const n=errs.length; await p.locator('.model',{hasText:w}).click(); await p.waitForTimeout(2500); marks.push({w,newErrs:errs.length-n}); }
  out.push({run,marks,errs}); await ctx.close(); }
 console.log(JSON.stringify(out,null,1)); L.save('f-isready.json',out); await b.close(); })();
