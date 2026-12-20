/** Assigned combat fixtures, actual controller input. Not a campaign or device test. */
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {chromium} from '@playwright/test';
import {mountCombatQA} from './helpers/combat-ui-browser.js';

const base=process.env.SB_BASE_URL??'http://127.0.0.1:5173/';
const out=process.env.SB_SEALS_OUT??'.local-validation/v021/seals';
await fs.mkdir(out,{recursive:true});
const browser=await chromium.launch();
try{
 const page=await browser.newPage({viewport:{width:1280,height:720},hasTouch:true});
 page.setDefaultTimeout(6000);
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
 await page.goto(base);
 await page.locator('#start-run').waitFor();
 await page.evaluate(mountCombatQA);
 await page.evaluate(async()=>{
  const {renderCombat}=await import('/src/ui/combat.js');
  const {RunController}=await import('/src/game/runController.js');
  const {assignedFinale,checked,enterFinale,placeTaskWitness,finish,placeExistingText,FINALE_POWER_SENTENCE}=await import('/tests/helpers/finale-state.js');
  const {c:setup}=assignedFinale({version:'0.12.1',seed:'finale.linked'});
  enterFinale(setup);
  for(let i=0;i<2;i++){placeTaskWitness(setup);finish(setup,checked(setup,{type:'SUBMIT'}).resolution);}
  if(setup.getState().status==='BATTLE'){placeExistingText(setup,FINALE_POWER_SENTENCE);finish(setup,checked(setup,{type:'SUBMIT'}).resolution);}
  checked(setup,{type:'NEXT_BATTLE'});
  q.render=(restore=false)=>{
   if(restore)q.view?.cleanup();
   q.view=renderCombat(q.root,q.c.getState(),{previous:restore?null:q.view,openOverlay:()=>{},selected:q.selected,
    command:cmd=>{
     q.last=q.c.dispatch(cmd);
     if(q.last.ok)q.render();
     return q.last;
    }});
  };
  q.set=(battle,runes)=>{
   q.reset();
   q.selected=new Set();
   const linked=battle===49&&runes==null;
   if(linked)q.c=new RunController({initialState:setup.getState(),profile:setup.getProfile()});
   const s=q.c.getState();
   const [stageId,roundIndex]={22:['stage.05',4],27:['stage.06',4],49:['stage.final',1]}[battle];
   s.progress={stageId,roundIndex,battleNumber:battle,contentBoundary:null};
   if(battle===49&&!linked){
    const ids=['rune.sv','rune.svo','rune.openingHand'];
    s.runes.orderedInstanceIds=ids;
    s.runes.instances=Object.fromEntries(ids.map(id=>[id,{instanceId:id,runeId:id,level:1}]));
    s.finale.runeContributions=Object.fromEntries(ids.slice(0,runes).map((id,i)=>[id,10-i]));
   }
   if(!linked)q.c._beginBattle(s);
   const c=s.combat,m=c.enemyState.bossMechanic;
   if(battle===27){
    const cores=c.temporaryCardIds.filter(id=>c.temporaryCardMeta[id].crystalBearing);
    const all=[...c.handIds,...c.drawIds].filter(id=>!cores.includes(id));
    c.handIds=[...cores,all[0]]; c.drawIds=all.slice(1);
    s.cardInstances[all[0]].cardDefId='card.as'; // identical permanent face
   }else{
    const sealed=m.sealedWordIds??[m.sealedCardId];
    const free=c.handIds.filter(id=>!sealed.includes(id));
    q.locked=sealed[0];q.free=free[0];
    for(const id of [q.locked,q.free])Object.assign(s.cardInstances[id],{cardDefId:'card.help',polishLevel:3});
    if(sealed[1])s.cardInstances[sealed[1]].cardDefId='card.information';
    c.handIds=[...sealed,...free];
   }
   q.c._state=s;
   q.render(true);
  };
 });
 const ready=()=>page.evaluate(async()=>{
  await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
  await Promise.all([...document.querySelectorAll('.word-seal,.frost-core-marker,.rune-shackle')].map(img=>img.decode()));
 });
 const hand=page.locator('.hand-cards'),sealed=hand.locator('.turn-sealed').first(),body=sealed.locator('.card-body');
 // ARIA marks placement disabled. Exercise actual hit testing and device events.
 const center=async loc=>{const r=await loc.boundingBox();return [r.x+r.width/2,r.y+r.height/2];};
 const tapBody=async()=>page.touchscreen.tap(...await center(body));
 const dragBody=async target=>{
  await page.mouse.move(...await center(body));await page.mouse.down();
  await page.mouse.move(...await center(page.locator(target)),{steps:8});await page.mouse.up();
 };
 const count=async(css,n)=>assert.equal(await page.locator(css).count(),n,css);
 for(const n of [0,1,2]){
  await page.evaluate(n=>q.set(49,n),n);
  await count('.rune-shackle',Math.min(n,1));await count('.word-seal',2);
 }
 for(const [width,height] of [[1280,720],[1024,768],[844,390],[844,310],[320,480],[390,690]]){
  await page.setViewportSize({width,height});await ready();
  const checks=await page.evaluate(()=>{
   const locked=document.querySelector('.rune-sealed'),art=locked.querySelector('.rune-art'),chain=locked.querySelector('.rune-shackle');
   const same=(a,b)=>['x','y','width','height'].every(k=>Math.abs(a.getBoundingClientRect()[k]-b.getBoundingClientRect()[k])<.1);
   const cards=[...document.querySelectorAll('.turn-sealed')];
   return {same:same(art,chain),filtered:getComputedStyle(chain).filter,targets:cards.map(card=>{
    const box=s=>card.querySelector(s).getBoundingClientRect();
    const slash=getComputedStyle(card.querySelector('.seal-slash'),'::before');
    return box('.word-seal').width>0&&box('.seal-badge').bottom<=box('.card-footline').top+.1&&
     slash.clipPath!=='none'&&getComputedStyle(card.querySelector('.word-seal')).pointerEvents==='none';
   })};
  });
  assert.deepEqual(checks,{same:true,filtered:'none',targets:[true,true]},width+'×'+height+' '+JSON.stringify(checks));
  await page.screenshot({path:out+'/deep-'+width+'-'+height+'.png'});
 }
 await page.getByLabel('다음 손패 페이지').click();await page.getByLabel('이전 손패 페이지').click();await ready();
 assert.equal(await body.evaluate(n=>n.getAnimations({subtree:true}).length),0);
 await page.locator('#discard-selected').tap();await tapBody();
 assert.equal(await sealed.locator('.card-select').getAttribute('aria-pressed'),'true');
 await count('.turn-sealed.selected .word-seal',1);
 await tapBody();await page.keyboard.press('Escape');
 await page.setViewportSize({width:1280,height:720});
 for(const battle of [22,49]){
  await page.evaluate(n=>q.set(n),battle);await ready();
  const original=await page.evaluate(()=>q.c.getState());
  const amount=battle===22?1:2;
  const status=page.locator('.boss-status-compact');
  assert.ok((await status.innerText()).includes(battle===22?'봉인된 카드 '+amount+'장':'카드 '+amount+'장 봉인'));
  await count('.word-seal',amount);await count('.turn-sealed .seal-badge',amount);
  assert.match(await body.getAttribute('aria-label'),/이번 턴 배치 불가 · 버리기 가능/);
  await tapBody();await body.press('Enter');await dragBody('.combat-sentence');
  assert.deepEqual(await page.evaluate(()=>q.c.getState()),original);
  await sealed.locator('.card-info').click();
  assert.match(await page.locator('dialog[open]').innerText(),/밀랍 표시가 있는 카드는 이번 턴에 쓸 수 없습니다. 버릴 수 있지만 같은 턴에 다시 뽑아도 봉인은 유지됩니다./);
  await page.keyboard.press('Escape');
  const freeId=await page.evaluate(()=>q.free);
  await hand.locator('[data-card-id="'+freeId+'"] .card-body').click();
  await count('.combat-sentence .word-card',1);
  await page.locator('.combat-sentence .form-button').click();
  await page.getByRole('button',{name:'손패와 맞교환'}).click();
  assert.equal(await page.getByRole('button',{name:'help · 봉인',exact:true}).isDisabled(),true);
  await page.keyboard.press('Escape');
  await dragBody('.combat-sentence .word-card');
  assert.equal(await page.evaluate(()=>q.c.getState().combat.sentenceSlots[0].cardInstanceId),freeId);
  await sealed.locator('.card-select').click();await count('.turn-sealed.selected .word-seal',1);
  await page.screenshot({path:out+'/exchange-'+battle+'.png'});
  await page.locator('#discard-selected').click();await count('.word-seal',amount-1);
  assert.ok(await page.evaluate(()=>q.c.getState().combat.discardIds.includes(q.locked)));
  assert.ok((await status.innerText()).includes(battle===22?'봉인된 카드 0장':'카드 1장 봉인'));
  // Exchange another physical copy into a designated re-draw of the same sealed ID.
  await page.evaluate(()=>{
   const s=q.c.getState(),c=s.combat;
   c.discardIds.splice(c.discardIds.indexOf(q.locked),1);c.drawIds.unshift(q.locked);
   q.c._state=s;
   q.f.checked(q.c,{type:'EXCHANGE',cardIds:[c.handIds.at(-1)]});
   q.render();
  });
  await count('.word-seal',amount);
  assert.ok((await status.innerText()).includes(battle===22?'봉인된 카드 '+amount+'장':'카드 '+amount+'장 봉인'));
  await page.evaluate(()=>q.render(true));await ready();
  assert.equal(await body.evaluate(n=>n.getAnimations({subtree:true}).length),0);
  const stamps=await page.evaluate(()=>{
   const before=q.c.getState().combat.turnIndex;
   q.f.checked(q.c,{type:'PREPARE'});q.render();
   const fresh=[...document.querySelectorAll('.word-seal')].filter(n=>n.getAnimations().length).length;
   q.render();
   return [q.c.getState().combat.turnIndex-before,fresh,[...document.querySelectorAll('.word-seal')].some(n=>n.getAnimations().length)];
  });
  assert.deepEqual(stamps,[1,amount,false]);
 }
 await page.evaluate(()=>{const ids=q.c.getState().combat.enemyState.bossMechanic.sealedWordIds;
  for(const id of ids)q.f.checked(q.c,{type:'EXCHANGE',cardIds:[id]});q.render();});
 assert.match(await page.locator('.boss-status-compact').innerText(),/카드 0장 봉인/);
 const rune=page.locator('.rune-sealed'),index=Number(await rune.getAttribute('data-rune-index')),held=await rune.getAttribute('data-rune-instance-id');
 await rune.locator('.rune-info').tap();
 assert.match(await page.locator('.rune-reader .reader-sealed').innerText(),/봉인 중 · 주절/);
 await page.locator(index?'.rune-forward':'.rune-backward').tap();
 await page.locator('.rune-reader footer .quiet').tap();
 assert.equal(Number(await rune.getAttribute('data-rune-index')),index?index-1:1);
 assert.equal(await page.locator('.rune-shackle').evaluate(n=>n.closest('.rune-slot').dataset.runeInstanceId),held);
 await page.evaluate(()=>q.set(27));await ready();
 await count('.frost-core-marker',8);
 assert.deepEqual(await page.evaluate(()=>{
  const s=q.c.getState(),ids=s.combat.handIds.filter(id=>s.cardInstances[id].cardDefId==='card.as');
  return ids.map(id=>[...document.querySelectorAll('.frost-core-marker')].some(n=>n.closest('.word-card').dataset.cardId===id));
 }),[true,true,false]);
 await page.evaluate(()=>{
  const s=q.c.getState();
  for(const id of s.combat.handIds.filter(id=>s.combat.temporaryCardMeta[id]?.crystalBearing&&s.cardInstances[id].cardDefId==='card.as'))q.f.checked(q.c,{type:'ADD_CARD',cardId:id});
  q.render();
 });
 await count('.combat-sentence .frost-core-marker',2);await count('.hand-cards .frost-core-marker',6);
 for(const [width,height] of [[1280,720],[1024,768],[390,690],[320,480],[844,310]]){
  await page.setViewportSize({width,height});await ready();
  const overlaps=await page.evaluate(()=>[...document.querySelectorAll('.frost-core-marker')].flatMap(marker=>{
   const a=marker.getBoundingClientRect();
   const hits=[...marker.closest('.word-card').querySelectorAll('.pos-label,.card-value,.card-info,.card-select,.form-button,.polish-badge,.card-type-badge')].filter(node=>{
    const b=node.getBoundingClientRect();
    return a.width>0&&b.width>0&&a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top;
   });
   if(!marker.closest('.word-card').hidden&&a.width<7)return [[marker.closest('.word-card').dataset.lexemeId,'marker too narrow',a.width]];
   return hits.map(n=>[marker.closest('.word-card').dataset.lexemeId,n.className]);
  }));
  assert.deepEqual(overlaps,[],width+'×'+height+' '+JSON.stringify(overlaps));
  await page.screenshot({path:out+'/frost-'+width+'-'+height+'.png'});
 }
 assert.deepEqual(errors,[]);
 console.log('PASS: assigned 22/27/49 per-copy seals, touch/drag/keyboard, exchange/re-draw, restore, reorder, frost and six viewports.');
}finally{await browser.close();}
