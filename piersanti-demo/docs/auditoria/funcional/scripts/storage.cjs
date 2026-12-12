// Última configuración: recuperar, Empezar de nuevo, link manda, almacenamiento bloqueado / basura; + avisos de cambio de ancho
const L=require('./lib.cjs');
(async()=>{ const b=await L.launch(); const R={};
 const ctx=await b.newContext({viewport:{width:1440,height:900}}); let p=await ctx.newPage(); let errs=L.watch(p);
 await p.goto(L.URL); await L.ready(p,true);
 // configurar con clics
 await p.locator('.model',{hasText:'DF2135 · 35 pies'}).click(); await p.locator('.step-tab').nth(1).click(); await p.waitForTimeout(300);
 await L.optCard(p,'Marca de tu cosechadora','John Deere').click(); await L.optCard(p,'Modelo John Deere','S5 500').click();
 await p.locator('.step-tab').nth(2).click(); await L.optCard(p,'Molinete','Molinete a levas').click(); await p.waitForTimeout(800);
 const c1=(await L.st(p)).config; R.keys=await p.evaluate(()=>Object.keys(localStorage));
 await p.close();
 R.silencioso=[]; for(const q of ['?v=56bde5a','?utm_source=whatsapp','?v=56bde5a']){ const pq=await ctx.newPage(); await pq.goto(L.BASE+q); await L.ready(pq,true); await pq.waitForTimeout(1200); const sq=await L.st(pq); R.silencioso.push({q,model:sq.config.model,reel:sq.config.selections.reel,restored:await pq.evaluate(()=>window.__sp.store.getState().restored),aviso:/Recuperamos/.test(await pq.locator('body').innerText())}); if(q.startsWith('?utm')) await pq.screenshot({path:L.CAP+'/F-restaura-silencioso-utm.png'}); await pq.close(); }
 p=await ctx.newPage(); errs=L.watch(p); await p.goto(L.BASE); await L.ready(p,true);
 const s2=await L.st(p); const body=await p.locator('body').innerText();
 R.recupera={same:s2.config.model===c1.model&&JSON.stringify(s2.config.selections)===JSON.stringify(c1.selections),aviso:/Recuperamos tu última configuración/.test(body),empezar:/Empezar de nuevo/.test(body),restored:await p.evaluate(()=>window.__sp.store.getState().restored)};
 await p.screenshot({path:L.CAP+'/06-recuperada.png'});
 await p.getByRole('button',{name:'Empezar de nuevo'}).click({timeout:5000}).catch(()=>{ R.empezarNoVisible=true; }); await p.waitForTimeout(800); const s3=await L.st(p);
 R.empezar={model:s3.config.model,brand:s3.config.selections.combineBrand,reel:s3.config.selections.reel,avisoVisible:/Recuperamos/.test(await p.locator('body').innerText()),price:(await L.shown(p)).attr,ls:await p.evaluate(()=>Object.keys(localStorage))};
 await p.reload(); await L.ready(p); R.empezarTrasRecarga={model:(await L.st(p)).config.model,aviso:/Recuperamos/.test(await p.locator('body').innerText())};
 // link manda sobre lo guardado
 await p.evaluate(()=>{const s=window.__sp.store.getState(); s.setModel('df2145'); s.select('combineBrand','claas'); s.select('combine_claas','lexion8700');}); await p.waitForTimeout(800);
 const enc=o=>Buffer.from(JSON.stringify(o)).toString('base64url');
 await p.goto(L.BASE+'?cfg='+enc({v:1,f:'draper',m:'df2130',r:1,s:0,o:{combineBrand:'nh',combine_nh:'tx590'}})); await L.ready(p);
 const s4=await L.st(p); R.linkManda={model:s4.config.model,brand:s4.config.selections.combineBrand,aviso:/Recuperamos/.test(await p.locator('body').innerText())};
 R.errs1=errs.slice(); await ctx.close();
 // almacenamiento con basura
 const ctx2=await b.newContext({viewport:{width:1440,height:900}}); await ctx2.addInitScript(()=>{ try{ if(!sessionStorage.getItem('seeded')){ for(const k of ['sp:cfg:draper','sp:last','sp:family','sp-cfg-draper','piersanti:cfg']) localStorage.setItem(k,'%%%basura{{{'); sessionStorage.setItem('seeded','1'); } }catch(e){} });
 p=await ctx2.newPage(); errs=L.watch(p); await p.goto(L.URL); await L.ready(p,true); const ks=await p.evaluate(()=>Object.keys(localStorage)); 
 // basura en las claves reales
 const realKeys=R.keys; await p.evaluate(ks=>ks.forEach(k=>localStorage.setItem(k,'{"v":1,"m":"df2145","o":{"combineBrand":"deere","combine_deere":"s440","gaugeWheels":"off"}}')),realKeys); await p.reload(); await L.ready(p);
 let s5=await L.st(p); R.basuraJSONvalido={keys:realKeys,model:s5.config.model,rules:L.rules(s5.config),price:(await L.shown(p)).attr,oracle:L.oracle(s5.config)};
 await p.evaluate(ks=>ks.forEach(k=>localStorage.setItem(k,'%%%basura')),realKeys); await p.reload(); await L.ready(p); s5=await L.st(p);
 R.basura={model:s5.config.model,rules:L.rules(s5.config),errs:errs.slice()}; await ctx2.close();
 // almacenamiento bloqueado
 const ctx3=await b.newContext({viewport:{width:1440,height:900}}); await ctx3.addInitScript(()=>{ const thrower={get(){throw new DOMException('blocked','SecurityError');}}; Object.defineProperty(window,'localStorage',thrower); Object.defineProperty(window,'sessionStorage',thrower); });
 p=await ctx3.newPage(); errs=L.watch(p); await p.goto(L.URL); try{ await L.ready(p); await p.locator('.model',{hasText:'DF2130 · 30 pies'}).click(); await p.waitForTimeout(500); const s6=await L.st(p); R.bloqueado={ok:true,model:s6.config.model,price:(await L.shown(p)).attr,oracle:L.oracle(s6.config),errs:errs.slice()}; }catch(e){ R.bloqueado={ok:false,e:e.message.slice(0,200),errs:errs.slice()}; await p.screenshot({path:L.CAP+'/06-storage-bloqueado.png'}); }
 await ctx3.close();
 // Avisos al cambiar de ancho con cosechadora incompatible
 const ctx4=await b.newContext({viewport:{width:1440,height:900}}); p=await ctx4.newPage(); errs=L.watch(p); await p.goto(L.URL); await L.ready(p,true);
 R.avisos=[];
 for(const [brand,bname,model,mname] of [['caseih','Case IH','af4150','Axial-Flow 4150'],['claas','Claas','trion710','Trion 710'],['nh','New Holland','cr790','CR 7.90'],['vassalli','Vassalli / Don Roque','dr550','Vassalli DR550 Ax Mix']]){
  await p.locator('.step-tab').nth(0).click(); await p.locator('.model',{hasText:'DF2130 · 30 pies'}).click(); await p.waitForTimeout(300);
  await p.locator('.step-tab').nth(1).click(); await L.optCard(p,'Marca de tu cosechadora',bname).click(); const card=L.optCard(p,'Modelo '+bname,mname); if(await card.count()) await card.click(); await p.waitForTimeout(300);
  const before=(await L.st(p)).config.selections['combine_'+brand];
  for(const w of ['DF2135 · 35 pies','DF2145 · 45 pies']){ await p.locator('.step-tab').nth(0).click(); await p.locator('.model',{hasText:w}).click(); await p.waitForTimeout(700);
   const s=await L.st(p); const vis=await p.evaluate(()=>[...document.querySelectorAll('[role=status],[role=alert],.toast,.notice,[class*=notice],[class*=toast]')].map(e=>e.innerText.replace(/\s+/g,' ')).filter(Boolean));
   R.avisos.push({brand,before,toWidth:w,after:s.config.selections['combine_'+brand],rules:L.rules(s.config),notice:s.notice,visible:vis}); }
  await p.screenshot({path:L.CAP+`/06-aviso-${brand}.png`}); }
 // ruedas: 30 sin ruedas -> 40 -> 30
 await p.locator('.step-tab').nth(0).click(); await p.locator('.model',{hasText:'DF2130 · 30 pies'}).click(); await p.locator('.step-tab').nth(1).click(); await L.optCard(p,'Marca de tu cosechadora','Case IH').click(); await L.optCard(p,'Modelo Case IH','Axial-Flow 9250').click();
 await p.locator('.step-tab').nth(3).click(); await L.optCard(p,'Ruedas de apoyo','Sin ruedas de apoyo').click(); await p.waitForTimeout(300); const w0=(await L.st(p)).config.selections.gaugeWheels;
 await p.locator('.step-tab').nth(0).click(); await p.locator('.model',{hasText:'DF2140 · 40 pies'}).click(); await p.waitForTimeout(500); const s7=await L.st(p);
 const vis=await p.evaluate(()=>[...document.querySelectorAll('[role=status],[role=alert]')].map(e=>e.innerText.replace(/\s+/g,' ')).filter(Boolean));
 await p.locator('.model',{hasText:'DF2130 · 30 pies'}).click(); await p.waitForTimeout(500); const s8=await L.st(p);
 R.ruedas={at30:w0,at40:s7.config.selections.gaugeWheels,notice40:s7.notice,visible40:vis,backTo30:s8.config.selections.gaugeWheels,price30:(await L.shown(p)).attr,oracle30:L.oracle(s8.config)};
 R.errs4=errs.slice(); await ctx4.close();
 L.save('storage-avisos.json',R); console.log(JSON.stringify(R,null,1).slice(0,8000)); await b.close(); })();
