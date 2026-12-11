const L=require('./lib.cjs');
(async()=>{ const b=await L.launch(); const out=[];
 for(let run=1;run<=2;run++){ const ctx=await b.newContext({viewport:{width:1440,height:900}}); let p=await ctx.newPage(); await p.goto(L.BASE); await L.ready(p,true); const r={run};
  const fd=()=>p.evaluate(()=>{const a=document.activeElement; return {t:(a.getAttribute('aria-label')||a.innerText||'').replace(/\s+/g,' ').slice(0,40),inDlg:!!a.closest('[role=dialog]'),tag:a.tagName}});
  const btn=p.locator('button:text-is("Resumen")').first(); await btn.focus(); await p.keyboard.press('Enter'); await p.waitForTimeout(2500);
  r.dialogs=await p.locator('[role=dialog]').count(); r.focusAfterOpen=await fd(); const trail=[]; for(let i=0;i<25;i++){ await p.keyboard.press('Tab'); const f=await fd(); trail.push(f.inDlg?'in':'OUT:'+f.t); } r.tabTrail=trail.join(','); 
  for(let i=0;i<3;i++){ await p.keyboard.press('Shift+Tab'); } r.afterShift=await fd(); await p.keyboard.press('Escape'); await p.waitForTimeout(800); r.dialogsAfterEsc=await p.locator('[role=dialog]').count(); r.focusBack=await fd();
  // Empezar de nuevo después de que cargó
  await p.locator('.model',{hasText:'DF2142 · 42 pies'}).click(); await p.locator('.step-tab').nth(2).click(); await L.optCard(p,'Molinete','Molinete a levas').click(); await p.waitForTimeout(1500); await p.close();
  p=await ctx.newPage(); await p.goto(L.BASE); await p.waitForFunction(()=>window.__sp?.store.getState().viewerReady===true,null,{timeout:120000}); const vis=await p.getByText('Empezar de nuevo',{exact:true}).isVisible();
  r.toastVisibleAtReady=vis; if(vis){ await p.getByText('Empezar de nuevo',{exact:true}).click(); await p.waitForTimeout(1200); const s=await L.st(p); r.trasEmpezar={model:s.config.model,reel:s.config.selections.reel,price:(await L.shown(p)).attr}; await p.reload(); await L.ready(p,true); const s2=await L.st(p); r.trasRecarga={model:s2.config.model,reel:s2.config.selections.reel}; }
  out.push(r); await ctx.close(); }
 console.log(JSON.stringify(out,null,1)); L.save('f-resumen-empezar.json',out); await b.close(); })();
