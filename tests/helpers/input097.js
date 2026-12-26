import assert from 'node:assert/strict';
import {settle} from './battle024.js';

export async function mountInputScene(){
 const {harbor}=await import('/tests/helpers/harbor095.js');
 const {RunController}=await import('/src/game/runController.js');
 const {newProfile}=await import('/src/services/localStore.js');
 q.setup=(scene='normal')=>{
  q.c=harbor({...q.f,RunController,newProfile,current:true,stage:scene==='save'?1:2});
  if(scene==='special'){
   const s=q.c.getState();
   s.progress={stageId:'stage.07',roundIndex:0,battleNumber:28,contentBoundary:null};
   s.combat=null;q.c._beginBattle(s);q.c._state=s;
   const op=q.f.grantOperation(q.c,'nounSearch');
   q.f.assignPiles(q.c,{hand:[op,s.combat.temporaryCardIds[0],s.activeCardIds[0]]});
  }else if(!['attack','save'].includes(scene)){
   if(scene==='rows')q.f.assignSentence(q.c,'I give you a book and you give me a book and I like you.');
   const s=q.c.getState();
   const words=s.combat.drawIds.filter(id=>!s.cardInstances[id].cardDefId.startsWith('card.operation.'));
   q.f.assignPiles(q.c,{hand:words.slice(0,6),sentence:s.combat.sentenceSlots.slice(0,scene==='rows'?14:2)});
  }
  q.commands=[];q.show();
  const dispatch=q.c.dispatch.bind(q.c);
  q.c.dispatch=c=>{q.commands.push(c);return dispatch(c);};
 };
 q.read=()=>{
  const s=q.c.getState(),c=s.combat;
  return {board:c.sentenceSlots.map(t=>t.cardInstanceId),hand:c.handIds,discard:c.discardIds,
   left:c.exchangesRemaining,turns:c.turnsRemaining,order:s.runes.orderedInstanceIds,
   selected:[...document.querySelectorAll('.hand-cards .selected')].map(n=>n.dataset.cardId),
   commands:q.commands.map(c=>c.type),dialogs:document.querySelectorAll('dialog[open]').length};
 };
 window.addEventListener('pointerup',()=>{
  const preview=document.querySelector('.drop-before,.drop-after');
  q.preview=preview&&[preview.dataset.cardId,preview.classList.contains('drop-after')];
 },true);
}

const hand='.hand-cards>.word-card:not([hidden])';
const residue='.drag-ghost,.drag-source,.drop-before,.drop-after,.drop-replace,.rune-drag-source,.rune-drop-before,.rune-drop-after';

export async function checkInput(p,touch,width){
 const read=()=>p.evaluate(()=>q.read());
 const one=selector=>p.locator(selector).first();
 const press=selector=>touch?one(selector).tap():one(selector).click();
 const escape=async()=>{await p.keyboard.press('Escape');await p.locator('dialog[open]').waitFor({state:'detached'});};
 const setup=async name=>{await p.evaluate(name=>q.setup(name),name);await settle(p);return read();};
 const report={width,press:touch?'touch':'mouse'};
 const start=await setup('normal');
 const card=hand+' .card-select';
 await press(card);
 assert.deepEqual(await read(),{...start,selected:[start.hand[0]]});
 await press(card);
 assert.deepEqual(await read(),start);
 await press(hand+' .card-info');
 assert.equal((await read()).dialogs,1);
 await escape();
 await press('.combat-sentence .form-button');
 assert.equal(await p.locator('.form-dialog[open]').count(),1);
 await escape();
 await press(hand+' .card-body');
 let state=await read();
 assert.deepEqual(state.board,[...start.board,start.hand[0]]);
 await press('.combat-sentence .word-card:last-of-type .card-body');
 state=await read();
 assert.deepEqual(state.board,start.board);
 assert.deepEqual(state.hand.slice().sort(),start.hand.slice().sort());
 assert.deepEqual(state.commands,['ADD_CARD','RETURN_CARD']);
 report.card=true;

 const rune=await setup('attack');
 if(await one('.rune-title-action').isVisible()){
  await press('.rune-title-action');
  await press('.equipped-row');
  assert.equal(await p.locator('.equipped-detail').count(),1);
  await press('.rune-back');
  await escape();
  assert.deepEqual(await read(),rune);
  report.list=true;
 }
 await press('.rune-info');
 assert.deepEqual(await read(),{...rune,dialogs:1});
 await press('.rune-backward');
 const reverse=rune.order.slice().reverse();
 assert.deepEqual((await read()).order,reverse);
 await press('.rune-forward');
 assert.deepEqual((await read()).order,rune.order);
 await press('.rune-backward');
 await escape();
 assert.deepEqual(await read(),{...rune,order:reverse,commands:Array(3).fill('REORDER_RUNES')});
 assert.deepEqual(await p.locator('.rune-panel [data-rune-instance-id]').evaluateAll(nodes=>nodes.map(n=>n.dataset.runeInstanceId)),reverse);
 report.order=true;

 if(width===320||width===1366){
  await press('#attack-submit');
  await p.waitForFunction(()=>q.resolution&&!q.presenting);
  assert.deepEqual(await p.evaluate(()=>q.resolution.scoreTimeline.filter(e=>e.runeInstanceId).map(e=>e.runeInstanceId)),reverse);
  assert.deepEqual((await read()).commands,[...Array(3).fill('REORDER_RUNES'),'SUBMIT','FINISH_PRESENTATION']);
  report.actualAttack=reverse;
  const special=await setup('special');
  const op='.operation-card',dust='.obstacle-card';
  await press(op+' .card-body');await escape();
  await press(dust+' .card-body');await escape();
  assert.deepEqual(await read(),special);
  await press(op+' .card-select');
  await press(dust+' .card-select');
  assert.deepEqual(await read(),{...special,selected:special.hand.slice(0,2)});
  await press('#discard-selected');
  const exchanged=await read();
  assert.deepEqual(exchanged.commands,['EXCHANGE']);
  assert.equal(exchanged.left,special.left-1);
  assert.equal(exchanged.turns,special.turns);
  assert(special.hand.slice(0,2).every(id=>exchanged.discard.includes(id)));
  await press('#discard-selected');
  await press(hand+' .card-body');
  assert.equal((await read()).selected.length,1);
  await p.keyboard.press('Escape');
  assert.deepEqual(await read(),exchanged);
  report.exchange=true;
 }
 if(width===320||width===1366){
  const initial=await setup('normal');
  for(const key of ['Enter','Space']){
   await one('.rune-info').focus();await p.keyboard.press(key);
   assert.equal((await read()).dialogs,1,key+' opens the reader');
   await escape();
   await one(card).focus();await p.keyboard.press(key);
   assert.deepEqual((await read()).selected,key==='Enter'?[initial.hand[0]]:[],key+' toggles once');
  }
  assert.deepEqual(await read(),initial);
  report.keyboard=true;
 }
 if(width===1366){
  const before=await read();
  await press('button.rune-toggle-number');
  assert.deepEqual(await read(),before);
  const source=await one('.rune-drag-handle').boundingBox();
  const target=await one('[data-rune-index="1"]').boundingBox();
  await p.mouse.move(source.x+source.width/2,source.y+source.height/2);
  await p.mouse.down();
  await p.mouse.move(target.x+12,target.y+target.height*.8,{steps:6});
  await p.mouse.up();
  assert.deepEqual(await read(),{...before,commands:['REORDER_RUNES'],order:before.order.slice().reverse()});
  report.directDrag=true;
 }
 assert.equal(await p.locator(residue).count(),0);
 return report;
}
