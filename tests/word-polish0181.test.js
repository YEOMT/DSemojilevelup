import {freezePreBeta} from './helpers/pre-beta.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {WORD_POLISH_POLICY as POLICY,wordCardScore,wordPolishBonus,validateWordPolishPolicy} from '../src/data/wordPolishPolicy.js';
import {RunController} from '../src/game/runController.js';
import {newProfile,validateRunState} from '../src/services/localStore.js';
import {registryForVersion,createSentenceSnapshot} from '../src/data/language/index.js';
import {snapshotFromText,analyzeSentence} from '../src/engine/grammar/index.js';
import {resolveAttack} from '../src/engine/stage.js';
import {getEncounter,stageForRun} from '../src/data/stages.js';
import {cardModel,cardDisplayScore,polishPreview} from '../src/ui/models.js';
import {createShop,useShopService} from '../src/game/shop.js';
import {resolveReward} from '../src/game/rewards.js';
import {cardKind,canPolish} from '../src/data/cardCatalog.js';
import {assignedCorridor,assignPiles,checked} from './helpers/corridor-state.js';
import {clauseThreadReceipt,validateClauseThreadsRun} from '../src/game/clauseThreadsState.js';
import {comboEligibility} from '../src/engine/comboEligibility.js';
import {learningRecord} from '../src/engine/learningRecords.js';

const registry=registryForVersion('0.14.0');
const profile={...newProfile('Polish policy QA'),guidedTutorialCompletedVersion:'0.2.1'};
// Retain the historical 0.18.1 save contract after NEW_RUN moves to 0.18.5.
// NEW_RUN selection itself is covered by rarity0185.test.js.
function start(){const c=new RunController({profile});checked(c,{type:'NEW_RUN',config:{seed:'polish0181'}});const s=freezePreBeta(c.getState());s.wordPolishPolicy=POLICY;s.contentManifest.wordPolishPolicy=POLICY;c._state=s;return c;}
/** Text selects forms only; parser/scoring consume separately identified physical copies. */
function physical(text,level=0){
 const expected=snapshotFromText(text,{registry});
 const cards=expected.orderedTokens.map((t,i)=>({instanceId:`physical.${i}`,cardDefId:t.cardDefId,polishLevel:level,baseScore:registry.cardById[t.cardDefId].baseScore,specialEffectId:null}));
 const snapshot=createSentenceSnapshot(cards.map((c,i)=>({cardInstanceId:c.instanceId,selection:expected.orderedTokens[i].selectionId})),cards,{languageVersion:'0.14.0',punctuation:expected.punctuation});
 return {cards,snapshot,analysis:analyzeSentence(snapshot,registry)};
}
function attack(text,{level=0,policy=POLICY,stageId='stage.01',round=0,runes=[]}={}){
 const {cards,snapshot,analysis}=physical(text,level);
 const run={version:'0.14.0',progress:{stageId,roundIndex:round}};
 return resolveAttack({analysis,cards,sentenceSnapshot:snapshot,policyVersion:run.version,wordPolishPolicy:policy,equippedRunes:runes,
  stage:stageForRun(run),enemy:getEncounter(stageId,round,run.version),attackId:'polish.attack'});
}

test('0.18.1 WORD policy has one cumulative table, additive base and bounded levels; legacy stays linear',()=>{
 assert.deepEqual([0,1,2,3].map(l=>wordCardScore(10,l,POLICY)),[10,20,35,55]);
 assert.deepEqual([0,1,2,3].map(l=>wordCardScore(10,l)),[10,15,20,25]);
 assert.deepEqual([0,1,2,3].map(l=>wordPolishBonus(l,POLICY)),[0,10,25,45]);
 assert.equal(wordCardScore(12,3,POLICY),57);
 for(const level of [-1,4,1.5,NaN])assert.throws(()=>wordCardScore(10,level,POLICY));
 assert.throws(()=>wordCardScore(10,1,'future-policy'));assert.throws(()=>wordCardScore(Number.MAX_SAFE_INTEGER,3,POLICY));
});

