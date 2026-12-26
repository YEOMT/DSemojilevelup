import test from 'node:test';
import assert from 'node:assert/strict';
import {bossRulesFor} from '../src/data/bossPolicy.js';
import {stageForRun,getEncounter} from '../src/data/stages.js';
import {registryForVersion} from '../src/data/language/index.js';
import {Legacy095 as RunController} from './helpers/legacy095.js';
import {newProfile,validateRunState} from '../src/services/localStore.js';
import {validateBossPolicy} from '../src/game/bossPolicyState.js';
import {resolveTimeGolem,validateTimeGolem} from '../src/engine/timeGolem.js';
import {functionWitness,skyShieldEvent,skyShieldReleaseHits} from '../src/engine/skyShield.js';
import {isTurnSealed,applyTurnHandSeal,validateTurnHandSeal} from '../src/game/turnHandSeal.js';
import {sphinxChoices} from '../src/game/sealSafety.js';
import {resolveFrostCrystalLock} from '../src/engine/frostCrystalLock.js';
import {emberScaleEvent} from '../src/engine/emberScaleShield.js';
import {validateDustCards} from '../src/game/emberDust.js';
import {cleanupTemporaryCards} from '../src/game/temporaryCards.js';
import {resolveDualRelativeSeal,validateRelativeSealReceipt} from '../src/engine/dualRelativeSeal.js';
import {resolveLibraryTurnEnd,validateLibraryTurnEnds} from '../src/engine/libraryTurnEnd.js';
import {resolveFateThreads} from '../src/engine/fateThreads.js';
import {resolveSurfaceTurnEnd} from '../src/engine/finale.js';
import {buildBossPaths} from '../src/game/bossPaths.js';
import {ensureBossSupport} from '../src/game/bossSupport.js';
import {choose} from './helpers/grammar0244.js';
import {checked,bossReward} from './helpers/shop-flow-state.js';
import {assignSentence} from './helpers/waterways-state.js';
import {placeTaskWitness,placeExistingText,FINALE_POWER_SENTENCE} from './helpers/finale-state.js';

