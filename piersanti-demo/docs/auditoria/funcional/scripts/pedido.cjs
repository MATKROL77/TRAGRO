// Formulario de pedido: validaciones, doble clic, red caída, 429/500, éxito (interceptados) + 1 envío real
const L=require('./lib.cjs');
const REAL=process.argv.includes('--real');
(async()=>{ const b=await L.launch(); const ctx=await b.newContext({viewport:{width:1440,height:900}}); const p=await ctx.newPage(); const errs=L.watch(p);
 let mode={status:201,body:{ok:true,ref:'PS-TEST-0001'},delay:0,abort:false}; const posts=[];
 await p.route('**/api/pedido',async r=>{ posts.push(r.request().postDataJSON()); if(mode.delay) await new Promise(z=>setTimeout(z,mode.delay)); if(mode.abort) return r.abort('internetdisconnected'); return r.fulfill({status:mode.status,contentType:'application/json',body:JSON.stringify(mode.body)}); });
 await p.goto(L.URL); await L.ready(p);
 await p.evaluate(()=>{const s=window.__sp.store.getState(); s.setModel('df2137'); s.select('combineBrand','mf'); s.select('combine_mf','mf9895'); s.select('knifeDrive','schumacher'); s.select('heightSensor','on');}); await p.waitForTimeout(400);
 const R={};
 const open=async()=>{ await p.getByRole('button',{name:'Enviar pedido',exact:true}).first().click(); await p.waitForTimeout(600); return p.locator('[role=dialog][aria-label="Enviar pedido"]'); };
 const sendBtn=dlg=>dlg.locator('.btn-accent',{hasText:'Enviar pedido'}).last();
 const errsShown=async dlg=>(await dlg.locator('.error').allInnerTexts());
 let dlg=await open();
 // 1 vacío
 await sendBtn(dlg).click(); await p.waitForTimeout(400); R.vacio={posts:posts.length,errors:await errsShown(dlg),focus:await p.evaluate(()=>document.activeElement.id||document.activeElement.outerHTML.slice(0,80))};
 await p.screenshot({path:L.CAP+'/05-pedido-vacio.png'});
 const fill=async(o)=>{ for(const [k,v] of Object.entries(o)){ const f=dlg.getByLabel(k,{exact:false}).first(); await f.fill(v);} };
 // 2 inválidos
 const inval=[];
 for(const [em,ph] of [['a@b',''],['audit@',''],['audit@example','x'],['', 'abc'],['','12'],['@example.com',''],['audit@example.com','+54 9 (11) 1234-5678'],['a b@example.com','']]){
  await fill({'Nombre y apellido':'AUDIT TEST','Teléfono':ph,'Email':em}); const n=posts.length; await sendBtn(dlg).click(); await p.waitForTimeout(300); inval.push({em,ph,posted:posts.length>n,errors:await errsShown(dlg)}); }
 R.invalidos=inval;
 // 3 sin consentimiento
 await fill({'Nombre y apellido':'AUDIT TEST','Email':'audit@example.com','Teléfono':''}); let n=posts.length; await sendBtn(dlg).click(); await p.waitForTimeout(300); R.sinConsent={posted:posts.length>n,errors:await errsShown(dlg)};
 // 4 textos largos y maliciosos + doble clic + éxito interceptado
 const evil='<img src=x onerror=window.__xss=1>'+'Ñ'.repeat(400);
 await fill({'Nombre y apellido':'AUDIT TEST '+evil,'Empresa':'AUDIT TEST "\'><script>window.__xss=2</script>','Email':'audit@example.com','Localidad':'x'.repeat(500),'Comentarios':'línea1\nlínea2 '+'z'.repeat(5000)});
 await dlg.locator('#q-consent').check();
 mode={status:201,body:{ok:true,ref:'PS-TEST-0001'},delay:1500}; n=posts.length;
 await sendBtn(dlg).dblclick(); await sendBtn(dlg).click({force:true,timeout:500}).catch(()=>{}); await p.waitForTimeout(2500);
 R.dobleClic={posts:posts.length-n}; const body=posts[posts.length-1]; const s=await L.st(p);
 R.cuerpo={keys:Object.keys(body),contactLens:Object.fromEntries(Object.entries(body.contact||{}).map(([k,v])=>[k,String(v).length])),configSame:JSON.stringify(body.config?.selections)===JSON.stringify(s.config.selections)&&body.config?.model===s.config.model,clientTotal:body.clientTotal,oracle:L.oracle(s.config)};
 const ok=p.locator('[role=dialog]').last(); R.exito={text:(await ok.innerText()).replace(/\s+/g,' ').slice(0,2500),xss:await p.evaluate(()=>window.__xss||null),hasRef:(await ok.innerText()).includes('PS-TEST-0001')};
 await p.screenshot({path:L.CAP+'/05-pedido-exito-interceptado.png',fullPage:false});
 const t=R.exito.text; R.exitoContiene=Object.fromEntries([['ancho','DF2137'],['marca','Massey'],['modelo','9895'],['acople','máscara'],['schumacher','Schumacher'],['sensor','sensor de altura'],['total',(L.oracle(s.config)).toLocaleString('es-AR')],['nombre','AUDIT TEST'],['email','audit@example.com'],['ref','PS-TEST-0001']].map(([k,v])=>[k,t.includes(v)]));
 // cerrar y volver a abrir: ¿formulario limpio o conserva datos?
 await p.keyboard.press('Escape'); await p.waitForTimeout(400);
 // 5 red caída / 429 / 500
 for(const [lbl,m] of [['red caída',{abort:true}],['429',{status:429,body:{ok:false,error:'rate-limited'}}],['500',{status:500,body:{ok:false,error:'storage'}}],['201 sin ref',{status:201,body:{ok:true}}],['200 html',{status:200,body:'<html>'}]]){
  dlg=await open(); mode=m; const f0=await dlg.getByLabel('Nombre y apellido').inputValue();
  await fill({'Nombre y apellido':'AUDIT TEST','Email':'audit@example.com'}); if(!(await dlg.locator('#q-consent').isChecked())) await dlg.locator('#q-consent').check();
  n=posts.length; await sendBtn(dlg).click(); await p.waitForTimeout(1500);
  R[lbl]={prefilled:f0,posted:posts.length-n,alert:await p.locator('[role=alert]').allInnerTexts(),btnEnabled:await sendBtn(dlg).isEnabled().catch(()=>null),stillOpen:await dlg.isVisible()};
  await p.screenshot({path:L.CAP+`/05-pedido-${lbl.replace(/ /g,'_')}.png`});
  await p.keyboard.press('Escape'); await p.waitForTimeout(400); }
 // Enter en un campo envía
 dlg=await open(); mode={status:201,body:{ok:true,ref:'PS-TEST-0002'}}; await fill({'Nombre y apellido':'AUDIT TEST','Email':'audit@example.com'}); if(!(await dlg.locator('#q-consent').isChecked())) await dlg.locator('#q-consent').check();
 n=posts.length; await dlg.getByLabel('Email').press('Enter'); await p.waitForTimeout(1200); R.enterEnvia={posted:posts.length-n};
 await p.keyboard.press('Escape'); await p.waitForTimeout(300);
 R.errs=errs.slice();
 if(REAL){ await p.unroute('**/api/pedido'); const resp=[]; p.on('response',r=>{ if(r.url().includes('/api/pedido')) resp.push(r.status()); });
  dlg=await open(); await fill({'Nombre y apellido':'AUDIT TEST','Empresa':'AUDIT TEST','Email':'audit@example.com','Teléfono':'','Comentarios':'Prueba de auditoría funcional, ignorar.'}); if(!(await dlg.locator('#q-consent').isChecked())) await dlg.locator('#q-consent').check();
  await sendBtn(dlg).click(); await p.waitForTimeout(5000); const okd=p.locator('[role=dialog]').last(); R.real={status:resp,text:(await okd.innerText()).replace(/\s+/g,' ').slice(0,2500)}; await p.screenshot({path:L.CAP+'/05-pedido-real-exito.png'}); }
 L.save('pedido.json',R); console.log(JSON.stringify(R,null,1).slice(0,9000)); await b.close(); })();
