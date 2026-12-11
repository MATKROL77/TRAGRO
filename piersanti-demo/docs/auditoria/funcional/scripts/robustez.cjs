// Robustez: chunk 404, sin WebGL, reduced-motion, red lenta, offline 2ª visita, pérdida de contexto WebGL
const L=require('./lib.cjs');
(async()=>{ const R={};
 const run=async(lbl,launchOpts,ctxOpts,prep,after)=>{ const b=await L.launch(launchOpts); const ctx=await b.newContext({viewport:{width:1280,height:800},...ctxOpts}); const p=await ctx.newPage(); const errs=L.watch(p); const r={};
  try{ if(prep) await prep(p,ctx); const t0=Date.now(); await p.goto(L.URL,{timeout:90000}).catch(e=>r.gotoErr=e.message.slice(0,120));
   await p.waitForFunction(()=>window.__sp?.store.getState().viewerReady===true,null,{timeout:60000}).then(()=>r.ready=Date.now()-t0).catch(()=>r.ready=false);
   await p.waitForTimeout(1500); r.body=(await p.locator('body').innerText().catch(()=>'' )).replace(/\s+/g,' ').slice(0,400);
   r.hasPanel=await p.locator('.step-tab').count(); r.webgl=await p.evaluate(()=>window.__sp?.store.getState().webgl).catch(()=>null);
   if(r.hasPanel){ await p.locator('.model',{hasText:'DF2130 · 30 pies'}).click({timeout:5000}).catch(e=>r.clickErr=e.message.slice(0,100)); await p.waitForTimeout(500); const s=await L.st(p).catch(()=>null); if(s){ r.model=s.config.model; r.price=(await L.shown(p).catch(()=>({}))).attr; r.oracle=L.oracle(s.config);} }
   if(after) await after(p,r,ctx);
  }catch(e){ r.err=e.message.slice(0,200); }
  await p.screenshot({path:L.CAP+'/10-'+lbl.replace(/\W+/g,'_')+'.png'}).catch(()=>{}); r.errs=errs.slice(0,8); R[lbl]=r; console.log(lbl,JSON.stringify(r).slice(0,600)); await b.close(); };
 await run('chunk 404',{},{},async p=>{ await p.route(/assets\/.*\.js$/,r=>{ if(/index-/.test(r.request().url())) return r.continue(); return r.fulfill({status:404,body:'nope'}); }); });
 await run('glb 404',{},{},async p=>{ await p.route(/\.(glb|ktx2|bin)(\?|$)/,r=>r.fulfill({status:404,body:''})); });
 await run('sin WebGL (--disable-webgl)',{args:['--disable-webgl','--disable-webgl2','--disable-3d-apis']},{});
 await run('getContext falla',{},{},async(p,ctx)=>{ await ctx.addInitScript(()=>{ const o=HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext=function(t,...a){ if(/webgl/i.test(t)) return null; return o.call(this,t,...a);}; }); });
 await run('prefers-reduced-motion',{},{reducedMotion:'reduce'},null,async(p,r)=>{ r.textNow=await p.locator('[data-total] .ph-amount').first().textContent(); });
 await run('red lenta (3G simulada)',{},{},async(p,ctx)=>{ const c=await ctx.newCDPSession(p); await c.send('Network.enable'); await c.send('Network.emulateNetworkConditions',{offline:false,latency:400,downloadThroughput:200*1024,uploadThroughput:100*1024}); });
 await run('offline 2ª visita',{},{},null,async(p,r,ctx)=>{ r.sw=await p.evaluate(()=>navigator.serviceWorker?.controller?'sw':'sin sw'); await ctx.setOffline(true); const e=await p.reload({timeout:20000}).then(()=>null).catch(e=>e.message.slice(0,100)); r.offlineReload=e; r.offlineBody=(await p.locator('body').innerText().catch(()=>'')).slice(0,200); await ctx.setOffline(false); });
 await run('pérdida de contexto WebGL',{},{},null,async(p,r)=>{ r.lose=await p.evaluate(()=>{ const c=document.querySelector('canvas'); const gl=c&&(c.getContext('webgl2')||c.getContext('webgl')); const ext=gl&&gl.getExtension('WEBGL_lose_context'); if(!ext) return 'sin ext'; ext.loseContext(); window.__ext=ext; return 'perdido'; }); await p.waitForTimeout(2000); r.bodyLost=(await p.locator('body').innerText()).replace(/\s+/g,' ').slice(0,300); await p.screenshot({path:L.CAP+'/10-contexto-perdido.png'});
   await p.locator('.model',{hasText:'DF2145 · 45 pies'}).click().catch(e=>r.clickLost=e.message.slice(0,80)); await p.waitForTimeout(500); r.priceLost=(await L.shown(p)).attr; r.oracleLost=L.oracle((await L.st(p)).config);
   r.restore=await p.evaluate(()=>{ try{ window.__ext.restoreContext(); return 'ok'; }catch(e){ return e.message; } }); await p.waitForTimeout(4000); r.bodyRestored=(await p.locator('body').innerText()).replace(/\s+/g,' ').slice(0,200); await p.screenshot({path:L.CAP+'/10-contexto-restaurado.png'}); });
 L.save('robustez.json',R); })();
