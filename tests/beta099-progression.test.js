import {test} from 'node:test';
import assert from 'node:assert/strict';
import {STARTER_DECKS} from '../src/data/starterDecks.js';
import {comboEligibility,progressionEligibility,SCORE_PACKS} from '../src/engine/comboEligibility.js';
import {battleLearningGuide} from '../src/data/battleLearningGuide.js';
import {eligibleRewardCards,resolveReward} from '../src/game/rewards.js';
import {start,send,resume} from './helpers/starter096.js';
import {chooseEntry} from './helpers/shop-flow-state.js';
import {as098} from './helpers/pre-beta.js';
import {shop099} from './helpers/shop099.js';
import {snapshotFromText} from '../src/engine/grammar/index.js';
import {registryForVersion} from '../src/data/language/index.js';

const permanent=s=>s.activeCardIds.map(id=>s.cardInstances[id].cardDefId);
const temporary=s=>(s.combat.temporaryCardIds??[]).map(id=>s.cardInstances[id].cardDefId);
const gated=['card.and','card.because','card.if','card.who','card.which','card.that','card.whether','card.can'];

test('099 G01 · policy opens scoring but not cards, even after loading old traveler opener',()=>{
 const c=start('traveler');
 const old=start('traveler');old._state=as098(old.getState());
 for(const run of [old,c]){send(run,'START_BATTLE');resume(run);}
 const now=c.getState(),past=old.getState();
 for(const key of ['rng','entryGrants','activeCardIds','cardInstances','runes','openingFrames'])
  assert.deepEqual(now[key],past[key],key);
 assert.deepEqual(now.combat.handIds,past.combat.handIds);
 assert.equal(now.combat.commaUnlocked,false);
 assert.ok(!permanent(now).some(id=>gated.includes(id)));
 assert.deepEqual(eligibleRewardCards(now).map(r=>r.id),eligibleRewardCards(past).map(r=>r.id));
 assert.deepEqual(comboEligibility(now).unlocks,SCORE_PACKS);
 assert.deepEqual(progressionEligibility(now).unlocks.filter(id=>id.startsWith('pack.')),[]);
 assert.ok(!comboEligibility(past).unlocks.includes('pack.corridor'));
});

for(const connector of ['and','because'])test('099 G02 · storyteller uses physical '+connector+' and one link rune at #1',()=>{
 const c=start('storyteller',{seed:'beta099'});
 // Only the rune is assigned. Use the real opener, preparation and exchange.
 c._state.runes.orderedInstanceIds=['qa.lapis'];
 c._state.runes.instances['qa.lapis']={runeId:'rune.clauseLink',level:1,instanceId:'qa.lapis'};
 send(c,'START_BATTLE');
 const s=c.getState(),available=[...s.activeCardIds];
 const tokens=snapshotFromText('I am young '+connector+' you are kind.',{registry:registryForVersion(s)}).orderedTokens;
 const ids=tokens.map(t=>{
  const i=available.findIndex(id=>s.cardInstances[id].cardDefId===t.cardDefId);
  assert.ok(i>=0,t.cardDefId);
  return available.splice(i,1)[0];
 });
 while(true){
  const a=c.getState().combat,cardIds=a.handIds.filter(id=>!ids.includes(id));
  if(ids.every(id=>a.handIds.includes(id)))break;
  if(a.turnsRemaining>1&&a.handIds.length<9)send(c,'PREPARE');
  else send(c,'EXCHANGE',{cardIds});
 }
 for(const [i,cardId] of ids.entries()){
  send(c,'ADD_CARD',{cardId});
  send(c,'SET_FORM',{cardId,formId:tokens[i].selectionId});
 }
 const {resolution:r}=send(c,'SUBMIT');
 assert.equal(r.status,'VALID');
 assert.ok(r.analysis.grammarHits.some(h=>h.tag==='LINK.CLAUSE'));
 assert.equal(r.scoreTimeline.filter(e=>e.sourceId==='rune.clauseLink'&&e.runeInstanceId==='qa.lapis').length,1);
 send(c,'FINISH_PRESENTATION',{attackId:r.attackId});
 resume(c);
});

test('099 G03 · first boss can award unreal and participial runes before material unlocks',()=>{
 for(const [seed,runeId] of [['stage1.4','rune.moonstone'],['stage1.10','rune.unrealPresent']]){
  for(const runes of [{},{adverbs:1,sv:2,svc:1}]){
   const c=shop099({seed,runes,reward:true}),s=c.getState();
   const chosen=s.reward.choices.find(x=>x.runeId===runeId);
   assert.ok(chosen);
   send(c,'CHOOSE_REWARD',{choiceId:chosen.choiceId,offerId:s.reward.offerId,replaceRuneInstanceId:s.runes.orderedInstanceIds[0]});
   const a=c.getState();
   assert.equal(a.runes.instances[a.runes.orderedInstanceIds[0]].runeId,runeId);
   assert.deepEqual(permanent(a),permanent(s));
   assert.equal(s.combat.commaUnlocked,false);
   assert.ok(!permanent(a).includes('card.if'));
   resume(c);
  }
 }
});

