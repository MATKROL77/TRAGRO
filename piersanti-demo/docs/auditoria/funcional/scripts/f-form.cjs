const L=require('./lib.cjs');
(async()=>{ const b=await L.launch(); const p=await b.newPage({viewport:{width:1440,height:900}}); await p.goto(L.URL); await L.ready(p,true); const posts=[]; await p.route('**/api/pedido',r=>{posts.push(1); r.fulfill({status:201,contentType:'application/json',body:'{"ok":true,"ref":"PS-TEST-9"}'});});
 await p.locator('button.btn-accent:text-is("Enviar pedido")').first().click(); await p.waitForTimeout(600); const dlg=p.locator('[role=dialog]').last();
 console.log(await dlg.locator('input,textarea').evaluateAll(es=>es.map(e=>e.id+':'+e.type+':'+e.name+':'+(e.labels?.[0]?.innerText||'').replace(/\s+/g,' '))));
 for(const lbl of ['Teléfono','Email']){ console.log(lbl,'->',await dlg.getByLabel(lbl).evaluateAll(es=>es.map(e=>e.id))); }
 const out=[];
 for(const [em,ph] of [['a@b',''],['audit@example','']]){ for(let k=0;k<2;k++){ await dlg.locator('input[id$=name]').first().fill('AUDIT TEST'); await dlg.locator('input[type=email]').fill(em); await dlg.locator('input[type=tel]').fill(ph); if(!(await dlg.locator('#q-consent').isChecked())) await dlg.locator('#q-consent').check(); const n=posts.length; await dlg.locator('.btn-accent',{hasText:'Enviar pedido'}).last().click(); await p.waitForTimeout(500); out.push({em,ph,posted:posts.length>n,errors:await dlg.locator('.error').allInnerTexts()}); } }
 console.log(JSON.stringify(out)); await b.close(); })();
