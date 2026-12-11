// Matriz: 6 anchos × 6 marcas × cada modelo × cada opción de pasos 3 y 4, con clics reales.
const L=require('./lib.cjs');
const {D}=L;
(async()=>{ const b=await L.launch(); const p=await b.newPage({viewport:{width:1440,height:900}}); const errs=L.watch(p);
 await p.goto(L.URL); await L.ready(p,true);
 const res={checks:0,fails:[],disabledMismatch:[],blockedClickChanged:[],notices:[],detail:[]};
 const check=async(label)=>{ const s=await L.st(p); const sh=await L.shown(p); const o=L.oracle(s.config); const rv=L.rules(s.config); const ti=await L.textIssues(p); const ov=await L.overflow(p);
  res.checks++; const f=[]; if(!sh.ok) f.push(`texto ${sh.text} != data-total ${sh.attr}`); if(sh.attr!==o) f.push(`data-total ${sh.attr} != oraculo ${o}`); if(rv.length) f.push('reglas: '+rv.join('; ')); if(ti.length) f.push('texto: '+ti.join(',')); if(ov>0) f.push('desborde '+ov); if(errs.length) f.push('errores: '+errs.splice(0).join(' | '));
  if(f.length) res.fails.push({label,cfg:s.config.model+' '+JSON.stringify(s.config.selections),f}); console.error(new Date().toISOString().slice(11,19),res.checks,label,f.length?'FAIL '+f.join(' / '):'ok'); if(res.checks%20===0) L.save('matriz.json',res); return s; };
 const goStep=async i=>{ await p.locator('.step-tab').nth(i).click(); await p.waitForTimeout(300); };
 const detailSum=async(label)=>{ const btn=p.getByRole('button',{name:'Detalle del precio'}).first(); await btn.click(); await p.waitForTimeout(400);
   const t=await p.locator('.pcard-details').innerText(); const amounts=[...t.matchAll(/(?:\+\s*)?USD\s*([\d.]+)/g)].map(m=>Number(m[1].replace(/\./g,'')));
   const total=amounts.pop(); const sum=amounts.reduce((a,c)=>a+c,0); const s=await L.st(p); const o=L.oracle(s.config);
   res.detail.push({label,lines:amounts,sum,total,oracle:o,ok:sum===total&&total===o}); if(!(sum===total&&total===o)) res.fails.push({label:'detalle '+label,f:[`suma ${sum} total ${total} oraculo ${o}`],txt:t});
   await btn.click(); await p.waitForTimeout(200); };
 const ONLY=process.argv[2]?process.argv[2].split(','):null;
 for(const w of D.widths.filter(x=>!ONLY||ONLY.includes(x.id))){
  await goStep(0); const card=p.locator('.model',{hasText:w.name}); await card.scrollIntoViewIfNeeded(); await card.click(); await p.waitForTimeout(300);
  let s=await check('ancho '+w.id); if(s.config.model!==w.id) res.fails.push({label:'ancho no aplicado '+w.id});
  if(s.notice) res.notices.push({at:'ancho '+w.id,notice:s.notice});
  await goStep(1);
  const min=Math.max(D.combines.minClass,D.combines.minClassByWidth[String(w.ft)]);
  for(const br of D.combines.brands){
   await L.optCard(p,'Marca de tu cosechadora',br.name).click(); await p.waitForTimeout(250);
   s=await check(`${w.id} marca ${br.id}`);
   if(s.config.selections.combineBrand!==br.id) res.fails.push({label:`marca no aplicada ${w.id} ${br.id}`});
   for(const m of br.models){
    const c=L.optCard(p,'Modelo '+br.name,m.name); await c.scrollIntoViewIfNeeded();
    const dis=(await c.getAttribute('aria-disabled'))==='true'||await c.isDisabled(); const exp=m.cls<min;
    if(dis!==exp) res.disabledMismatch.push({w:w.id,m:m.id,cls:m.cls,min,disabledUI:dis});
    const reason=(await c.innerText()).replace(/\s+/g,' ');
    if(dis){ const before=(await L.st(p)).config.selections['combine_'+br.id];
      await c.click({force:true,timeout:3000}).catch(()=>{}); await p.waitForTimeout(150);
      const after=(await L.st(p)).config.selections['combine_'+br.id]; if(after===m.id) res.blockedClickChanged.push({w:w.id,m:m.id});
      if(!/clase|potencia|DF1000/i.test(reason.replace(m.desc,''))) res.fails.push({label:`bloqueado sin motivo ${w.id} ${m.id}`,f:[reason]});
      await check(`${w.id} ${br.id} bloqueado ${m.id}`);
    } else { await c.click(); await p.waitForTimeout(200); s=await check(`${w.id} ${br.id} ${m.id}`); if(s.config.selections['combine_'+br.id]!==m.id) res.fails.push({label:`modelo no aplicado ${w.id} ${m.id}`}); }
   }
  }
  // dejar una válida: caseih por defecto con el modelo de mayor clase
  await L.optCard(p,'Marca de tu cosechadora','Case IH').click(); await L.optCard(p,'Modelo Case IH','Axial-Flow 9250').click(); await p.waitForTimeout(200);
  for(const si of [2,3]){ await goStep(si);
   for(const gid of D.steps[si].groups){ const g=D.options.find(x=>x.id===gid);
    for(const o of g.options){ const c=L.optCard(p,g.name,o.name); await c.scrollIntoViewIfNeeded(); const dis=await c.isDisabled();
     const expDis= gid==='gaugeWheels'&&o.id==='off'&&w.ft>=40; if(dis!==expDis) res.disabledMismatch.push({w:w.id,opt:gid+'='+o.id,disabledUI:dis,exp:expDis});
     if(dis){ await c.click({force:true,timeout:3000}).catch(()=>{}); await p.waitForTimeout(150); }
     else { await c.click(); await p.waitForTimeout(200); }
     s=await check(`${w.id} ${gid}=${o.id}${dis?' (bloqueada)':''}`);
     if(!dis && s.config.selections[gid]!==o.id) res.fails.push({label:`opcion no aplicada ${w.id} ${gid}=${o.id}`});
    }
   }
  }
  await detailSum(w.id+' con extras');
  // todas las opciones caras a la vez
  await goStep(2); await L.optCard(p,'Molinete','A levas con púas de acero').click(); await L.optCard(p,'Mando de cuchillas','Sistema de corte Schumacher').click(); await L.optCard(p,'Punteras laterales','Cuchilla de corte vertical').click();
  await goStep(3); await L.optCard(p,'Sinfín transversal','Sinfín transversal').click(); await L.optCard(p,'Copiado de terreno','Wi-Fi Box + sensor de altura').click(); await L.optCard(p,'Ruedas de apoyo','Ruedas de apoyo').click(); await p.waitForTimeout(200);
  await check(w.id+' full'); await detailSum(w.id+' full');
  // volver a estándar
  await goStep(2); await L.optCard(p,'Molinete','Orbital a leva').click(); await L.optCard(p,'Mando de cuchillas','Cardánico con zafe').click(); await L.optCard(p,'Punteras laterales','Puntera plástica').click();
  await goStep(3); await L.optCard(p,'Sinfín transversal','Sin sinfín transversal').click(); await L.optCard(p,'Copiado de terreno','Copiador Wi-Fi Box').click();
  if(w.ft<40) await L.optCard(p,'Ruedas de apoyo','Sin ruedas de apoyo').click();
  await p.waitForTimeout(200); await check(w.id+' std'); await detailSum(w.id+' std');
 }
 await p.screenshot({path:L.CAP+'/03-matriz-final.png'});
 res.consoleLeft=errs; L.save('matriz.json',res);
 console.log('checks',res.checks,'fails',res.fails.length,'disabledMismatch',res.disabledMismatch.length,'blockedClickChanged',res.blockedClickChanged.length);
 console.log(JSON.stringify(res.fails.slice(0,15),null,1)); console.log(JSON.stringify(res.disabledMismatch.slice(0,10))); console.log(JSON.stringify(res.detail.slice(0,4)));
 await b.close(); })();
