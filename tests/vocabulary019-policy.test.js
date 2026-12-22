import test from 'node:test';
import assert from 'node:assert/strict';
import {RunController} from '../src/game/runController.js';
import {RunController as LegacyController} from './helpers/legacy-0186-controller.js';
import {registryForVersion} from '../src/data/language/index.js';
import {generateStarterDeck,validateStarterDeck,allStarterCards} from '../src/game/deck.js';
import {newProfile,validateRunState,canSaveRun} from '../src/services/localStore.js';
import {eligibleRewardCards,createRewardOffer,resolveReward} from '../src/game/rewards.js';
import {grantStage2Entry,createShop,buyShopItem} from '../src/game/shop.js';
import {grantStage5Entry} from '../src/game/wishDesert.js';
import {tutorialCommand,tutorialCardId as id} from '../src/game/guidedTutorial.js';
import {VOCABULARY_POLICY,SUPPLY_EXCLUDED_019} from '../src/data/vocabularyPolicy.js';
import {CLAUSE014_VERSIONS,VOCABULARY019_VERSIONS} from '../src/contracts.js';
import {cardDefinition} from '../src/data/cardCatalog.js';
import {snapshotFromText} from '../src/engine/grammar/index.js';

const modern=registryForVersion('0.19.0'),old=registryForVersion('0.14.0');
const modes=['BEGINNER','STANDARD','ADVANCED','FREE'];
const checked=(c,cmd)=>{const r=c.dispatch(cmd);assert.equal(r.ok,true,cmd.type+': '+r.message+' '+JSON.stringify(r.analysis?.diagnostics));return r;};
function start({Controller=RunController,mode='BEGINNER',seed='v019.policy',guided=false}={}){
 const c=new Controller({profile:{...newProfile('Vocabulary policy QA'),...(guided?{}:{guidedTutorialCompletedVersion:'0.2.1'})}});
 checked(c,{type:'NEW_RUN',config:{seed,vocabularyMode:mode}});return c;
}
const defs=d=>d.activeCardIds.map(id=>d.cardInstances[id].cardDefId);

for(const mode of modes)test(`0.19 ${mode}: 100 seeds preserve 28/POS/witness/copies and deterministic deck+RNG`,()=>{
 const observed=new Set();
 for(let seed=0;seed<100;seed++){
  const options={version:'0.19.0',vocabularyMode:mode,seed:`v019.matrix.${seed}`},a=generateStarterDeck(options),b=generateStarterDeck(options);
  assert.deepEqual(a,b);const v=validateStarterDeck(a);assert.deepEqual(v.errors,[],mode+' '+seed);
  assert.deepEqual(v.counts,{NOUN:6,PRONOUN:4,VERB:8,ADJECTIVE:3,ADVERB:2,DETERMINER:3,PREPOSITION:2});
  assert.deepEqual(new Set(v.witnesses.map(x=>x.frameId)),new Set(['frame.sv','frame.svc.adj','frame.svc.np','frame.svo']));
  for(const id of defs(a)){observed.add(id);assert.ok(![...SUPPLY_EXCLUDED_019,'card.look','card.room','card.picture','card.help'].includes(id));}
 }
 const candidates=allStarterCards('0.19.0');
 for(const lemma of ['clean','dream','family','honest','soon','bright','simple','skill','solution','patience'])assert.ok(candidates.some(c=>c.id==='card.'+lemma));
 for(const lemma of ['buy','meet','teach','bring','lend','invite','accept','admire','reject','reduce','achieve','expect'])assert.ok(!candidates.some(c=>c.id==='card.'+lemma));
 assert.ok(observed.size>30);
});

test('0.19 freezes only language/generator; rejects unknown and mismatched policy/manifest/trace',()=>{
 const c=start(),s=c.getState();assert.equal(s.version,'0.14.0');assert.equal(s.vocabularyPolicy,VOCABULARY_POLICY);
 assert.deepEqual(s.contentVersions,VOCABULARY019_VERSIONS);
 for(const [key,value]of Object.entries(CLAUSE014_VERSIONS))if(!['language','generator'].includes(key))assert.equal(s.contentVersions[key],value);
 assert.equal(validateRunState(s,modern),true);assert.deepEqual(new RunController({initialState:JSON.parse(JSON.stringify(s))}).getState(),s);
 for(const mutate of [s=>delete s.vocabularyPolicy,s=>delete s.contentManifest.vocabularyPolicy,s=>s.vocabularyPolicy='future',s=>s.contentVersions.language='0.14.0',s=>s.contentVersions.generator='0.12.1',s=>s.generationTrace.generatorVersion='0.12.1',s=>s.contentManifest.cardDefIds.pop(),s=>s.cardInstances[s.activeCardIds[0]].cardDefId='card.foreign']){
  const bad=structuredClone(s);mutate(bad);assert.throws(()=>validateRunState(bad,modern));
 }
});

