// Link compartible: ida y vuelta + ~30 URLs inválidas
const L=require('./lib.cjs');
const enc=o=>Buffer.from(JSON.stringify(o)).toString('base64').replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
const base={v:1,f:'draper',m:'df2140',r:1,s:0,o:{combineBrand:'caseih',combine_caseih:'af7150',gaugeWheels:'on'}};
const W=(o)=>({...base,...o});
const cases=[
 ['cfg vacío','?cfg='],['cfg basura','?cfg=%%%%'],['base64 basura','?cfg=aGVsbG8gd29ybGQ'],['base64 no-JSON binario','?cfg=/////w'],
 ['JSON array','?cfg='+enc([1,2])],['v=2','?cfg='+enc(W({v:2}))],['sin v','?cfg='+enc({m:'df2130'})],
 ['ancho inexistente','?cfg='+enc(W({m:'df9999'}))],['ancho de otra familia','?cfg='+enc(W({m:'df1000'}))],
 ['familia ajena','?cfg='+enc(W({f:'mixer'}))],
 ['marca inexistente','?cfg='+enc(W({o:{combineBrand:'tesla'}}))],
 ['modelo inexistente','?cfg='+enc(W({o:{combineBrand:'deere',combine_deere:'s9999'}}))],
 ['clase 4 (S440) en 30','?cfg='+enc(W({m:'df2130',o:{combineBrand:'deere',combine_deere:'s440'}}))],
 ['clase 4 (RV125M) en 30','?cfg='+enc(W({m:'df2130',o:{combineBrand:'vassalli',combine_vassalli:'rv125m'}}))],
 ['clase 5 en 45','?cfg='+enc(W({m:'df2145',o:{combineBrand:'caseih',combine_caseih:'af4150'}}))],
 ['clase 6 en 40','?cfg='+enc(W({m:'df2140',o:{combineBrand:'claas',combine_claas:'trion710'}}))],
 ['clase 7 en 42','?cfg='+enc(W({m:'df2142',o:{combineBrand:'nh',combine_nh:'cr790'}}))],
 ['sin ruedas en 45','?cfg='+enc(W({m:'df2145',o:{combineBrand:'caseih',combine_caseih:'af9250',gaugeWheels:'off'}}))],
 ['sin ruedas en 40','?cfg='+enc(W({o:{combineBrand:'caseih',combine_caseih:'af7150',gaugeWheels:'off'}}))],
 ['opción inexistente','?cfg='+enc(W({o:{combineBrand:'caseih',combine_caseih:'af7150',reel:'turbo',dividers:'both'}}))],
 ['punteras opener+verticalKnife (clave duplicada)','?cfg='+Buffer.from('{"v":1,"f":"draper","m":"df2130","o":{"combineBrand":"caseih","combine_caseih":"af4150","dividers":"opener","dividers":"verticalKnife"}}').toString('base64url')],
 ['claves extra/proto','?cfg='+Buffer.from('{"v":1,"m":"df2130","o":{"__proto__":{"x":1},"constructor":"y","combineBrand":"caseih","combine_caseih":"af4150"}}').toString('base64url')],
 ['selección no-string','?cfg='+enc(W({o:{combineBrand:{a:1},gaugeWheels:5}}))],
 ['o=null','?cfg='+enc(W({o:null}))],['m numérico','?cfg='+enc(W({m:2140}))],
 ['<script> en m','?cfg='+enc(W({m:'<img src=x onerror=window.__xss=1>'}))],
 ['<script> en texto t','?cfg='+enc(W({t:'<img src=x onerror=window.__xss=1><script>window.__xss=2</script>'}))],
 ['inyección en colores','?cfg='+enc(W({c:['red;}</style><img src=x onerror=window.__xss=3>','url(javascript:alert(1))','<b>','x']}))],
 ['<script> en query directa','?cfg=<script>alert(1)</script>&lang=<svg/onload=alert(1)>'],
 ['lang/u/maquina raros','?cfg='+enc(base)+'&lang=xx&u=zzz&maquina=sembradora'],
 ['5.000 caracteres','?cfg='+'A'.repeat(5000)],
 ['5.000 caracteres JSON válido largo','?cfg='+enc(W({t:'x'.repeat(3700)}))],
 ['hash raro','?cfg='+enc(base)+'#<img src=x onerror=window.__xss=4>'],
];
(async()=>{ const b=await L.launch(); const out=[];
 for(const [name,q] of cases){ const ctx=await b.newContext({viewport:{width:1280,height:800}}); const p=await ctx.newPage(); const errs=L.watch(p); let dialog=null; p.on('dialog',d=>{dialog=d.message(); d.dismiss();});
  const r={name,q:q.slice(0,120)};
  try{ await p.goto(L.BASE+q); await L.ready(p); const s=await L.st(p); r.model=s.config.model; r.sel=s.config.selections; r.rules=L.rules(s.config); const sh=await L.shown(p); r.price=sh.attr; r.oracle=L.oracle(s.config); r.priceOk=sh.ok&&sh.attr===r.oracle; r.text=await L.textIssues(p); r.xss=await p.evaluate(()=>window.__xss||null); r.dialog=dialog; r.notice=s.notice; r.errs=errs.slice(); r.restored=await p.evaluate(()=>window.__sp.store.getState().restored);
  }catch(e){ r.crash=e.message.slice(0,200); await p.screenshot({path:L.CAP+'/url-crash-'+out.length+'.png'}).catch(()=>{}); r.errs=errs.slice(); }
  r.ok=!r.crash&&r.rules.length===0&&r.priceOk&&!r.text.length&&!r.xss&&!r.dialog&&!r.errs.length;
  out.push(r); console.log(r.ok?'OK ':'XX ',name, r.ok?'':JSON.stringify(r).slice(0,400)); await ctx.close(); }
 // ida y vuelta con Compartir
 const ctx=await b.newContext({viewport:{width:1280,height:800},permissions:['clipboard-read','clipboard-write']}); const p=await ctx.newPage(); const errs=L.watch(p); await p.goto(L.URL); await L.ready(p);
 await p.evaluate(()=>{const s=window.__sp.store.getState(); s.setModel('df2135'); s.select('combineBrand','claas'); s.select('combine_claas','trion740'); s.select('reel','camSteel'); s.select('dividers','opener'); s.select('crossAuger','on');}); await p.waitForTimeout(500);
 const s1=await L.st(p); const t1=(await L.shown(p)).attr;
 await p.getByRole('button',{name:'Compartir'}).click(); await p.waitForTimeout(800);
 const clip=await p.evaluate(()=>navigator.clipboard.readText().catch(e=>'ERR '+e.message)); const urlNow=p.url();
 const toast=await p.evaluate(()=>document.body.innerText.match(/[Ll]ink[^\n]{0,60}|[Cc]opiad[^\n]{0,60}/g));
 await p.screenshot({path:L.CAP+'/04-compartir.png'});
 const link=clip.startsWith('http')?clip:urlNow; const p2=await (await b.newContext({viewport:{width:1280,height:800}})).newPage(); const e2=L.watch(p2); await p2.goto(link); await L.ready(p2);
 const s2=await L.st(p2); const t2=(await L.shown(p2)).attr;
 const rt={clip:clip.slice(0,200),urlNow,toast,same:JSON.stringify(s1.config.selections)===JSON.stringify(s2.config.selections)&&s1.config.model===s2.config.model,t1,t2,oracle:L.oracle(s1.config),errs:[...errs,...e2]};
 console.log('IDA Y VUELTA',JSON.stringify(rt)); // recargar
 await p.reload(); await L.ready(p); const s3=await L.st(p); rt.reloadSame=JSON.stringify(s3.config.selections)===JSON.stringify(s1.config.selections)&&s3.config.model===s1.config.model; rt.reloadModel=s3.config.model; console.log('reload same',rt.reloadSame);
 L.save('urls.json',{cases:out,roundtrip:rt}); await b.close(); })();
