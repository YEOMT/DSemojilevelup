/** Real pointer input on assigned physical cards. No string evaluation or forced clicks. */
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {boot,settle} from './helpers/battle024.js';

const b=await chromium.launch();
try{
 for(const touch of [false,true]){
  const p=await b.newPage({viewport:touch?{width:390,height:844}:{width:1440,height:900},hasTouch:touch,isMobile:touch});
  p.setDefaultTimeout(6000);
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  const cdp=await p.context().newCDPSession(p);
  const send=(type,point)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:point?[point]:[]});
  const ids=()=>p.evaluate(()=>q.c.getState().combat.sentenceSlots.map(s=>s.cardInstanceId));
  const setup=async(board=4,count=6)=>{
   await p.evaluate(({board,count})=>{
    q.reset();
    const run=q.c.getState();
    run.runes.orderedInstanceIds=['hand.qa'];
    run.runes.instances={'hand.qa':{instanceId:'hand.qa',runeId:'rune.handSize',level:3}};
    run.status='BETWEEN_BATTLES';
    run.progress={stageId:'stage.04',battleNumber:14,roundIndex:1};
    q.c._state=run;q.f.checked(q.c,{type:'NEXT_BATTLE'});
    q.f.assignSentence(q.c,Array.from({length:board},(_,i)=>['I','really','like','books'][i%4]).join(' '));
    const s=q.c.getState();s.combat.handIds=s.combat.drawIds.splice(0,count);
    q.c._state=s;q.show();
   },{board,count});await settle(p);
  };
  const hand=p.locator('.hand-cards>.word-card:not([hidden])').first();
  const slots=p.locator('.combat-sentence .word-card');
  const start=async(loc,target)=>{
   const rect=await loc.locator('.card-body').boundingBox();
   const point={x:rect.x+rect.width*.45,y:rect.y+rect.height*.45};
   if(touch){
    await send('touchStart',point);
    await send('touchMove',{x:point.x+16,y:point.y-1});
    await send('touchMove',target);
   }else{
    await p.mouse.move(point.x,point.y);await p.mouse.down();
    await p.mouse.move(target.x,target.y,{steps:4});
   }
   await p.locator('.drag-ghost').waitFor();
  };
  const release=async(cancel=false)=>{
   if(touch)await send(cancel?'touchCancel':'touchEnd');
   else {if(cancel)await p.evaluate(()=>document.dispatchEvent(new Event('atlas:cancel-drag')));await p.mouse.up();}
   await settle(p);
   assert.equal(await p.locator('.drag-ghost,.drop-before,.drop-after,.drop-replace,.drop-zone-active').count(),0);
  };
  await boot(p);
  for(let i=0;i<=4;i++)for(const dy of [-1,0,1]){
   await setup();
   const state=await ids(),id=await hand.getAttribute('data-card-id');
   const r=await slots.nth(Math.min(3,i)).boundingBox();
   const point={x:i===4?r.x+r.width-2:r.x+2,y:r.y+(dy<0?-1:dy>0?r.height+1:r.height*.3)};
   await start(hand,point);
   assert.equal(await p.locator('.drop-before,.drop-after').count(),1,'preview '+[touch,i,dy]);
   assert.deepEqual(await ids(),state);
   await release();assert.deepEqual(errors,[]);state.splice(i,0,id);
   assert.deepEqual(await ids(),state,'insert '+[touch,i,dy]);
  }
  await setup(13,12);
  const tap=l=>touch?l.tap():l.click();
  const next=p.locator('.card-pager>button').last();
  while(await next.isEnabled())await tap(next);
  const old=await ids(),added=await hand.getAttribute('data-card-id');
  const row=p.locator('.combat-sentence .sentence-row').first();
  const end=await row.locator('.word-card').count(),last=await slots.nth(end-1).boundingBox();
  await start(hand,{x:last.x+last.width-3,y:last.y+12});await release();
  const expected=[...old];expected.splice(end,0,added);assert.deepEqual(await ids(),expected);
  const second=await slots.nth(end).boundingBox(),first=expected.shift();
  await start(slots.first(),{x:second.x+2,y:second.y+14});await release();
  expected.splice(end-1,0,first);assert.deepEqual(await ids(),expected);
  await setup(24);
  const full=await ids(),r=await slots.first().boundingBox(),id=await hand.getAttribute('data-card-id');
  await start(hand,{x:r.x+1,y:r.y+11});await release();assert.deepEqual(await ids(),full);
  await start(hand,{x:r.x+r.width*.5,y:r.y+11});
  assert.equal(await p.locator('.drop-replace').count(),1);
  await release();assert.deepEqual(await ids(),[id,...full.slice(1)]);
  await setup();
  const copy=await ids(),face=await slots.first().boundingBox();
  await start(hand,{x:face.x+1,y:face.y+8});await release(true);assert.deepEqual(await ids(),copy);
  await tap(p.locator('.comma-tool'));await tap(p.locator('.comma-controls button').first());
  await tap(p.locator('.comma-gap-list button').nth(1));
  assert.equal(await p.locator('.comma-marker').count(),1);
  await tap(p.locator('#discard-selected'));await tap(p.locator('#discard-selected'));
  assert.deepEqual(await ids(),copy);assert.deepEqual(errors,[]);
  console.log('PASS',touch?'touch':'mouse','15 insertions, page, row break, reorder, 24, swap, cancel, comma, discard');
  await p.close();
 }
}finally{await b.close()}
