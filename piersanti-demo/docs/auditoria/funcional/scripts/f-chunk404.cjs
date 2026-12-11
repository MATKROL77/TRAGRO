// Simula un deploy nuevo con index.html viejo en caché: solo falla UN chunk diferido (no los vendors) y luego todos.
const L=require('./lib.cjs');
(async()=>{ const b=await L.launch(); const out=[];
 for(const [lbl,re] of [['todos los chunks salvo index',/assets\/(?!index-).*\.js$/],['todos los chunks salvo index (2)',/assets\/(?!index-).*\.js$/],['solo three-*.js',/assets\/three-.*\.js$/]]){
  const ctx=await b.newContext({viewport:{width:1280,height:800}}); const p=await ctx.newPage(); const errs=L.watch(p); await p.route(re,r=>r.fulfill({status:404,body:''}));
  await p.goto(L.BASE); await p.waitForTimeout(20000); const body=(await p.locator('body').innerText()).replace(/\s+/g,' ').slice(0,300); const btns=await p.locator('button').count();
  await p.screenshot({path:L.CAP+`/F-chunk404-${out.length+1}.png`}); out.push({lbl,body,btns,errs:errs.filter(e=>!/Failed to load resource/.test(e)).slice(0,5)}); await ctx.close(); }
 console.log(JSON.stringify(out,null,1)); L.save('f-chunk404.json',out); await b.close(); })();
