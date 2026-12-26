// Real local IndexedDB in isolated browser contexts. Only the remote transport
// is substituted. No anonymous sign-in or production Firestore requests.
import {chromium,webkit} from 'playwright';
import assert from 'node:assert/strict';

const base=process.env.SB_BASE_URL||'http://127.0.0.1:5218/';
assert.match(base,/^http:\/\/(127\.0\.0\.1|localhost):/);
for(const engine of [chromium,webkit]){
 const browser=await engine.launch();
 try{
  const context=await browser.newContext({serviceWorkers:'block'});
  const pages=await Promise.all([context.newPage(),context.newPage()]);
  for(const page of pages){
   await page.route('**/probe096',route=>route.fulfill({contentType:'text/html',body:'<!doctype html>'}));
   await page.goto(base+'probe096');
   await page.evaluate(async()=>{
    const {LocalStore,newProfile}=await import('/src/services/localStore.js');
    const {registry}=await import('/src/data/language/index.js');
    window.store=new LocalStore({registry});await store.init();
    window.proof=await import('/src/game/starterUnlocks.js');
    window.student=id=>({...newProfile('Same'),guidedTutorialCompletedVersion:'0.2.1',playerId:id});
   });
  }
  const [a,b]=pages;
  const race=await a.evaluate(()=>store.saveProfile(student('tabs')));
  await Promise.all(pages.map((page,i)=>page.evaluate(({race,id})=>store.saveProfile(proof.grantStarterDecks(race,[{id,source:id}])),
    {race,id:i?'editor':'collector'})));
  const ids=page=>page.evaluate(async()=>proof.pendingStarterDeckIds(await store.getProfile('tabs')));
  assert.deepEqual(await ids(a),['editor','collector']);
  await a.evaluate(()=>store.ackStarterDecks('tabs',['editor']));
  await b.evaluate(old=>store.saveProfile(old),race);
  assert.deepEqual(await ids(b),['collector']);
  const failure=await b.evaluate(async()=>{
   store.db.close();
   try{await store.ackStarterDecks('tabs',['collector']);return false;}catch{return true;}
  });
  assert(failure);
  assert.deepEqual(await ids(a),['collector']);
  const result=await a.evaluate(async()=>{
   const {Legacy095}=await import('/tests/helpers/legacy095.js');
   const {assignSentence,checked}=await import('/tests/helpers/waterways-state.js');
   const {RunController}=await import('/src/game/runController.js');
   const {HallOfFameService}=await import('/src/services/hallOfFame.js');
   const profile=await store.saveProfile(student('old'));
   const c=new Legacy095({profile});
   checked(c,{type:'NEW_RUN',config:{seed:'archive'}});
   checked(c,{type:'START_BATTLE'});
   assignSentence(c,'I will be very happy and you will have very nice cats.');
   const {resolution:r}=checked(c,{type:'SUBMIT'});
   checked(c,{type:'FINISH_PRESENTATION',attackId:r.attackId});
   const old=c.getState();
   for(const attack of [...old.stats.history,old.stats.lastAttack])delete attack.wordEvidence;
   await store.saveRun(profile.playerId,2,old);
   // A malformed first slot and a similarly named second profile cannot
   // suppress a valid slot or give it to a different owner.
   await store._transaction('slots','readwrite',s=>s.put({key:'old:1',playerId:'old',version:'bad'}));
   await store.saveProfile(student('other'));
   const retro=await store.recoverStarterDecks('old');
   const other=await store.recoverStarterDecks('other');
   const exact=JSON.stringify(old)===JSON.stringify(await store.loadRun('old',2));
   await store.ackStarterDecks('old',['editor','collector']);
   const pending=proof.pendingStarterDeckIds(await store.recoverStarterDecks('old'));
   const runner=new RunController({profile:retro});
   checked(runner,{type:'NEW_RUN',config:{starterDeckId:'editor',seed:'away'}});
   checked(runner,{type:'START_BATTLE'});
   for(let i=0;i<6;i++)checked(runner,{type:'PREPARE',confirmed:true});
   const game=runner.getState();
   let fail=true,submitted=[];
   const transport={configured:true,getUid:async()=>'local',
    readCut:async()=>null,submit:async candidate=>{
     if(fail)throw Object.assign(Error('old rules'),{code:'permission-denied'});
     submitted.push(candidate.starterDeckId);return {status:'REGISTERED'};
    }};
   const service=new HallOfFameService({store,transport});
   await service.setParticipation(profile.playerId,true);
   await service.capture(game,retro);
   await service.flush();
   const waiting=Object.values((await store.getHallState()).pending);
   fail=false;
   const reload=new HallOfFameService({store,transport});
   await reload.flush();await reload.flush();
   return {exact,pending,grants:proof.pendingStarterDeckIds(retro),other:other.unlockedStarterDeckIds,
     defeat:game.status,waiting:waiting.map(e=>e.candidate.starterDeckId),submitted,
     left:Object.keys((await store.getHallState()).pending).length};
  });
  assert.deepEqual(result,{exact:true,pending:[],grants:['editor','collector'],other:['traveler'],
    defeat:'DEFEAT',waiting:['editor'],submitted:['editor'],left:0});
  console.log(engine.name(),JSON.stringify(result),'concurrent merge, durable ack, failed write OK');
 }finally{await browser.close();}
}
