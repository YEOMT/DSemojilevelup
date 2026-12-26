import {useLegacyBossRules} from './helpers/pre-beta.js';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {RunController} from '../src/game/runController.js';
import {registryForVersion} from '../src/data/language/index.js';
import {newProfile,validateRunState} from '../src/services/localStore.js';
import {checked,chooseEntry} from './helpers/shop-flow-state.js';
import {assignSentence,assignPiles} from './helpers/waterways-state.js';
import {placeTaskWitness} from './helpers/finale-state.js';
import {cleanupTemporaryCards} from '../src/game/temporaryCards.js';

// Traverse the existing QA route with assigned victories between encounters.
// Every boss assertion runs an independent SUBMIT against a fresh fork, through settlement.
function* bosses(){
 const profile={...newProfile('Classroom'),guidedTutorialCompletedVersion:'0.2.1',firstRuneIntroSeen:true};
 const c=new RunController({profile});
 checked(c,{type:'NEW_RUN',config:{seed:'region.transitions',qaFixture:true}});
 const initial=useLegacyBossRules(c.getState());
 initial.gradingPolicy=initial.contentManifest.gradingPolicy='grading.094.v1';
 const rune={runeId:'rune.perfectSentence',instanceId:'rune.exact',level:1};
 initial.runes.orderedInstanceIds=[rune.instanceId];
 initial.runes.instances={[rune.instanceId]:rune};
 c._state=initial;
 checked(c,{type:'START_BATTLE'});
 for(let n=1;n<=50;n++){
  let s=c.getState();assert.equal(s.progress.battleNumber,n);
  if([3,7,12,17,22,27,32,37,42,47,48,49,50].includes(n))yield [n,()=>new RunController({profile:c.getProfile(),initialState:s})];
  if(n===50)break;
  if(n===48){
   const surface=fire(c,null);
   assert.ok(surface.surfaceResult.layerBroken);
   assert.ok(surface.runeContributions['rune.exact']>0);
   s=c.getState();
  }
  const mech=s.combat.enemyState.bossMechanic;
  if(n===27)Object.assign(mech,{crystalsRemaining:0,brokenCount:5});
  if(n===37)Object.assign(mech,{unlocked:true,appliedAttackIds:['qa.assigned'],unlockedByAttackId:'qa.assigned',unlockWitness:{sentenceId:'qa',subjectRelativeId:'s',objectRelativeId:'o',subjectEvidenceDigest:'s',objectEvidenceDigest:'o'}});
  s.combat.enemyState.hp=0;c._settleVictory(s);c._state=s;
  if(n<=47)checked(c,{type:'SKIP_REWARD',offerId:s.reward.offerId});
  if(c.getState().status==='BETWEEN_BATTLES'){checked(c,{type:'NEXT_BATTLE'});continue;}
  if(c.getState().status==='SHOP')checked(c,{type:'LEAVE_SHOP',shopId:c.getState().shop.shopId});
  else checked(c,{type:'NEXT_STAGE'});
  chooseEntry(c,'WHO');checked(c,{type:'ENTER_STAGE'});
 }
}

function fire(c,text,{frost=null}={}){
 if(!text)placeTaskWitness(c);
 else assignSentence(c,text);
 // Re-enter the Weaver with the assigned deck to capture its genuine thread baseline.
 if(c.getState().progress.battleNumber===47){
  const s=c.getState(),slots=s.combat.sentenceSlots;
  cleanupTemporaryCards(s);s.combat=null;c._beginBattle(s);c._state=s;
  assignPiles(c,{sentence:slots});
 }
 if(frost){
  const s=c.getState(),word='card.'+frost,id=s.combat.temporaryCardIds.find(i=>s.cardInstances[i].cardDefId===word);
  const slots=s.combat.sentenceSlots;
  slots.find(t=>s.cardInstances[t.cardInstanceId].cardDefId===word).cardInstanceId=id;
  assert.ok(id);
  assignPiles(c,{sentence:slots});
 }
 const before=c.getState();
 const command={type:'SUBMIT',commandId:'graded.fire.'+before.progress.battleNumber};
 const r=checked(c,command).resolution;
 assert.equal(c.dispatch(command).ok,false);
 assert.equal(c.getState().combat.turnsRemaining,before.combat.turnsRemaining-1);
 checked(c,{type:'FINISH_PRESENTATION',attackId:r.attackId});
 const after=c.getState();
 assert.ok(validateRunState(after,registryForVersion(after)));
 assert.deepEqual(after.stats.history.find(a=>a.attackId===r.attackId).credit,r.credit);
 return r;
}

