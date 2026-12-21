/** Assigned legal piles; native touch input, no DOM click or forced hit. */
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {boot,settle} from './helpers/battle024.js';

const b=await chromium.launch();
const p=await b.newPage({viewport:{width:320,height:568},hasTouch:true,isMobile:true});
const errors=[];p.on('pageerror',e=>errors.push(e.message));
const state=()=>p.evaluate(()=>q.c.getState().combat);
const card=(id,zone='hand-cards')=>p.locator('.'+zone+' .word-card[data-card-id="'+id+'"]');
const tap=async(target,edge=0)=>{
 const rect=await target.boundingBox();
 assert.ok(rect&&rect.width>=24&&rect.height>=24,JSON.stringify(rect));
 const x=rect.x+(edge<0?1.5:edge?rect.width-1.5:rect.width/2),y=rect.y+rect.height/2;
 assert.ok(await target.evaluate((el,{x,y})=>el.contains(document.elementFromPoint(x,y)),{x,y}));
 await p.touchscreen.tap(x,y);
};
async function snow(){
 return p.evaluate(async()=>{
  q.reset();
  const s=q.c.getState();
  s.progress={stageId:'stage.06',roundIndex:4,battleNumber:27,contentBoundary:null};
  s.combat=null;q.c._beginBattle(s);
  const [regular,polished]=s.activeCardIds;
  s.cardInstances[polished].polishLevel=2;
  const temps=s.combat.temporaryCardIds;
  const op=temps.find(id=>s.cardInstances[id].cardDefId.includes('operation'));
  const ice=temps.find(id=>id!==op);
  const hand=[regular,ice,polished,op];
  q.c._state=s;q.f.assignPiles(q.c,{hand});q.show();
  return hand;
 });
}
try{
 await boot(p);
 for(const [width,height] of [[320,568],[360,800],[390,844],[430,932],[568,320],[667,375],[820,1180]]){
  await p.setViewportSize({width,height});
  const ids=await snow();await settle(p);
  const before=await state();
  assert.deepEqual(await p.locator('.hand-cards .frost-card').evaluateAll(nodes=>nodes.map(n=>n.dataset.cardId)),[ids[1],ids[3]]);
  assert.equal(await p.locator('.hand-cards .operation-use').count(),1);
  for(const [i,id] of ids.entries()){
   const root=card(id),check=root.locator('.card-select');
   await tap(check);assert.equal(await check.getAttribute('aria-pressed'),'true');
   await tap(check,-1);assert.equal(await check.getAttribute('aria-pressed'),'false');
   if(i===3)continue;
   for(const edge of [0,1]){
    await tap(root.locator('.card-footer-detail'),edge);
    const dialog=p.locator('dialog[open]');
    await dialog.waitFor({timeout:2000});
    assert.match(await dialog.innerText(),/카드 상세/);
    await dialog.locator('.dialog-header button').tap();
   }
  }
  assert.deepEqual(await state(),before);
  for(const id of ids.slice(0,3)){
   await card(id).locator('.card-body').tap();
   assert.equal((await state()).sentenceSlots.at(-1).cardInstanceId,id);
  }
  const edited=await state();
  assert.deepEqual(edited.handIds,[ids[3]]);
  for(const edge of [0,1]){
   const op=edge?(await snow())[3]:ids[3];
   await settle(p);
   const c=await state();
   const use=card(op).locator('.operation-use');
   assert.ok(await use.isEnabled(),await use.getAttribute('title'));
   await tap(use,edge);
   await settle(p);
   if(await p.locator('dialog[open].operation-picker').count()){
    const target=p.locator('.beta-target[data-target-id]').first(),id=await target.getAttribute('data-target-id');
    await target.tap();await p.locator('.beta-confirm').tap();
    assert.deepEqual((await state()).operationHistory[0].targetCardIds,[id]);
   }else if(await p.locator('dialog[open] .operation-target').count()){
    const id=(await p.locator('.operation-target').evaluateAll(a=>a.map(n=>n.dataset.targetId)))[0];
    await p.locator('.operation-target[data-target-id="'+id+'"]').tap();
   }
   const used=await state();
   if(!used.operationHistory.length)console.log({width,edge,errors,phase:used.phase,modal:await p.locator('dialog[open]').allTextContents()});
   assert.equal(used.operationHistory.length,1);
   assert.equal(used.operationHistory[0].sourceCardId,op);
   assert.equal(used.turnsRemaining,c.turnsRemaining);
   assert.deepEqual(used.sentenceSlots,c.sentenceSlots);
   assert.equal(used.exchangesRemaining,c.exchangesRemaining);
  }
  console.log('PASS snow',width,height);
 }
 await p.setViewportSize({width:568,height:320});
 await p.evaluate(()=>{
  q.reset();const s=q.c.getState();
  s.progress={stageId:'stage.04',roundIndex:4,battleNumber:17,contentBoundary:null};
  s.combat=null;q.c._beginBattle(s);q.c._state=s;
  q.f.assignSentence(q.c,'I am going');
  const sentence=q.c.getState().combat.sentenceSlots;
  q.f.assignPiles(q.c,{hand:s.activeCardIds.filter(id=>!sentence.some(t=>t.cardInstanceId===id)).slice(0,6),sentence});
  q.show();
 });
 await settle(p);
 const first=(await state()).sentenceSlots[0].cardInstanceId;
 await card(first,'combat-sentence').locator('.card-body').tap();
 assert.equal((await state()).sentenceSlots.length,2);
 const next=p.getByRole('button',{name:'다음 손패 페이지'});
 if(!await card(first).isVisible())await next.tap();
 await card(first).locator('.card-body').tap();
 assert.equal((await state()).sentenceSlots[2].cardInstanceId,first);
 const cdp=await p.context().newCDPSession(p);
 const send=(type,point)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:point?[point]:[]});
 const halfway=async()=>{
  const r=await card(first,'combat-sentence').locator('.card-body').boundingBox();
  const pt={x:r.x+r.width/2,y:r.y+r.height/2};
  await send('touchStart',pt);await send('touchMove',{...pt,x:pt.x-20});
  await send('touchMove',{x:70,y:156});await p.locator('.drag-ghost').waitFor();
 };
 const saved=await state();
 await halfway();await send('touchCancel');await settle(p);
 assert.deepEqual(await state(),saved);
 await halfway();await p.setViewportSize({width:390,height:844});await settle(p);
 await send('touchEnd');await settle(p);
 assert.deepEqual(await state(),saved);
 assert.equal(await p.locator('.drag-ghost').count(),0);
 await p.setViewportSize({width:568,height:320});await settle(p);
 const rect=await p.locator('.target-grammar').boundingBox();
 for(let i=0;i<2;i++)await p.touchscreen.tap(rect.x+rect.width/2,rect.y+rect.height-2);
 assert.equal(await p.locator('dialog[open]').count(),1);
 await p.locator('dialog[open] .dialog-header button').tap();
 assert.deepEqual(await state(),saved);
 await p.evaluate(()=>{q.reset();q.f.assignSentence(q.c,'I like books');q.resolution=null;q.show();});
 const battle=await state();
 await p.locator('#attack-submit').tap();
 await p.waitForFunction(()=>q.resolution&&!q.presenting);
 const attack=await p.evaluate(()=>q.c.getState().stats.history);
 assert.equal(attack.length,1);assert.equal(attack[0].status,'VALID');
 assert.ok(attack[0].actualHpLoss>0);
 assert.equal((await state()).turnsRemaining,battle.turnsRemaining-1);
 assert.deepEqual(errors,[]);
 console.log('PASS adjacent row, rotation, cancellation, double tap, single attack');
}finally{await b.close();}
