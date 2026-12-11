// Barra del visor: cámaras, escenas, cosechando, carro, cotas, menú ···, PNG, pantalla completa, botón cosechadora
const L=require('./lib.cjs');
(async()=>{ const b=await L.launch(); const ctx=await b.newContext({viewport:{width:1440,height:900},acceptDownloads:true}); const p=await ctx.newPage(); const errs=L.watch(p); await p.goto(L.URL); await L.ready(p,true); const R={steps:[]};
 const snap=async(lbl)=>{ const s=await p.evaluate(()=>{const g=window.__sp.store.getState(); return {scene:g.scene,pose:g.pose,showDims:g.showDims,camRequest:g.camRequest,showTractor:g.showTractor,detail:g.detail,sowing:g.sowing}}); const shot=L.CAP+'/08-'+lbl.replace(/[^\w]+/g,'_')+'.png'; await p.screenshot({path:shot}); R.steps.push({lbl,s,errs:errs.splice(0)}); };
 const all=await p.evaluate(()=>[...document.querySelectorAll('.viewer button, [class*=toolbar] button, [class*=tb-] button')].map(b=>(b.getAttribute('aria-label')||b.innerText).replace(/\s+/g,' ').trim()));
 R.botones=[...new Set(all)];
 // Cámaras
 const camBtn=p.getByRole('button',{name:'Cámaras',exact:true}).first(); await camBtn.click(); await p.waitForTimeout(400);
 const camItems=await p.evaluate(()=>[...document.querySelectorAll('[role=menu] [role=menuitem],[role=menu] button,[role=menuitemradio],.menu button')].map(b=>b.innerText.replace(/\s+/g,' ').trim()).filter(Boolean)); R.camaras=camItems; await p.keyboard.press('Escape');
 for(const c of ['General','De frente','Detalle del acople','Detalle de las lonas','Lateral','Superior','Cosechando']){
  await camBtn.click(); await p.waitForTimeout(300); const it=p.getByRole('menuitem',{name:c}).or(p.getByRole('menuitemradio',{name:c})).or(p.locator('[role=menu] button',{hasText:c})).first();
  if(!(await it.count())){ R.steps.push({lbl:'cam '+c,missing:true}); await p.keyboard.press('Escape'); continue;} await it.click(); await p.waitForTimeout(1800); await snap('cam '+c); }
 for(const sc of ['Campo','Ruta','Estudio']){ await p.getByRole('radio',{name:sc}).or(p.getByRole('button',{name:sc,exact:true})).first().click(); await p.waitForTimeout(2500); await snap('escena '+sc); }
 const play=p.getByRole('button',{name:'Ver cosechando'}).first(); await play.click(); await p.waitForTimeout(3000); await snap('cosechando'); const stop=p.getByRole('button',{name:/Detener/}).first(); R.hayDetener=await stop.count(); if(R.hayDetener){ await stop.click(); await p.waitForTimeout(1500); await snap('detener'); }
 const carro=p.getByRole('button',{name:/Cargar en el carro|Bajar del carro|carro/}).first(); await carro.click(); await p.waitForTimeout(2500); await snap('carro'); R.carroLabelDespues=await p.getByRole('button',{name:/carro/}).first().getAttribute('aria-label').catch(()=>null)||await p.getByRole('button',{name:/carro/}).first().innerText(); await p.getByRole('button',{name:/carro/}).first().click(); await p.waitForTimeout(2000); await snap('carro vuelta');
 // Más
 await p.getByRole('button',{name:'Más',exact:true}).first().click(); await p.waitForTimeout(400); R.menuMas=await p.evaluate(()=>[...document.querySelectorAll('[role=menu] *[role^=menuitem], [role=menu] button')].map(b=>(b.getAttribute('aria-label')||b.innerText).replace(/\s+/g,' ').trim()+(b.getAttribute('aria-checked')?'['+b.getAttribute('aria-checked')+']':''))); await snap('menu mas');
 const items=R.menuMas.slice();
 for(const it of items){ const name=it.replace(/\[.*\]$/,''); await p.keyboard.press('Escape'); await p.waitForTimeout(200); await p.getByRole('button',{name:'Más',exact:true}).first().click(); await p.waitForTimeout(300); const el=p.locator('[role=menu]').getByText(name,{exact:true}).first(); if(!(await el.count())) continue; await el.click().catch(e=>R.steps.push({lbl:'mas '+name,err:e.message.slice(0,100)})); await p.waitForTimeout(1500); await snap('mas '+name); }
 await p.keyboard.press('Escape');
 // Captura PNG
 const dl=p.waitForEvent('download',{timeout:20000}).catch(()=>null); await p.getByRole('button',{name:'Captura PNG',exact:true}).first().click(); const d=await dl; R.png=d?{name:d.suggestedFilename(),size:(await require('fs').promises.stat(await d.path())).size}:null;
 // Pantalla completa
 await p.getByRole('button',{name:'Pantalla completa',exact:true}).first().click(); await p.waitForTimeout(800); R.fullscreen=await p.evaluate(()=>!!document.fullscreenElement); await snap('fullscreen'); await p.keyboard.press('Escape'); await p.waitForTimeout(500);
 R.trasFullscreen={fs:await p.evaluate(()=>!!document.fullscreenElement),viewerRect:await p.evaluate(()=>document.querySelector('.viewer').getBoundingClientRect().toJSON()),cls:await p.evaluate(()=>document.querySelector('.viewer').className),stepTabCovered:await p.evaluate(()=>{const b=document.querySelectorAll('.step-tab')[1]; const r=b.getBoundingClientRect(); const t=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2); return !(b===t||b.contains(t))?(t.className||t.tagName).toString():false;})}; await p.screenshot({path:L.CAP+'/08-tras-fullscreen.png'}); L.save('barra.json',R);
 try{
 // Botón cosechadora (ocultar/mostrar)
 const cb=p.getByRole('button',{name:/[Cc]osechadora/}).filter({hasNotText:'Siguiente'}); R.cosechadoraBtns=await cb.evaluateAll(es=>es.map(e=>(e.getAttribute('aria-label')||e.innerText)+' pressed='+e.getAttribute('aria-pressed')));
 const st0=await p.evaluate(()=>window.__sp.store.getState().showTractor);
 const tb=p.locator('.viewer button').filter({hasText:/[Cc]osechadora/}).first();
 if(await tb.count()){ await tb.click(); await p.waitForTimeout(800); const st1=await p.evaluate(()=>window.__sp.store.getState().showTractor); await snap('cosechadora oculta'); await tb.click(); await p.waitForTimeout(800); R.toggleCosechadora={antes:st0,despues:st1,vuelta:await p.evaluate(()=>window.__sp.store.getState().showTractor)}; }
 }catch(e){ R.cosechadoraErr=e.message.slice(0,200); }
 // precio no cambia por acciones del visor
 const s=await L.st(p); R.precioFinal={shown:(await L.shown(p)).attr,oracle:L.oracle(s.config)}; R.errsFinal=errs;
 L.save('barra.json',R); console.log(JSON.stringify(R,null,1).slice(0,7000)); await b.close(); })();
