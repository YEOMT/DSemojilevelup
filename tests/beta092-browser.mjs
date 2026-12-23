// Assigned copies on a real combat view. Run against a local Vite server only.
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {chromium,webkit} from '@playwright/test';
import {boot,settle} from './helpers/battle024.js';
const {PNG}=createRequire(import.meta.url)('playwright-core/lib/utilsBundle');
const out='.local-validation/beta092/ui';
await mkdir(out,{recursive:true});
const sizes=[[320,568],[360,800],[390,844],[430,932],[568,320],[667,375],[844,390],[932,430],
 [768,1024],[1024,768],[820,1180],[1180,820],[1280,720],[1366,768],[1920,1080],[2048,1280]];
const engines=process.argv.includes('--webkit')?[webkit]:[chromium];
const path=(key,label)=>out+'/'+key+'-'+label+'.png';
const colors={NOUN:'6aa5d4',VERB:'d56e65',ADJECTIVE:'d7b954',ADVERB:'d88d48',PREPOSITION:'67afa4',MODAL:'c05291'};
async function strips(p,key){
 const info=await p.evaluate(async()=>{
  const {cardModel}=await import('/src/ui/models.js'),{wordCard}=await import('/src/ui/cards.js'),
   {registryForVersion}=await import('/src/data/language/index.js');
  const s=q.c.getState(),reg=registryForVersion(s);
  const container=document.createElement('div');
  container.style.cssText='display:grid;position:fixed;inset:0;z-index:9999;grid-template-columns:repeat(6,110px);grid-auto-rows:112px;padding:12px;gap:12px;background:#14302a;';
  document.body.append(container);
  for(const def of reg.cards.filter(c=>c.secondaryLexemeIds?.length||['card.can','card.will'].includes(c.id))){
   const dual=!!def.secondaryLexemeIds?.length;
   const ids=dual?[null]:reg.lexemeById[def.lexemeId].formIds;
   for(const id of ids){
    const m=cardModel({instanceId:'qa'+container.childElementCount,cardDefId:def.id,polishLevel:3,temporary:dual&&container.childElementCount%2===0},id,s,s.wordPolishPolicy);
    const n=wordCard(m,{readonly:true});container.append(n);
   }
  }
  window.stripQA=container;
  return [...container.children].map(n=>{
   const r=n.getBoundingClientRect(),b=n.querySelector('.card-pos-band');
   return {name:n.querySelector('.card-word').textContent,parts:b?[...b.children].map(k=>k.className.slice(4)):['MODAL'],
    top:r.top,width:r.width,left:r.left,label:n.querySelector('.pos-label').textContent};
  });
 });
 const image=PNG.sync.read(await p.screenshot({path:path(key,'bands')}));
 assert.equal(info.filter(i=>i.parts.length===2).length,14);
 for(const row of info){
  const {left,width,top,parts}=row;
  const at=x=>{const i=4*(Math.floor(top+2)*image.width+Math.floor(left+x));return image.data.subarray(i,i+3).toString('hex')};
  if(parts.length===1)assert.equal(row.label,'조동사');
  for(const k of [0.25,0.75])assert.equal(at(width*k),colors[parts.at(k<.5?0:-1)],JSON.stringify(row));
  if(parts.length===2){
   let x=width/4;
   while(x<width&&at(x)===colors[parts[0]])x++;
   assert.ok(Math.abs(x-width/2)<=1.5,row.name+' '+x);
  }
 }
 await p.evaluate(()=>stripQA.remove());
 return info;
}
const ids=s=>s.combat.sentenceSlots.map(x=>x.cardInstanceId);
const sortCopies=s=>[...ids(s),...s.combat.handIds].sort().map(i=>s.cardInstances[i]);
async function gesture(p,cdp,key,kind,capture){
 const n=kind==='row'?12:kind==='full'?24:kind==='empty'?0:3;
 const before=await p.evaluate(n=>{
   if(!q.snapshots.has(n)){q.assign({board:n,count:4,stage:4,round:2});
    const b=q.c.getState().combat;
    q.f.assignPiles(q.c,{hand:b.handIds,sentence:b.sentenceSlots});q.show();
    q.snapshots.set(n,q.c.getState())}
   else {q.c._state=structuredClone(q.snapshots.get(n));q.show()}
   return q.c.getState();
 },n);
 await settle(p);
 const source=kind==='end'?'board.0':kind==='front'?'board.2':kind==='same'?'board.1':'hand.0';
 const point=async(sel,f=.5)=>{
  const r=await p.locator(sel).first().boundingBox();assert.ok(r,sel);
  return {x:Math.round(r.x+r.width*f),y:Math.floor(r.y+r.height*.5)};
 };
 const a=await point('[data-card-id="'+source+'"] .card-body');
 const last=kind==='row'?10:kind==='end'||kind==='after'?2:kind==='front'||kind==='first'||kind==='full'?0:1;
 const target='[data-card-id="board.'+last+'"]';
 let b=await point(n?target:'.combat-sentence',kind==='first'||kind==='front'?.14:kind==='end'||kind==='after'?.86:kind==='middle'?.18:kind==='jitter'?.29:.5);
 if(kind==='button')b=await point('[data-card-id="board.1"] .form-button');
 if(kind==='cancel')b={x:10,y:10};
 const event=async(type,pt)=>{
  if(cdp)return cdp.send('Input.dispatchTouchEvent',{type:'touch'+type,touchPoints:['Cancel','End'].includes(type)?[]:[{...pt,id:2}]});
  if(type==='Start'){await p.mouse.move(pt.x,pt.y);await p.mouse.down()}
  else if(type==='Move')await p.mouse.move(pt.x,pt.y);
  else await p.mouse.up();
 };
 // WebKit's remote mouse delivery may stall longer than the hold threshold.
 // Make short/long trajectories deterministic even on a loaded test host.
 const virtual=key.startsWith('webkit');
 if(virtual)await p.clock.pauseAt(await p.evaluate(()=>Date.now()+10000));
 await event('Start',a);
 await event('Move',{x:a.x+11,y:a.y-9});
 await event('Move',b);
 if(virtual){
  // Wait for WebKit to deliver the move before advancing the dwell clock.
  if(kind==='dwell'||kind==='full'){
   await p.locator('.swap-progress,.swap-confirm').waitFor({state:'attached',timeout:3500});
   await p.clock.runFor(420);
   await p.locator('.swap-confirm').waitFor({state:'visible',timeout:3500});
  }else await p.clock.runFor(45);
 }
 else if(kind==='dwell'||kind==='full')await p.waitForTimeout(cdp?425:315);
 if(kind==='jitter'){b.x+=2;await event('Move',b)}
 if(kind==='interrupt')await p.evaluate(()=>document.dispatchEvent(new Event('atlas:cancel-drag')));
 const preview=await p.evaluate(()=>{
  const e=document.querySelector('.combat-sentence .word-card:is(.drop-after,.drop-before,.drop-replace)');
  return e?{id:e.dataset.cardId,after:e.classList.contains('drop-after'),swap:!!document.querySelector('.swap-confirm')}:null;
 });
 if(capture)await p.screenshot({path:path(key,kind)});
 await event('End',b);
 if(virtual)await p.clock.resume();
 await settle(p);
 const s=await p.evaluate(()=>q.c.getState()),order=ids(before).filter(k=>k!==source);
 const ctx=JSON.stringify({key,kind,a,b,preview,order:ids(s)});
 assert.equal(await p.locator('.drag-ghost,.swap-confirm,.swap-progress,.drop-before,.drop-after,.drop-replace').count(),0,ctx);
 assert.deepEqual(sortCopies(s),sortCopies(before),ctx);
 if(kind==='cancel'||kind==='same'||kind==='interrupt'){
  assert.deepEqual(s,before,ctx);return;
 }
 if(n)assert.ok(preview,ctx);
 if(kind==='dwell'||kind==='full'){
  assert.ok(preview.swap,ctx);order[order.indexOf(preview.id)]=source;
  assert.ok(s.combat.handIds.includes(preview.id),ctx);
 }else{
  assert.ok(!preview?.swap,ctx);
  const slot=preview?order.indexOf(preview.id)+Number(preview.after):0;
  if(['front','first'].includes(kind))assert.equal(slot,0,ctx);
  if(['end','after'].includes(kind))assert.equal(slot,order.length,ctx);
  order.splice(slot,0,source);
 }
 assert.deepEqual(ids(s),order,ctx);
 assert.equal(s.revision,before.revision+1,ctx);
 for(const slot of before.combat.sentenceSlots)if(order.includes(slot.cardInstanceId))
  assert.deepEqual(s.combat.sentenceSlots.find(k=>k.cardInstanceId===slot.cardInstanceId),slot);
}
if(process.argv.includes('--fullscreen')){
 const browser=await chromium.launch();
 const context=await browser.newContext({viewport:{width:1366,height:768},recordVideo:{dir:out,size:{width:1366,height:768}}});
 const p=await context.newPage();
 try{
  await boot(p);
  await p.evaluate(()=>{
   q.snapshots=new Map();
   document.addEventListener('keydown',()=>document.documentElement.requestFullscreen(),{once:true});
  });
  await p.keyboard.press('f');
  await p.waitForFunction(()=>document.fullscreenElement===document.documentElement,null,{timeout:5000});
  for(const kind of ['middle','dwell','after','front','full']){
   await gesture(p,null,'fullscreen',kind,true);
   await p.waitForTimeout(430);
  }
  await p.evaluate(()=>document.exitFullscreen());
  console.log('Chromium fullscreen · 5 previews, order, copies and revisions passed');
 }finally{
  await context.close();await p.video().saveAs(out+'/drag-fullscreen.webm');await browser.close();
 }
}else for(const engine of engines){
 const browser=await engine.launch();
 const results=[];
 try{
  for(const i of (process.argv.includes('--smoke')?[13,2]:engine===webkit?[8,6,2,13,9]:[13,2,6,8,9,0,4,15,1,3,5,7,10,11,12,14])){
   const [width,height]=sizes[i],key=engine.name()+'-'+width+'x'+height;
   const context=await browser.newContext({viewport:{width,height},hasTouch:i<12,isMobile:i<12});
   const p=await context.newPage();p.setDefaultTimeout(30000);
   const errors=[];p.on('console',m=>{if(m.type()==='error')console.error(m.text())});p.on('pageerror',e=>errors.push(e.message));
   console.log(key);
   try{
    if(engine===webkit)await p.clock.install();
    await boot(p);await p.evaluate(()=>q.snapshots=new Map());
    const cdp=i<12&&engine===chromium?await context.newCDPSession(p):null;
    const kinds=['first','middle','after','end','front','same','jitter','fast','dwell','button','empty','cancel','interrupt','row','full'];
    const detailed=[13,2,6,8,9].includes(i);
    const row={key,input:cdp?'CDP touch':'mouse',actions:[]};
    if(i===13)row.strips=await strips(p,key);
    for(let r=0;r<(detailed&&engine===chromium&&!process.argv.includes('--smoke')?2:1);r++)
     for(const kind of detailed?kinds:['fast','dwell','middle']){
      await gesture(p,cdp,key,kind,!r&&['middle','dwell'].includes(kind)&&[13,2,6,8,9,0,4,15].includes(i));
      row.actions.push(kind);
     }
    if(engine===webkit&&i<12){
     await p.evaluate(()=>{q.c._state=structuredClone(q.snapshots.get(3));q.show()});await settle(p);
     const c=p.locator('[data-card-id="board.1"] .card-body');
     await c.tap();assert.equal((await p.evaluate(()=>q.c.getState())).combat.sentenceSlots.length,2);
    }
    assert.deepEqual(errors,[]);results.push(row);
   }catch(e){await p.screenshot({path:path(key,'error')});console.error(errors);throw e}
   finally{await context.close()}
  }
 }finally{await browser.close();await writeFile(out+'/'+engine.name()+'.json',JSON.stringify(results,null,2))}
}
