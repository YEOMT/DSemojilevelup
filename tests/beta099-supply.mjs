// Assigned inventory and cleared boss, independent deterministic reward/shop streams.
// Run explicitly, outside the default test suite, to sample the production generators.
import assert from 'node:assert/strict';
import {createRewardOffer,validRegionalOffer} from '../src/game/rewards.js';
import {drawShopRunes} from '../src/game/shop.js';
import {createStream} from '../src/game/rng.js';
import {shop099} from './helpers/shop099.js';

const trials=100_000;
for(const slots of [2,3]){
 const s=shop099({reward:true,runes:slots===2?{discards:1,adverbs:1,pinkDiamond:3}:{adverbs:1,pinkDiamond:3}}).getState();
 const counts=Array(slots).fill(0);
 let any=0;
 for(let i=0;i<trials;i++){
  s.rng.reward=createStream('beta099.'+i,'reward');
  s.reward=null;
  const offer=createRewardOffer(s,{}),rows=offer.choices,cursor=s.rng.reward.cursor;
  assert.equal(rows.length,3);
  assert.ok(validRegionalOffer(s,offer));
  assert.equal(new Set(rows.map(r=>r.runeId)).size,3);
  let rare=false;
  rows.forEach((r,j)=>{
   assert.ok(r.kind==='RUNE'&&['UNCOMMON','RARE'].includes(r.rarity));
   if(j<slots){
    assert.equal(r.role,'NEW_RUNE');
    assert.equal(r.offeredLevel,1);
    if(r.rarity==='RARE'){counts[j]++;rare=true;}
   }else{
    assert.equal(r.runeInstanceId,'assigned.discards');
    assert.equal(r.offeredLevel,2);
   }
  });
  if(rare)any++;
  assert.equal(createRewardOffer(s,{}),offer);
  assert.equal(s.rng.reward.cursor,cursor);
 }
 console.log({slots,trials,rareBySlot:counts,anyRare:any});
 assert.ok(counts.every(n=>Math.abs(n/trials-.35)<=.005));
 assert.ok(Math.abs(any/trials-(1-.65**slots))<=.0075);
}
const stages=['stage.02','stage.04','stage.06','stage.08','stage.10','stage.final'];
const s=shop099({runes:{}}).getState();
for(const stageId of stages){
 s.progress.stageId=stageId;
 const rare=Array(stageId==='stage.02'?1:2).fill(0);
 for(let i=0;i<trials;i++){
  s.rng.shop=createStream('beta099.'+i,'shop');
  const trace=[],stock=drawShopRunes(s,trace);
  assert.equal(stock.length,rare.length);
  assert.equal(new Set(stock.map(x=>x.runeId)).size,stock.length);
  stock.forEach(({rarity},j)=>{
   if(!i)assert.deepEqual(trace[j].weights,{COMMON:194,UNCOMMON:97,...(stageId==='stage.02'?{}:{RARE:9})});
   if(rarity==='RARE')rare[j]++;
  });
 }
 console.log({stageId,trials,rare});
 assert.ok(rare.every(n=>stageId==='stage.02'?n===0:Math.abs(n/trials-.03)<=.005));
}
