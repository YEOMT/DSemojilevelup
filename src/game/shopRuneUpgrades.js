import {hasBalance099} from '../data/betaPolicy.js';
import {RUNE_MAX_LEVEL,runeForVersion} from '../data/runes.js';

const prices={COMMON:[10,16],UNCOMMON:[14,22],RARE:[18,28]};
export const upgradePrice=(rarity,level)=>prices[rarity]?.[level-1];
const listed=(shop,id)=>shop.inventory.find(item=>item.kind==='RUNE'&&item.targetRuneInstanceId===id);

/** Both shop entry points refer to the same transaction for a listed duplicate. */
export function shopRuneQuote(run,targetRuneInstanceId){
 const {shop,runes}=run,service=shop?.services.RUNE_UPGRADE;
 const rune=runes.instances[targetRuneInstanceId];
 const definition=rune&&runeForVersion(rune.runeId,run);
 if(!hasBalance099(run)||!service||!definition||!runes.orderedInstanceIds.includes(targetRuneInstanceId))
  return {blocked:'대상 룬 없음'};
 const item=listed(shop,targetRuneInstanceId);
 const price=upgradePrice(definition.rarity,rune.level);
 const upgraded=item?.purchased||service.resolution?.runeId===rune.runeId;
 const blocked=upgraded?'이번 상점 강화 완료':
  rune.level>=RUNE_MAX_LEVEL?'최고 레벨':
  item&&(item.runeId!==rune.runeId||item.price!==price||item.ownedLevel!==rune.level)?'대상 룬 없음':
  !item&&service.used?'자유 강화 사용 완료':
  run.economy.gold<price?(price-run.economy.gold)+'골드 부족':null;
 return {rune,definition,item,price,blocked};
}

/** Mutate only the controller's proposal, after validating every input. */
export function upgradeShopRune(run,command){
 const {shopId,commandId,expectedRevision,targetRuneInstanceId,expectedLevel,itemId}=command;
 const {shop}=run;
 if(run.status!=='SHOP'||!shop||shop.shopId!==shopId||shop.closed||run.combat!==null||
    expectedRevision!==run.revision||typeof commandId!=='string'||!commandId||
    run.appliedCommandIds.includes(commandId))return {ok:false,message:'상점 상태가 바뀌었습니다.'};
 const {rune,definition,item,price,blocked}=shopRuneQuote(run,targetRuneInstanceId);
 if(blocked)return {ok:false,message:blocked};
 if(!Number.isSafeInteger(price)||!Number.isSafeInteger(run.economy.gold)||expectedLevel!==rune.level||
    (itemId!==undefined&&itemId!==item?.itemId)||command.type==='SHOP_BUY'&&!item||
    command.price!==undefined&&command.price!==price)
  return {ok:false,message:'강화할 룬과 가격을 다시 확인하세요.'};
 const receipt={kind:'RUNE_LEVEL_UP',shopId,commandId,revision:expectedRevision,
  runeId:rune.runeId,runeInstanceId:targetRuneInstanceId,beforeLevel:expectedLevel,
  level:expectedLevel+1,price,source:item?'ITEM':'SERVICE'};
 if(item){item.purchased=true;item.resolution=receipt;}
 else {shop.services.RUNE_UPGRADE={used:true,resolution:receipt};}
 run.economy.gold-=price;
 rune.level=receipt.level;
 return {ok:true,message:definition.nameKo+' Lv.'+rune.level,runeUpgrade:receipt};
}

// Replay only the small shop-local rune ledger. Later battles and shops may
// replace the buyer's runes and reorder them, so history cannot use live slots.
export function validateShopRunes(run,shop,fail){
 const service=shop.services.RUNE_UPGRADE,initial=shop.entryRunes;
 if(!hasBalance099(run)){
  if(service!==undefined||initial!==undefined)fail();
  return;
 }
 const limit=shop.stageId==='stage.02'?3:4;
 if(!service||typeof service.used!=='boolean'||service.used!==!!service.resolution||
    !Array.isArray(initial)||initial.length>limit)fail();
 const owned=new Map(),upgraded=new Set(),transactions=[];
 for(const {runeId,instanceId,level} of initial){
  if(!run.contentManifest.runeIds.includes(runeId)||typeof instanceId!=='string'||!instanceId||
     owned.has(instanceId)||![1,2,3].includes(level))fail();
  owned.set(instanceId,{runeId,level});
 }
 if(new Set(initial.map(r=>r.runeId)).size!==initial.length)fail();
 for(const item of shop.inventory.filter(i=>i.kind==='RUNE')){
  const before=initial.find(r=>r.runeId===item.runeId);
  if((before?.level??0)!==item.ownedLevel||before?.instanceId!==item.targetRuneInstanceId||
     item.purchased!==!!item.resolution)fail();
  if(item.purchased)transactions.push({item,receipt:item.resolution});
 }
 if(service.used)transactions.push({receipt:service.resolution});
 transactions.sort((a,b)=>a.receipt.revision-b.receipt.revision);
 let previous=-1;
 for(const {item,receipt:r} of transactions){
  if(!Number.isSafeInteger(r.revision)||r.revision<=previous||r.revision>=run.revision)fail();
  previous=r.revision;
  if(item&&!item.ownedLevel){
   const replace=owned.size===limit;
   if(r.kind!==(replace?'RUNE_REPLACE':'RUNE_NEW')||r.runeInstanceId!==item.itemId+'.owned'||
      (replace?!owned.delete(r.replacedId):r.replacedId!=null)||owned.has(r.runeInstanceId))fail();
   owned.set(r.runeInstanceId,{runeId:item.runeId,level:1});
   continue;
  }
  const live=owned.get(r.runeInstanceId),def=runeForVersion(r.runeId,run);
  if(!live||!def||live.runeId!==r.runeId||r.kind!=='RUNE_LEVEL_UP'||r.shopId!==shop.shopId||
     r.source!==(item?'ITEM':'SERVICE')||listed(shop,r.runeInstanceId)!==item||
     typeof r.commandId!=='string'||!run.appliedCommandIds.includes(r.commandId)||
     upgraded.has(r.runeId)||r.beforeLevel!==live.level||r.level!==live.level+1||r.level>RUNE_MAX_LEVEL||
     r.price!==upgradePrice(def.rarity,live.level))fail();
  live.level=r.level;
  upgraded.add(r.runeId);
 }
 if(!shop.closed){
  if(owned.size!==run.runes.orderedInstanceIds.length)fail();
  for(const [id,r] of owned){
   const live=run.runes.instances[id];
   if(!live||live.runeId!==r.runeId||live.level!==r.level)fail();
  }
 }
}
