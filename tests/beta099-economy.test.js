import test from 'node:test';
import assert from 'node:assert/strict';
import {createRewardOffer,resolveReward,validRegionalOffer} from '../src/game/rewards.js';
import {shopRuneQuote,upgradePrice} from '../src/game/shopRuneUpgrades.js';
import {SHOP_BOUNDARIES} from '../src/game/shopFlow.js';
import {validateSkyShops} from '../src/game/skyShopValidation.js';
import {createStream} from '../src/game/rng.js';
import {registryForVersion} from '../src/data/language/index.js';
import {getEncounter} from '../src/data/stages.js';
import {runeForVersion} from '../src/data/runes.js';
import {validateRunState} from '../src/services/localStore.js';
import {shop099} from './helpers/shop099.js';

function reload(c){
 const s=c.getState(),copy=JSON.parse(JSON.stringify(s));
 validateRunState(copy,registryForVersion(copy));
 const r=c.restoreRun(copy);
 assert.ok(r.ok,r.message);
 assert.deepEqual(c.getState(),s);
}
function once(c,tx,ok=true){
 const s=c.getState(),r=c.dispatch(tx);
 assert.equal(r.ok,ok,JSON.stringify(r.message));
 if(!ok)assert.deepEqual(c.getState(),s);
 else{
  const after=c.getState();
  assert.equal(after.revision,s.revision+1);
  if(tx.commandId){
   assert.equal(c.dispatch(tx).ok,false);
   assert.deepEqual(c.getState(),after);
  }
 }
 return r;
}
function transaction(s,args){
 return {shopId:s.shop.shopId,expectedRevision:s.revision,commandId:'qa.'+s.revision,...args};
}
function service(s,id=s.runes.orderedInstanceIds[0]){
 return transaction(s,{type:'SHOP_SERVICE',serviceKind:'RUNE_UPGRADE',targetRuneInstanceId:id,
  expectedLevel:s.runes.instances[id]?.level});
}
const buy=(s,item,args)=>transaction(s,{type:'SHOP_BUY',itemId:item.itemId,...args});
// Progress boundary assignment for shop isolation tests only. Both stock and
// ledger are generated normally. Unrelated combat receipts aren't fabricated.
function opened(c,index,seed){
 const s=c.getState(),stageId=Object.keys(SHOP_BOUNDARIES)[index];
 s.shop.closed=true;
 s.entryGrants[s.shop.stageId]={applied:true};
 s.status='STAGE_INTRO';
 s.progress={...s.progress,stageId,roundIndex:0,battleNumber:[4,13,23,33,43,48][index]};
 s.milestoneIds=Array.from({length:[1,3,5,7,9,10][index]},(_,i)=>'STAGE'+(i+1)+'_CLEAR');
 s.runes.slotLimit=4;
 if(seed)s.rng.shop=createStream(seed,'shop');
 c._openShop(s);
 assert.ok(validateSkyShops(s));
 c._state=s;
 return c.getState();
}

