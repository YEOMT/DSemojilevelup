/** Current HUD and 0.24.4 policy, assigned encounter. No public services. */
import assert from 'node:assert/strict';
import {chromium,expect} from '@playwright/test';
import {boot,settle} from './helpers/battle024.js';
const b=await chromium.launch(),page=await b.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
const errors=[];
page.on('pageerror',e=>errors.push(e.message));
try{
 await boot(page);
 const setup=async hp=>page.evaluate(async hp=>{
  const {placeAssigned}=await import('/tests/helpers/snow-state.js');
  q.reset();q.place=placeAssigned;
  const {bossReward,checked}=await import('/tests/helpers/shop-flow-state.js');
  const {cleanupTemporaryCards}=await import('/src/game/temporaryCards.js');
  q.c=bossReward(5,q.c.constructor);
  checked(q.c,{type:'SKIP_REWARD',offerId:q.c.getState().reward.offerId});
  checked(q.c,{type:'NEXT_STAGE'});
  checked(q.c,{type:'ENTER_STAGE'});
  if(q.c.getState().status==='SHOP')checked(q.c,{type:'LEAVE_SHOP',shopId:q.c.getState().shop.shopId});
  const s=q.c.getState();
  cleanupTemporaryCards(s);
  s.progress={...s.progress,stageId:'stage.06',roundIndex:4,battleNumber:27,contentBoundary:null};
  s.combat=null;q.c._beginBattle(s);
  if(hp)s.combat.enemyState.hp=hp;
  q.c._state=s;q.show();
 },hp);
 const attack=async sentence=>{
  await page.evaluate(sentence=>{q.place(q.c,sentence);q.resolution=null;q.show();},sentence);
  await settle(page);
  await page.locator('#attack-submit').tap();
  await page.waitForFunction(()=>q.resolution&&!q.presenting);
  return page.evaluate(()=>q.resolution);
 };
 await setup();
 const hud=page.locator('.boss-status-compact');
 await expect(hud).toContainText('빙결핵 5개 남음');
 await page.locator('.boss-guide-button').tap();
 const dialog=page.locator('dialog[open]');
 await expect(dialog).toContainText('빙결핵이 남아 있는 한 사슴은 쓰러지지 않습니다.');
 await dialog.locator('.dialog-header button').tap();
 const first=await attack('I am as good as you.');
 assert.equal(first.frostCrystalResult.brokenCrystalCount,2);
 await expect(hud).toContainText('빙결핵 3개 남음');
 const saved=await page.evaluate(async()=>{
  const {LocalStore}=await import('/src/services/localStore.js');
  const {registry}=await import('/src/data/language/index.js');
  const store=await new LocalStore({registry}).init(),owner=q.c.getProfile(),s=q.c.getState();
  try{
   await store.saveProfile(owner);
   await store.saveRun(owner.playerId,1,s,null);
   const loaded=await store.loadRun(owner.playerId,1);
   return {equal:JSON.stringify(s)===JSON.stringify(loaded),count:loaded.combat.shatteredTemporaryIds.length};
  }finally{store.db.close();}
 });
 assert.deepEqual(saved,{equal:true,count:2});
 const next=await attack('I need more water.');
 assert.ok(!next.analysis.grammarHits.some(h=>h.tag.startsWith('COMPARISON.')));
 await expect(hud).toContainText('빙결핵 2개 남음');
 await setup(1);
 for(const [sentence,count] of [['I run.',5],['I am as good as you.',3],['I need more water.',2],['I read books twice.',1],['I am good enough.',0]]){
  const r=await attack(sentence);
  assert.equal(r.status,'VALID',sentence);
  assert.equal(r.bossStateAfter.crystalsRemaining,count);
  assert.equal(r.actualHpLoss,count?0:1);
  assert.equal(r.killed,count===0);
 }
 assert.equal(await page.evaluate(()=>q.c.getState().status),'REWARD');
 assert.deepEqual(errors,[]);
 console.log('PASS 6-5, guide, 5→3→2, IndexedDB, HP1, last crystal');
}finally{await b.close();}
