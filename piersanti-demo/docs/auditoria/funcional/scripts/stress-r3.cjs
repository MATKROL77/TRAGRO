// Ronda 3: busca el error 'isReady' (compileAsync) con cambios rápidos de opción (clics reales) y de calidad (store), x3 corridas.
const L=require('./lib.cjs');
(async()=>{ const b=await L.launch(); const out=[];
 for(let run=1;run<=3;run++){ for(const rm of ['no-preference','reduce']){ const ctx=await b.newContext({viewport:{width:1280,height:800},reducedMotion:rm}); const p=await ctx.newPage(); const errs=[]; p.on('pageerror',e=>errs.push({m:e.message,stack:(e.stack||'').split('\n').slice(0,4).join(' | ')})); p.on('console',m=>{ if(m.type()==='error') errs.push({m:'console: '+m.text()}); });
  await p.goto(L.BASE); await p.waitForFunction(()=>window.__sp?.store.getState().viewerReady===true,null,{timeout:120000});
  // 1) ráfaga de clics reales en anchos y opciones, sin esperar
  const widths=L.D.widths.map(w=>w.name); let clicks=0;
  for(let i=0;i<12;i++){ await p.locator('.step-tab').nth(0).click(); await p.locator('.model',{hasText:widths[i%6]}).click({timeout:5000}).catch(()=>{}); clicks++; }
  await p.locator('.step-tab').nth(2).click(); for(let i=0;i<15;i++){ const cards=p.locator('[role=radiogroup].opts .opt'); const n=await cards.count(); await cards.nth(i%n).click({timeout:5000}).catch(()=>{}); clicks++; }
  await p.locator('.step-tab').nth(1).click(); for(const br of ['John Deere','Claas','Massey Ferguson','Case IH','Vassalli / Don Roque','New Holland']){ await L.optCard(p,'Marca de tu cosechadora',br).click({timeout:5000}).catch(()=>{}); clicks++; }
  // 2) calidad: ciclos rápidos (preparar estado) intercalados con clics
  for(let i=0;i<8;i++){ await p.evaluate(q=>window.__sp.store.getState().setQuality(q),['high','low','medium','low'][i%4]); await p.locator('.step-tab').nth(0).click(); await p.locator('.model',{hasText:widths[(i*5)%6]}).click({timeout:5000}).catch(()=>{}); clicks++; await p.waitForTimeout(150); }
  await p.waitForTimeout(6000); const s=await L.st(p); const sh=await L.shown(p);
  const r={run,rm,clicks,errs,model:s.config.model,rules:L.rules(s.config),price:sh.attr,priceOk:sh.ok&&sh.attr===L.oracle(s.config)}; out.push(r); console.log(JSON.stringify(r).slice(0,500)); await ctx.close(); } }
 // CSP frame-ancestors: embeber desde about:blank
 const ctx=await b.newContext(); const p=await ctx.newPage(); const msgs=[]; p.on('console',m=>msgs.push(m.text())); await p.setContent(`<iframe id=f src="${L.URL}" width=800 height=600></iframe>`); await p.waitForTimeout(8000);
 const fr=p.frames().find(f=>f.url().includes('workers.dev')); let framed=null; try{ framed=fr?await fr.evaluate(()=>!!document.body&&document.body.innerText.length):null; }catch(e){ framed='error: '+e.message.slice(0,80); }
 out.push({csp:{frameUrl:fr&&fr.url(),contenidoEnIframe:framed,consola:msgs.filter(m=>/frame-ancestors|Refused/i.test(m)).slice(0,2)}}); console.log(JSON.stringify(out[out.length-1]));
 L.save('stress-r3.json',out); await b.close(); })();