test('0.19 reward/shop candidates are mode-independent and excluded supply cannot be granted',()=>{
 let reference;
 for(const mode of modes){
  const s=start({mode}).getState();s.eligibility.runOwnUnlocks=['pack.infinitive','pack.gerund','pack.svoc.basic','pack.comparison','pack.passive','pack.relative','pack.clauseLink'];
  const ids=eligibleRewardCards(s).map(c=>c.id).sort();if(reference)assert.deepEqual(ids,reference);reference=ids;
  for(const excluded of [...SUPPLY_EXCLUDED_019,'card.look','card.room'])assert.ok(!ids.includes(excluded));
  for(const card of modern.cards.filter(c=>!old.cardById[c.id]))assert.ok(ids.includes(card.id),'Every new word has a normal reward/shop candidate: '+card.id);
  s.status='STAGE_INTRO';s.progress={stageId:'stage.02',roundIndex:0,battleNumber:4,contentBoundary:null};s.milestoneIds=['STAGE1_CLEAR'];s.economy.gold=100;
  const before=structuredClone(s.rng);createShop(s);s.status='SHOP';assert.equal(s.entryGrants['stage.02'],undefined);assert.deepEqual(s.rng.deck,before.deck);assert.deepEqual(s.rng.reward,before.reward);
  assert.ok(s.shop.inventory.filter(i=>i.kind==='CARD').every(i=>!SUPPLY_EXCLUDED_019.includes(i.cardDefId)));
  const item=s.shop.inventory.find(i=>i.kind==='CARD');const gold=s.economy.gold;assert.equal(buyShopItem(s,s.shop.shopId,item.itemId).ok,true);assert.equal(s.economy.gold,gold-item.price);
  const once=structuredClone(s);assert.equal(buyShopItem(s,s.shop.shopId,item.itemId).ok,false);assert.deepEqual(s,once);
  const forged=structuredClone(s);const offer={offerId:'forbidden',rewardVersion:'0.6.1',type:'MIXED',choices:[{choiceId:'x',kind:'CARD',cardDefId:'card.information',rarity:modern.cardById['card.information'].rarity}],resolved:false};forged.reward=offer;
  assert.equal(resolveReward(forged,'forbidden','x').ok,false);
 }
});

test('0.19 Stage2 uses new actual SVOO bindings and Stage5 like prevents duplicate enjoy grant',()=>{
 for(const [lemma,prep]of [['buy','for'],['bring','to'],['teach','to'],['lend','to']]){
  const s=start().getState();s.activeCardIds=[];s.cardInstances={};for(const word of [lemma,'i','you','book','a']){const id='owned.'+word;s.activeCardIds.push(id);s.cardInstances[id]={instanceId:id,cardDefId:'card.'+word,polishLevel:0,specialEffectId:null};}
  s.progress={stageId:'stage.02',roundIndex:0,battleNumber:4};const rng=structuredClone(s.rng),grant=grantStage2Entry(s);
  assert.equal(grant.representativeVerbCardDefId,'card.'+lemma);assert.equal(grant.connectorCardDefId,'card.'+prep);assert.equal(grant.cardInstanceIds.length,1);assert.equal(grant.witness.found,true);
  const once=structuredClone(s);assert.deepEqual(grantStage2Entry(s),grant);assert.deepEqual(s,once);assert.deepEqual(s.rng,rng);
 }
 const s=start().getState();s.progress={stageId:'stage.05',roundIndex:0,battleNumber:18};const grant=grantStage5Entry(s);assert.ok(!grant.cardDefIds.includes('card.enjoy'));
});

test('pre-0.19 saves preserve excluded words, rarity, edit forms, revealed reward/shop and RNG',()=>{
 const c=start({Controller:LegacyController});checked(c,{type:'START_BATTLE'});const edit=c.getState();
 for(const [i,word]of [...SUPPLY_EXCLUDED_019,'card.hard','card.picture'].entries()){
  const instanceId='old.extra.'+i;edit.activeCardIds.push(instanceId);edit.cardInstances[instanceId]={instanceId,cardDefId:word,polishLevel:2,specialEffectId:null};edit.combat.drawIds.push(instanceId);
 }
 assert.equal(edit.vocabularyPolicy,undefined);assert.equal(cardDefinition('card.hard',edit).rarity,'COMMON');
 for(const state of [edit]){assert.equal(validateRunState(state,old),true);assert.deepEqual(new RunController({initialState:JSON.parse(JSON.stringify(state))}).getState(),state);}
 const reward=structuredClone(edit);reward.status='REWARD';reward.combat.enemyState.hp=0;reward.combat.phase='VICTORY';reward.combat.settled=true;reward.reward=createRewardOffer(reward,{type:'CARD_COMMON'});
 // Published offer payload and RNG survive the current controller's strict save validator.
 const rewardCopy=new RunController({initialState:JSON.parse(JSON.stringify(reward))}).getState();assert.deepEqual(rewardCopy,reward);
 const shop=start({Controller:LegacyController}).getState();shop.status='SHOP';shop.progress={stageId:'stage.02',roundIndex:0,battleNumber:4,contentBoundary:null};shop.milestoneIds=['STAGE1_CLEAR'];shop.eligibility.runOwnUnlocks=['rune.svoo'];grantStage2Entry(shop);createShop(shop);
 assert.equal(canSaveRun(shop),true);assert.equal(validateRunState(shop,old),true);assert.deepEqual(new RunController({initialState:JSON.parse(JSON.stringify(shop))}).getState(),shop);
 const again=start({Controller:LegacyController}).getState();assert.deepEqual(again.rng,start({Controller:LegacyController}).getState().rng);
});

