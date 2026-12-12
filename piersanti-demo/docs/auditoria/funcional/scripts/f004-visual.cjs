// F-004 r2: el store dice restored=true 15 s, pero ¿se ve? Muestreo por segundo: estado, caja, estilos y quién tapa el centro del aviso.
const L=require('./lib.cjs');
(async()=>{ const b=await L.launch(); const out=[];
 for(let run=1;run<=2;run++){ const ctx=await b.newContext({viewport:{width:1440,height:900}}); let p=await ctx.newPage(); await p.goto(L.BASE); await L.ready(p,true);
  await p.locator('.model',{hasText:'DF2142 · 42 pies'}).click(); await p.waitForTimeout(2000); await p.close(); p=await ctx.newPage(); await p.goto(L.BASE);
  await p.waitForFunction(()=>window.__sp?.store.getState().viewerReady===true,null,{timeout:120000}); const rows=[];
  for(let i=0;i<18;i++){ rows.push(await p.evaluate(()=>{ const s=window.__sp.store.getState(); const el=document.querySelector('.restored'); if(!el) return {restored:s.restored,el:false};
     const r=el.getBoundingClientRect(); const cs=getComputedStyle(el); const top=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2); const covered=top&&!(el===top||el.contains(top));
     return {restored:s.restored,x:Math.round(r.left),y:Math.round(r.top),w:Math.round(r.width),h:Math.round(r.height),op:cs.opacity,vis:cs.visibility,disp:cs.display,covered:covered?((top.className||top.tagName)+'').slice(0,50):false,notice:!!s.notice}; }));
   if(i===3||i===10) await p.screenshot({path:L.CAP+`/F-004-r2-t${i}-${run}.png`}); await p.waitForTimeout(1000); }
  out.push({run,rows}); console.log(JSON.stringify({run,rows})); await ctx.close(); }
 L.save('f004-visual.json',out); await b.close(); })();
