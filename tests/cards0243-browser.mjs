/** Physical-card rendering and controller actions on assigned Stage 4 snapshots. */
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {boot,scene,settle} from './helpers/battle024.js';

const browser=await chromium.launch();
try{
 const p=await browser.newPage({viewport:{width:390,height:844},hasTouch:true});
 const errors=[];
 p.on('pageerror',e=>errors.push(e.message));
 p.setDefaultTimeout(16000);
 await boot(p);
 const words=['game','book','have','dream','operation.nounSearch','be','i','the','you','run','you','and'];
 await scene(p,{stage:4,round:4,count:12,board:3,words});
 await p.evaluate(()=>{
   q.c._state.cardInstances['hand.1'].temporary=true;
   q.c._state.cardInstances['hand.2'].polishLevel=2;
   q.show();
 });
 const sizes=[],issues=[];
 const resize=async(width,height)=>{await p.setViewportSize({width,height});await settle(p);};
 for(const [width,height,expected] of [[320,568,5],[360,800,5],[390,844,6],[430,932,6],[820,1180,6],[667,375],[844,390],[1022,768],[1023,768],[1024,768],[1025,768],[1026,768],[1440,900]]){
   await resize(width,height);
   const status=await p.evaluate(()=>{
     const nodes=[...document.querySelectorAll('.hand-cards>.word-card:not([hidden])')];
     const tool=document.querySelector('.comma-tool'),r=tool.getBoundingClientRect(),card=nodes[0].getBoundingClientRect();
     const issues=[];
     const name=tool.firstElementChild.getBoundingClientRect();
     if(name.left<r.left||name.right>r.right||tool.scrollWidth>tool.clientWidth+1)
       issues.push(['comma-label',r.width,name.width,tool.scrollWidth]);
     for(const n of nodes){
       const check=n.querySelector('.card-select').getBoundingClientRect(),base=n.getBoundingClientRect();
       for(const item of n.querySelectorAll('.polish-badge,.card-type-badge:not(:empty),.card-footer-detail,.operation-use')){
         const a=item.getBoundingClientRect();
         if(a.right>check.left+.1||a.bottom>base.bottom+.1||item.scrollWidth>item.clientWidth+1)
           issues.push([item.className,a.right-check.left,a.bottom-base.bottom,item.scrollWidth-item.clientWidth]);
       }
     }
     return {width:innerWidth,count:nodes.length,height:card.height,tool:r.height,alignment:r.top-card.top,issues};
   });
   console.log(JSON.stringify(status));
   if(process.env.SB_CARD_CAPTURE)await p.locator('.hand-section').screenshot({path:process.env.SB_CARD_CAPTURE+'/after'+width+'.png'});
   if(expected)assert.equal(status.count,expected);
   assert.ok(Math.abs(status.alignment)<1&&Math.abs(status.height-status.tool)<1);
   if(status.issues.length)issues.push(status);
   if(width>=1022&&width<=1026)sizes.push(status.height);
 }
 assert.ok(Math.max(...sizes)-Math.min(...sizes)<3);
 // Reuse the same physical hand while changing the surrounding region.
 const surfaces=await p.evaluate(()=>{
   const {dataset}=document.body,original=dataset.stageTheme;
   const states=['lobby',...Array.from({length:10},(_,i)=>'stage.'+String(i+1).padStart(2,'0')),'entry','surface','deep','universal'];
   const result=states.map((key,i)=>{
     dataset.stageTheme=i>10?'stage.final':key;
     dataset.stagePhase=i>10?key:'';
     return ['[data-card-id="hand.0"]','[data-card-id="hand.1"]','[data-card-id="hand.2"] .polish-badge','[data-card-id="hand.3"]','[data-card-id="hand.4"]','.combat-sentence .word-card','.comma-tool'].map(s=>{
       const c=getComputedStyle(document.querySelector(s));
       return [c.backgroundColor,c.backgroundImage,c.borderTopColor,c.borderRightColor,c.boxShadow,c.color];
     });
   });
   dataset.stageTheme=original;delete dataset.stagePhase;
   return result;
 });
 for(const surface of surfaces)assert.deepEqual(surface,surfaces[0]);
 const cream='rgb(247, 240, 220)';
 assert.deepEqual(surfaces[0].map(row=>row[0]),[cream,'rgb(217, 238, 246)',cream,cream,'rgb(241, 243, 244)',cream,cream]);
 const tool=p.getByRole('button',{name:'쉼표 배치 또는 이동',exact:true});
 const discard=p.locator('#discard-selected'),marker=p.locator('.comma-marker');
 for(const touch of [false,true]){
   await resize(...(touch?[390,844]:[1440,900]));
   await p.evaluate(()=>{
     q.reset();
     const run=q.c.getState();
     run.status='BETWEEN_BATTLES';
     run.progress={stageId:'stage.04',battleNumber:14,roundIndex:1};
     q.c._state=run;q.f.checked(q.c,{type:'NEXT_BATTLE'});
     q.f.assignSentence(q.c,Array.from({length:24},(_,i)=>['I','really','like','books'][i%4]).join(' '));
     const state=q.c.getState();
     state.combat.handIds=state.combat.drawIds.splice(0,6);
     q.c._state=state;q.show();
   });
   await settle(p);
   const tap=async item=>{if(touch)await item.tap();else await item.click();};
   const place=async i=>{
     await tap(tool);await tap(p.locator('.comma-controls button').first());
     await tap(p.locator('.comma-gap-list button').nth(i));
     assert.equal(await p.evaluate(()=>q.c.getState().combat.punctuation.comma.afterCardInstanceId),
       await p.evaluate(i=>q.c.getState().combat.sentenceSlots[i-1]?.cardInstanceId??null,i));
   };
   const inputs=await p.evaluate(()=>q.c.getState().combat.handIds);
   await place(1);await place(1);
   await tap(tool);await tap(discard);
   assert.ok(await tool.isDisabled()&&await marker.isDisabled());
   assert.equal(await p.locator('.comma-controls').isVisible(),false);
   await discard.focus();await p.keyboard.press('Enter');
   assert.equal(await tool.isDisabled(),false);
   await tap(p.locator('.hand-cards .card-select').first());
   assert.equal(await tool.isDisabled(),false);
   await place(24);await place(0);
   await tap(tool);await tap(p.getByRole('button',{name:'회수',exact:true}));
   assert.equal(await marker.count(),0);
   assert.deepEqual(await p.evaluate(()=>q.c.getState().combat.handIds),inputs);
 }
 assert.deepEqual(issues,[]);
 assert.deepEqual(errors,[]);
 console.log('PASS: footer hit areas, capacity, breakpoint, comma and discard actions');
}finally{await browser.close();}
