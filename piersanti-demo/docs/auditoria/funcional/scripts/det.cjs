const L=require('./lib.cjs');
(async()=>{ const b=await L.launch(); const p=await b.newPage({viewport:{width:1440,height:900}}); await p.goto(L.URL); await L.ready(p);
 const btn=p.getByRole('button',{name:'Detalle del precio'}); console.log(await btn.count());
 await btn.first().click(); await p.waitForTimeout(600);
 console.log(await p.evaluate(()=>{const d=document.activeElement; return d.outerHTML.slice(0,200)}));
 const dlg=await p.evaluate(()=>[...document.querySelectorAll('[role=dialog],[role=tooltip],.popover,[class*=breakdown],[class*=detail]')].map(e=>e.className+' | '+e.getAttribute('role')+' | '+e.innerText.replace(/\s+/g,' ').slice(0,600)));
 console.log(dlg);
 await p.screenshot({path:L.CAP+'/02-detalle.png'});
 await p.keyboard.press('Escape'); await p.waitForTimeout(400);
 console.log('after esc focus', await p.evaluate(()=>document.activeElement.outerHTML.slice(0,150)));
 for(const n of ['Resumen','Enviar pedido','Comparar']){ await p.getByRole('button',{name:n,exact:true}).first().click(); await p.waitForTimeout(700);
   console.log(n, await p.evaluate(()=>[...document.querySelectorAll('[role=dialog]')].map(e=>e.className+' | '+e.innerText.replace(/\s+/g,' ').slice(0,1500))));
   await p.screenshot({path:L.CAP+`/02-modal-${n.replace(/ /g,'_')}.png`});
   console.log('focus in',await p.evaluate(()=>document.activeElement.outerHTML.slice(0,150)));
   await p.keyboard.press('Escape'); await p.waitForTimeout(500); console.log('modal after esc', await p.evaluate(()=>window.__sp.store.getState().modal), await p.evaluate(()=>document.activeElement.outerHTML.slice(0,120)));}
 // toolbar
 console.log(await p.evaluate(()=>[...document.querySelectorAll('button')].map(b=>(b.getAttribute('aria-label')||b.innerText).replace(/\s+/g,' ').slice(0,40)+(b.offsetParent?'':' [oculto]')).join(' || ')));
 await b.close(); })();
