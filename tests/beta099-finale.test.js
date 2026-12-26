import test from 'node:test';
import assert from 'node:assert/strict';
import {resolveReward} from '../src/game/rewards.js';
import {cleanupTemporaryCards} from '../src/game/temporaryCards.js';
import {isTurnSealed} from '../src/game/turnHandSeal.js';
import {stageForRun} from '../src/data/stages.js';
import {registryForVersion} from '../src/data/language/index.js';
import {scoreableAnalysis} from '../src/engine/comboEligibility.js';
import {applyRunes} from '../src/engine/runes.js';
import {snapshotFromText} from '../src/engine/grammar/index.js';
import {assignPiles} from './helpers/waterways-state.js';
import {chooseEntry} from './helpers/shop-flow-state.js';
import {shop099} from './helpers/shop099.js';
import {send,resume} from './helpers/starter096.js';

const tense={
 PRESENT_SIMPLE:'read',PAST_SIMPLE:'read',PRESENT_PERFECT:'have read',
 PRESENT_PROGRESSIVE:'am reading',FUTURE_WILL:'will read'
};
const phrase=t=>t==='PROGRESSIVE'?'I am reading books.':t==='MISMATCH'?'Seeing you, I have read books.':'Seeing you, I '+tense[t]+' the good book that was written by her.';
const keys=['roseQuartz','moonstone','pinkDiamond'];
const mechanism=c=>c.getState().combat.enemyState.bossMechanic;

