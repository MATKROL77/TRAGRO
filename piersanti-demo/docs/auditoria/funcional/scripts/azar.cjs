// Aleatorio con semilla fija: 300 cambios por store + 60 recorridos con clics reales. Precio = oráculo y reglas siempre.
const L=require('./lib.cjs'); const {D}=L;
let seed=Number(process.env.AZAR_SEED||20261211); const rnd=()=>{ seed=(seed*1103515245+12345)%2147483648; return seed/2147483648; }; const pick=a=>a[Math.floor(rnd()*a.length)];
(async()=>{ const b=await L.launch(); const p=await b.newPage({viewport:{width:1440,height:900}}); const errs=L.watch(p); await p.goto(L.URL); await L.ready(p,true); const R={store:{n:0,fails:[]},clics:{n:0,checks:0,fails:[]}};
 // 300 cambios por store (preparar estado: incluye intentos prohibidos)
 const SKIP=process.argv.includes('--solo-clics'); if(SKIP){ R.store={n:0,fails:[],nota:'omitido con --solo-clics'}; }
 for(let i=0;i<(SKIP?0:300);i++){ const r=rnd(); let act;
  if(r<0.2){ const w=pick(D.widths).id; act=['setModel',w]; await p.evaluate(w=>window.__sp.store.getState().setModel(w),w); }
  else if(r<0.5){ const br=pick(D.combines.brands); const m=pick(br.models); act=['combine',br.id,m.id]; await p.evaluate(([b,m])=>{const s=window.__sp.store.getState(); s.select('combineBrand',b); s.select('combine_'+b,m);},[br.id,m.id]); }
  else { const g=pick(D.options); const o=pick(g.options); act=['select',g.id,o.id]; await p.evaluate(([g,o])=>window.__sp.store.getState().select(g,o),[g.id,o.id]); }
  const s=await L.st(p); const v=L.rules(s.config); const attr=Number(await p.locator('[data-total]').first().getAttribute('data-total')); const o=L.oracle(s.config); R.store.n++;
  if(v.length||attr!==o) R.store.fails.push({i,act,v,attr,o,model:s.config.model,sel:s.config.selections});
  if(i%50===49){ const sh=await L.shown(p); if(!sh.ok) R.store.fails.push({i,shown:sh}); }
 }
 console.log('store',R.store.n,'fails',R.store.fails.length, JSON.stringify(R.store.fails.slice(0,5)));
 // 60 recorridos con clics reales
 for(let k=0;k<Number(process.env.AZAR_N||60);k++){ await p.evaluate(()=>window.__sp.store.getState().setStep(0));
  const nsteps=4+Math.floor(rnd()*3);
  for(let j=0;j<nsteps;j++){ const step=Math.floor(rnd()*4); await p.locator('.step-tab').nth(step).click(); await p.waitForTimeout(120);
   let cards; if(step===0) cards=p.locator('.model'); else cards=p.locator('[role=radiogroup].opts .opt');
   const n=await cards.count(); if(!n) continue; const c=cards.nth(Math.floor(rnd()*n)); await c.scrollIntoViewIfNeeded(); await c.click({force:true,timeout:3000}).catch(()=>{}); await p.waitForTimeout(120); R.clics.n++;
   const s=await L.st(p); const v=L.rules(s.config); const attr=Number(await p.locator('[data-total]').first().getAttribute('data-total')); if(v.length||attr!==L.oracle(s.config)) R.clics.fails.push({k,j,v,attr,o:L.oracle(s.config),model:s.config.model,sel:s.config.selections}); }
  const sh=await L.shown(p); const s=await L.st(p); R.clics.checks++; const ti=await L.textIssues(p); if(!sh.ok||sh.attr!==L.oracle(s.config)||ti.length) R.clics.fails.push({k,end:true,sh,o:L.oracle(s.config),ti}); console.error(new Date().toISOString().slice(11,19),'recorrido',k+1,'clics',R.clics.n,'fallas',R.clics.fails.length); L.save(process.env.AZAR_OUT||'azar.json',R);
 }
 R.errs=errs; L.save(process.env.AZAR_OUT||'azar.json',R); console.log('clics',R.clics.n,'recorridos',R.clics.checks,'fails',R.clics.fails.length, JSON.stringify(R.clics.fails.slice(0,5)),'errs',errs.length); await b.close(); })();
