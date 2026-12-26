import assert from 'node:assert/strict';
import {chromium,webkit} from '@playwright/test';
import {boot,settle} from './helpers/battle024.js';

// Assigned encounters. Exercise the same virtual keyboard, pointer, touch,
// drag handlers and controller placement gate used by normal combat.
for(const engine of [chromium,webkit]){
 const browser=await engine.launch();
 try{
  const page=await browser.newPage({viewport:{width:1366,height:768},hasTouch:true,serviceWorkers:'block'});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await boot(page);
  const ids=await page.evaluate(async()=>{
   const {newProfile}=await import('/src/services/localStore.js');
   const {Legacy095:RunController}=await import('/tests/helpers/legacy095.js');
   q.assignBoss=(d,n)=>{
    q.c=new RunController({profile:{...newProfile('QA'),guidedTutorialCompletedVersion:'0.2.1',firstRuneIntroSeen:true,storyClearCount:1}});
    q.f.checked(q.c,{type:'NEW_RUN',config:{seed:'qa-022-student-examples',difficulty:d,qaFixture:true}});
    const s=q.c.getState();
    s.progress={stageId:n===22?'stage.05':'stage.06',roundIndex:4,battleNumber:n,contentBoundary:null};
    q.c._beginBattle(s);q.c._state=s;
    q.command=cmd=>{
     const r=q.c.dispatch(cmd);
     if(r.ok)q.show();
     return r;
    };
    q.show();
   };
   q.assignBoss(2,22);
   return q.c.getState().combat.enemyState.bossMechanic.sealedCardIds;
  });
  await settle(page);
  assert.equal(ids.length,2);
  const sealed=page.locator('.hand-cards .turn-sealed .word-seal');
  assert.equal(await sealed.count(),2);
  for(const id of ids){
   const body=page.locator('.hand-cards [data-card-id="'+id+'"] .card-body');
   assert.equal(await body.getAttribute('aria-disabled'),'true');
   const rect=await body.boundingBox();
   const x=rect.x+rect.width/2,y=rect.y+rect.height/2;
   await page.mouse.click(x,y);
   await body.press('Enter');
   await page.touchscreen.tap(x,y);
   const board=await page.locator('.combat-sentence').boundingBox();
   await page.mouse.move(x,y);await page.mouse.down();
   await page.mouse.move(board.x+board.width/2,board.y+board.height/2,{steps:10});
   await page.mouse.up();
   assert.deepEqual(await page.evaluate(()=>q.c.getState().combat.sentenceSlots),[]);
  }
  const still=await page.evaluate(ids=>{
   const c=q.c,s=c.getState(),id=s.combat.handIds.find(x=>!ids.includes(x)&&!s.cardInstances[x].cardDefId.startsWith('card.operation.'));
   q.command({type:'ADD_CARD',cardId:id});
   if(!q.command({type:'UNDO'}).ok)throw Error('Undo failed');
   if(!q.command({type:'EXCHANGE',cardIds:[ids[0]]}).ok)throw Error('Exchange failed');
   return c.getState().combat.enemyState.bossMechanic.sealedCardIds;
  },ids);
  assert.deepEqual(still,ids);
  assert.equal(await page.locator('.hand-cards [data-card-id="'+ids[1]+'"].turn-sealed').count(),1);
  for(const [difficulty,total] of [[1,4],[2,5]]){
   await page.evaluate(d=>q.assignBoss(d,27),difficulty);
   await settle(page);
   const markers=page.locator('.boss-arena[data-object="frost_core"], .boss-compact-icons.core-strip > span');
   assert.equal(await markers.count(),total);
  }
  assert.deepEqual(errors,[]);
  console.log(engine.name(),'D2 seals 2, exchange retained, D1/D2 crystals 4/5');
 }finally{await browser.close();}
}
