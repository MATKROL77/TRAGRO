const L=require('./lib.cjs');
(async()=>{ const b=await L.launch(); const p=await b.newPage({viewport:{width:1440,height:900}}); await p.goto(L.URL); await L.ready(p,true);
 const m=p.getByRole('button',{name:'Más',exact:true}); console.log(await m.count(), await m.evaluateAll(e=>e.map(x=>x.outerHTML.slice(0,200))));
 await m.first().click(); await p.waitForTimeout(800); console.log(await p.evaluate(()=>{const t=[...document.querySelectorAll('*')].find(e=>e.children.length<8&&/Puntos técnicos/.test(e.innerText||'')); return t?t.outerHTML.slice(0,1500):'no';}));
 await b.close(); })();
