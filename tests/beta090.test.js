import test from 'node:test';
import assert from 'node:assert/strict';
import fixture from './fixtures/beta090.json' with {type:'json'};
import {start,submit} from './helpers/grammar0244.js';
import {checked,grantOperation,assignPiles} from './helpers/waterways-state.js';
import {freezePreBeta} from './helpers/pre-beta.js';
import {validateRunState} from '../src/services/localStore.js';
import {registryForVersion,makeToken} from '../src/data/language/index.js';
import {operationSpec} from '../src/data/operationSpec.js';
import {operationAvailability} from '../src/game/operations.js';
import {operationTargetIds} from '../src/game/operationResolution.js';
import {canPolish,cardDefinition} from '../src/data/cardCatalog.js';
import {victoryGold,drawNextTurn} from '../src/game/turnResources.js';
import {deriveCombatRules} from '../src/engine/runes.js';
import {analyzeSentence,snapshotFromText} from '../src/engine/grammar/index.js';
import {RunController} from '../src/game/runController.js';
import {guaranteeOperations} from '../src/game/openingOperations.js';

const policy=start().getState(),language=registryForVersion(policy);
const saved=s=>validateRunState(JSON.parse(JSON.stringify(s)),language);
const clone=structuredClone;
function equip(c,levels){
 const s=c.getState();
 for(const [key,level]of Object.entries(levels)){
  const instanceId='owned.'+key;
  s.runes.orderedInstanceIds.push(instanceId);
  s.runes.instances[instanceId]={runeId:'rune.'+key,instanceId,level};
 }
 s.combat=null;c._beginBattle(s);c._state=s;return s;
}
function add(s,key,level=0){
 const instanceId='added.'+s.activeCardIds.length;
 s.cardInstances[instanceId]={instanceId,cardDefId:'card.'+key,polishLevel:level,specialEffectId:null};
 s.activeCardIds.push(instanceId);return instanceId;
}
function arrange(kind,level){
 const c=start(),sourceCardId=grantOperation(c,kind,level);
 const s=c.getState(),cost=add(s,'operation.supply');
 const first='to like that with show help dream and but good good good'.split(' ').map(key=>add(s,key));
 const discard=[add(s,'book',2),add(s,'book',1),add(s,'operation.search')];
 c._state=s;
 assignPiles(c,{hand:[sourceCardId,cost],draw:[...first,...policy.activeCardIds],discard});
 const before=c.getState(),available=operationAvailability(before,sourceCardId);
 const command={type:'USE_OPERATION',sourceCardId,commandId:'use.1',expectedRevision:before.revision,battleId:before.combat.enemyState.id};
 if(available.spec.extraCost)command.costCardId=cost;
 if(available.spec.selectionMode==='DIRECT'){
  const opened=checked(c,{type:'OPEN_OPERATION',sourceCardId});
  command.targetCardIds=(kind==='retrieve'?discard.slice(0,2).reverse():first).slice(0,opened.actualCount);
  assert.deepEqual(c.getState(),before);
 }
 return {c,before,command,cost,first,discard};
}
function settle(c,command){
 const e=checked(c,command).operationEffect;
 assert.equal(c.dispatch(command).ok,false);
 checked(c,{type:'FINISH_OPERATION',effectId:e.effectId});
 assert.equal(c.dispatch(command).ok,false);assert.ok(saved(c.getState()));
 return e;
}
for(const row of fixture.operations)test('beta movement & replay '+row.name+' +'+row.level,()=>{
 const {c,before,command,first,cost}=arrange(row.id.split('.').at(-1),row.level);
 const source=before.cardInstances[command.sourceCardId],def=cardDefinition(source,before);
 assert.equal(canPolish(source,before),row.level<row.maxPolish);
 assert.deepEqual([def.price,def.rarity,def.nameKo],[row.price,row.grade,row.name]);
 if(command.targetCardIds){
  assert.equal(c.dispatch({type:'PREPARE'}).ok,false);
  for(const change of [{expectedRevision:0},{battleId:'stale'},{targetCardIds:[cost]},...(row.extraCost?[{costCardId:first[0]}]:[])]){
   assert.equal(c.dispatch({...command,...change}).ok,false);assert.deepEqual(c.getState(),before);
  }
  checked(c,{type:'CANCEL_OPERATION'});assert.deepEqual(c.getState(),before);
 }
 const e=settle(c,command);
 assert.equal(e.actualDrawCount,row.requestedCount);assert.equal(e.postUseDestination,row.afterUse);
 if(row.mode!=='RANDOM')assert.deepEqual(e.before.rng,e.after.rng);
 if(row.mode==='DIRECT')assert.deepEqual(e.drawnCardIds,command.targetCardIds);
 const expected={PREPOSITION:[0,1,3],CONNECTOR:[2,7,8],NOUN_PRONOUN:[4,5,6],VERB:[1,4,5],ADJECTIVE:[9,10,11]};
 if(row.mode==='ORDERED')assert.deepEqual(e.drawnCardIds,expected[row.filter].slice(0,row.requestedCount).map(i=>first[i]));
 const dest=row.afterUse==='DISCARD'?e.after.discardIds:e.after.exhaustedIds;
 assert.ok(dest.includes(command.sourceCardId));assert.ok(!e.drawnCardIds.includes(command.sourceCardId));
 if(row.extraCost)assert.equal(e.after.discardIds[row.afterUse==='DISCARD'?1:0],cost);
 const ids=['drawIds','discardIds','handIds','exhaustedIds','shatteredTemporaryIds'].flatMap(k=>e.after[k]);
 assert.deepEqual(ids.sort(),[...before.activeCardIds].sort());
 assert.deepEqual(c.getState().combat.turnsRemaining,before.combat.turnsRemaining);
 assert.equal(c.getState().combat.exchangesRemaining,before.combat.exchangesRemaining);
 for(const mutate of [e=>e.actualDrawCount++,e=>e.postUseDestination='HAND',e=>e.targetCardIds.push(cost),e=>e.costCardId=row.extraCost?null:cost]){
  const bad=c.getState();mutate(bad.combat.operationHistory[0]);assert.throws(()=>saved(bad));
 }
});