const progress=n=>{
 const starts=[1,4,8,13,18,23,28,33,38,43,48],i=starts.findLastIndex(v=>v<=n);
 return {stageId:i===10?'stage.final':'stage.'+String(i+1).padStart(2,'0'),roundIndex:n-starts[i],battleNumber:n,contentBoundary:null};
};
function start(difficulty){
 const c=new RunController({profile:{...newProfile('QA'),storyClearCount:1,guidedTutorialCompletedVersion:'0.2.1',firstRuneIntroSeen:true}});
 checked(c,{type:'NEW_RUN',config:{seed:'qa-022-student-examples',difficulty,qaFixture:true}});
 return c;
}
// Assigned battle (not a natural run). No mutation of the rules or random streams.
function assigned(difficulty,n){
 const c=start(difficulty),s=c.getState();
 s.progress=progress(n);
 s.eligibility.runOwnUnlocks=['svoo','relative','time.past','time.futureWill','clauseLink','participial.active','participial.passive','corridor'].map(k=>'pack.'+k);
 c._beginBattle(s);
 c._state=s;return c;
}
const material=text=>{
 const {analysis,snapshot}=choose(text);
 return {analysis,cards:snapshot.orderedTokens.map(t=>({instanceId:t.cardInstanceId,cardDefId:t.cardDefId}))};
};
function fire(c,text){
 if(text)assignSentence(c,text);
 const r=checked(c,{type:'SUBMIT'}).resolution;
 checked(c,{type:'FINISH_PRESENTATION',attackId:r.attackId});
 return r;
}
const hp={
 3:[400,400],7:[650,800],12:[630,780],17:[1000,1000],22:[1300,1300],27:[1600,1600],
 32:[1900,2100],37:[2200,2200],42:[3000,3000],47:[4500,5000],48:[4500,5000],49:[5400,6000],50:[9000,10000]
};
for(const d of [1,2]){
 test('T03 D'+d+' all fifty encounters and thirteen boss policies',()=>{
  const s=start(d).getState();
  for(let n=1;n<=50;n++){
   s.progress=progress(n);
   const {stageId,roundIndex}=s.progress;
   const args=[stageId,roundIndex,s.version,s.playFeedbackPolicy];
   const old=getEncounter(...args),e=getEncounter(...args,s.config);
   const rule=bossRulesFor(s.config,n);
   assert.ok(Object.isFrozen(rule));
   assert.equal(rule.difficulty,d);assert.equal(rule.battle,n);
   assert.equal(e.hp,stageForRun(s).rounds[roundIndex].hp);
   if(hp[n]){
    assert.equal(e.hp,hp[n][d-1]);assert.equal(e.hpMax,e.hp);
    if(n>=47)assert.deepEqual(e.bossMechanic,old.bossMechanic);
   }else assert.deepEqual(e,old);
  }
 });
 test('T05 D'+d+' one golem phase at a time and no counterfactual past',()=>{
  const s=assigned(d,12).getState(),e=s.combat.enemyState;
  const part=d===1?210:260;
  assert.equal(resolveTimeGolem(choose('If I had time, I would run').analysis,500,e).blocked,true);
  for(const [i,text] of ['She ran','She runs','She will run'].entries()){
   const r=resolveTimeGolem(choose(text).analysis,500,e);
   assert.equal(r.actualHpLoss,part);
   assert.equal(r.phaseExcess,500-part);
   e.bossMechanic=r.bossStateAfter;e.hp=r.enemyHpAfter;
   assert.equal(e.hp,part*(2-i));
   assert.ok(validateTimeGolem(JSON.parse(JSON.stringify(e))));
   assert.equal(e.bossMechanic.phases[i+1]?.hp,i<2?part:undefined);
  }
 });
 test('T06 D'+d+' all nineteen FUNCTION cards, clause omission and unused cards',()=>{
  const {bossMechanic:m}=assigned(d,17).getState().combat.enemyState;
  const words=new Set();
  for(const text of ['I go to school','I like that book','I like cats and dogs','She is young but strong',
   'I like games or books','I run because I am happy','I run when I am happy','If I have time, I will read a book',
   'I am older than you','I am as old as you','I need more time','I have the most books','I am too tired','I am old enough',
   'I like the student who runs','I see the book which you read','I know where he lives','I know what you want','I know whether he runs']){
   const {analysis,cards}=material(text),hits=skyShieldReleaseHits(analysis,cards);
   const id=functionWitness(analysis,cards);assert.ok(id,text);
   words.add(cards.find(x=>x.instanceId===id).cardDefId);
   const event=skyShieldEvent(analysis,199,m,hits,cards);
   assert.equal(event.bossStateAfter.active,!hits.length&&d===2,text);
   if(!hits.length&&d===1)assert.equal(event.labelKo,'연결어 사용 · 보호막 해제');
  }
  assert.equal(words.size,19);
  const omitted=material('I see the book you read');
  assert.equal(skyShieldReleaseHits(omitted.analysis,omitted.cards).length,1);
  const bad=material('I like cats and');
  assert.equal(functionWitness(bad.analysis,bad.cards),null);
  const c=assigned(d,17),r=fire(c,'I like cats and dogs');
  assert.equal(r.scoreTimeline.filter(e=>e.phase==='REGION').length,0);
  assert.equal(r.bossEffects.length,1);
  assert.equal(r.finalPower,d===1?r.preBossScore:Math.floor(r.preBossScore/2));
  const next=fire(c,'I run because I am happy');
  assert.equal(next.bossEffects.length,d===1?0:1);
  assert.equal(next.scoreTimeline.filter(e=>e.phase==='REGION').length,1);
  const restored=JSON.parse(JSON.stringify(c.getState()));
  assert.ok(validateBossPolicy(restored));
  restored.combat.enemyState.hp++;
  assert.throws(()=>validateBossPolicy(restored));
 });
 test('T08 D'+d+' two physical as copies, one crystal remaining, no re-use',()=>{
  const s=assigned(d,27).getState(),e=s.combat.enemyState,m=e.bossMechanic;
  const {analysis,cards}=material('I am as good as you');
  const ice=cards.filter(c=>c.cardDefId==='card.as');
  const meta=Object.fromEntries(ice.map(c=>[c.instanceId,{source:'MIRROR_SNOWFIELD',battleId:e.id,cardDefId:c.cardDefId,crystalBearing:true}]));
  const ctx={submittedCards:cards,temporaryCardMeta:meta,attackId:'a'};
  const hit=resolveFrostCrystalLock(analysis,3000,e,ctx);
  assert.equal(hit.brokenCrystalCount,2);assert.equal(hit.enemyHpAfter,1);
  const repeat=resolveFrostCrystalLock(analysis,3000,{...e,hp:1,bossMechanic:hit.bossStateAfter},{...ctx,attackId:'b'});
  assert.equal(repeat.brokenCrystalCount,0);
  m.crystalsRemaining=1;m.brokenCount=m.crystalsMax-1;
  m.brokenCardIds=Array.from({length:m.brokenCount},(_,i)=>'earlier.'+i);
  e.hp=1;
  const done=resolveFrostCrystalLock(analysis,10,e,ctx);
  assert.equal(done.brokenCrystalCount,1);assert.equal(done.enemyHpAfter,0);
  e.bossMechanic=done.bossStateAfter;
  assert.deepEqual(buildBossPaths(s).grants,[]);
  assert.equal(resolveFrostCrystalLock(analysis,0,e,ctx).brokenCrystalCount,0);
 });
 test('T09 D'+d+' encounter-only dust and real participles',()=>{
  for(const n of [28,32]){
   const s=assigned(d,n).getState(),b=s.combat;
   assert.equal(b.temporaryCardIds.length,n===28?2:d===1?5:7);
   assert.ok(b.handIds.filter(id=>b.temporaryCardIds.includes(id)).length<=1);
   assert.ok(validateDustCards(JSON.parse(JSON.stringify(s))));
   if(n===32)for(const [text,active] of [['I helped him',true],['I am running',false],['I have helped him',false]]){
    const {analysis,cards}=material(text);
    assert.equal(emberScaleEvent(analysis,100,b.enemyState.bossMechanic,{attackId:'test',submittedCards:cards}).bossStateAfter.active,active);
   }
   s.status='DEFEAT';cleanupTemporaryCards(s);
   assert.equal(b.temporaryCardIds.length,0);assert.ok(validateDustCards(s));
  }
 });
 test('T10 D'+d+' release order, duplicate role and replay of first evidence',()=>{
  const subject='I see a dog that runs',object='I see the book you read';
  for(const pair of [[subject,object],[object,subject],[subject,subject],[object,object]]){
   const c=assigned(d,37),first=fire(c,pair[0]),saved=JSON.parse(JSON.stringify(c.getState()));
   assert.ok(validateRelativeSealReceipt(saved));
   assert.ok(validateBossPolicy(saved));
   assert.equal(first.bossStateAfter.unlocked,false);
   if(d===1){
    const evidence=saved.combat.enemyState.bossMechanic.roleEvidence;
    const role=pair[0]===subject?'SUBJECT':'OBJECT';
    assert.equal(evidence[role].attackId,first.attackId);
    assert.equal(buildBossPaths(saved).paths[0].goal,role==='SUBJECT'?'OBJECT':'SUBJECT');
    const bad=structuredClone(saved);bad.combat.enemyState.bossMechanic.roleEvidence[role].antecedentHeadCardId='fake';
    assert.throws(()=>validateRelativeSealReceipt(bad));
   }
   c._state=saved;
   const next=fire(c,pair[1]);
   assert.equal(next.bossStateAfter.unlocked,d===1&&pair[0]!==pair[1]);
   assert.ok(validateRelativeSealReceipt(c.getState()));
   assert.ok(validateBossPolicy(c.getState()));
  }
  const e=assigned(d,37).getState().combat.enemyState;
  const both=material('A dog that likes me sees a child I know');
  const r=resolveDualRelativeSeal(both.analysis,1,{...e,hp:1},{attackId:'pair',submittedCards:both.cards});
  assert.ok(r.unlockedNow);assert.equal(r.enemyHpAfter,0);
 });
 test('T11 D'+d+' preparation, healing cap, lethal and suppression receipts',()=>{
  const c=assigned(d,42),cap=d===1?600:1000;
  const ctx={cap,actionType:'ATTACK',hpBefore:3000,hpAfterAttack:1700,actualDamage:1300};
  assert.equal(resolveLibraryTurnEnd(ctx).hpAfterTurnEnd,1700+cap);
  assert.equal(resolveLibraryTurnEnd({...ctx,hpAfterAttack:2900,actualDamage:100}).actualHeal,100);
  assert.equal(resolveLibraryTurnEnd({...ctx,hpAfterAttack:0,actualDamage:3000}).actualHeal,0);
  assert.equal(fire(c,'I happy').turnEndReceipt.suppressed,false);
  checked(c,{type:'PREPARE'});
  const target=fire(c,'I know that she runs');
  assert.equal(target.turnEndReceipt.suppressed,true);assert.equal(target.turnEndReceipt.actualHeal,0);
  assert.equal(c.dispatch({type:'FINISH_PRESENTATION',attackId:target.attackId}).ok,false);
  assert.ok(validateLibraryTurnEnds(c.getState()));
 });
 test('T12 D'+d+' two threads, foresight, conditional bypass and no if',()=>{
  const s=assigned(d,47).getState(),e=s.combat.enemyState;
  const attack=(text,id)=>resolveFateThreads(choose(text).analysis,300,e,{attackId:id});
  e.bossMechanic=attack('She runs','a').bossStateAfter;
  assert.ok(attack('I run','b').blocked);
  const both=attack('Having a dog, she would be happy','c');
  assert.ok(both.bypassed);assert.equal(both.unlockedThreads.length,2);
  assert.equal(ensureBossSupport(s).grants.length,0);
 });
}

