const L=require('./lib.cjs');
(async()=>{ const b=await L.launch(); const p=await b.newPage({viewport:{width:1440,height:900}}); await p.goto(L.URL); await L.ready(p);
 for(const i of [1,2,3,4]){ await p.locator('.step-tab').nth(i).click(); await p.waitForTimeout(500);
  const h=await p.evaluate(()=>{const el=document.querySelector('.panel-body, [class*=panel] [class*=body], main')||document.body; return null});
  const info=await p.evaluate(()=>[...document.querySelectorAll('[role=radiogroup],[role=group],[role=switch]')].map(g=>({role:g.getAttribute('role'),label:g.getAttribute('aria-label'),cls:g.className, n:g.querySelectorAll('.opt').length, opts:[...g.querySelectorAll('.opt')].slice(0,40).map(o=>({t:o.tagName,role:o.getAttribute('role'),dis:o.getAttribute('aria-disabled')||o.disabled,chk:o.getAttribute('aria-checked')||o.getAttribute('aria-pressed'),txt:o.innerText.replace(/\s+/g,' ').slice(0,140)}))})));
  console.log('STEP',i,JSON.stringify(info,null,0).slice(0,6000));
  await p.screenshot({path:L.CAP+`/01-paso${i+1}.png`}); }
 console.log(await p.evaluate(()=>document.querySelector('.step-tab').outerHTML));
 await b.close(); })();
