/** Assigned scene probe. Chromium resolves the active CSS, including color-mix
 * and dialog inheritance. Measure both endpoints, not a flat palette average. */
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {chromium} from '@playwright/test';
import {boot,scene,settle} from './helpers/battle024.js';

const out=process.env.SB_THEME_OUT??'.local-validation/v024/contrast';
await mkdir(out,{recursive:true});
const browser=await chromium.launch({args:['--proxy-server=direct://','--proxy-bypass-list=*']});
const page=await browser.newPage({viewport:{width:1440,height:900}});
page.setDefaultTimeout(10000);
const measurements=[],errors=[];
page.on('pageerror',e=>errors.push(e.message));
function sample(mode){
 const el=s=>document.querySelector(s);
 const ctx=document.createElement('canvas').getContext('2d',{willReadFrequently:true});
 function parse(s){
  if(!CSS.supports('color',s))throw Error('Unresolved color '+s);
  ctx.clearRect(0,0,1,1);ctx.fillStyle=s;ctx.fillRect(0,0,1,1);
  const [r,g,b,a]=ctx.getImageData(0,0,1,1).data;
  return [r,g,b,a/255];
 }
 const mix=(front,back,opacity=1)=>[0,1,2].map(i=>back[i]+(front[i]-back[i])*(front[3]??1)*opacity);
 const light=c=>c.slice(0,3).map(n=>n/255).reduce((sum,n,i)=>sum+[.2126,.7152,.0722][i]*(n<=.04045?n/12.92:((n+.055)/1.055)**2.4),0);
 const ratio=(a,b)=>(Math.max(light(a),light(b))+.05)/(Math.min(light(a),light(b))+.05);
 const colors=s=>s.match(/(?:rgba?|color)\([^()]*\)/g)?.map(parse)??[];
 const root=getComputedStyle(document.body),body=document.body.dataset;
 const base=parse(root.getPropertyValue('--stage-base')),panel=parse(root.getPropertyValue('--stage-panel'));
 const list=[];
 function read(selector,underlay,edge=false){
  const n=el(selector);if(!n||!n.getClientRects().length)throw Error('No rendered '+selector);
  const c=getComputedStyle(n),ink=parse(c.color),ancestor=getComputedStyle(el(underlay));
  const outdoor=['.enemy-info','.game-header'].includes(underlay);
  const backdrops=outdoor?[parse('#fff'),parse('#000')]:[base,panel];
  const backs=colors(ancestor.backgroundImage);
  const surfaces=backs.length?backs.flatMap(b=>backdrops.map(s=>mix(b,s))):backdrops;
  const fills=colors(c.backgroundImage);
  if(!fills.length)fills.push(parse(c.backgroundColor));
  const pairs=surfaces.flatMap(s=>fills.map(f=>{
   const bg=mix(f,s),alpha=Number(c.opacity);
   return {text:ratio(mix(ink,s,alpha),mix(bg,s,alpha)),edge:ratio(mix(parse(c.borderTopColor),s,alpha),s)};
  }));
  const min=k=>Math.min(...pairs.map(p=>p[k]));
  list.push({selector,mode,ink:c.color,background:c.backgroundImage,opacity:c.opacity,disabled:n.matches(':disabled'),
   text:min('text'),...(edge?{edge:min('edge')}:{})});
 }
 if(mode==='battle'){
  read('.stage-path','.game-header');
  read('.enemy-info h2','.enemy-info');
  read('.enemy-label','.enemy-info');
  read('.sentence-count','.sentence-area');
  read('.status-nav button','.status-panel',true);
  read('#attack-submit','.sentence-area',true);
  read('#discard-selected','.hand-section',true);
  if(el('.region-bonus-rate'))read('.region-bonus-rate','.battle-target-guide button');
 }else if(mode==='dialog'){
  read('.dialog-header h2','.app-dialog');
  read('.dialog-header button','.app-dialog');
  read('.lesson-directive','.app-dialog');
 }else if(mode==='selected')read('#discard-selected','.hand-section',true);
 else read('#attack-submit','.sentence-area',true);
 return {stage:body.stageTheme,phase:body.stagePhase,background:root.getPropertyValue('--stage-base'),list};
}

try{
 await boot(page);
 for(let i=1;i<=13;i++){
  await scene(page,{stage:Math.min(11,i),round:Math.max(0,i-11),board:2});
  const r=await page.evaluate(sample,'battle');measurements.push(r);
  assert.equal(r.stage,i<=10?'stage.'+String(i).padStart(2,'0'):'stage.final');
  if(i>10)assert.equal(r.phase,['surface','deep','universal'][i-11]);
  await page.locator('.hand-cards .card-select').first().click();
  await settle(page);
  const selected=await page.evaluate(sample,'selected');
  assert.equal(selected.list[0].disabled,false);
  const blocked=await page.evaluate(sample,'selecting');
  assert.equal(blocked.list[0].disabled,true);
  r.list.push(...selected.list,...blocked.list);
  await page.locator('.hand-cards .card-select').first().click();
  await page.locator('.battle-target-guide button').first().click();
  await page.locator('.app-dialog[open]').waitFor();
  const dialog=await page.evaluate(sample,'dialog');
  r.list.push(...dialog.list);
  await page.locator('.dialog-header button').click();
 }
 assert.equal(new Set(measurements.map(t=>t.background)).size,13);
 await page.evaluate(async()=>{const {renderLobby}=await import('/src/ui/lobby.js');renderLobby(q.root,{profiles:[],onStart:()=>{},onLoad:()=>{},onSettings:()=>{}})});
 assert.equal(await page.evaluate(()=>document.body.hasAttribute('data-stage-theme')||document.body.hasAttribute('data-stage-phase')),false);
 assert.deepEqual(errors,[]);
 const rows=measurements.flatMap(({stage,phase,list})=>list.map(row=>({stage:phase||stage,...row})));
 const failures=rows.filter(r=>!r.disabled&&(r.text<4.5||r.edge<3));
 console.table(measurements.map(({stage,phase,list})=>({theme:phase||stage,
  text:Math.min(...list.filter(r=>!r.disabled).map(r=>r.text)).toFixed(2),
  edge:Math.min(...list.filter(r=>!r.disabled&&r.edge).map(r=>r.edge)).toFixed(2),
  disabled:Math.min(...list.filter(r=>r.disabled).map(r=>r.text)).toFixed(2)})));
 assert.deepEqual(failures.map(r=>[r.stage,r.mode,r.selector,r.text.toFixed(2),r.edge?.toFixed(2)]),[]);
}finally{
 await writeFile(out+'/measurements.json',JSON.stringify({measurements,errors},null,2));
 await browser.close();
}
