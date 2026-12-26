// Actual CDP touch drag + Playwright tap. No wait, animation frame or locator
// actionability check between release and the next contact in the primary run.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {writeFile,mkdir} from 'node:fs/promises';
import {boot,settle,base} from './helpers/battle024.js';

const out=process.env.BETA097_INPUT_DIR??'.local-validation/tap097';
await mkdir(out,{recursive:true});
const hand='.hand-cards>.word-card:not([hidden])';
const targets={rune:'.rune-info',title:'.rune-title-action',check:hand+' .card-select',
 card:hand+' .card-body',form:'.combat-sentence .form-button'};
const extra={detail:hand+' .card-info',edit:'.combat-sentence .card-edit-button',discard:'#discard-selected'};
const rows=[],errors=[];
assert(['localhost','127.0.0.1','[::1]'].includes(new URL(base).hostname));
const browser=await chromium.launch();
try{
 const p=await browser.newPage({hasTouch:true,isMobile:true,viewport:{width:320,height:568},serviceWorkers:'block'});
 p.setDefaultNavigationTimeout(180000);
 await p.route('**/*',r=>new URL(r.request().url()).origin===new URL(base).origin?r.continue():r.abort());
 await p.routeWebSocket('**/*',()=>{});
 p.on('pageerror',e=>errors.push(e.message));
 const cdp=await p.context().newCDPSession(p);
 const send=(type,x,y)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x,y}]});
 await boot(p);
 await p.evaluate(async hand=>{
  const {harbor}=await import('/tests/helpers/harbor095.js');
  const {RunController}=await import('/src/game/runController.js');
  const {newProfile}=await import('/src/services/localStore.js');
  q.trace=[];
  for(const type of ['pointerdown','pointerup','pointercancel','click']){
   window.addEventListener(type,e=>{
    const anchor=document.querySelector('.combat-sentence .drop-before');
    q.trace.push({type,id:e.pointerId,ms:Math.round(performance.now()),preview:anchor?.dataset.cardId});
   },true);
  }
  q.point=selector=>{
   const node=document.querySelector(selector),r=node.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2;
   if(!(r.width&&r.height&&node.contains(document.elementFromPoint(x,y))))throw Error('Cannot tap '+selector);
   return [x,y];
  };
  q.assignHarbor=()=>{
   q.c=harbor({...q.f,RunController,newProfile,current:true});
   const s=q.c.getState(),cards=s.combat.drawIds.filter(id=>!s.cardInstances[id].cardDefId.startsWith('card.operation.')).slice(0,6);
   q.f.assignPiles(q.c,{hand:cards,sentence:s.combat.sentenceSlots.slice(0,2)});
   q.show();
   const dispatch=q.c.dispatch.bind(q.c);
   q.commands=[];q.trace=[];
   q.c.dispatch=c=>{q.commands.push(c);return dispatch(c);};
  };
  q.before=()=>{
   const s=q.c.getState(),r=document.querySelector('.combat-sentence .word-card').getBoundingClientRect();
   return {from:q.point(hand+' .card-body'),to:[r.x+2,r.y+.35*r.height],
    cards:s.combat.handIds,ids:s.combat.sentenceSlots.map(t=>t.cardInstanceId),order:s.runes.orderedInstanceIds};
  };
 },hand);

 async function check(test,selector,gap=0,hold=0){
  await p.evaluate(()=>q.assignHarbor());
  await settle(p);
  const {from,to,cards,ids,order}=await p.evaluate(()=>q.before());
  await send('touchStart',...from);
  for(let k=1;k<=3;k++)await send('touchMove',...from.map((v,j)=>v+(to[j]-v)*k/3));
  if(hold)await p.waitForTimeout(hold);
  await send('touchEnd');
  if(gap)await p.waitForTimeout(gap);
  const target=await p.evaluate(s=>q.point(s),selector);
  await p.touchscreen.tap(...target);
  await settle(p);
  const r=await p.evaluate(()=>{
   const s=q.c.getState();
   const dialog=document.querySelector('dialog[open]');
   return {trace:q.trace,commands:q.commands,ids:s.combat.sentenceSlots.map(t=>t.cardInstanceId),cards:s.combat.handIds,
    selected:[...document.querySelectorAll('.hand-cards .selected')].map(n=>n.dataset.cardId),
    order:s.runes.orderedInstanceIds,dialogs:document.querySelectorAll('dialog[open]').length,
    list:!!dialog?.querySelector('.equipped-row'),info:!!dialog?.querySelector('.equipped-detail'),
    form:dialog?.classList.contains('form-dialog'),edit:dialog?.classList.contains('card-editor-dialog'),
    detail:dialog?.querySelector('h2').textContent.includes('카드 상세'),discard:q.view.discardMode,
    residue:document.querySelectorAll('.drag-ghost,.drag-source,.drop-before,.drop-after,.drop-replace,.swap-progress,.rune-drag-source').length};
  });
  const [drop,tap]=r.trace.filter(e=>e.type==='pointerup'),next=r.trace.filter(e=>e.type==='pointerdown')[1];
  const actions=test==='card'?2:1;
  const ok={rune:r.info,title:r.list,form:r.form&&!r.edit,edit:r.edit,detail:r.detail,check:r.discard,discard:r.discard,card:true}[test];
  rows.push({test,hold,gap,release:drop.ms,down:next.ms,elapsed:next.ms-drop.ms,
   click:r.trace.some(e=>e.type==='click'&&e.id===tap.id),ok});
  assert.equal(tap.id,next.id);
  assert.equal(drop.preview,ids[0]);
  assert.deepEqual(r.ids,[cards[0],...ids,...(test==='card'?[cards[1]]:[])]);
  assert.deepEqual(r.cards,cards.slice(actions));
  assert.deepEqual(r.selected,test==='check'?[cards[1]]:[]);
  assert.deepEqual(r.commands.map(c=>[c.type,c.cardId]),cards.slice(0,actions).map(id=>['ADD_CARD',id]));
  assert.deepEqual(r.order,order);
  assert.equal(r.residue,0);
  assert.equal(r.dialogs,['rune','title','form','edit','detail'].includes(test)?1:0,test);
  assert.equal(ok,true,JSON.stringify({test,gap,r}));
  if(r.dialogs)await p.keyboard.press('Escape');
 }
 if(!process.argv.includes('--gaps')){
  for(const [test,selector] of Object.entries(targets))for(let i=0;i<20;i++)await check(test,selector);
  for(let i=0;i<20;i++)await check('rune',targets.rune,0,180);
 }
 for(const [test,selector] of Object.entries(extra))await check(test,selector);
 for(const gap of [30,80,150])for(const [test,selector] of Object.entries(targets))await check(test,selector,gap);
 assert.deepEqual(errors,[]);
 console.log('Verified',rows.length,'touch cases, including',rows.filter(r=>!r.click).length,'without compatibility click');
}finally{
 await writeFile(out+'/rapid.json',JSON.stringify({browser:browser.version(),rows,errors},null,2));
 await browser.close();
}
