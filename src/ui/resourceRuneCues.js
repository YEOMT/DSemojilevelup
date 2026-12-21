import {runeForVersion} from '../data/runes.js';
import {combatBalanceForVersion} from '../data/balance.js';

const entryCommands=new Set(['START_BATTLE','ENTER_STAGE','NEXT_BATTLE','LEAVE_SHOP']);
const properties={ADD_TURN_LIMIT:'turnLimit',ADD_INITIAL_HAND:'initialHand',ADD_HAND_LIMIT:'handLimit',ADD_DISCARD_ACTIONS:'discardActions'};
/** Read only the already committed battle-entry snapshot. Never issue resources,
 * derive combat rules, or infer an entry from a render/load/resize. */
export function resourceRuneCues(before,after,commandType){
 if(!entryCommands.has(commandType)||after?.status!=='BATTLE'||!after.combat||after.tutorialSession?.active)return [];
 if(before?.runId===after.runId&&before?.status==='BATTLE'&&before.combat?.enemyState?.id===after.combat.enemyState.id)return [];
 const snapshot=after.combat.rulesSnapshot,base=combatBalanceForVersion(after.version);
 return after.runes.orderedInstanceIds.flatMap(instanceId=>{
  const instance=after.runes.instances[instanceId],def=runeForVersion(instance.runeId,after),property=properties[def?.operation];
  if(!property||!(snapshot[property]>base[property]))return [];
  return [{runeId:def.id,instanceId,level:instance.level,rarity:def.rarity,property,value:snapshot[property]}];
 });
}