test('beta direct costs and targets cannot use restricted zones or sealed copies',()=>{
 const {c,command}=arrange('exchange',2);
 checked(c,{type:'CANCEL_OPERATION'});
 const s=c.getState(),other=s.combat.drawIds[1];
 s.combat.enemyState.bossMechanic={id:'TURN_HAND_SEAL',sealedCardId:other,sealedForTurnIndex:s.combat.turnIndex};
 const obstacle=add(s,'obstacle.blackDust'),dead=add(s,'too'),used=add(s,'operation.search');
 s.cardInstances[obstacle].temporary={source:'DUST'};
 s.combat.exhaustedIds.push(used);s.combat.shatteredTemporaryIds=[dead];
 const slot=s.combat.drawIds[2];
 c._state=s;
 const before=assignPiles(c,{hand:[command.sourceCardId,command.costCardId,obstacle,other],
  sentence:[{cardInstanceId:slot,selection:null}]});
 assert.deepEqual(operationAvailability(before,command.sourceCardId).costs,[command.costCardId]);
 for(const id of [obstacle,other,dead,slot,used]){
  assert.equal(c.dispatch({...command,costCardId:id}).ok,false);
  assert.deepEqual(c.getState(),before);
 }
 const only=arrange('exchange',2);
 const noSwaps=only.before;noSwaps.combat.exchangesRemaining=0;only.c._state=noSwaps;
 const e=settle(only.c,only.command);
 assert.equal(only.c.getState().combat.exchangesRemaining,0);assert.deepEqual(e.drawnCardIds,only.command.targetCardIds);
});