test('T07 two simultaneous seals preserve a witness, exchange, redraw and restore',()=>{
 const c=assigned(2,22),s=c.getState(),m=s.combat.enemyState.bossMechanic;
 assert.equal(m.sealedCardIds.length,2);
 const [a,b]=m.sealedCardIds;
 for(const id of [a,b])assert.equal(c.dispatch({type:'ADD_CARD',cardId:id}).ok,false);
 checked(c,{type:'EXCHANGE',cardIds:[a]});
 const saved=JSON.parse(JSON.stringify(c.getState()));
 assert.deepEqual(saved.rng.encounter,s.rng.encounter);
 assert.ok(isTurnSealed(saved,a)&&isTurnSealed(saved,b));
 assert.ok(validateBossPolicy(saved));assert.deepEqual(applyTurnHandSeal(saved),m);
 saved.combat.enemyState.bossMechanic.sealedCardIds=[a,a];assert.throws(()=>validateTurnHandSeal(saved));
 const tiny=structuredClone(s);
 tiny.activeCardIds=['i','run','go','and'];
 tiny.cardInstances=Object.fromEntries(tiny.activeCardIds.map(id=>[id,{instanceId:id,cardDefId:'card.'+id,polishLevel:0}]));
 assert.deepEqual(sphinxChoices(tiny,tiny.activeCardIds),[['run','and'],['go','and']]);
 tiny.activeCardIds.pop();
 assert.deepEqual(sphinxChoices(tiny,tiny.activeCardIds),[['run'],['go']]);
 tiny.activeCardIds.pop();
 assert.deepEqual(sphinxChoices(tiny,tiny.activeCardIds),[]);
});

