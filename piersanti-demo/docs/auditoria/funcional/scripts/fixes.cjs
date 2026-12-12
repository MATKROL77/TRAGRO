// Ronda 2: verificación de cada arreglo F-001..F-009, 2 corridas cada uno (clics reales salvo preparar estado/links)
const L=require('./lib.cjs'); const {execSync}=require('child_process'); const fs=require('fs');
const enc=o=>Buffer.from(JSON.stringify(o)).toString('base64url');
const R={}; const push=(k,v)=>{(R[k]=R[k]||[]).push(v); L.save('fixes.json',R); console.error(new Date().toISOString().slice(11,19),k,JSON.stringify(v).slice(0,300));};
const body=p=>p.locator('body').innerText();
const near=async(p,word,n=220)=>{const t=await body(p); const i=t.indexOf(word); return i>=0?t.slice(i,i+n).replace(/\s+/g,' '):null;};
(async()=>{ const b=await L.launch();
 const newp=async(opts={})=>{ const ctx=await b.newContext({viewport:{width:1440,height:900},acceptDownloads:true,...opts}); const p=await ctx.newPage(); const errs=L.watch(p); return {ctx,p,errs}; };
 for(let run=1;run<=2;run++){
  // F-001 link con c y t
  { const {ctx,p,errs}=await newp(); let req=null; await p.route('**/api/pedido',r=>{req=r.request().postDataJSON(); r.fulfill({status:201,contentType:'application/json',body:'{"ok":true,"ref":"PS-TEST-R2"}'});});
    const cfg={v:1,f:'draper',m:'df2137',r:1,s:0,o:{combineBrand:'mf',combine_mf:'mf9895',knifeDrive:'schumacher',heightSensor:'on',gaugeWheels:'on'},c:['#FF0000','#00FF00','RAL3020','RAL6018'],t:'AUDIT <img src=x onerror=window.__xss=1>'};
    await p.goto(L.BASE+'?cfg='+enc(cfg)); await L.ready(p,true); const s=await L.st(p); const sh=await L.shown(p);
    await p.getByRole('button',{name:'Detalle del precio'}).first().click(); await p.waitForTimeout(500); const det=(await p.locator('.pcard-details').innerText()).replace(/\s+/g,' '); await p.screenshot({path:L.CAP+`/F-001-r2-${run}.png`}); await p.keyboard.press('Escape');
    await p.locator('button.btn-accent:text-is("Enviar pedido")').first().click(); await p.waitForTimeout(700); const dlg=p.locator('[role=dialog][aria-label="Enviar pedido"]');
    await dlg.getByLabel('Nombre y apellido').fill('AUDIT TEST'); await dlg.getByLabel('Email').fill('audit@example.com'); await dlg.locator('#q-consent').check(); await dlg.locator('.btn-accent',{hasText:'Enviar pedido'}).last().click(); await p.waitForTimeout(1500);
    const ok=(await p.locator('[role=dialog]').last().innerText()).replace(/\s+/g,' ');
    const lines=[...ok.matchAll(/USD ([\d.]+)/g)].map(m=>Number(m[1].replace(/\./g,''))); const total=lines.pop();
    push('F-001',{run,colors:s.config.colors,text:s.config.text,shown:sh,oracle:L.oracle(s.config),detalleKeys:/groups\.|options\.|undefined/.test(det),detalle:det.slice(0,200),reqColors:req?.config?.colors,reqText:req?.config?.text,clientTotal:req?.clientTotal,exitoSumaLineas:lines.reduce((a,c)=>a+c,0),exitoTotal:total,xss:await p.evaluate(()=>window.__xss||null),errs}); await ctx.close(); }
  // F-002 ruedas + F-005 vassalli
  { const {ctx,p,errs}=await newp(); await p.goto(L.BASE); await L.ready(p,true); const r={run};
    const tab=i=>p.locator('.step-tab').nth(i).click(); const width=async w=>{ await tab(0); await p.locator('.model',{hasText:w}).click(); await p.waitForTimeout(900); };
    await width('DF2130 · 30 pies'); await tab(3); await L.optCard(p,'Ruedas de apoyo','Sin ruedas de apoyo').click(); await p.waitForTimeout(300); r.p30=(await L.shown(p)).attr;
    await width('DF2140 · 40 pies'); r.aviso40=await near(p,'Ajustamos'); r.w40=(await L.st(p)).config.selections.gaugeWheels;
    await width('DF2130 · 30 pies'); r.w30=(await L.st(p)).config.selections.gaugeWheels; r.p30back=(await L.shown(p)).attr; r.avisoVuelta=await near(p,'Con este ancho'); await p.screenshot({path:L.CAP+`/F-002-r2-${run}.png`});
    // elección explícita entremedio manda
    await width('DF2142 · 42 pies'); await tab(2); await L.optCard(p,'Molinete','Molinete a levas').click(); await width('DF2135 · 35 pies'); r.w35trasOtraEleccion=(await L.st(p)).config.selections.gaugeWheels;
    await width('DF2130 · 30 pies'); await tab(3); await L.optCard(p,'Ruedas de apoyo','Sin ruedas de apoyo').click(); await width('DF2145 · 45 pies'); await width('DF2137 · 37 pies'); r.w37=(await L.st(p)).config.selections.gaugeWheels; r.p37=(await L.shown(p)).attr; r.o37=L.oracle((await L.st(p)).config);
    // explícito: 30 sin ruedas -> 40 -> volver a 30 pero en 40 no puede elegir sin ruedas; probamos 30 sin -> 35 con (explícito) -> 40 -> 30
    await width('DF2130 · 30 pies'); await tab(3); await L.optCard(p,'Ruedas de apoyo','Sin ruedas de apoyo').click(); await width('DF2140 · 40 pies'); await width('DF2135 · 35 pies'); await tab(3); await L.optCard(p,'Ruedas de apoyo','Ruedas de apoyo').click(); await width('DF2142 · 42 pies'); await width('DF2130 · 30 pies'); r.explicitoCon=(await L.st(p)).config.selections.gaugeWheels;
    // F-005
    await width('DF2130 · 30 pies'); await tab(1); await L.optCard(p,'Marca de tu cosechadora','Vassalli / Don Roque').click(); await L.optCard(p,'Modelo Vassalli / Don Roque','Vassalli DR550 Ax Mix').click(); await p.waitForTimeout(400);
    await width('DF2135 · 35 pies'); r.v35=(await L.st(p)).config.selections.combine_vassalli; r.aviso35=await near(p,'Ajustamos');
    await width('DF2145 · 45 pies'); r.v45=(await L.st(p)).config.selections.combine_vassalli; await width('DF2130 · 30 pies'); r.v30=(await L.st(p)).config.selections.combine_vassalli; r.avisoV30=await near(p,'Con este ancho');
    // resto marcas: mínimo que alcanza
    r.minimos=[]; for(const br of L.D.combines.brands){ for(const w of L.D.widths){ await width('DF2130 · 30 pies'); await tab(1); await L.optCard(p,'Marca de tu cosechadora',br.name).click(); const low=br.models.filter(m=>m.cls>=5).sort((a,b)=>a.cls-b.cls)[0]; await L.optCard(p,'Modelo '+br.name,low.name).click(); await p.waitForTimeout(200); await width(w.name); const got=(await L.st(p)).config.selections['combine_'+br.id]; const min=Math.max(5,L.D.combines.minClassByWidth[String(w.ft)]); const cands=br.models.filter(m=>m.cls>=min).sort((a,b)=>a.cls-b.cls); const exp=low.cls>=min?low.id:(cands[0]&&cands[0].id); const ok=got===exp||(cands[0]&&L.modelInfo(br.id,got)?.cls===cands[0].cls); r.minimos.push({br:br.id,w:w.id,got,exp,ok}); if(br.id!=='vassalli'&&br.id!=='caseih') break; } }
    r.errs=errs; push('F-002/F-005',r); await ctx.close(); }
  // F-004 aviso recuperado 15 s desde que se ve; sin 3D 45 s
  for(const [lbl,launch] of [['con 3D',null],['sin 3D',{args:['--disable-webgl','--disable-webgl2','--disable-3d-apis']}]]){ if(run===2&&lbl==='sin 3D'&&false) continue;
    const bb=launch?await L.launch(launch):b; const ctx=await bb.newContext({viewport:{width:1440,height:900}}); let p=await ctx.newPage(); await p.goto(L.BASE); if(!launch) await L.ready(p,true); else await p.waitForTimeout(6000);
    await p.locator('.model',{hasText:'DF2142 · 42 pies'}).click(); await p.waitForTimeout(2000); await p.close(); p=await ctx.newPage(); const t0=Date.now(); await p.goto(L.BASE);
    if(!launch) await p.waitForFunction(()=>window.__sp?.store.getState().viewerReady===true,null,{timeout:120000}); else await p.locator('.step-tab').first().waitFor();
    const tReady=Date.now()-t0; const seen=[]; for(let i=0;i<(launch?52:22);i++){ seen.push(await p.getByText('Recuperamos tu última configuración').isVisible().catch(()=>false)?1:0); await p.waitForTimeout(1000); }
    const lastVisible=seen.lastIndexOf(1); push('F-004',{run,lbl,tReadyMs:tReady,visibleAlListo:seen[0]===1,ultimoSegundoVisible:lastVisible,serie:seen.join('')}); await ctx.close(); if(launch) await bb.close(); }
  // F-006 Escape cierra el detalle; F-009 textos; F-008 alturas; Resumen sin entrega
  { const {ctx,p,errs}=await newp(); await p.goto(L.BASE); await L.ready(p,true); const r={run};
    const db=p.getByRole('button',{name:'Detalle del precio'}).first(); await db.focus(); await p.keyboard.press('Enter'); await p.waitForTimeout(500); r.abre=await p.locator('.pcard-details').isVisible(); await p.keyboard.press('Escape'); await p.waitForTimeout(500); r.cierraEsc=!(await p.locator('.pcard-details').isVisible().catch(()=>false)); r.aria=await db.getAttribute('aria-expanded'); r.foco=await p.evaluate(()=>(document.activeElement.innerText||'').trim().slice(0,30));
    await p.locator('.step-tab').nth(3).click(); await p.waitForTimeout(300); r.sinRuedasCard=(await L.optCard(p,'Ruedas de apoyo','Sin ruedas de apoyo').innerText()).replace(/\s+/g,' ');
    r.estandarEnBloqueadas=await p.evaluate(()=>[...document.querySelectorAll('.opt[disabled],.opt[aria-disabled=true]')].filter(e=>/Estándar/.test(e.innerText)).map(e=>e.innerText.replace(/\s+/g,' ').slice(0,80)));
    await p.locator('button:text-is("Resumen")').first().click(); await p.waitForTimeout(1500); const rt=await p.locator('[role=dialog]').last().innerText(); r.entrega=(rt.match(/Entrega[^\n]*/)||[null])[0];
    // PDF
    const dl=p.waitForEvent('download',{timeout:60000}).catch(()=>null); await p.getByRole('button',{name:'Descargar PDF'}).click().catch(e=>r.pdfErr=e.message.slice(0,100)); const d=await dl;
    if(d){ const f=L.OUT+`/resumen-${run}.pdf`; await d.saveAs(f); r.pdf={name:d.suggestedFilename(),size:fs.statSync(f).size}; try{ const t=execSync(`pdftotext -layout "${f}" -`).toString(); fs.writeFileSync(L.OUT+`/resumen-${run}.txt`,t); const s=await L.st(p); r.pdf.contiene={total:t.includes(L.oracle(s.config).toLocaleString('es-AR')),ancho:t.includes('DF2140'),cosechadora:t.includes('7150'),undefined:/undefined|NaN|groups\.|options\./.test(t),entrega:/Entrega/.test(t),paginas:(t.match(/\f/g)||[]).length}; }catch(e){ r.pdf.err=e.message.slice(0,100);} } else r.pdf=null;
    await p.keyboard.press('Escape'); r.errs=errs; push('F-006/F-009/PDF',r); await ctx.close(); }
 }
 L.save('fixes.json',R); await b.close(); console.log('fin'); })();