test('beta unpolished direct cards do not reserve a slot and discard alone does not feed a search',()=>{
 for(const kind of ['search','exchange','prepositionSearch','verbSearch','nounSearch']){
  const c=start(),src=grantOperation(c,kind,0),s=equip(c,{});
  assert.equal(s.combat.openingTrace.operations,undefined);
  const hand=[src,policy.activeCardIds[0]],discard=policy.activeCardIds.slice(1);
  const none=assignPiles(c,{hand,discard});
  assert.equal(operationAvailability(none,src).ok,false);
  assert.equal(c.dispatch({type:'OPEN_OPERATION',sourceCardId:src}).ok,false);
  assert.deepEqual(c.getState(),none);
 }
});
test('beta preposition filter is exactly the nine registered words, including functional to',()=>{
 const ids=language.cards.map(c=>c.id),cards=Object.fromEntries(ids.map(id=>[id,{cardDefId:id}]));
 const spec=operationSpec('card.operation.prepositionSearch',0,'PERMANENT',policy);
 assert.deepEqual(operationTargetIds({drawIds:ids},cards,policy,spec).sort(),[...fixture.prepositionSearchIds].sort());
});
test('beta full hand, two identical words, zero costs, duplicate and missing targets',()=>{
 const {c,before,command,discard}=arrange('retrieve',2);
 const {sourceCardId}=command;
 assert.equal(c.dispatch({...command,targetCardIds:[discard[1],discard[1]]}).ok,false);
 assert.deepEqual(c.getState(),before);checked(c,{type:'CANCEL_OPERATION'});
 for(const [n,candidates,total]of [[6,0,0],[6,1,1],[9,2,2],[10,2,1]]){
  const state=assignPiles(c,{hand:[sourceCardId,...policy.activeCardIds.slice(0,n-1)],discard:discard.slice(0,candidates)});
  assert.equal(operationAvailability(state,sourceCardId).actualDrawCount??0,total);
 }
 const e=settle(c,{...command,targetCardIds:[discard[1]]});assert.equal(e.after.handIds.length,10);
 const a=arrange('exchange',2);checked(a.c,{type:'CANCEL_OPERATION'});
 const none=assignPiles(a.c,{hand:[a.command.sourceCardId]});
 assert.equal(operationAvailability(none,a.command.sourceCardId).ok,false);
 const exhausted=assignPiles(a.c,{hand:[a.command.sourceCardId,a.cost],draw:[],discard:policy.activeCardIds});
 assert.equal(operationAvailability(exhausted,a.command.sourceCardId).ok,false);
});
test('beta guaranteed opening prioritises +2, maintains witness and replay',()=>{
 const c=start(),a=grantOperation(c,'search',1),b=grantOperation(c,'search',2),d=grantOperation(c,'exchange',2);
 const s=equip(c,{openingHand:1,handSize:1,malachite:3});
 assert.deepEqual(s.combat.openingTrace.operations.map(r=>r.id),[b,d]);
 assert.ok(s.combat.handIds.includes(b)&&s.combat.handIds.includes(d));
 assert.equal(s.combat.handIds.length,s.combat.rulesSnapshot.initialHand);
 assert.ok(s.combat.openingTrace.witnessSlots.every(t=>s.combat.handIds.includes(t.cardInstanceId)));
 assert.deepEqual(new RunController({initialState:s}).getState(),s);assert.ok(saved(s));
 const witness=s.combat.openingTrace.witnessSlots;
 const piles={handIds:witness.map(t=>t.cardInstanceId),drawIds:[a,d,b],openingTrace:{witnessSlots:witness,shuffleOrder:[a,d,b]}};
 guaranteeOperations(s,piles);
 assert.ok(piles.openingTrace.operations.every(r=>!r.guaranteed));assert.deepEqual(piles.drawIds,[b,d,a]);
});
test('beta 56 settlements and 1060 draws use committed rules, real deck and legal reshuffle',()=>{
 const rules=level=>deriveCombatRules(undefined,'traveler',1,level?['taaffeite','malachite'].map(k=>({runeId:'rune.'+k,level})):[],{version:policy.version,policy});
 assert.equal(fixture.gold.length,56);assert.equal(fixture.draw.length,1060);
 for(const [boss,level,used,limit,remaining,paid,base,bonus,total]of fixture.gold){
  const snap=rules(level);assert.equal(snap.turnLimit,limit);
  const r=victoryGold(policy.version,boss?'REGIONAL_BOSS':'NORMAL',snap,snap.turnLimit-used,'settlement');
  assert.deepEqual([r.turnsRemaining,r.paidRemaining??remaining,r.baseGold,r.taaffeiteVictoryGold??0,r.totalGold],[remaining,paid,base,bonus,total]);
 }
 for(const [level,hand,handLimit,n,count,extra,after]of fixture.draw){
  const ids=Array.from({length:n},(_,i)=>'copy.'+i);
  const c={rulesSnapshot:{...rules(level),handLimit},handIds:policy.activeCardIds.slice(0,hand),drawIds:ids.slice(0,1),discardIds:ids.slice(1)};
  const draw=drawNextTurn(c,policy.version,clone(policy.rng.deck));
  assert.deepEqual([draw.ids.length,draw.bonus.length,c.handIds.length],[count,extra,after]);
 }
});
for(const level of [1,2,3])test('beta rune level '+level+' attack, turn, reordering and restore',()=>{
 const c=start(),before=equip(c,{taaffeite:level,malachite:level});
 assert.equal(before.combat.turnsRemaining,level===3?8:7);assert.equal(before.combat.handIds.length,6);
 const result=checked(c,{type:'PREPARE'});assert.equal(result.bonusDrawIds.length,1);
 assert.equal(c.getState().combat.handIds.length,10);assert.ok(saved(c.getState()));
 checked(c,{type:'REORDER_RUNES',instanceIds:[...before.runes.orderedInstanceIds].reverse()});
 assert.deepEqual(c.getState().combat.rulesSnapshot,before.combat.rulesSnapshot);
 const ordinary=submit('I run.').r;
 assert.equal(submit('I run.',c).r.finalPower,ordinary.finalPower);
});
test('beta actual victory on extra turns, idempotent, last non-winning turn loses',()=>{
 for(const used of [4,6,7,8,9]){
  const c=start();equip(c,{taaffeite:3});
  for(let i=1;i<used;i++)checked(c,{type:'PREPARE',confirmed:true});
  if(used===9){assert.equal(c.getState().status,'DEFEAT');assert.equal(c.getState().economy.gold,0);continue;}
  const {r,saved:s}=submit('I like games like this.',c);
  assert.equal(s.status,'REWARD');assert.equal(s.economy.gold,used===4?5:3);assert.equal(s.settlementIds.length,1);
  assert.equal(c.dispatch({type:'FINISH_PRESENTATION',attackId:r.attackId}).ok,false);assert.deepEqual(c.getState(),s);
 }
});
function parse(text,selection){
 const s=snapshotFromText(text,{registry:language});
 for(const [i,t] of s.orderedTokens.entries())if(t.cardDefId==='card.like'&&selection)
  s.orderedTokens[i]=makeToken(t.cardInstanceId,t.cardDefId,'form.like.'+selection,i,language);
 return analyzeSentence(s,language);
}
test('beta like auto, locks, separate copies and immutable receipts',()=>{
 const roles=a=>a.resolvedTokenRoles.filter(r=>r.selectedLexemeId?.startsWith('lex.like.')).map(r=>r.selectedPos);
 assert.deepEqual(roles(parse('I like games like this.')),['VERB','PREPOSITION']);
 assert.equal(parse('I like music.','preposition').status==='VALID',false);
 assert.equal(parse('He is like me.','present').status==='VALID',false);
 assert.deepEqual(roles(parse('He is like me.','preposition')),['PREPOSITION']);
 assert.deepEqual(roles(parse('I have a friend like you.','present')),['VERB']);
 const {saved:s}=submit('I like games like this.');
 assert.deepEqual(s.finale.bestAttackSnapshot.submittedTokens.filter(t=>t.resolvedRole).map(t=>t.resolvedLexemeId),['lex.like.verb','lex.like.preposition']);
 for(const change of [r=>r.sentenceSnapshot.orderedTokens[1].selectionId='form.like.preposition',
  r=>r.analysis.resolvedTokenRoles[1].role='SUBJECT',r=>r.sentenceSnapshot.orderedTokens[3].cardInstanceId=r.sentenceSnapshot.orderedTokens[1].cardInstanceId]){
  const bad=clone(s);change(bad.stats.history[0]);assert.throws(()=>saved(bad));
 }
});
test('beta legacy search +1 stays reusable and old pricing survives saves',()=>{
 const c=start(),source=grantOperation(c,'search',1),s=freezePreBeta(c.getState());
 assert.equal(cardDefinition('card.operation.supply',s).price,10);assert.equal(cardDefinition('card.like',s).rarity,'COMMON');
 c._state=s;const before=assignPiles(c,{hand:[source]});
 const e=settle(c,{type:'USE_OPERATION',sourceCardId:source,commandId:'legacy',targetCardId:before.combat.drawIds[0],expectedRevision:before.revision,battleId:before.combat.enemyState.id});
 assert.ok(e.after.discardIds.includes(source));assert.ok(!e.betaPolicy);
});

