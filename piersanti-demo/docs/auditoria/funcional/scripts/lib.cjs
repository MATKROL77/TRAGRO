const { chromium } = require('playwright');
const fs=require('fs'), path=require('path');
const URL='https://piersanti-configurador.matiascolimodio.workers.dev/?v='+(process.env.AUD_V||'56bde5a');
const BASE='https://piersanti-configurador.matiascolimodio.workers.dev/';
const D=JSON.parse(fs.readFileSync(path.join(__dirname,'../../../piersanti/datos-df2100.json'),'utf8'));
const R2=process.env.RONDA?'/'+process.env.RONDA:'/r2'; const OUT=path.join(__dirname,'../out'+R2), CAP=path.join(__dirname,'../capturas'+R2); fs.mkdirSync(OUT,{recursive:true}); fs.mkdirSync(CAP,{recursive:true});
function oracle(c){ const w=D.widths.find(x=>x.id===c.model); if(!w) return NaN; let s=w.priceUsd;
 for(const g of D.options){ const o=g.options.find(x=>x.id===c.selections[g.id]); if(!o) continue; s+= (o.priceByModel&&o.priceByModel[c.model]!=null)?o.priceByModel[c.model]:(o.priceUsd||0);} return s; }
const ftOf=id=>D.widths.find(w=>w.id===id)?.ft;
function modelInfo(bid,mid){const b=D.combines.brands.find(x=>x.id===bid); return b&&b.models.find(m=>m.id===mid);}
/** violaciones de reglas para una config */
function rules(c){ const v=[]; const s=c.selections; const ft=ftOf(c.model);
 if(!ft) v.push('ancho inexistente '+c.model);
 const b=s.combineBrand; const bd=D.combines.brands.find(x=>x.id===b);
 if(!bd) v.push('marca inexistente '+b); else { const m=modelInfo(b,s['combine_'+b]); if(!m) v.push('modelo inexistente '+s['combine_'+b]); else {
   if(m.cls<D.combines.minClass) v.push(`clase ${m.cls} < 5 (${m.id})`);
   const mn=D.combines.minClassByWidth[String(ft)]; if(m.cls<mn) v.push(`clase ${m.cls} < min ${mn} para ${ft} pies (${m.id})`);} }
 if(['df2140','df2142','df2145'].includes(c.model)&&s.gaugeWheels!=='on') v.push('ruedas de apoyo quitadas en '+c.model);
 for(const g of D.options){ if(!g.options.some(o=>o.id===s[g.id])) v.push(`opcion invalida ${g.id}=${s[g.id]}`);} 
 return v; }
async function launch(opts={}){ return chromium.launch(opts); }
function watch(p){ const errs=[]; p.on('console',m=>{ if(m.type()==='error') errs.push('console: '+m.text()); }); p.on('pageerror',e=>errs.push('pageerror: '+e.message));
 p.on('response',r=>{ if(r.status()>=400) errs.push('HTTP '+r.status()+' '+r.url()); }); return errs; }
async function ready(p,low){ await p.waitForFunction(()=>window.__sp?.store.getState().viewerReady===true,null,{timeout:120000}); if(low) await p.evaluate(()=>window.__sp.store.getState().setQuality('low')); await p.waitForTimeout(1500); }
const st=p=>p.evaluate(()=>{const s=window.__sp.store.getState(); return JSON.parse(JSON.stringify({config:s.config,step:s.step,modal:s.modal,notice:s.notice,scene:s.scene}));});
async function shown(p){ const el=p.locator('[data-total]').first(); let v=null,t=null; const t0=Date.now();
 while(Date.now()-t0<8000){ v=Number(await el.getAttribute('data-total')); t=Number(((await el.locator('.ph-amount, .mbar-amount').first().textContent())||'').replace(/\D/g,'')); if(t===v) return {attr:v,text:t,ok:true}; await p.waitForTimeout(150);} return {attr:v,text:t,ok:false}; }
async function textIssues(p){ const t=await p.locator('body').innerText(); const m=t.match(/undefined|NaN|\bperf\.k\.|\bgroups\.|\boptions\.|\brules\.|\bsteps\.|\btexts\./g); return m?[...new Set(m)]:[]; }
const overflow=p=>p.evaluate(()=>document.documentElement.scrollWidth-window.innerWidth);
const exact=t=>new RegExp('^'+t.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'$');
const optCard=(p,group,name)=>p.locator(`[role=radiogroup][aria-label="${group}"] .opt`).filter({has:p.locator('.opt-name',{hasText:exact(name)})}).first();
function save(name,obj){ fs.writeFileSync(path.join(OUT,name),typeof obj==='string'?obj:JSON.stringify(obj,null,1)); }
module.exports={chromium,URL,BASE,D,OUT,CAP,oracle,rules,launch,watch,ready,st,shown,textIssues,overflow,exact,optCard,save,ftOf,modelInfo};
