/** Assigned legal copies, committed SUBMIT. Seek WAAPI for deterministic geometry,
 * separately from real-time audiovisual checks in tools/capture-flow024.mjs. */
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {mountCombatQA} from './helpers/combat-ui-browser.js';

const browser=await chromium.launch(),base=process.env.SB_BASE_URL||'http://127.0.0.1:5173/';
try{
 const errors=[];
 const page=await browser.newPage({viewport:{width:844,height:390},hasTouch:true,isMobile:true});
 page.on('pageerror',e=>errors.push(e.message));
 await page.goto(base+'?debug=1#lobby');await page.locator('#start-run').waitFor();
 await page.evaluate(mountCombatQA);
 await page.evaluate(async()=>{
   q.f.assignSentence(q.c,'I give you a book and you give me a book and they give her a book and we give him a good book.');
   const before=q.c.getState();
   q.receipt=q.f.checked(q.c,{type:'SUBMIT'}).resolution;
   q.submitted=JSON.stringify(q.c.getState());
   q.show(true,before);q.view.beginPresentation();
   const actor=q.root.querySelector('.monster-impact-motion');
   await Promise.allSettled([...actor.querySelectorAll('img')].map(x=>x.decode()));
   q.start=(failure=false)=>{
     const board=q.root.querySelector('.combat-sentence');
     board.scrollTop=board.scrollHeight;
     const card=board.querySelector('.word-card');
     if(failure)card.cloneNode=()=>{throw Error('forced clone unavailable');};
     q.adapter=q.p.createDOMPresentation(q.view.element);
     q.adapter.begin(q.receipt,{speed:2,intensity:1});delete card.cloneNode;
     q.adapter.charge({duration:300,intensity:1});
     q.adapter.setPaused(true);
   };
   q.sample=()=>{
     const body=document.querySelector('.core-attack-body'),light=document.querySelector('.attack-core');
     const board=q.root.querySelector('.combat-sentence'),box=board.getBoundingClientRect();
     for(const a of (body||light).getAnimations({subtree:true})){
       a.pause();a.currentTime=Number(a.effect.getTiming().duration)*.9;
     }
     const b=light.getBoundingClientRect();
     return {offset:Math.hypot(b.x+b.width/2-box.x-box.width/2,b.y+b.height/2-box.y-box.height/2),
       visible:Number(getComputedStyle(light).opacity),scroll:board.scrollTop,count:body?.querySelectorAll('.word-card').length??0,
       hidden:[...board.querySelectorAll('.word-card')].filter(x=>getComputedStyle(x).opacity==='0').length,
       fallback:light.matches('.attack-projectile'),stable:q.root.querySelector('.monster-impact-motion')===actor};
   };
   q.start();
 });
 async function charge(fallback){
   const state=await page.evaluate(()=>q.sample());
   console.log(state);
   assert.equal(state.fallback,fallback);
   assert.equal(state.count,fallback?0:24);
   assert.equal(state.hidden,state.count);assert.ok(state.stable);
   assert.ok(state.offset<1&&state.visible>.95);
   return state;
 }
 const first=await charge(false);assert.ok(first.scroll>0,'offscreen row exercised');
 await page.setViewportSize({width:390,height:844});
 await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))));
 await charge(false);
 await page.evaluate(()=>{q.adapter.cancel();q.start(true);});
 await charge(true);
 await page.setViewportSize({width:844,height:390});
 await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))));
 await charge(true);
 const final=await page.evaluate(()=>{
   const orb=document.querySelector('.attack-projectile');
   q.adapter.lunge({duration:200});
   const launched=orb===document.querySelector('.attack-projectile')&&orb.getAnimations().length===1&&+getComputedStyle(orb).opacity===1;
   q.adapter.cancel();q.adapter.cancel();
   return [launched,document.querySelectorAll('.attack-overlay,.attack-projectile,.score-overlay,.combat-impact-stage').length,
     q.submitted===JSON.stringify(q.c.getState())];
 });
 assert.deepEqual(final,[true,0,true]);
 // A released child fill has opacity 1 again. Check the combined silhouette
 // after that transfer and a late viewport event, not the child in isolation.
 const hidden=await page.evaluate(async()=>{
   const view=q.p.createDOMPresentation(q.view.element);
   const visual={...q.receipt,attackId:'dissolve.fixture',killed:true,finalPower:1000,
     actualHpLoss:77,enemyHpAfter:0,zeroReason:null};
   view.begin(visual,{speed:1,intensity:1});
   const hit={...visual,hpAfter:0,feel:{tier:'LARGE'},duration:680};
   view.impact(hit);view.recoil(hit);
   const child=document.querySelector('.monster-impact-motion');
   const opacity=()=>Number(getComputedStyle(child).opacity)*Number(getComputedStyle(child.parentNode).opacity);
   const reaction=child.getAnimations()[0];reaction.pause();reaction.currentTime=680*.66;
   const middle=opacity();
   reaction.finish();await reaction.finished;
   const end=opacity();
   document.dispatchEvent(new Event('atlas:viewport'));view.finish(visual);
   return [middle>0&&middle<1,end,opacity(),q.submitted===JSON.stringify(q.c.getState())];
 });
 assert.deepEqual(hidden,[true,0,0,true]);assert.deepEqual(errors,[]);
 console.log('PASS 24 copies, scroll, rotation, fallback, dissolve, cleanup');
}finally{await browser.close();}