test('0.18.1 saved policy loads while older state preserves cards, RNG, versions and policy absence',()=>{
 const c=start(),fresh=c.getState();
 assert.equal(fresh.wordPolishPolicy,POLICY);assert.equal(fresh.contentManifest.wordPolishPolicy,POLICY);assert.equal(fresh.version,'0.14.0');assert.equal(fresh.activeCardIds.length,28);
 const old=structuredClone(fresh);delete old.wordPolishPolicy;delete old.contentManifest.wordPolishPolicy;
 old.cardInstances[old.activeCardIds[0]].polishLevel=3;
 assert.equal(validateRunState(old,registry),true);
 const restored=new RunController({profile,initialState:old}).getState();assert.deepEqual(restored,old);assert.equal(cardDisplayScore(cardModel(restored.cardInstances[old.activeCardIds[0]],null,old.version)),25);
 const modern=new RunController({profile,initialState:fresh}).getState();assert.deepEqual(modern,fresh);
 for(const mutate of [r=>r.wordPolishPolicy='unknown',r=>delete r.contentManifest.wordPolishPolicy,r=>delete r.wordPolishPolicy]){const bad=structuredClone(fresh);mutate(bad);assert.throws(()=>validateRunState(bad,registry),/polish policy/);}
});

test('0.18.1 actual-card contribution is multiplied once; excluded +3 loses all 55 and gets no iron credit',()=>{
 const iron=[{instanceId:'iron',runeId:'rune.polished',level:1}];
 const result=attack('I run.',{level:3,runes:iron});
 assert.equal(result.status,'VALID');assert.deepEqual(result.scoreTimeline.filter(e=>e.phase==='CARD_BASE').map(e=>[e.operand,e.baseScore,e.polishBonus,e.polishLevel]),[[55,10,45,3],[55,10,45,3]]);
 assert.equal(result.scoreTimeline.find(e=>e.phase==='COMPLETE_BONUS').after,140);
 assert.deepEqual(result.scoreTimeline.filter(e=>e.sourceId==='rune.polished').map(e=>e.operand),[5,5]);
 const bad=physical('I very like dogs.');bad.cards[1].polishLevel=3;
 const resolved=resolveAttack({analysis:bad.analysis,cards:bad.cards,sentenceSnapshot:bad.snapshot,policyVersion:'0.14.0',wordPolishPolicy:POLICY,equippedRunes:iron,stage:stageForRun({version:'0.14.0',progress:{stageId:'stage.01'}}),enemy:getEncounter('stage.01',0,'0.14.0')});
 assert.equal(resolved.scoreTimeline.find(e=>e.sourceId==='UNLICENSED_CARD').operand,-55);
 assert.equal(resolved.scoreTimeline.filter(e=>e.sourceId==='rune.polished').length,0);
 const p=physical('I run.',3),old=resolveAttack({analysis:p.analysis,cards:p.cards,sentenceSnapshot:p.snapshot,policyVersion:'0.14.0',enemy:getEncounter('stage.01',0,'0.14.0')});
 assert.deepEqual(old.scoreTimeline.filter(e=>e.phase==='CARD_BASE').map(e=>e.operand),[25,25]);assert.ok(!('polishBonus' in old.scoreTimeline[0]));assert.equal(old.versions.balance,'balance.0.10.2');
 assert.equal(learningRecord(result).scorePolicyVersion,POLICY);assert.ok(!('scorePolicyVersion' in learningRecord(old)));
});