for(const d of [1,2])test('T13 D'+d+' final shop, phase saves and ordered single settlements',()=>{
 // Earlier bosses use the assigned transition fixture. The three final
 // phases use only existing cards, designated piles, and real SUBMITs.
 const c=bossReward(10,RunController,{difficulty:d});
 const offerId=c.getState().reward.offerId;
 checked(c,{type:'SKIP_REWARD',offerId});
 assert.equal(c.dispatch({type:'SKIP_REWARD',offerId}).ok,false);
 checked(c,{type:'NEXT_STAGE'});checked(c,{type:'ENTER_STAGE'});
 const shopId=c.getState().shop.shopId;
 checked(c,{type:'LEAVE_SHOP',shopId});
 assert.equal(c.dispatch({type:'LEAVE_SHOP',shopId}).ok,false);
 for(const n of [48,49,50]){
  if(n>48)checked(c,{type:'NEXT_BATTLE'});
  const s=c.getState(),e=s.combat.enemyState;
  assert.equal(e.hp,hp[n][d-1]);
  assert.deepEqual(new RunController({profile:c.getProfile(),initialState:s}).getState(),s);
  if(n===48){
   assert.equal(resolveSurfaceTurnEnd({...e,hp:4400},{turnKey:'cap',actionId:'cap'}).enemyHpAfter,d===1?4500:4800);
   for(let i=0;i<2;i++){
    const task=c.getState().combat.enemyState.bossMechanic.activeTask;
    const slots=placeTaskWitness(c);
    for(const comma of task.witnessPunctuation??[])
     checked(c,{type:'SET_COMMA',afterCardInstanceId:slots[comma.gapIndex-1].cardInstanceId});
    assert.ok(fire(c).surfaceResult.layerBroken);
    assert.ok(validateRunState(c.getState(),registryForVersion(s)));
   }
  }
  if(n===49)assert.equal(e.bossMechanic.sealedWordIds.length,2);
  if(c.getState().status==='BATTLE'){
   placeExistingText(c,FINALE_POWER_SENTENCE);
   assert.ok(fire(c).killed);
  }
  const done=c.getState();
  assert.equal(done.finale.phaseClearReceipts.length,n-47);
  assert.equal(done.status,n===50?'CONTENT_COMPLETE':'BETWEEN_BATTLES');
  assert.ok(validateRunState(done,registryForVersion(s)));
  assert.equal(c.dispatch({type:'FINISH_PRESENTATION',attackId:done.stats.lastAttack.attackId}).ok,false);
  assert.deepEqual(c.getState(),done);
 }
});
