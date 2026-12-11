// ENVÍO REAL 2 de 2 desde la UI (clics reales), cargando un link con colores/texto no estándar: ¿el servidor cobra el recargo? ¿el éxito muestra el pedido completo?
const L=require('./lib.cjs');
const enc=o=>Buffer.from(JSON.stringify(o)).toString('base64url');
const cfg={v:1,f:'draper',m:'df2137',r:1,s:0,o:{combineBrand:'mf',combine_mf:'mf9895',knifeDrive:'schumacher',heightSensor:'on',gaugeWheels:'on'},c:['#FF0000','#00FF00','RAL3020','RAL6018'],t:'AUDIT'};
(async()=>{ const b=await L.launch(); const ctx=await b.newContext({viewport:{width:1440,height:900}}); const p=await ctx.newPage(); const errs=L.watch(p); const R={};
 const resp=[]; p.on('response',async r=>{ if(r.url().includes('/api/pedido')) resp.push({status:r.status(),body:await r.text().catch(()=>null)}); });
 const reqs=[]; p.on('request',r=>{ if(r.url().includes('/api/pedido')) reqs.push(r.postDataJSON()); });
 await p.goto(L.BASE+'?cfg='+enc(cfg)); await L.ready(p); const s=await L.st(p); R.shown=(await L.shown(p)).attr; R.oracle=L.oracle(s.config);
 await p.locator('button.btn-accent:text-is("Enviar pedido")').first().click(); await p.waitForTimeout(700); const dlg=p.locator('[role=dialog][aria-label="Enviar pedido"]');
 await dlg.getByLabel('Nombre y apellido').fill('AUDIT TEST'); await dlg.getByLabel('Empresa',{exact:false}).fill('AUDIT TEST'); await dlg.getByLabel('Email').fill('audit@example.com'); await dlg.getByLabel('Comentarios',{exact:false}).fill('Auditoría funcional (envío real 2/2), ignorar.');
 await dlg.locator('#q-consent').check(); await dlg.locator('.btn-accent',{hasText:'Enviar pedido'}).last().click();
 await p.waitForTimeout(6000); const ok=p.locator('[role=dialog]').last(); R.successText=(await ok.innerText()).replace(/\s+/g,' '); await p.screenshot({path:L.CAP+'/05-pedido-real-exito.png'});
 await ok.screenshot({path:L.CAP+'/05-pedido-real-exito-modal.png'}).catch(()=>{});
 R.requests=reqs.map(r=>({clientTotal:r.clientTotal,model:r.config?.model,colors:r.config?.colors,text:r.config?.text})); R.responses=resp;
 // persistencia del recargo: recargar sin link
 await p.keyboard.press('Escape'); await p.goto(L.URL); await L.ready(p); const s2=await L.st(p); R.trasRecargaSinLink={colors:s2.config.colors,text:s2.config.text,shown:(await L.shown(p)).attr,oracle:L.oracle(s2.config),aviso:/Recuperamos/.test(await p.locator('body').innerText())};
 R.errs=errs; L.save('pedido-real-ui.json',R); console.log(JSON.stringify(R,null,1)); await b.close(); })();