const prompts={
 3:'I run',7:'I give him a book',12:'She went to school',17:'I have a friend that likes games',
 22:'I read books',27:'I run too',32:'I am reading a book',37:'A child who runs likes a book I made',
 42:'I know that she plays games',47:'If I had time I would help you',
 48:null,49:null, // Actual witnesses of the selected quest, no fixed task or RNG.
 50:'I run',
};

test('091: actual SUBMIT, duplicate protection and receipt replay for ten regional bosses + three finale phases',()=>{
 const visited=[];
 for(const [n,make] of bosses()){
  const r=fire(make(),prompts[n],n===27?{frost:'too'}:{});
  visited.push(n);
  assert.equal(r.credit.grade,'FULL',String(n));
  assert.ok(r.actualHpLoss>0,String(n));
  const effect=id=>assert.ok(r.bossEffects.some(h=>h.id===id),id);
  if(n===7)effect('boss.svooVeil.release');
  if(n===12){
   effect('boss.timeGolem.hit');
   const blocked=fire(make(),'I happy');
   assert.ok(blocked.preRuneScore>0);
   assert.equal(blocked.finalPower,0);
   assert.equal(blocked.zeroReason,'BOSS_BLOCKED');
  }
  if(n===17){
   effect('boss.skyShield.release');
   for(const sentence of ['I have shown him that courage is important','I like books and she like games']){
    const release=fire(make(),sentence);
    assert.equal(release.bossStateAfter.active,false,sentence);
    assert.equal(release.actualHpLoss,release.preBossScore);
    if(sentence.includes(' and ')){
     assert.equal(release.credit.grade,'MINOR');
     assert.equal(release.scoreTimeline.filter(e=>e.phase==='ACCURACY').length,1);
    }
   }
   for(const sentence of ['What is it like to be a teacher?','They went the old school','I like books and games','I like books and she a student']){
    const block=fire(make(),sentence);
    assert.equal(block.bossStateAfter.active,true,sentence);
    assert.equal(block.actualHpLoss,Math.floor(block.preBossScore/2),sentence);
   }
  }
  if(n===27){
   effect('boss.frostCrystalLock');
   assert.equal(r.bossStateAfter.crystalsRemaining,4);
   const broken=fire(make(),'I read than books',{frost:'than'});
   assert.equal(broken.actualHpLoss,0);
   assert.equal(broken.bossEffects.some(e=>e.id==='boss.frostCrystalLock'),false);
  }
  if(n===32)effect('boss.emberScale.release');
  if(n===37){
   effect('boss.dualRelativeSeal');
   assert.equal(r.bossStateAfter.unlocked,true);
  }
  if(n===47)assert.equal(r.clauseThreadResult.bypassed,true);
  if(n===48||n===49){
   if(n===48)assert.equal(r.surfaceResult.layerBroken,true);
   else assert.equal(r.deepRelease.unsealedNow,true);
   const missing=fire(make(),'I happy');
   assert.ok(!missing.surfaceResult?.layerBroken&&!missing.deepRelease?.unsealedNow);
  }
  if(n===50){
   assert.deepEqual(r.bossEffects,[]);
   const minor=fire(make(),'She run');
   assert.equal(minor.credit.grade,'MINOR');
   assert.equal(minor.finalPower,minor.preRuneScore);
  }
 }
 assert.deepEqual(visited,Object.keys(prompts).map(Number));
});
