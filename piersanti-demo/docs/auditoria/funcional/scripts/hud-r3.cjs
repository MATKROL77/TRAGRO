// Ronda 3: ¿la capacidad del panel "cosechando" converge a la de la tarjeta (ancho × vel × eficiencia)? Muestreo 40 s, x2, con 2 anchos.
const L=require('./lib.cjs');
(async()=>{ const b=await L.launch(); const out=[];
 for(let run=1;run<=2;run++){ for(const w of ['DF2140 · 40 pies','DF2130 · 30 pies']){ const ctx=await b.newContext({viewport:{width:1440,height:900}}); const p=await ctx.newPage(); await p.goto(L.BASE); await L.ready(p,true);
  await p.locator('.model',{hasText:w}).click(); await p.waitForTimeout(800);
  const card=async()=>(await p.locator('body').innerText()).match(/CAPACIDAD\s*\n?\s*([\d,]+) ha\/h/i)?.[1];
  const c0=await card(); await p.getByRole('button',{name:'Ver cosechando'}).first().click(); const rows=[];
  for(let i=0;i<20;i++){ await p.waitForTimeout(2000); const t=await p.locator('body').innerText(); const m=t.match(/Velocidad\s*([\d,]+) km\/h\s*Capacidad\s*([\d,]+) ha\/h\s*Cosecha por hora\s*([\d,]+) t\/h/); rows.push(m?[m[1],m[2],m[3]].join('|'):null); if(i===15) await p.screenshot({path:L.CAP+`/HUD-${run}-${w.slice(0,6)}.png`}); }
  const prm=await p.evaluate(()=>window.__sp.store.getState().machineParams); out.push({run,w,tarjeta:c0,tarjetaFinal:await card(),hud:rows,params:prm}); console.log(JSON.stringify(out[out.length-1])); await ctx.close(); } }
 L.save('hud-r3.json',out); await b.close(); })();