// Assign the previous boss wins and copies before the final shop. From #48,
// only piles are assigned. Real tasks, sealed WORDs, HP and turns are retained.
function assigned(){
 const c=shop099({seed:'099.final',runes:{}});
 for(let stage=2;stage<=10;stage++){
  if(c._state.status==='SHOP')send(c,'LEAVE_SHOP',{shopId:c._state.shop.shopId});
  if(c._state.status==='STAGE_CLEAR')send(c,'NEXT_STAGE');
  chooseEntry(c,'WHO');
  send(c,'ENTER_STAGE');
  const s=c.getState(),rounds=stageForRun(s).rounds;
  cleanupTemporaryCards(s);s.combat=null;
  Object.assign(s.progress,{battleNumber:rounds.at(-1).battleNumber,roundIndex:rounds.length-1});
  c._beginBattle(s);
  s.combat.enemyState.hp=0;
  c._settleVictory(s);
  assert.ok(resolveReward(s,s.reward.offerId,'SKIP').ok);
  if(stage===10){
   for(const key of keys){
    const instanceId='qa.'+key;
    s.runes.orderedInstanceIds.push(instanceId);
    s.runes.instances[instanceId]={instanceId,runeId:'rune.'+key,level:3};
   }
   // Include enough physical copies that two legal hand seals cannot force
   // a test to use a sealed WORD. Real turn-seal RNG remains untouched.
   for(const def of ['see','you','i','have','read','the','good','book','that','be','write','by','she','will']){
    for(let i=0;i<3;i++){
     const instanceId='qa.word.'+def+'.'+i;
     s.activeCardIds.push(instanceId);
     s.cardInstances[instanceId]={instanceId,cardDefId:'card.'+def,polishLevel:3,specialEffectId:null};
    }
   }
  }
  c._afterReward(s);c._state=s;
 }
 send(c,'LEAVE_SHOP',{shopId:c._state.shop.shopId});
 send(c,'ENTER_STAGE');
 resume(c);
 return c;
}
function place(c,task){
 const s=c.getState(),reg=registryForVersion(s);
 const ids=[...s.activeCardIds,...(s.combat.temporaryCardIds??[])].filter(id=>!isTurnSealed(s,id)&&!s.combat.shatteredTemporaryIds?.includes(id));
 const text=typeof task==='string';
 const tokens=text?snapshotFromText(phrase(task),{registry:reg}).orderedTokens:null;
 const defs=tokens?tokens.map(t=>t.cardDefId):task.witnessCardDefIds;
 const sentence=defs.map((def,i)=>{
  const idx=ids.findLastIndex(id=>s.cardInstances[id].cardDefId===def);
  assert.notEqual(idx,-1,def);
  const cardInstanceId=ids.splice(idx,1)[0];
  const formId=task==='PAST_SIMPLE'&&i===3?'form.read.past':tokens?.[i].selectionId;
  return {cardInstanceId,selection:tokens?{formId}:task.witnessSlots[i].selection};
 });
 assignPiles(c,{sentence});
 const gap=text?(task==='PROGRESSIVE'?0:2):task.witnessPunctuation?.[0]?.gapIndex;
 if(gap)send(c,'SET_COMMA',{afterCardInstanceId:sentence[gap-1].cardInstanceId});
}
function strike(c,target){
 place(c,target);
 const r=send(c,'SUBMIT').resolution;
 assert.equal(r.status,'VALID');
 send(c,'FINISH_PRESENTATION',{attackId:r.attackId});
 return r;
}
test('099 L02 · physical rune contribution, Deep seal and same-hit release, Universal cleanup and JSON resume',()=>{
 const c=assigned(),equipment=c.getState().runes;
 assert.equal(c.getState().progress.battleNumber,48);
 const start=strike(c,'PRESENT_PERFECT');
 const eligible=scoreableAnalysis(start.analysis,start.comboEligibility);
 const score={events:[],preRuneScore:start.preRuneScore,contributingCardIds:start.cardScoringSnapshot.map(t=>t.instanceId)};
 const order=equipment.orderedInstanceIds.map(id=>equipment.instances[id]);
 for(const rune of order){
  const rest=order.filter(other=>other!==rune);
  const omitted=applyRunes(eligible,score,rest,start.cardScoringSnapshot,{version:c.getState().version,runeEvidence:start.runeEvidence});
  assert.ok(start.runeContributions[rune.instanceId]>0);
  assert.equal(start.runeContributions[rune.instanceId],start.postRuneScore-omitted.postRuneScore);
 }
 while(mechanism(c).layersRemaining){
  const r=strike(c,mechanism(c).activeTask);
  assert.ok(r.surfaceResult.layerBroken);
 }
 if(c.getState().status==='BATTLE')assert.ok(strike(c,'PRESENT_PERFECT').killed);
 assert.equal(c.getState().status,'BETWEEN_BATTLES');
 resume(c);
 send(c,'NEXT_BATTLE');
 resume(c);
 const targets=mechanism(c).orderedSealTargets;
 assert.equal(targets.length,2);
 const leader=c.getState().finale.runeContributions;
 assert.ok(leader[targets[0].instanceId]>=leader[targets[1].instanceId]);
 assert.deepEqual(c.getState().runes,equipment);
 assert.deepEqual(targets.map(t=>t.runeId),['rune.pinkDiamond','rune.moonstone']);
 const tamper=c.getState();
 tamper.finale.orderedSealTargets.reverse();
 assert.equal(c.restoreRun(tamper).ok,false);
 const blocked=strike(c,'MISMATCH');
 assert.ok(blocked.runeEvidence['rune.pinkDiamond'].eligible);
 assert.equal(blocked.deepRelease.unsealedNow,false);
 assert.ok(!blocked.scoreTimeline.some(e=>e.runeInstanceId===targets[0].instanceId));
 assert.ok(blocked.scoreTimeline.some(e=>e.runeInstanceId===targets[1].instanceId));
 resume(c);
 for(const [i,target] of targets.entries()){
  const m=mechanism(c);
  assert.equal(m.sealedRuneInstanceId,target.instanceId);
  const r=strike(c,i?m.activeTask.target:'PROGRESSIVE');
  assert.equal(r.deepRelease.releasedRuneInstanceId,target.instanceId);
  assert.equal(r.scoreTimeline.filter(e=>e.sourceId==='boss.deep.release').length,1);
  if(i)assert.ok(r.scoreTimeline.some(e=>e.runeInstanceId===target.instanceId));
 }
 if(c.getState().status==='BATTLE')assert.ok(strike(c,'PRESENT_PERFECT').killed);
 send(c,'NEXT_BATTLE');
 resume(c);
 assert.equal(mechanism(c).id,'FINALE_UNIVERSAL');
 assert.equal(mechanism(c).sealedRuneInstanceId,undefined);
 assert.deepEqual(c.getState().runes,equipment);
 const end=strike(c,'PRESENT_PERFECT');
 assert.ok(end.killed);
 assert.equal(c.getState().clearKind,'FINAL_CLEAR');
 assert.deepEqual(c.getState().finale.phaseClearReceipts.map(r=>r.battleNumber),[48,49,50]);
 resume(c);
});
