// Conditional Lv.3 availability, not a win-rate or natural campaign test.
// Compare supply/shop.py assumptions, then also take useful boss offers.
// Only the tracked rune is equipped. The boss variant therefore represents
// uncontested upgrades (an upper bound, not a typical full loadout).
import assert from 'node:assert/strict';
import {createStream,weightedPick} from '../src/game/rng.js';
import {eligibleRunes,chooseRune,createRewardOffer,resolveReward} from '../src/game/rewards.js';
import {drawShopRunes,buyShopItem,useShopService,SHOP_BALANCE} from '../src/game/shop.js';
import {ECONOMY,REWARD_BALANCE} from '../src/data/balance.js';
import {shop099} from './helpers/shop099.js';
import {as098} from './helpers/pre-beta.js';

const trials=Number(process.argv[2]??10000), target='rune.past';
const stages=['stage.02','stage.04','stage.06','stage.08','stage.10','stage.final'];
const bosses=[3,7,12,17,22,27,32,37,42,47];
const owner=s=>s.runes.instances[s.runes.orderedInstanceIds[0]];
const level=s=>owner(s)?.level??0;

// Marginal normal reward draw, as in shop.py. No card/service blockers,
// no simulation of the specific WORD selected or card RNG consumption.
function normalHit(s,pool){
 const weights={...REWARD_BALANCE.normal};
 for(let slot=0;slot<3;slot++){
  const type=weightedPick(s.rng.reward,weights);
  if(type==='CARD_ENHANCE'||type==='CARD_REMOVE')delete weights[type];
  if(type!=='RUNE')continue;
  const r=chooseRune(s,pool);
  if(r.id===target)return true;
  pool=pool.filter(other=>other!==r);
 }
 return false;
}

function visit(s,stageId,direct,polish){
 s.progress.stageId=stageId;s.status='SHOP';s.combat=null;
 const inventory=drawShopRunes(s);
 s.shop={shopId:stageId,inventory,services:direct?{RUNE_UPGRADE:{used:false}}:{}};
 const item=inventory.find(r=>r.runeId===target);
 const command=()=>({commandId:'visit.'+stageId,expectedRevision:s.revision,
   targetRuneInstanceId:owner(s)?.instanceId,expectedLevel:level(s)});
 const entering=level(s);
 if(item&&s.economy.gold>=item.price)assert.ok(buyShopItem(s,stageId,item.itemId,command()).ok);
 if(direct&&level(s)>0&&level(s)<3&&!(item&&entering)){
  const result=useShopService(s,stageId,'RUNE_UPGRADE',command());
  if(!result.ok)assert.match(result.message,/골드 부족/);
 }
 assert.ok(level(s)<=Math.max(2,entering+1));
 if(polish&&s.economy.gold>=SHOP_BALANCE.polishPrice)s.economy.gold-=SHOP_BALANCE.polishPrice;
}

function play(s,seed,hits,{initial,direct,polish,bossClaims}){
 s.runes={orderedInstanceIds:initial?['held']:[],instances:initial?{held:{instanceId:'held',runeId:target,level:1}}:{},slotLimit:3};
 s.rng.shop=createStream(seed,'shop');
 s.rng.reward=createStream(seed,'reward');
 s.economy.gold=2*ECONOMY.normalKillGold;
 let n=2,shop=0;
 for(const [idx,b] of bosses.entries()){
  while(++n<b){
   s.economy.gold+=ECONOMY.normalKillGold;
   if(!hits[n])continue;
   if(!owner(s)){
    s.runes.orderedInstanceIds.push('held');
    s.runes.instances.held={instanceId:'held',runeId:target,level:1};
   }else owner(s).level++;
   if(level(s)===3)return shop;
  }
  s.economy.gold+=ECONOMY.regionalBossKillGold;
  if(bossClaims){
   s.progress={stageId:'stage.'+String(idx+1).padStart(2,'0'),roundIndex:b-(bosses[idx-1]??0)-1,battleNumber:b};
   s.status='REWARD';s.combat={enemyState:{kind:'REGIONAL_BOSS'}};s.reward=null;
   const offer=createRewardOffer(s,{}),choice=offer.choices.find(c=>c.runeId===target);
   if(choice)assert.ok(resolveReward(s,offer.offerId,choice.choiceId).ok);
   if(level(s)===3)return shop;
  }
  if(![3,12,22,32,42,47].includes(b))continue;
  visit(s,stages[shop],direct,polish);
  if(level(s)===3)return shop;
  shop++;
 }
 assert.equal(shop,6);
 return -1;
}

for(const direct of [false,true]){
 const s=shop099({reward:true,runes:{}}).getState();
 if(!direct)as098(s);
 const normal={...s,combat:{enemyState:{kind:'NORMAL'}},rng:{}};
 const pool=eligibleRunes(normal);
 assert.ok(pool.some(r=>r.id===target&&r.rarity==='COMMON'));
 const rows=[];
 for(const bossClaims of [false,true])for(const initial of [0,1])for(const polish of [false,true])
  rows.push({direct,bossClaims,initial,polish,reached:Array(6).fill(0)});
 for(let i=0;i<trials;i++){
  const seed='availability.'+i;
  normal.rng.reward=createStream(seed,'normal');
  const hits=[];
  for(let n=4;n<47;n++)if(!bosses.includes(n))hits[n]=normalHit(normal,pool);
  for(const row of rows){
   const first=play(s,seed,hits,row);
   if(first>=0)for(let j=first;j<6;j++)row.reached[j]++;
  }
 }
 console.log(JSON.stringify({target,trials,rows}));
}