function checkComma(c,n){
 const s=c.getState();
 const [id,next]=s.combat.handIds.filter(k=>!s.cardInstances[k].cardDefId.startsWith('card.operation.'));
 send(c,'ADD_CARD',{cardId:id});
 const set={type:'SET_COMMA',afterCardInstanceId:id};
 if(n<15){
  const before=c.getState();
  assert.equal(c.dispatch(set).ok,false);
  const forgery=structuredClone(before);
  forgery.combat.punctuation.comma={afterCardInstanceId:id};
  assert.equal(c.restoreRun(forgery).ok,false);
  assert.deepEqual(c.getState(),before);
  send(c,'UNDO');
 }else{
  send(c,'SET_COMMA',set);
  send(c,'SWAP_CARDS',{sentenceCardId:id,handCardId:next});
  send(c,'REMOVE_COMMA');
  assert.equal(c.getState().combat.punctuation.comma,null);
  send(c,'UNDO');
  assert.equal(c.getState().combat.punctuation.comma.afterCardInstanceId,next);
  resume(c);
  assert.equal(c.getState().combat.punctuation.comma.afterCardInstanceId,next);
 }
 assert.deepEqual(c.getState().rng,s.rng);
}

// Victory is assigned to isolate progression, not a win-rate or attack test.
// All decks, eligibility, grants, offers, stores and support are game-generated.
function trace(deck,difficulty,legacy){
 const c=start(deck,{difficulty,seed:'099.'+deck});
 if(legacy)c._state=as098(c.getState());
 const data=[],stores=[];
 let enter=send(c,'START_BATTLE');
 for(let n=1;n<=48;n++){
  const s=c.getState();
  assert.equal(s.progress.battleNumber,n);
  assert.equal(s.status,'BATTLE');
  assert.equal(s.combat.commaUnlocked,n>=15);
  assert.equal(!!enter.commaUnlockedNow,n===15);
  if(n===1){
   assert.deepEqual(permanent(s).filter(id=>gated.includes(id)),deck==='storyteller'?['card.and','card.because']:[]);
   assert.deepEqual(temporary(s),[]);
  }
  data.push({owned:permanent(s),grants:Object.keys(s.entryGrants),temporary:temporary(s),tool:s.combat.commaUnlocked});
  if([13,14,15,16].includes(n)){
   if(deck==='traveler'&&!legacy)checkComma(c,n);
   assert.equal(battleLearningGuide(s).topics.some(t=>t.label==='if'),n>=15);
  }
  if(n<43)assert.ok(!s.eligibility.runOwnUnlocks.includes('pack.participial.active'));
  if(n===43||n===44){
   const guide=battleLearningGuide(s);
   assert.equal(guide.title,n===43?'현재분사 분사구문':'과거분사 분사구문');
   assert.equal(guide.topics.some(t=>t.label==='과거분사 분사구문'),n===44);
   assert.equal(s.eligibility.runOwnUnlocks.includes('pack.participial.passive'),n===44);
  }
  if(n===48)break;
  const won=c.getState();
  won.combat.enemyState.hp=0;
  c._settleVictory(won);
  // No fabricated boss-specific attack receipts. Advance the shop/entry
  // boundary directly through the same two functions used by SKIP_REWARD.
  assert.ok(resolveReward(won,won.reward.offerId,'SKIP').ok);
  c._afterReward(won);
  c._state=won;
  if(c._state.status==='SHOP'){
   const a=c.getState();
   assert.deepEqual(permanent(a),data.at(-1).owned);
   assert.ok(!a.entryChoice?.pending&&!a.waterwaysEntryChoice?.pending);
   const shop=a.shop;
   stores.push({n,cardStock:shop.inventory.filter(x=>x.kind==='CARD').map(x=>x.cardDefId),
    weights:shop.trace.filter(t=>t.kind==='RUNE_RARITY_DRAW').map(t=>t.weights)});
   assert.equal(!!shop.services.RUNE_UPGRADE,!legacy);
   send(c,'LEAVE_SHOP',{shopId:shop.shopId});
   if(n===12)assert.equal(!!c.getState().entryChoice?.pending,deck!=='storyteller');
   chooseEntry(c,'WHO');
  }
  if(c._state.status==='STAGE_CLEAR')send(c,'NEXT_STAGE');
  enter=send(c,c._state.status==='STAGE_INTRO'?'ENTER_STAGE':'NEXT_BATTLE');
 }
 assert.deepEqual(stores.map(x=>x.n),[3,12,22,32,42,47]);
 return {data,stores};
}
for(const deck of STARTER_DECKS)for(const difficulty of [1,2]){
 test('099 G04–07 · assigned victories, same-seed physical supply and shop weights through #48 '+deck.id+' D'+difficulty,()=>{
  assert.deepEqual(trace(deck.id,difficulty,false),trace(deck.id,difficulty,true));
 });
}
