import {roundsForRun,STAGE_BY_ID} from '../data/stages.js';
import {usesPostBossShop,isPreparedShopIntro} from '../game/shopFlow.js';

const route=Object.keys(STAGE_BY_ID);
const entry=stage=>stage?{stage,kind:'entry'}:null;
export const lobbyDestination=Object.freeze(entry('stage.01'));

/** Only committed destinations. Never advance the controller or draw future boss tasks. */
export function nextVisualSceneForRun(run){
 const stage=run?.progress?.stageId,index=run?.progress?.roundIndex;
 if(!STAGE_BY_ID[stage]||!Number.isInteger(index)||index<0)return null;
 const battle=i=>{
  const enemyId=roundsForRun(run)[i]?.enemyId;
  return enemyId?{stage,kind:'combat',enemyId}:null;
 };
 switch(run.status){
  case 'STAGE_INTRO':
   if(index!==0||run.entryChoice?.pending||run.waterwaysEntryChoice?.pending)return null;
   // In older saves the EVEN regions and finale may still have a shop or choice ahead.
   return isPreparedShopIntro(run)||['stage.01','stage.03','stage.05','stage.07','stage.09'].includes(stage)?battle(0):null;
  case 'SHOP':
   if(run.shop?.stageId!==stage||run.shop.closed)return null;
   return usesPostBossShop(run)?entry(stage):battle(index);
  case 'STAGE_CLEAR':
   // This status is committed only when the campaign has a successor.
   return entry(route[route.indexOf(stage)+1]);
  case 'REWARD':
  case 'BETWEEN_BATTLES':
   return battle(index+1);
  default:return null;
 }
}
