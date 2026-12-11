// Modales y popover con teclado: Enter abre, foco adentro, Tab atrapado, Escape cierra, foco vuelve. Comparador A/B.
const L=require('./lib.cjs');
(async()=>{ const b=await L.launch(); const p=await b.newPage({viewport:{width:1440,height:900}}); const errs=L.watch(p); await p.goto(L.URL); await L.ready(p,true); const R={};
 const fdesc=()=>p.evaluate(()=>{const a=document.activeElement; return (a.getAttribute('aria-label')||a.innerText||a.tagName).replace(/\s+/g,' ').slice(0,50)+' <'+a.tagName+'.'+a.className.toString().slice(0,30)+'>';});
 for(const [name,sel] of [['Resumen','.pcard button:text-is("Resumen"), button:text-is("Resumen")'],['Enviar pedido','button.btn-accent:text-is("Enviar pedido")'],['Comparar','button:text-is("Comparar")']]){
  const btn=p.locator(sel).first(); await btn.focus(); const opener=await fdesc(); await p.keyboard.press('Enter'); await p.waitForTimeout(700);
  const dlg=p.locator('[role=dialog]').last(); const open=await dlg.isVisible(); const inside=await p.evaluate(()=>!!document.activeElement.closest('[role=dialog]'));
  const trail=[]; let escaped=false; for(let i=0;i<40;i++){ await p.keyboard.press('Tab'); const ins=await p.evaluate(()=>!!document.activeElement.closest('[role=dialog]')); if(!ins){escaped=true; trail.push('FUERA: '+await fdesc()); break;} }
  for(let i=0;i<3;i++){ await p.keyboard.press('Shift+Tab'); if(!await p.evaluate(()=>!!document.activeElement.closest('[role=dialog]'))){escaped=true; trail.push('FUERA shift: '+await fdesc()); break;} }
  await p.keyboard.press('Escape'); await p.waitForTimeout(600); const closed=!(await p.locator('[role=dialog]').count()); const back=await fdesc();
  R[name]={opener,open,focusInside:inside,tabEscapes:escaped,trail,escCloses:closed,focusBack:back,focusReturned:back===opener};
 }
 // popover detalle de precio
 const db=p.getByRole('button',{name:'Detalle del precio'}).first(); await db.focus(); await p.keyboard.press('Enter'); await p.waitForTimeout(500);
 const vis1=await p.locator('.pcard-details').isVisible(); const exp1=await db.getAttribute('aria-expanded'); const fin=await fdesc();
 await p.keyboard.press('Escape'); await p.waitForTimeout(500); const vis2=await p.locator('.pcard-details').isVisible().catch(()=>false); const exp2=await db.getAttribute('aria-expanded');
 R.detalle={abreEnter:vis1,ariaExpanded:exp1,focoTrasAbrir:fin,visibleTrasEscape:vis2,ariaTrasEscape:exp2,foco:await fdesc()};
 await p.screenshot({path:L.CAP+'/07-detalle-tras-escape.png'});
 if(vis2){ await db.click(); await p.waitForTimeout(300);} 
 // Comparador A/B
 await p.locator('button:text-is("Comparar")').first().click(); await p.waitForTimeout(500);
 let dlg=p.locator('[role=dialog]').last(); await dlg.getByRole('button',{name:'Guardar como A'}).click(); await p.waitForTimeout(300); await p.keyboard.press('Escape'); await p.waitForTimeout(300);
 await p.locator('.step-tab').nth(0).click(); await p.locator('.model',{hasText:'DF2145 · 45 pies'}).click(); await p.locator('.step-tab').nth(1).click(); await L.optCard(p,'Marca de tu cosechadora','Claas').click(); await L.optCard(p,'Modelo Claas','Lexion 8700').click().catch(async()=>{ const n=await p.locator('[role=radiogroup][aria-label="Modelo Claas"] .opt').allInnerTexts(); console.log(n);});
 await p.locator('.step-tab').nth(2).click(); await L.optCard(p,'Molinete','Molinete a levas').click(); await p.waitForTimeout(500);
 const cfgB=(await L.st(p)).config; const totB=L.oracle(cfgB);
 await p.locator('button:text-is("Comparar")').first().click(); await p.waitForTimeout(500); dlg=p.locator('[role=dialog]').last(); await dlg.getByRole('button',{name:'Guardar como B'}).click(); await p.waitForTimeout(600);
 const cmpTxt=(await dlg.innerText()).replace(/\s+/g,' '); await p.screenshot({path:L.CAP+'/07-comparador.png'});
 R.comparador={texto:cmpTxt.slice(0,1500),muestraB:cmpTxt.includes(totB.toLocaleString('es-AR')),muestraA:cmpTxt.includes('129.580'),diffs:await dlg.locator('[class*=diff],.is-diff,mark').count()};
 // cargar A
 const usar=dlg.getByRole('button',{name:/Usar esta|Cargar/}); R.comparador.botonesUsar=await usar.count();
 if(await usar.count()){ await usar.first().click(); await p.waitForTimeout(800); const s=await L.st(p); R.comparador.cargaA={model:s.config.model,brand:s.config.selections.combineBrand,price:(await L.shown(p)).attr,oracle:L.oracle(s.config),modalOpen:!!(await p.locator('[role=dialog]').count())}; }
 R.errs=errs; L.save('modales.json',R); console.log(JSON.stringify(R,null,1)); await b.close(); })();
