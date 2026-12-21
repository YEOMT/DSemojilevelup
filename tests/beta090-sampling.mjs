// Explicit QA only: no live backend, progression writes or changes to production seed streams.
import assert from 'node:assert/strict';
import {start} from './helpers/grammar0244.js';
import {freezePreBeta} from './helpers/pre-beta.js';
import {createStream} from '../src/game/rng.js';
import {generateStarterDeck,createBattlePiles,VOCABULARY_MODES} from '../src/game/deck.js';
import {wordBaseScore,wordCardScore} from '../src/data/wordPolishPolicy.js';
import {selectOperation,selectDedicatedOperation} from '../src/game/operationPool.js';
import {createRewardOffer} from '../src/game/rewards.js';
import {createShop} from '../src/game/shop.js';
import {registryForVersion} from '../src/data/language/index.js';
import {cardDefinition} from '../src/data/cardCatalog.js';
const baseline=process.argv[2]?await import(new URL('../'+process.argv[2]+'/src/game/deck.js',import.meta.url)):null;
const c=start(),s=c.getState(),old=freezePreBeta(structuredClone(s)),profile=c.getProfile();
const grades=()=>({COMMON:0,UNCOMMON:0,RARE:0});
if(!process.argv.includes('--decks'))for(const [source,percent]of [['NORMAL',[55,35,10]],['BOSS',[0,50,50]],['SHOP',[20,60,20]]]){
 const shop=source==='SHOP',boss=source==='BOSS';
 s.progress={stageId:shop?'stage.02':'stage.01',battleNumber:shop?4:boss?3:1,roundIndex:boss?2:0};
 s.status='STAGE_INTRO';s.combat=null;s.milestoneIds=shop?['STAGE1_CLEAR']:[];
 const result=grades(),offered=grades(),stream=createStream('beta.conditional',source);
 let slots=0,ops=0,eligible=0,awarded=0;
 while(ops<10000){
  const item=shop?selectDedicatedOperation(s,stream,[]):selectOperation(s,'COMMON','WILDCARD',new Set(),stream,[]);
  slots++;
  if(item){result[item.rarity]++;ops++;}
 }
 for(const [i,n]of Object.values(result).entries())assert.ok(percent[i]?Math.abs(n/100-percent[i])<2:n===0);
 if(!shop)assert.ok(Math.abs(ops/slots-.2)<.02);
 const n=1000;
 for(let i=0;i<n;i++){
  s.shop=null;s.reward=null;
  const key=shop?'shop':'reward';
  s.rng[key]=createStream('beta.actual.'+source+'.'+i,key);
  const offer=shop?createShop(s):createRewardOffer(s,profile);
  const choices=offer.choices??offer.inventory;
  const cards=choices.filter(x=>x.cardDefId?.startsWith('card.operation.'));
  assert.ok(shop?cards.length===1:cards.length<=1);
  eligible+=shop?1:offer.trace.filter(e=>e.kind==='CARD_KIND_DRAW').length;
  for(const op of cards){
   assert.notEqual(op.role,'LOCAL_SYNTAX_RELEVANT');
   const card=cardDefinition(op.cardDefId,s);
   assert.equal(card.rarity,op.rarity);if(shop)assert.equal(op.price,card.price);
   offered[op.rarity]++;awarded++;
  }
  if(boss)assert.equal(offered.COMMON,0);
  const cursor=s.rng[key].cursor;
  assert.equal(shop?createShop(s):createRewardOffer(s,profile),offer);
  assert.equal(s.rng[key].cursor,cursor);
 }
 console.log(JSON.stringify({source,slots,ops,result,generated:n,eligible,awarded,offered}));
}
const prior=registryForVersion(old),current=registryForVersion(s);
for(const vocabularyMode of VOCABULARY_MODES){
 const report={vocabularyMode,n:0,old:grades(),fresh:grades(),openingOld:grades(),openingNew:grades(),baseDelta:0,like:0,make:0,differentOpening:0};
 for(let i=0;i<1000;i++){
  const args={version:'0.19.0',seed:'beta.pair.'+i,vocabularyMode};
  const deck=generateStarterDeck(args),prev=(baseline??{generateStarterDeck}).generateStarterDeck(args);
  assert.deepEqual(deck.cardInstances,prev.cardInstances);assert.deepEqual(deck.rng,prev.rng);
  assert.equal(deck.activeCardIds.length,28);assert.ok(deck.witnesses.length);
  const after=createBattlePiles({...deck,stream:deck.rng.deck,registry:current});
  const before=(baseline??{createBattlePiles}).createBattlePiles({...prev,stream:prev.rng.deck,registry:prior});
  assert.ok(after.openingTrace.guaranteed&&before.openingTrace.guaranteed);
  assert.equal(new Set(after.handIds).size,6);
  if(after.handIds.join()!==before.handIds.join())report.differentOpening++;
  for(const id of deck.activeCardIds){
   const def=deck.cardInstances[id].cardDefId,a=prior.cardById[def],b=current.cardById[def];
   report.old[a.rarity]++;report.fresh[b.rarity]++;report.baseDelta+=wordBaseScore(b,s.wordPolishPolicy)-wordBaseScore(a,old.wordPolishPolicy);
   if(def==='card.make')report.make++;
   if(def==='card.like')report.like++;
   if(before.handIds.includes(id))report.openingOld[a.rarity]++;
   if(after.handIds.includes(id))report.openingNew[b.rarity]++;
   assert.equal(wordCardScore(b,3,s.wordPolishPolicy),({COMMON:55,UNCOMMON:60,RARE:65})[b.rarity]);
  }
  report.n++;
 }
 console.log(JSON.stringify(report));
}
