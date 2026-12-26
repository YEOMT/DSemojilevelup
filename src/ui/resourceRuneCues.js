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
  const value=property==='initialHand'?Math.min(snapshot[property],after.combat.handIds.length):snapshot[property];
  if(value<=base[property])return [];
  return [{runeId:def.id,instanceId,level:instance.level,rarity:def.rarity,property,value,delta:value-base[property]}];
 });
}

const visible=(root,selector)=>[...root.querySelectorAll(selector)].find(n=>n.offsetWidth&&n.offsetHeight);
export function handAnchor(root,id){
 return [...root.querySelectorAll('.hand-cards [data-card-id]')].find(n=>n.dataset.cardId===id&&n.offsetWidth);
}
const handCounter=root=>visible(root,'.card-pager>span,.hand-heading');

export function entryRuneTargets(root,cue){
 if(cue.property==='turnLimit'){
  const fallback=visible(root,'.mobile-resources>div:first-child strong,.turn-count');
  const anchors=Array.from({length:cue.delta},(_,i)=>visible(root,'.turn-pips i:nth-child('+(cue.value-i)+')')??fallback).reverse();
  return {...cue,anchors};
 }
 const anchor=cue.property==='discardActions'
  ?visible(root,'.mobile-resources>div:nth-child(2) strong,.resource-row strong'):handCounter(root);
 return {...cue,anchor};
}

// A draw and a victory are separate settlements. Never infer either from a
// rune's level or animate a turn bonus again when the reward dialog opens.
export function drawRuneCue(root,state,ids){
 if(!ids?.length)return null;
 const rune=Object.values(state.runes.instances).find(r=>r.runeId==='rune.malachite');
 if(!rune)return null;
 const counter=handCounter(root);
 return {...rune,rarity:'UNCOMMON',property:'draw',delta:ids.length,anchors:ids.map(id=>handAnchor(root,id)??counter)};
}
export function victoryRuneCue(document,state){
 const delta=state.combat?.victorySummary?.taaffeiteVictoryGold;
 if(!(delta>0))return null;
 const rune=Object.values(state.runes.instances).find(r=>r.runeId==='rune.taaffeite');
 return rune?.level>=2?{...rune,property:'victory',delta,rarity:'RARE',anchor:visible(document,'.victory-summary')}:null;
}
