import {test} from 'node:test';
import assert from 'node:assert/strict';
import {RunController} from '../src/game/runController.js';
import {applyProfileEvent,newProfile,validateRunState} from '../src/services/localStore.js';
import {buildClearRecord,buildBestAttackSnapshot,rulesetForRun,isRecordEligibleRun} from '../src/services/clearLeaderboard.js';
import {registry} from '../src/data/language/index.js';
import {checked,assignSentence} from './helpers/waterways-state.js';
import {canSelectDifficulty} from '../src/game/difficulty.js';
import {harbor} from './helpers/harbor095.js';

const traveler=()=>({...newProfile('Test'),guidedTutorialCompletedVersion:'0.2.1'});
const start=(profile,difficulty,vocabularyMode='BEGINNER')=>{
 const c=new RunController({profile});
 checked(c,{type:'NEW_RUN',config:{seed:'beta095-independent',difficulty,vocabularyMode}});
 checked(c,{type:'START_BATTLE'});
 return c;
};
test('T01 selected profile, not a supplied name, flags, a partial clear or a new profile, authorizes difficulty 2',()=>{
 const p=traveler(),old={...traveler(),storyClearCount:1};
 const c=start(p,1),initial=c.getState(),owner=c.getProfile();
 for(const difficulty of [0,2,3,'1',false,null]){
  assert.equal(c.dispatch({type:'NEW_RUN',profile:old,config:{difficulty}}).ok,false);
  assert.deepEqual(c.getProfile(),owner);
  assert.deepEqual(c.getState(),initial);
 }
 for(const battle of [47,48,49]){
  assert.equal(canSelectDifficulty({...p,highestCompletedStage:11,clearedBattles:battle,finalClearIds:['run:'+battle+':VICTORY']},2),false);
 }
 assert.equal(canSelectDifficulty({...p,finalClearIds:['id:syntax-atlas.0.15.0:FINAL50_CLEAR']},2),true);
 assert.equal(canSelectDifficulty(old,2),true);
 for(const field of ['debug','qaFixture','sandbox','practice','test','replay'])
  assert.equal(isRecordEligibleRun({...initial,config:{...initial.config,[field]:true}}),false);
 const run={...initial,progress:{stageId:'stage.final',battleNumber:50}};
 const bestAttackSnapshot=buildBestAttackSnapshot({run,resolution:{attackId:'last',accepted:true,status:'VALID',finalPower:100,actualHpLoss:95,overkill:5,
  sentenceSnapshot:{languageVersion:'0.19.0',orderedTokens:[{cardDefId:'card.run',lexemeId:'lex.run.verb',selectionId:'form.run.base',surface:'run'}],punctuation:[]}}});
 const clearRecord=buildClearRecord({runId:run.runId,playerId:p.playerId,displayName:p.displayName,campaignVersion:run.version,rulesetId:rulesetForRun(run),
  bestAttackSnapshot,completionEvidence:{boundary:'FINAL50_CLEAR',phaseClearReceipts:[48,49,50].map(battleNumber=>({battleNumber,runId:run.runId,settlementId:run.runId+':'+battleNumber+':VICTORY'}))},eligible:true});
 const event={type:'FINAL50_CLEAR',clearRecord};
 assert.throws(()=>applyProfileEvent(old,event));
 const rulesetId=rulesetForRun({...run,config:{...run.config,difficulty:2}});
 const resumed=buildClearRecord({...clearRecord,rulesetId,bestAttackSnapshot:{...bestAttackSnapshot,rulesetId},eligible:true});
 const other={type:'FINAL50_CLEAR',clearRecord:resumed};
 assert.equal(canSelectDifficulty(applyProfileEvent(p,other),2),false);
 assert.equal(canSelectDifficulty(applyProfileEvent({...p,storyClearCount:1},other),2),true);
 const cleared=applyProfileEvent(p,event);
 assert.deepEqual(applyProfileEvent(JSON.parse(JSON.stringify(cleared)),event),cleared);
 assert.equal(cleared.storyClearCount,1);
 for(const n of [2,1])assert.equal(start(cleared,n).getState().config.difficulty,n);
 assert.equal(canSelectDifficulty(p,2),false);
});

for(const mode of ['BEGINNER','STANDARD','ADVANCED','FREE'])test('T02 fixed seed: '+mode,()=>{
 const profile={...traveler(),storyClearCount:1};
 let first;
 for(const d of [1,2])for(let i=0;i<2;i++){
  const c=start(profile,d,mode),s=c.getState();
  assert.equal(s.config.difficulty,d);
  assert.equal(s.config.vocabularyMode,mode);
  assert.equal(s.activeCardIds.length,28);
  const snapshot=structuredClone(s);
  for(const corrupt of [r=>r.config.difficulty=3-d,r=>delete r.config.bossPolicy,r=>r.combat.rulesSnapshot.bossRules.difficulty=3-d]){
   const bad=structuredClone(s);corrupt(bad);assert.throws(()=>validateRunState(bad,registry));
  }
  assert.equal(validateRunState(snapshot,registry),true);
  const restored=new RunController({profile:traveler(),initialState:snapshot});
  assert.deepEqual(restored.getState(),s);
  const words=ids=>ids.map(id=>s.cardInstances[id].cardDefId);
  const draw={deck:words(s.activeCardIds),hand:words(s.combat.handIds),pile:words(s.combat.drawIds),rng:s.rng};
  first??=draw;assert.deepEqual(draw,first);
 }
});

for(const difficulty of [1,2])test('§7.3 five harbor attacks D'+difficulty,()=>{
 for(const [sentence,gear,power] of [
  ['I give a book to you.',[],difficulty===1?108:54],
  ['I give you a book.',[],261],['I make you a gift.',[],275],
  ['I give you a book.',['svoo'],443],['I give you a book.',['svoo','longSentence'],798]
 ]){
  const c=harbor({RunController,newProfile,assignSentence,checked,sentence,gear,difficulty});
  const r=checked(c,{type:'SUBMIT'}).resolution;
  assert.equal(r.finalPower,power);
  assert.equal(r.actualHpLoss,Math.min(power,difficulty===1?650:800));
  assert.equal(r.overkill,power-r.actualHpLoss);
  if(power===798){
   assert.deepEqual(r.scoreTimeline.filter(e=>e.after>e.before).map(e=>e.after),[15,30,45,55,65,95,209,355,639,798]);
   assert.deepEqual(r.scoreTimeline.filter(e=>e.phase==='RUNES').map(e=>e.after-e.before),[146,284]);
  }
  checked(c,{type:'FINISH_PRESENTATION',attackId:r.attackId});
  assert.equal(c.getState().combat.enemyState.hp,Math.max(0,(difficulty===1?650:800)-power));
 }
});
