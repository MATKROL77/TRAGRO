// Ronda 2: verificación de cada arreglo F-001..F-009, 2 corridas cada uno (clics reales salvo preparar estado/links)
const L=require('./lib.cjs'); const {execSync}=require('child_process'); const fs=require('fs');
const enc=o=>Buffer.from(JSON.stringify(o)).toString('base64url');
const R={}; const push=(k,v)=>{(R[k]=R[k]||[]).push(v); L.save('fixes-f006-run2.json',R); console.error(new Date().toISOString().slice(11,19),k,JSON.stringify(v).slice(0,300));};
const body=p=>p.locator('body').innerText();
const near=async(p,word,n=220)=>{const t=await body(p); const i=t.indexOf(word); return i>=0?t.slice(i,i+n).replace(/\s+/g,' '):null;};
(async()=>{ const b=await L.launch();
 const newp=async(opts={})=>{ const ctx=await b.newContext({viewport:{width:1440,height:900},acceptDownloads:true,...opts}); const p=await ctx.newPage(); const errs=L.watch(p); return {ctx,p,errs}; };
 { const run=2;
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
 L.save('fixes-f006-run2.json',R); await b.close(); console.log(JSON.stringify(R)); })();