test('0.18.1 actual controller submit, immutable history and best record keep policy across save; duplicate cannot charge twice',()=>{
 const c=start();checked(c,{type:'START_BATTLE'});const s=c.getState(),p=physical('I run.',1);
 for(const card of p.cards){s.activeCardIds.push(card.instanceId);s.cardInstances[card.instanceId]=card;}
 c._state=s;assignPiles(c,{sentence:p.snapshot.orderedTokens.map(t=>({cardInstanceId:t.cardInstanceId,selection:t.selectionId}))});
 const before=c.getState(),rng=structuredClone(before.rng),result=checked(c,{type:'SUBMIT'}),after=c.getState();
 assert.equal(result.resolution.versions.balance,POLICY);assert.equal(after.combat.turnsRemaining,before.combat.turnsRemaining-1);
 assert.equal(after.finale.bestAttackSnapshot.scorePolicyVersion,POLICY);assert.equal(after.finale.bestAttackSnapshot.finalPower,result.resolution.finalPower);
 assert.equal(after.stats.history[0].versions.balance,POLICY);assert.deepEqual(after.rng,rng);assert.equal(c.dispatch({type:'SUBMIT'}).ok,false);assert.deepEqual(c.getState(),after);
 assert.equal(validateRunState(after,registry),true);assert.deepEqual(new RunController({profile,initialState:after}).getState(),after);
 const mismatch=structuredClone(after);mismatch.stats.history[0].versions.balance='balance.0.10.2';assert.throws(()=>validateRunState(mismatch,registry),/polish policy/);
 const missing=structuredClone(after);delete missing.wordPolishPolicy;delete missing.contentManifest.wordPolishPolicy;assert.throws(()=>validateRunState(missing,registry),/polish policy/);
});

test('0.18.1 shop/reward/display use actual 20→35→55; cost 8, once-only, RNG and OPERATION +1 stay unchanged',()=>{
 const run=start().getState();run.progress={stageId:'stage.02',roundIndex:0,battleNumber:4};run.status='STAGE_INTRO';run.milestoneIds=['STAGE1_CLEAR'];run.economy.gold=100;createShop(run);run.status='SHOP';assert.equal(run.entryGrants['stage.02'],undefined);
 const id=run.activeCardIds.find(id=>cardKind(run.cardInstances[id],run.version)==='WORD'),card=run.cardInstances[id];card.polishLevel=1;
 const model=cardModel(card,null,run.version,run.wordPolishPolicy);assert.equal(cardDisplayScore(model),20);assert.equal(polishPreview(model),'카드 점수 20 → 35');
 const rng=structuredClone(run.rng),gold=run.economy.gold,r=useShopService(run,run.shop.shopId,'POLISH',{targetCardInstanceId:id});
 assert.equal(r.ok,true);assert.deepEqual([r.rewardEffect.beforeScore,r.rewardEffect.afterScore],[20,35]);assert.equal(run.economy.gold,gold-8);assert.deepEqual(run.rng,rng);
 const once=structuredClone(run);assert.equal(useShopService(run,run.shop.shopId,'POLISH',{targetCardInstanceId:id}).ok,false);assert.deepEqual(run,once);
 run.status='REWARD';run.reward={offerId:'polish.reward',battleNumber:4,type:'CARD_ENHANCE',resolved:false,choices:[{choiceId:'polish.choice',cardInstanceId:id}],skipGold:2};
 const reward=resolveReward(run,run.reward.offerId,'polish.choice');assert.equal(reward.ok,true);assert.deepEqual([reward.rewardEffect.beforeScore,reward.rewardEffect.afterScore],[35,55]);assert.equal(card.polishLevel,3);assert.equal(canPolish(card,run.version),false);
 assert.equal(cardDisplayScore(cardModel(card,null,run.version,POLICY)),55);assert.deepEqual(run.rng,rng);
 const done=structuredClone(run);assert.equal(resolveReward(run,run.reward.offerId,'polish.choice').ok,false);assert.deepEqual(run,done);
 const op={instanceId:'operation',cardDefId:'card.operation.supply',polishLevel:0,specialEffectId:null};run.cardInstances[op.instanceId]=op;run.activeCardIds.push(op.instanceId);run.status='SHOP';run.shop.services.POLISH.used=false;
 const operation=useShopService(run,run.shop.shopId,'POLISH',{targetCardInstanceId:op.instanceId});assert.equal(operation.ok,true);assert.equal(operation.rewardEffect.beforeOperation.requestedCount,2);assert.equal(operation.rewardEffect.afterOperation.requestedCount,2);assert.equal(operation.rewardEffect.afterOperation.afterUseDestination,'DISCARD');assert.equal(op.polishLevel,1);assert.equal(canPolish(op,run.version),false);assert.ok(!('beforeScore' in operation.rewardEffect));
});

