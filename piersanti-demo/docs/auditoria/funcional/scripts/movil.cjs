// Celular: iPhone 13 + 320/360/390/412 táctil; zoom 150 % (911×512)
const L=require('./lib.cjs'); const {devices}=require('playwright');
(async()=>{ const b=await L.launch(); const R=[];
 const vps=[['iPhone 13',devices['iPhone 13']],['320',{viewport:{width:320,height:640},isMobile:true,hasTouch:true,deviceScaleFactor:2}],['360',{viewport:{width:360,height:740},isMobile:true,hasTouch:true,deviceScaleFactor:2}],['390',{viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2}],['412',{viewport:{width:412,height:915},isMobile:true,hasTouch:true,deviceScaleFactor:2}],['zoom150 911x512',{viewport:{width:911,height:512}}]];
 for(const [name,opt] of vps){ const ctx=await b.newContext({...opt}); const p=await ctx.newPage(); const errs=L.watch(p); const r={name,issues:[]};
  await p.goto(L.URL); await L.ready(p,true); const mob=!!opt.hasTouch; const tap=async loc=>{ if(mob) await loc.tap(); else await loc.click(); await p.waitForTimeout(350); };
  const probe=async(lbl)=>{ const ov=await L.overflow(p); const ti=await L.textIssues(p);
   const bar=await p.evaluate(()=>{ const el=document.querySelector('.mbar, [class*=mbar], .bottom-bar'); if(!el) return null; const rc=el.getBoundingClientRect(); const pos=getComputedStyle(el).position; return {top:rc.top,bottom:rc.bottom,h:rc.height,vh:innerHeight,pos,txt:el.innerText.replace(/\s+/g,' ').slice(0,120)}; });
   // botón principal tapado?
   const cover=await p.evaluate(()=>{ const btns=[...document.querySelectorAll('.mbar button, [class*=mbar] button')].filter(b=>b.offsetParent); return btns.map(b=>{const rc=b.getBoundingClientRect(); const x=rc.left+rc.width/2,y=rc.top+rc.height/2; const top=document.elementFromPoint(x,y); return {t:b.innerText.replace(/\s+/g,' ').slice(0,30),w:Math.round(rc.width),h:Math.round(rc.height),covered:!(top&&(top===b||b.contains(top))),by:top&&!(top===b||b.contains(top))?(top.className||top.tagName).toString().slice(0,40):null};}); });
   const small=await p.evaluate(()=>[...document.querySelectorAll('button,a,[role=radio],input,select')].filter(e=>e.offsetParent&&getComputedStyle(e).visibility!=='hidden').map(e=>{const rc=e.getBoundingClientRect(); return {t:(e.getAttribute('aria-label')||e.innerText||e.tagName).replace(/\s+/g,' ').slice(0,25),w:Math.round(rc.width),h:Math.round(rc.height)};}).filter(x=>x.w>0&&(x.w<44||x.h<44)));
   const sh=await L.shown(p); const s=await L.st(p);
   r[lbl]={ov,ti,bar,cover,smallTargets:small.length,smallEx:small.slice(0,8),price:sh.attr,ok:sh.ok,oracle:L.oracle(s.config)}; if(ov>0) r.issues.push(lbl+' desborde '+ov); if(cover.some(c=>c.covered)) r.issues.push(lbl+' botón tapado '+JSON.stringify(cover.filter(c=>c.covered))); if(sh.attr!==L.oracle(s.config)) r.issues.push(lbl+' precio'); };
  await probe('inicio'); await p.screenshot({path:L.CAP+`/09-${name.replace(/\W+/g,'_')}-inicio.png`});
  // recorrer pasos con la barra inferior "Siguiente"
  const next=p.locator('.mbar button, [class*=mbar] button').filter({hasText:/Siguiente|Enviar pedido/}).last(); r.nextExists=await next.count();
  const labels=[];
  for(let i=0;i<5;i++){ if(!(await next.count())) break; labels.push((await next.innerText()).replace(/\s+/g,' ')); if(/Enviar pedido/.test(labels[labels.length-1])) break; await tap(next); await p.waitForTimeout(300); }
  r.nextLabels=labels; await probe('ultimo paso'); await p.screenshot({path:L.CAP+`/09-${name.replace(/\W+/g,'_')}-ultimo.png`});
  // fila de pasos: tocar paso 2 y una cosechadora
  const tab=p.locator('.step-tab').nth(1); r.stepTabVisible=await tab.isVisible(); if(r.stepTabVisible){ await tap(tab); await tap(L.optCard(p,'Marca de tu cosechadora','Claas')); await tap(L.optCard(p,'Modelo Claas','Trion 740')); await probe('paso2'); await p.screenshot({path:L.CAP+`/09-${name.replace(/\W+/g,'_')}-paso2.png`}); }
  // hoja de desglose
  const det=p.getByRole('button',{name:/Detalle del precio|desglose|Ver detalle/}).first(); r.detalleBtn=await det.count();
  const priceBtn=p.locator('.mbar [data-total], .mbar-price, [class*=mbar] [data-total]').first();
  const opener=(await det.count()&&await det.isVisible())?det:priceBtn; if(await opener.count()){ await tap(opener); await p.waitForTimeout(600); const sheet=await p.evaluate(()=>{const d=[...document.querySelectorAll('[role=dialog],.sheet,[class*=sheet],.pcard-details')].filter(e=>e.offsetParent||e.getClientRects().length); return d.map(e=>({cls:e.className.toString().slice(0,40),txt:e.innerText.replace(/\s+/g,' ').slice(0,300),r:e.getBoundingClientRect().toJSON()}));}); r.hoja=sheet; await p.screenshot({path:L.CAP+`/09-${name.replace(/\W+/g,'_')}-hoja.png`}); await p.keyboard.press('Escape'); await p.waitForTimeout(400); }
  // modal Enviar pedido desde la barra
  await p.evaluate(()=>window.__sp.store.getState().setStep(4)); await p.waitForTimeout(300);
  const send=p.locator('.mbar button, [class*=mbar] button').filter({hasText:'Enviar pedido'}).last(); if(await send.count()){ await tap(send); await p.waitForTimeout(700); const dlg=p.locator('[role=dialog]').last(); r.modalPedido={visible:await dlg.isVisible(),ov:await L.overflow(p),box:await dlg.boundingBox()}; const sb=dlg.locator('.btn-accent',{hasText:'Enviar pedido'}).last(); await sb.scrollIntoViewIfNeeded().catch(()=>{}); r.modalPedido.sendVisible=await sb.isVisible().catch(()=>false); await p.screenshot({path:L.CAP+`/09-${name.replace(/\W+/g,'_')}-pedido.png`}); await p.keyboard.press('Escape'); }
  r.errs=errs; R.push(r); console.log(name, JSON.stringify({issues:r.issues,next:r.nextLabels,small:r.inicio?.smallTargets,hoja:(r.hoja||[]).length,modal:r.modalPedido,bar:r.inicio?.bar,errs:errs.length})); await ctx.close(); }
 L.save('movil.json',R); await b.close(); })();
