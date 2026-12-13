/** Assigned encounters, controller submissions and snapshots of the live combat UI. */
import assert from 'node:assert/strict';
import {chromium} from '@playwright/test';
import fs from 'node:fs/promises';
import {mountCombatQA} from './helpers/combat-ui-browser.js';
const out=process.env.SB_DIRECTION_OUT??'.local-validation/v021/direction';
await fs.mkdir(out,{recursive:true});
const browser=await chromium.launch(),errors=[],rows=[];
const base=process.env.SB_BASE_URL??'http://127.0.0.1:5210/';
const desktop=await browser.newPage({viewport:{width:1280,height:720}});
let page=desktop;
async function mount(page){
 page.on('pageerror',e=>errors.push(e.message));
 await page.goto(base+'?debug=1#lobby');
 await page.locator('#start-run').waitFor();
 await page.evaluate(mountCombatQA);
 await page.evaluate(async()=>{
  const {placeAssigned}=await import('/tests/helpers/snow-state.js');
  const {placeTaskWitness,assignedFinale,enterFinale,placeExistingText,FINALE_POWER_SENTENCE,finish,checked}=await import('/tests/helpers/finale-state.js');
  const {assignedCorridor}=await import('/tests/helpers/corridor-state.js');
  const {assignedLibrary}=await import('/tests/helpers/library-state.js');
  const {bossReward,chooseEntry}=await import('/tests/helpers/shop-flow-state.js');
  const {cleanupTemporaryCards}=await import('/src/game/temporaryCards.js');
  const {renderCombat}=await import('/src/ui/combat.js');
  q.setBoss=(n,setup)=>{
   q.reset();
   if(n===49){
    // Resume a previous campaign after earning the seal order in Surface.
    const {c}=assignedFinale({version:'0.12.1',seed:'finale.linked'});
    enterFinale(c);
    for(let i=0;i<2;i++){placeTaskWitness(c);finish(c,checked(c,{type:'SUBMIT'}).resolution);}
    if(c.getState().status==='BATTLE'){placeExistingText(c,FINALE_POWER_SENTENCE);finish(c,checked(c,{type:'SUBMIT'}).resolution);}
    checked(c,{type:'NEXT_BATTLE'});
    q.c=new c.constructor({initialState:c.getState(),profile:c.getProfile()});q.show();return;
   }
   if(n===48){q.c=assignedFinale().c;enterFinale(q.c);q.show();return;}
   if(n===42&&setup==='lethal'){
    const {c,slots}=assignedLibrary({sentences:['I really like what you really make today.'],polish:3,runes:['rune.longSentence','rune.svo','rune.perfectSentence','rune.polished']});
    q.c=c;q.lethal=slots[0];q.show();return;
   }
   if(n===47){
    const policy=q.c.getState().playFeedbackPolicy;
    const sentences=['Seeing you I smile.','I would help you if I had time.','I smile.'];
    const gear=setup==='lethal'?{polish:3,runes:['rune.longSentence','rune.svo','rune.polished','rune.perfectSentence']}:{};
    const fixture=assignedCorridor({version:'0.14.0',sentences,...gear});
    q.c=fixture.c;q.fateSlots=new Map(sentences.map((text,i)=>[text,fixture.slots[i]]));
    const s=q.c.getState();
    s.playFeedbackPolicy=policy;s.contentManifest.playFeedbackPolicy=policy;
    s.combat=null;q.c._beginBattle(s);q.c._state=s;q.show();return;
   }
   const region=Math.floor((n+2)/5)+1;
   if([7,17,32].includes(n)){
    // These three are also restored through the full legacy validator. Supply
    // genuine entry grants and prior milestones through the transition helper.
    q.c=bossReward(region-1);
    const act=command=>q.f.checked(q.c,command);
    act({type:'SKIP_REWARD',offerId:q.c.getState().reward.offerId});
    act({type:'NEXT_STAGE'});act({type:'ENTER_STAGE'});chooseEntry(q.c);
    if(q.c.getState().status==='SHOP')act({type:'LEAVE_SHOP',shopId:q.c.getState().shop.shopId});
   }
   const s=q.c.getState();
   cleanupTemporaryCards(s);
   s.progress={stageId:'stage.'+String(region).padStart(2,'0'),roundIndex:n===7?3:4,battleNumber:n,contentBoundary:null};
   s.config.qaFixture=true;s.tutorial.visible=false;s.combat=null;
   q.c._beginBattle(s);
   if(n===27)s.combat.enemyState.hp=1;
   q.c._state=s;q.show();
  };
  q.setSentence=text=>{
   const n=q.c.getState().progress.battleNumber;
   if(text==='lethal')q.f.assignPiles(q.c,{sentence:q.lethal});
   else if(n===27)placeAssigned(q.c,text);
   else if(text==='witness')placeTaskWitness(q.c);
   else if(text==='power')placeExistingText(q.c,FINALE_POWER_SENTENCE);
   else if(n===47){
    const sentence=q.fateSlots.get(text.replace(',',''));
    q.f.assignPiles(q.c,{sentence});
    if(text.includes(','))q.f.checked(q.c,{type:'SET_COMMA',afterCardInstanceId:sentence[1].cardInstanceId});
   }
   else{
    const ids=q.f.assignSentence(q.c,text.replace(',',''));
    if(text.includes(','))q.f.checked(q.c,{type:'SET_COMMA',afterCardInstanceId:ids[text.split(',')[0].split(' ').length-1]});
   }
  };
  q.art=()=>[...q.root.querySelectorAll('.enemy-area [data-boss-asset]')].filter(n=>!n.closest('.boss-arena-release')).map(n=>n.dataset.bossAsset);
  q.resolveAttack=async({text,speed,full,off,skip})=>{
   q.setSentence(text);
   const s=q.c.getState(),avatar=q.root.querySelector('.enemy-avatar');
   q.view=renderCombat(q.root,s,{locked:true,previous:q.view,command:()=>{}});
   if(avatar!==q.root.querySelector('.enemy-avatar'))throw Error('Monster recreated');
   await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
   const before=q.art(),r=q.f.checked(q.c,{type:'SUBMIT'}).resolution;
   const pending=JSON.stringify(q.c.getState());
   q.view.beginPresentation();
   const a=q.p.createDOMPresentation(q.view.element),impact=a.impact,end=a.turnEnd;
   const abort=new AbortController(),options={speed,effectsOff:!!off,signal:abort.signal};
   const result={text,before,loss:r.actualHpLoss,power:r.finalPower,killed:r.killed};
   a.impact=data=>{
    impact(data);
    result.at=q.art();
    result.release=q.root.querySelectorAll('.mantle-release').length;
    result.pose=q.root.querySelector('.monster-impact-motion')?.dataset.paintPose;
    result.pulses=[...q.root.querySelectorAll('.guard-joint,.ember-tips')].some(n=>n.getAnimations().length);
    result.label=q.root.querySelector('.score-label')?.textContent;
    result.status=q.root.querySelector('.boss-status-compact')?.textContent;
    result.fx=document.querySelectorAll('.boss-arena-release,.boss-arena-fx').length;
    result.eye=q.root.querySelector('.boss-eye')?.getAnimations().length;
    result.open=q.root.querySelector('.enemy-avatar').dataset.gateOpen;
   };
   a.turnEnd=receipt=>{end(receipt);result.end=q.art();result.heal=receipt.actualHeal;result.suppressed=receipt.suppressed;};
   if(full||skip){
    if(skip)setTimeout(()=>abort.abort(),90);
    result.play=(await q.p.playAttack(r,a,options)).status;
   }else{
    a.begin(r,options);a.impact({...r,hpAfter:r.enemyHpAfter,feel:q.p.impactFeel(r)});
    if(r.turnEndReceipt&&!r.killed)a.turnEnd(r.turnEndReceipt);
    a.finish(r);
   }
   if(document.querySelector('.boss-arena-release,.boss-arena-fx,.mantle-release'))throw Error('Leftover effect');
   if(JSON.stringify(q.c.getState())!==pending)throw Error('Presentation changed state');
   q.f.checked(q.c,{type:'FINISH_PRESENTATION',attackId:r.attackId});
   if(!r.killed)q.show();
   result.after=q.art();return result;
  };
 });
}
try{
 await mount(desktop);
 const set=(n,setup)=>page.evaluate(([n,setup])=>q.setBoss(n,setup),[n,setup]);
 const hit=async(text,opts={})=>{
  const row=await page.evaluate(args=>q.resolveAttack(args),{text,speed:2,...opts});
  rows.push(row);console.log(text,row.loss,row.label,row.at.join(','));return row;
 };
 const capture=async name=>{
  await page.evaluate(()=>Promise.all([...document.querySelectorAll('.enemy-area img')].map(i=>i.decode().catch(()=>{}))));
  await page.screenshot({path:out+'/'+name+'.png'});
 };
 for(const [n,key,text]of [[7,'tide_veil','I give you a book.'],[17,'sky_link','I run and you run.'],[32,'ember_scale','I am running.']]){
  await set(n);
  const first=await hit('I run.',{speed:1.5});
  assert.ok(first.at.includes(key));assert.ok(first.loss>0);
  const open=await hit(text,{full:n===7,off:n===32});
  assert.ok(open.before.includes(key)&&!open.at.includes(key)&&!open.after.includes(key));
  if(n===32)assert.equal(open.release,0);
  assert.equal(open.fx>0,n!==32);assert.doesNotMatch(open.label,/빙결핵/);
  const restored=await page.evaluate(()=>{
   const saved=JSON.parse(JSON.stringify(q.c.getState()));
   q.c=new q.c.constructor({profile:q.c.getProfile(),initialState:saved});q.show();
   return q.art();
  });
  assert.ok(!restored.includes(key));
  const later=await hit('I run.');assert.ok(!later.at.includes(key)&&!later.fx);
 }
 await set(27);
 const invalid=await hit('as.');
 assert.equal(invalid.loss,0);assert.equal(invalid.fx,0);assert.deepEqual(invalid.at,invalid.before);
 assert.match(invalid.status,/빙결핵 5개 남음/);
 await set(27);
 const frost=await hit('I am as good as you.',{full:true});
 assert.equal(frost.loss,0);assert.match(frost.label,/2개 파괴 · 3개 남음/);
 assert.match(frost.status,/빙결핵 3개 남음/);
 assert.equal(frost.at.filter(k=>k==='frost_core').length,frost.before.length===5?3:1);
 await page.setViewportSize({width:1440,height:900});await set(27);
 const wide=await hit('I am as good as you.');
 assert.equal(wide.before.length,5);assert.equal(wide.at.length,3);assert.equal(wide.fx,4);
 for(const [text,remaining] of [['I need more water.',2],['I am too happy.',1]]){
  const step=await hit(text);
  assert.equal(step.status,'빙결핵 '+remaining+'개 남음');assert.equal(step.loss,0);
 }
 const lastCore=await hit('I am old enough to read.');
 assert.equal(lastCore.killed,true);assert.equal(lastCore.status,'격파 완료');
 assert.deepEqual(lastCore.at,[]);
 await page.setViewportSize({width:1280,height:720});
 await set(37);
 for(const text of ['A child who runs smiles.','I like a book I made.'])assert.ok((await hit(text)).at.includes('dual_seal'));
 const seal=await hit('A child who runs likes a book I made.');
 assert.ok(!seal.killed&&!seal.at.includes('dual_seal')&&seal.open==='true');
 const both='A child who runs likes a book I made.';
 const mantle=()=>page.locator('.boss-mantle:not(.mantle-release)');
 const measure=async()=>{
  await page.waitForFunction(()=>document.querySelector('.monster-impact-motion')?.dataset.paintPose==='idle');
  await page.waitForFunction(()=>[...document.querySelectorAll('.monster-image')].every(i=>i.dataset.ready==='true'));
  await mantle().locator('[data-pose=idle]').waitFor({state:'visible',timeout:4000});
  const box=await mantle().evaluate(node=>{
   const img=[...node.parentNode.querySelectorAll('img.monster-image')].find(i=>i.style.visibility==='visible');
   const a=node.getBoundingClientRect(),b=img.getBoundingClientRect();
   const css=getComputedStyle(node);
   return {aligned:['top','left','width','height'].every(k=>Math.abs(a[k]-b[k])<1),
    masked:!node.matches('.ember-mantle')||css.maskImage.includes(img.src),
    input:css.pointerEvents,hidden:node.getAttribute('aria-hidden')};
  });
  assert.deepEqual(box,{aligned:true,masked:true,input:'none',hidden:'true'});
 };
 const touch=await browser.newPage({hasTouch:true,isMobile:true,viewport:{width:390,height:690}});
 await mount(touch);
 for(const [n,sentence] of [[32,'I have seen you.'],[37,both]]){
  for(const [width,height] of [[1280,720],[1024,768],[390,690],[320,480],[667,375],[844,310],[844,390],[1366,768]]){
   page=width<1100?touch:desktop;
   await page.bringToFront();await page.setViewportSize({width,height});
   await page.waitForFunction(mobile=>(document.documentElement.dataset.handheld==='true')===mobile,width<1000);
   console.log('Full body',n,width,height);
   await page.waitForFunction(([w,h])=>innerWidth===w&&innerHeight===h,[width,height]);
   await set(n);await measure();
   await page.evaluate(()=>Promise.all([...document.querySelectorAll('.monster-image')].map(img=>img.decode())));
   if([1280,390].includes(width))await capture(n+'-'+width+'-active');
   if(width===1280){
    for(const s of n===32?['I run.','I made a book.','I am interesting.']:['A child who runs smiles.','I like a book I made.']){
     const regular=await hit(s);
     assert.ok(regular.loss>0&&regular.pulses===(n===32)&&regular.release===0,s);
     assert.equal(regular.pose,'hit');await measure();
    }
   }
   const cleared=await hit(sentence,{full:width===390});
   assert.ok(!cleared.killed&&cleared.loss>0);
   assert.equal(cleared.release,n===32?1:2);
   assert.equal(await mantle().count(),0);
   if([1280,390].includes(width))await capture(n+'-'+width+'-released');
   assert.equal((await hit('I run.')).release,0);
   assert.equal(await mantle().count(),0);
  }
 }
 await set(37);await page.evaluate(()=>{const s=q.c.getState();s.combat.enemyState.hp=1;q.c._state=s;q.show();});
 const guard=await hit('I run.');assert.equal(guard.loss,0);assert.ok(guard.pulses);await measure();
 const finalHit=await hit(both);assert.equal(finalHit.status,'이중 인장 해제 · 격파 완료');assert.ok(finalHit.killed&&finalHit.release===2);assert.equal(await mantle().count(),0);
 page=touch;await page.bringToFront();await page.setViewportSize({width:390,height:690});await set(32);await measure();
 await page.setViewportSize({width:1280,height:720});await measure();
 assert.equal((await hit('I am running.')).release,1);
 await touch.close();page=desktop;await page.bringToFront();await page.setViewportSize({width:1280,height:720});
 // The real playAttack entry reads prefers-reduced-motion before calling begin.
 await page.emulateMedia({reducedMotion:'reduce'});
 assert.ok(await page.evaluate(()=>matchMedia('(prefers-reduced-motion: reduce)').matches));
 for(const [n,sentence] of [[32,'I have seen you.'],[37,both]]){
  await set(n);await measure();
  const normal=await hit('I run.',{full:true});
  assert.equal(normal.pulses,false);await measure();
  const opened=await hit(sentence,{full:true});
  assert.ok(opened.loss>0&&!opened.killed);assert.equal(opened.release,0);
  assert.equal(await mantle().count(),0);
 }
 await page.emulateMedia({reducedMotion:'no-preference'});
 await set(42);await capture('42');
 assert.equal(await mantle().count(),0);
 const heal=await hit('I run.');
 assert.ok(heal.heal>0&&heal.end.includes('grimoire_open'));
 const closed=await hit('I think that you run.',{full:true});
 assert.ok(closed.suppressed&&closed.end.includes('grimoire_closed')&&closed.after.includes('grimoire_open'));
 await page.evaluate(()=>{q.f.checked(q.c,{type:'PREPARE'});q.show();});
 assert.deepEqual(await page.evaluate(()=>q.art()),['grimoire_open']);
 await set(42,'lethal');
 const killed=await hit('lethal');assert.ok(killed.killed&&!killed.end&&!killed.at.length);
 await set(32);await page.evaluate(()=>{const s=q.c.getState();s.combat.enemyState.hp=1;q.c._state=s;q.show();});
 const dragon=await hit('I am running.');assert.equal(dragon.killed,true);
 assert.equal(dragon.status,'검댕 비늘 해제 · 격파 완료');assert.deepEqual(dragon.at,[]);
 await set(47);await capture('47');
 const p='Seeing you, I smile.',c='I would help you if I had time.';
 const first=await hit(p);assert.ok(!first.at.includes('thread_participle')&&first.at.includes('thread_conditional'));
 const block=await hit('I smile.');assert.ok(block.eye===1&&block.loss===0);assert.match(block.label,/예견/);
 const last=await hit(c);assert.deepEqual(last.at,['foresight_eye']);
 await set(47);
 assert.deepEqual((await hit(c)).at.sort(),['foresight_eye','thread_participle']);
 assert.deepEqual((await hit(p)).at,['foresight_eye']);
 await set(47,'lethal');
 assert.match((await hit(p)).status,/가정법 실/);
 const threads=await hit(c);assert.equal(threads.killed,true);assert.deepEqual(threads.at,[]);
 assert.equal(threads.status,'가정법 실 해제 · 격파 완료');
 await set(48);
 const layer=await hit('witness');assert.equal(layer.at.filter(x=>x==='surface_plate').length,1);
 assert.ok(layer.heal>0);
 const zero=await hit('witness');assert.equal(zero.at.length,0);
 assert.equal(zero.status,'방어막 해제');
 const surface=await hit('power');assert.ok(surface.killed);assert.equal(surface.status,'격파 완료');
 await set(49);
 const unlock=await hit('witness');assert.match(unlock.status,/다음 턴에 룬 봉인/);
 const deep=await hit('power');assert.equal(deep.killed,true);
 assert.equal(deep.status,'격파 완료');assert.deepEqual(deep.at,[]);
 await set(7);const skip=await hit('I give you a book.',{skip:true});assert.equal(skip.play,'FAST_FORWARDED');assert.deepEqual(skip.after,[]);
 await page.route('**/boss/objects/tide_veil.png',r=>r.abort());
 await set(7);await page.waitForFunction(()=>document.querySelector('[data-boss-asset="tide_veil"]')?.style.visibility==='hidden');
 assert.match(await page.locator('.boss-status-compact').innerText(),/75%/);
 assert.ok((await hit('I give you a book.')).loss>0);
 // A missing full sprite must not leave an unmasked pattern in the sky.
 await set(32);await measure();
 const missing=await page.locator('.monster-image[src$="32_idle.png"]').evaluate(i=>i.src);
 await page.route(missing,route=>route.abort());
 await page.reload();await page.locator('#start-run').waitFor();
 await page.evaluate(mountCombatQA);
 await page.evaluate(()=>{
  const s=q.c.getState();s.progress={stageId:'stage.07',roundIndex:4,battleNumber:32,contentBoundary:null};
  s.combat=null;q.c._beginBattle(s);q.c._state=s;q.show();
 });
 await page.locator('.monster-fallback').waitFor({state:'visible',timeout:8000});
 assert.equal(await page.locator('.boss-mantle svg:visible').count(),0);
 assert.match(await page.locator('.boss-status-compact').innerText(),/75%/);
 assert.deepEqual(errors,[]);
 console.log('PASS',rows.length,'controller submissions');
}finally{
 await fs.writeFile(out+'/results.json',JSON.stringify({rows,errors},null,2));
 await browser.close();
}
