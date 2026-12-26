import assert from 'node:assert/strict';
import {RunController} from '../src/game/runController.js';
import {newProfile} from '../src/services/localStore.js';
import {grantStage2Entry} from '../src/game/shop.js';
import {registryForVersion} from '../src/data/language/index.js';
import {applyHarborOpening,hasOpenSvoo} from '../src/game/harborOpening.js';
import {checked} from './helpers/shop-flow-state.js';

// Assigned approach to the harbor. No generated cards beyond the real beginner
// deck and stage entry grant. Compare the two openings from the same RNG position.
let swapped=0,already=0,unavailable=0;
for(let i=0;i<200;i++){
 const c=new RunController({profile:{...newProfile('QA'),guidedTutorialCompletedVersion:'0.2.1',firstRuneIntroSeen:true}});
 checked(c,{type:'NEW_RUN',config:{seed:'class-harbor-'+i,vocabularyMode:'BEGINNER',difficulty:1}});
 const s=c.getState(),registry=registryForVersion(s);
 s.progress={stageId:'stage.02',roundIndex:0,battleNumber:4,contentBoundary:null};
 s.eligibility.runOwnUnlocks.push('pack.svoo');
 grantStage2Entry(s);
 s.progress.roundIndex=3;s.progress.battleNumber=7;
 const classic=structuredClone(s),hard=structuredClone(s);
 delete classic.config.bossPolicy;
 hard.config.difficulty=hard.contentManifest.difficulty=2;
 c._beginBattle(classic);c._beginBattle(hard);c._beginBattle(s);
 const b=s.combat,o=classic.combat,eligible=id=>hasOpenSvoo(s.cardInstances[id],registry);
 assert.deepEqual(hard.combat.handIds,o.handIds);
 assert.deepEqual(hard.combat.drawIds,o.drawIds);
 assert.deepEqual(hard.rng,classic.rng);assert.deepEqual(s.rng,classic.rng);
 assert.deepEqual([...b.handIds,...b.drawIds].sort(),[...s.activeCardIds].sort());
 assert.equal(b.handIds.length,o.handIds.length);
 const trace=b.openingTrace;
 for(const w of trace.witnessSlots)assert.ok(b.handIds.includes(w.cardInstanceId));
 if(o.handIds.some(eligible)){
  already++;assert.deepEqual(b.handIds,o.handIds);assert.deepEqual(b.drawIds,o.drawIds);
 }else if(!o.drawIds.some(eligible)){
  unavailable++;assert.deepEqual(b.handIds,o.handIds);
 }else{
  const {incomingId,outgoingId,handIndex,drawIndex}=trace.harborSwap;
  swapped++;
  assert.equal(incomingId,o.drawIds.find(eligible));
  assert.equal(o.handIds[handIndex],outgoingId);assert.equal(o.drawIds[drawIndex],incomingId);
  assert.deepEqual(b.handIds,o.handIds.with(handIndex,incomingId));
  assert.deepEqual(b.drawIds,o.drawIds.with(drawIndex,outgoingId));
  const before=structuredClone(b);
  applyHarborOpening(s,b);assert.deepEqual(b,before);
 }
}
assert.ok(swapped>0&&already>0);
assert.equal(unavailable,0);
console.log({scenario:'T04',total:200,swapped,already,unavailable});