test('099 B01/B02 · regional eligibility, upgrade in place, no free common upgrades',()=>{
 for(const runes of [{},{adverbs:1},{moonstone:3,pinkDiamond:3},{adverbs:1,pinkDiamond:2}]){
  const c=shop099({runes,reward:true}),s=c.getState(),o=s.reward;
  assert.equal(o.choices.length,3);
  assert.ok(validRegionalOffer(s,o));
  assert.ok(o.choices.every(x=>x.kind==='RUNE'&&['UNCOMMON','RARE'].includes(x.rarity)));
  const target=o.choices[2];
  assert.equal(o.choices.filter(x=>x.role==='NEW_RUNE').length,runes.pinkDiamond===2?2:3);
  reload(c);
  const tamper=structuredClone(s);
  Object.assign(tamper.reward.choices[0],{rarity:'COMMON',runeId:'rune.adverbs'});
  assert.throws(()=>validateRunState(tamper,registryForVersion(tamper)));
  if(runes.pinkDiamond!==2)continue;
  assert.equal(target.runeInstanceId,'assigned.pinkDiamond');
  once(c,{type:'CHOOSE_REWARD',offerId:o.offerId,choiceId:target.choiceId,commandId:'choose'});
  const a=c.getState();
  assert.equal(a.runes.instances[target.runeInstanceId].level,3);
  assert.deepEqual(a.runes.orderedInstanceIds,s.runes.orderedInstanceIds);
  assert.deepEqual(a.rng.reward,s.rng.reward);
  reload(c);
 }
});
test('099 B03 · depleted pool reweights and preserves remaining upgrade, skip +2 once',()=>{
 const source=shop099({runes:{sv:1,moonstone:1},reward:true}).getState();
 for(const ids of [['sv'],['sv','moonstone'],['sv','moonstone','pinkDiamond'],['sv','discards','svoo']]){
  const s=structuredClone(source);
  s.contentManifest.runeIds=ids.map(k=>'rune.'+k);
  s.reward=null;
  const o=createRewardOffer(s,{});
  assert.equal(o.choices.length,ids.length-1);
  assert.ok(validRegionalOffer(s,o));
  if(ids.includes('moonstone'))assert.equal(o.choices.at(-1).runeInstanceId,'assigned.moonstone');
  assert.ok(o.choices.every(x=>x.rarity!=='COMMON'));
  const gold=s.economy.gold;
  assert.equal(resolveReward(s,o.offerId,'SKIP').ok,true);
  assert.equal(resolveReward(s,o.offerId,'SKIP').ok,false);
  assert.equal(s.economy.gold,gold+2);
 }
});
test('099 B04 · cancel and restore keep the same candidates, RNG and replacement slot',()=>{
 const c=shop099({reward:true}),s=c.getState(),o=s.reward;
 const tx={type:'CHOOSE_REWARD',offerId:o.offerId,choiceId:o.choices[0].choiceId,commandId:'choose'};
 assert.ok(once(c,tx,false).needsReplacement);
 reload(c);
 once(c,{...tx,replaceRuneInstanceId:s.runes.orderedInstanceIds[1]});
 const a=c.getState();
 assert.equal(a.runes.instances[a.runes.orderedInstanceIds[1]].runeId,o.choices[0].runeId);
 assert.deepEqual(a.rng.reward,s.rng.reward);
 reload(c);
});
test('099 B05 · all ten regional encounters use this pool, final phases are separate',()=>{
 const c=shop099({reward:true}),s=c.getState();
 for(const [i,n] of [3,7,12,17,22,27,32,37,42,47,48,49,50].entries()){
  const stageId=s.contentManifest.stageIds[Math.min(i,10)],roundIndex=i===0?2:i===1?3:i<10?4:i-10;
  s.progress={stageId,roundIndex,battleNumber:n};
  s.combat.enemyState=getEncounter(stageId,roundIndex,s.version,s.playFeedbackPolicy,s.config);
  // Final bosses also have kind REGIONAL_BOSS. Settlement must skip their
  // offer generation, keeping the reward stream unchanged.
  s.combat.enemyState.hp=0;
  const rng=structuredClone(s.rng.reward);
  c._settleVictory(s);
  if(n>=48){
   assert.equal(s.reward,null);
   assert.equal(s.status,n===50?'CONTENT_COMPLETE':'BETWEEN_BATTLES');
   assert.deepEqual(s.rng.reward,rng);
   continue;
  }
  const o=s.reward;
  assert.equal(o.choices.length,3);
  assert.ok(o.choices.every(x=>x.kind==='RUNE'&&x.rarity!=='COMMON'));
  assert.equal(createRewardOffer(s,{}),o);
 }
});
test('099 S01/S02/S05/S08 · funds, exact levels and receipts, rejected stale or forged requests',()=>{
 for(const [key,level,price] of [['adverbs',1,10],['adverbs',2,16],['moonstone',1,14],['moonstone',2,22],['pinkDiamond',1,18],['pinkDiamond',2,28]]){
  const c=shop099({runes:{[key]:level},gold:price-1}),s=c.getState(),tx=service(s);
  once(c,tx,false);
  c._state.economy.gold=price;
  for(const forgery of [{expectedLevel:0},{shopId:'old'},{price:1},{targetRuneInstanceId:'wrong'},{commandId:''},{expectedRevision:-1}]){
   once(c,{...tx,...forgery},false);
  }
  assert.ok(s.shop.inventory.every(x=>x.rarity!=='RARE'));
  const r=once(c,tx),a=c.getState(),id=tx.targetRuneInstanceId;
  assert.equal(a.economy.gold,0);
  assert.equal(a.runes.instances[id].level,level+1);
  if(key==='adverbs')assert.equal(runeForVersion('rune.adverbs',a).levelValues[level],level===1?35:80);
  assert.equal(a.shop.services.RUNE_UPGRADE.resolution.price,price);
  assert.deepEqual(r.runeUpgrade,a.shop.services.RUNE_UPGRADE.resolution);
  assert.deepEqual(a.shop.inventory,s.shop.inventory);
  assert.deepEqual(a.shop.services.REMOVE,s.shop.services.REMOVE);
  assert.deepEqual(a.shop.services.POLISH,s.shop.services.POLISH);
  assert.deepEqual(a.rng,s.rng);
  reload(c);
  for(const bad of [{price:1},{source:'ITEM'},{runeId:'no'},{runeInstanceId:'other'},{level:1},{commandId:'old'},{revision:a.revision}]){
   const tamper=structuredClone(a);
   Object.assign(tamper.shop.services.RUNE_UPGRADE.resolution,bad);
   assert.throws(()=>validateRunState(tamper,registryForVersion(tamper)));
  }
 }
 for(const runes of [{},{adverbs:3}]){
  const c=shop099({runes});
  once(c,service(c.getState()),false);
 }
});
test('099 S03/S09 · six shops, all grades and levels, service resets at next shop only',()=>{
 for(const [key,grade] of [['adverbs','COMMON'],['moonstone','UNCOMMON'],['pinkDiamond','RARE']]){
  for(const level of [1,2]){
   const c=shop099({runes:{[key]:level,discards:1},gold:999});
   for(let i=0;i<6;i++){
    if(i)opened(c,i,'shop099.3');
    const s=c.getState(),q=shopRuneQuote(s,s.runes.orderedInstanceIds[0]);
    assert.equal(q.price,upgradePrice(grade,level));
    assert.equal(s.shop.services.RUNE_UPGRADE.used,false);
    assert.ok(s.shop.inventory.some(x=>x.role==='DEDICATED_OPERATION'));
    once(c,service(s));
    const a=c.getState();
    assert.equal(a.economy.gold,s.economy.gold-q.price);
    assert.equal(a.shop.services.RUNE_UPGRADE.used,true);
    assert.ok(validateSkyShops(a));
    once(c,service(a,a.runes.orderedInstanceIds[1]),false);
    if(!i)reload(c);
    // Another assigned pre-entry inventory. Past receipts must survive replacements.
    c._state.runes.instances[s.runes.orderedInstanceIds[0]].level=level;
   }
  }
 }
});
test('099 S04 · duplicate listing has priority from either entry point, once per rune',()=>{
 for(const viaItem of [true,false]){
  const c=shop099({runes:{gerund:1,adverbs:1},seed:'shop099.2'}),s=c.getState(),item=s.shop.inventory[0];
  assert.equal(item.targetRuneInstanceId,'assigned.gerund');
  assert.equal(item.price,14);
  const tx=service(s);
  once(c,viaItem?{...tx,type:'SHOP_BUY',itemId:item.itemId}:tx);
  const a=c.getState();
  assert.ok(a.shop.inventory[0].purchased);
  assert.equal(a.shop.services.RUNE_UPGRADE.used,false);
  assert.equal(a.economy.gold,76);
  once(c,service(a),false);
  reload(c);
  once(c,service(a,'assigned.adverbs'));
  assert.equal(c.getState().economy.gold,66);
  reload(c);
 }
});
test('099 S06 · new purchase may immediately take one level, no extra cycle',()=>{
 const c=shop099({runes:{},gold:28}),s=c.getState();
 once(c,buy(s,s.shop.inventory[0]));
 const a=c.getState(),id=a.runes.orderedInstanceIds[0];
 assert.equal(a.economy.gold,10);
 once(c,service(a,id));
 const b=c.getState();
 assert.equal(b.runes.instances[id].level,2);
 assert.equal(b.economy.gold,0);
 once(c,service(b,id),false);
 reload(c);
 once(c,transaction(b,{type:'LEAVE_SHOP'}));
 reload(c);
});
test('099 S07 · replacement never refunds, rerolls or converts a listed upgrade to a new purchase',()=>{
 for(const pay of [true,false]){
  const c=shop099({runes:{gerund:1,pinkDiamond:1,adverbs:1}});
  c._state.runes.instances['assigned.short']={runeId:'rune.short',instanceId:'assigned.short',level:1};
  c._state.runes.orderedInstanceIds.push('assigned.short');
  const s=opened(c,1,'shop099.2'),[listed,other]=s.shop.inventory,id='assigned.gerund';
  assert.equal(listed.targetRuneInstanceId,id);
  if(pay)once(c,service(s,id));
  const a=c.getState();
  once(c,buy(a,other,{replaceRuneInstanceId:id}));
  const b=c.getState();
  assert.equal(b.economy.gold,90-other.price-(pay?14:0));
  assert.deepEqual(b.rng,s.rng);
  assert.equal(shopRuneQuote(b,id).blocked,'대상 룬 없음');
  once(c,buy(b,listed,{targetRuneInstanceId:id,expectedLevel:1}),false);
  assert.ok(validateSkyShops(b));
  opened(c,2);
 }
});
test('099 S10 · all six permutations of polish, removal and direct upgrade',()=>{
 const actions=['POLISH','REMOVE','RUNE_UPGRADE'];
 for(const first of actions)for(const second of actions.filter(k=>k!==first)){
  const c=shop099({runes:{adverbs:1}}),s=c.getState();
  for(const kind of [first,second,actions.find(k=>k!==first&&k!==second)]){
   const a=c.getState(),targetCardInstanceId=s.activeCardIds[kind==='REMOVE'?1:0];
   once(c,kind==='RUNE_UPGRADE'?service(a):transaction(a,{type:'SHOP_SERVICE',serviceKind:kind,targetCardInstanceId,confirmRemoval:true}));
  }
  const b=c.getState();
  assert.equal(b.economy.gold,90-8-6-10);
  assert.equal(b.economy.paidRemovalCount,1);
  assert.equal(b.cardInstances[s.activeCardIds[0]].polishLevel,1);
  assert.equal(b.activeCardIds.length,s.activeCardIds.length-1);
  assert.deepEqual(s.rng,b.rng);
  reload(c);
  opened(c,1);
  assert.equal(c.getState().shop.services.REMOVE.price,8);
 }
});