test('pre-0.19 actual attack receipt and best sentence remain byte-identical on current save/load',()=>{
 const c=start({Controller:LegacyController});checked(c,{type:'START_BATTLE'});const s=c.getState(),tokens=snapshotFromText('I work hard.',{registry:old}).orderedTokens;
 for(const [i,t]of tokens.entries()){const instanceId='legacy.attack.'+i;s.activeCardIds.push(instanceId);s.cardInstances[instanceId]={instanceId,cardDefId:t.cardDefId,polishLevel:2,specialEffectId:null};s.combat.handIds.push(instanceId);}
 c._state=s;
 for(const [i,t]of tokens.entries()){const cardId='legacy.attack.'+i;checked(c,{type:'ADD_CARD',cardId});checked(c,{type:'SET_FORM',cardId,formId:t.selectionId});}
 const attack=checked(c,{type:'SUBMIT'}).resolution;assert.equal(attack.status,'VALID');assert.equal(attack.sentenceSnapshot.languageVersion,'0.14.0');
 checked(c,{type:'FINISH_PRESENTATION',attackId:attack.attackId});const saved=c.getState(),bytes=JSON.stringify(saved);
 assert.equal(saved.vocabularyPolicy,undefined);assert.equal(saved.stats.history[0].cardScoringSnapshot.find(c=>c.cardDefId==='card.hard').rarity,'COMMON');
 const loaded=new RunController({initialState:JSON.parse(bytes)}).getState();assert.equal(JSON.stringify(loaded),bytes);assert.deepEqual(loaded.stats.history[0],attack);assert.equal(loaded.finale.bestAttackSnapshot.vocabularyPolicy,undefined);
});

const action=(c,cmd)=>checked(c,tutorialCommand(c.getState(),cmd));
function first(c){for(const cmd of [{type:'TUTORIAL_ACK'},{type:'ADD_CARD',cardId:id(0)},{type:'ADD_CARD',cardId:id(1)},{type:'ADD_CARD',cardId:id(2)},{type:'RETURN_CARD',cardId:id(0)},{type:'TUTORIAL_SELECT',cardId:id(0)},{type:'EXCHANGE',cardIds:[id(0)]},{type:'ADD_CARD',cardId:id(6)},{type:'REORDER_SENTENCE',cardId:id(6),index:0}])action(c,cmd);return action(c,{type:'SUBMIT'}).resolution;}
test('0.19 tutorial completes real actions and restores expanded normal deck/RNG; skip/restart/exit remain safe',()=>{
 for(const end of ['COMPLETE','SKIP_TUTORIAL','TUTORIAL_RESTART','TUTORIAL_EXIT']){
  const c=start({guided:true,mode:'ADVANCED',seed:'019-smoke'}),parked=c.getState().tutorialSession.parked;
  assert.ok(defs(parked).some(id=>['card.justice','card.purpose','card.healthy'].includes(id)));assert.equal(validateRunState(c.getState(),modern),true);
  checked(c,{type:'START_BATTLE'});const a=first(c);assert.equal(a.status,'VALID_WITH_ISSUES');assert.equal(a.analysis.issues[0].code,'SUBJECT_VERB_AGREEMENT');assert.equal(a.finalPower,56);
  if(end==='COMPLETE'){
   action(c,{type:'FINISH_PRESENTATION',attackId:a.attackId});action(c,{type:'TUTORIAL_ACK'});for(const i of [7,8,9])action(c,{type:'ADD_CARD',cardId:id(i)});
   action(c,{type:'PREPARE'});action(c,{type:'ADD_CARD',cardId:id(10),index:1});action(c,{type:'TUTORIAL_FORM_OPEN',cardId:id(10)});action(c,{type:'SET_FORM',cardId:id(10),formId:'form.run.third'});
   const b=action(c,{type:'SUBMIT'}).resolution;assert.equal(b.status,'VALID');assert.equal(b.finalPower,133);action(c,{type:'FINISH_PRESENTATION',attackId:b.attackId});action(c,{type:'TUTORIAL_ACK'});
   const s=c.getState();assert.equal(s.status,'REWARD');assert.deepEqual(s.cardInstances,parked.cardInstances);assert.deepEqual(s.activeCardIds,parked.activeCardIds);for(const stream of ['deck','shop','encounter'])assert.deepEqual(s.rng[stream],parked.rng[stream]);assert.equal(validateRunState(s,modern),true);
  }else{
   action(c,{type:end,confirmed:true,commandId:end});const s=c.getState();assert.equal(s.economy.gold,0);assert.equal(s.stats.attacks,0);
   if(end==='TUTORIAL_RESTART')assert.deepEqual(s.tutorialSession.parked,parked);else assert.deepEqual(s.cardInstances,parked.cardInstances);
   assert.equal(validateRunState(s,modern),true);
  }
 }
});