test('beta direct choices can return through real draw, never the same command or their own effect',()=>{
 for(const type of ['exchange','search','retrieve']){
  const c=start(),source=grantOperation(c,type,2),s=c.getState();
  const words=s.activeCardIds.filter(x=>x!==source);
  s.combat.exchangesRemaining=0;
  c._state=s;
  const take=type==='retrieve'?words.slice(0,2):[words[0]],cost=words[2];
  // Legal compact deck with a reshuffle on the next turn.
  const extra=type==='retrieve'?[words[3]]:words.slice(3,5);
  s.activeCardIds=[source,cost,...take,...extra];
  for(const id of words)if(!s.activeCardIds.includes(id))delete s.cardInstances[id];
  s.combat.openingTrace.witnessSlots=[];s.combat.openingTrace.guaranteed=false;
  c._state=s;
  assignPiles(c,{hand:[source,cost,...extra],draw:type==='retrieve'?[]:take,discard:type==='retrieve'?take:[]});
  const use=(serial,targetCardIds,costCardId)=>{
   const before=c.getState();
   checked(c,{type:'OPEN_OPERATION',sourceCardId:source});
   return settle(c,{type:'USE_OPERATION',commandId:serial,expectedRevision:before.revision,sourceCardId:source,
    battleId:before.combat.enemyState.id,targetCardIds,...(type==='exchange'?{costCardId}:{})});
  };
  const a=use('first',take,cost);
  assert.ok(a.after.discardIds.includes(source));
  checked(c,{type:'PREPARE'});
  assert.ok(c.getState().combat.handIds.includes(source));
  assignPiles(c,{hand:[source,cost],discard:type==='retrieve'?take:[]});
  const b=use('second',take,cost);
  assert.notEqual(b.effectId,a.effectId);
  assert.equal(c.getState().combat.operationHistory.length,2);
 }
});

test('beta complementary WH, governed phrases, tense and person contrast without reusing a fixture lookup',()=>{
 for(const [valid,invalid] of [
  ['Who did they run to school with','Who did they ran to school with'],
  ['Who does she play games with today','Who does she plays games with today'],
  ['I know who they work with','I know who do they work with'],
  ['My friends are like her','My friends is like her'],
  ['He feels like reading books','He feels like to read books'],
  ['She liked a book like this','She liked a book like he'],
  ['What did he look like','What did he looked like'],
  ['They like to read books','They like to reads books']
 ]){
  assert.equal(parse(valid).status,'VALID',valid);
  const error=parse(invalid);
  assert.ok(['INVALID_CORE','VALID_WITH_ISSUES'].includes(error.status)&&error.issues.length,invalid);
 }
});
