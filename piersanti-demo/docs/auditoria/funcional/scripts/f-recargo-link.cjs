// Repro: link con colores no estándar / texto => recargos de plantilla (pintura 950, texto 180) que no existen en datos-df2100.json
const L=require('./lib.cjs');
const enc=o=>Buffer.from(JSON.stringify(o)).toString('base64url');
const cfg={v:1,f:'draper',m:'df2140',r:1,s:0,o:{combineBrand:'caseih',combine_caseih:'af7150',gaugeWheels:'on'},c:['#FF0000','#00FF00','RAL3020','RAL6018'],t:'AUDIT'};
(async()=>{ const b=await L.launch(); const out=[];
 for(let run=1;run<=2;run++){ const ctx=await b.newContext({viewport:{width:1440,height:900}}); const p=await ctx.newPage(); const errs=L.watch(p); let body=null;
  await p.route('**/api/pedido',r=>{ body=r.request().postDataJSON(); r.fulfill({status:201,contentType:'application/json',body:'{"ok":true,"ref":"PS-TEST-0003"}'}); });
  const url=L.BASE+'?cfg='+enc(cfg); await p.goto(url); await L.ready(p); const s=await L.st(p); const sh=await L.shown(p);
  await p.getByRole('button',{name:'Detalle del precio'}).first().click(); await p.waitForTimeout(500); const det=(await p.locator('.pcard-details').innerText()).replace(/\s+/g,' ');
  await p.screenshot({path:L.CAP+`/F-recargo-link-detalle-${run}.png`});
  await p.getByRole('button',{name:'Detalle del precio'}).first().click();
  await p.locator('button.btn-accent:text-is("Enviar pedido")').first().click(); await p.waitForTimeout(700); const dlg=(await p.locator('[role=dialog]').last().innerText()).replace(/\s+/g,' ');
  await p.screenshot({path:L.CAP+`/F-recargo-link-pedido-${run}.png`});
  out.push({run,url,colors:s.config.colors,text:s.config.text,shown:sh,oracle:L.oracle(s.config),detalle:det,modalPedido:dlg.slice(0,1400),errs}); await ctx.close(); }
 L.save('F-recargo-link.json',out); console.log(JSON.stringify(out.map(o=>({run:o.run,shown:o.shown,oracle:o.oracle,colors:o.colors,text:o.text,detalle:o.detalle})),null,1)); await b.close(); })();
