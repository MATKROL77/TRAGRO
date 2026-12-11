// Repro F-005 (Vassalli DR550 -> V760 en 35 pies) y F-009 ("Entrega estimada: 0 días" en Resumen), x2
const L=require('./lib.cjs');
(async()=>{ const b=await L.launch(); const out=[];
 for(let run=1;run<=2;run++){ const ctx=await b.newContext({viewport:{width:1440,height:900}}); const p=await ctx.newPage(); await p.goto(L.BASE); await L.ready(p,true); const r={run};
  await p.locator('.model',{hasText:'DF2130 · 30 pies'}).click(); await p.locator('.step-tab').nth(1).click(); await L.optCard(p,'Marca de tu cosechadora','Vassalli / Don Roque').click(); await L.optCard(p,'Modelo Vassalli / Don Roque','Vassalli DR550 Ax Mix').click(); await p.waitForTimeout(500);
  await p.locator('.step-tab').nth(0).click(); await p.locator('.model',{hasText:'DF2135 · 35 pies'}).click(); await p.waitForTimeout(800);
  const s=await L.st(p); r.vassalli=s.config.selections.combine_vassalli; r.aviso=await p.evaluate(()=>{const t=document.body.innerText; const i=t.indexOf('Ajustamos'); return i>=0?t.slice(i,i+220).replace(/\s+/g,' '):null;}); await p.screenshot({path:L.CAP+`/F-vassalli-${run}.png`});
  await p.locator('button:text-is("Resumen")').first().click(); await p.waitForTimeout(1500); const t=await p.locator('[role=dialog]').last().innerText(); r.entrega=(t.match(/Entrega estimada[^\n]*/)||[null])[0]; await p.keyboard.press('Escape');
  out.push(r); await ctx.close(); }
 console.log(JSON.stringify(out,null,1)); L.save('f-repro-final.json',out); await b.close(); })();