test('0.18.1 new-policy Fate receipts replay +3 and INVALID_CORE, reject altered policy without rewriting old receipts',()=>{
 const {c,slots}=assignedCorridor({version:'0.14.0',sentences:['Seeing you, I smiled.'],polish:3});const s=c.getState();s.wordPolishPolicy=POLICY;s.contentManifest.wordPolishPolicy=POLICY;c._state=s;
 assignPiles(c,{sentence:slots[0]});checked(c,{type:'SET_COMMA',afterCardInstanceId:slots[0][1].cardInstanceId});
 const result=checked(c,{type:'SUBMIT'}).resolution;assert.equal(result.versions.balance,POLICY);assert.equal(result.wordPolishPolicy,POLICY);assert.equal(validateClauseThreadsRun(c.getState()),true);
 assert.equal(validateRunState(c.getState(),registry),true);assert.equal(c.getState().combat.clauseThreadReceipts[0].wordPolishPolicy,POLICY);
 const bad=c.getState();delete bad.combat.clauseThreadReceipts[0].wordPolishPolicy;assert.throws(()=>validateClauseThreadsRun(bad),/receipt chain/);
 const current=c.getState(),p=physical('the book.'),zero=resolveAttack({analysis:p.analysis,cards:p.cards,sentenceSnapshot:p.snapshot,enemy:current.combat.enemyState,stage:stageForRun(current),attackId:'zero',runId:current.runId,battleId:current.combat.enemyState.id,policyVersion:current.version,wordPolishPolicy:POLICY,comboEligibility:comboEligibility(current)});
 assert.equal(zero.finalPower,0);assert.equal(zero.versions.balance,POLICY);assert.equal(clauseThreadReceipt(zero).wordPolishPolicy,POLICY);
 const historical={version:'0.14.0',contentManifest:{},stats:{history:[]}};assert.equal(validateWordPolishPolicy(historical),true);
});

test('0.18.1 same physical sentence comparison: early/middle/late/finale are arithmetic probes, not natural win rates',t=>{
 const rows=[];
 for(const [stageId,round]of [['stage.01',0],['stage.05',0],['stage.10',0],['stage.final',2]]){
  const p=physical('I give you a book.',3),input={analysis:p.analysis,cards:p.cards,sentenceSnapshot:p.snapshot,policyVersion:'0.14.0',stage:stageForRun({version:'0.14.0',progress:{stageId}}),enemy:getEncounter(stageId,round,'0.14.0'),equippedRunes:[{instanceId:'topaz',runeId:'rune.svoo',level:2}]};
  const old=resolveAttack(input),now=resolveAttack({...input,wordPolishPolicy:POLICY});
  assert.equal(old.status,'VALID');assert.equal(now.status,'VALID');assert.equal(old.scoreTimeline.filter(e=>e.phase==='CARD_BASE').reduce((n,e)=>n+e.operand,0),125);assert.equal(now.scoreTimeline.filter(e=>e.phase==='CARD_BASE').reduce((n,e)=>n+e.operand,0),275);
  assert.ok(now.finalPower>old.finalPower);assert.deepEqual(now.analysis,old.analysis);
  rows.push({stageId,hp:input.enemy.hp,oldPower:old.finalPower,newPower:now.finalPower,oldHpLoss:old.actualHpLoss,newHpLoss:now.actualHpLoss});
 }
 t.diagnostic(JSON.stringify(rows));
});
