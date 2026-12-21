import {isBeta} from '../data/betaPolicy.js';
import {operationSpec} from '../data/operationSpec.js';
import {registryForVersion} from '../data/language/index.js';
import {findPlayableSentences} from './deck.js';

// Reserve real instances after the stage has secured its special opening.
// Swap only ordinary slots. The positions of later frost and dust supplies stay fixed.
export function guaranteeOperations(run,piles){
 if(!isBeta(run))return;
 const {handIds:hand,drawIds:draw,openingTrace:trace}=piles;
 const order=trace.shuffleOrder;
 delete trace.shuffleOrder;
 const cards=run.cardInstances,targets=[];
 for(const type of ['search','exchange']){
  const id=order.filter(id=>{
   const card=cards[id];
   return !card.temporary&&card.cardDefId==='card.operation.'+type&&
    operationSpec(card.cardDefId,card.polishLevel,'PERMANENT',run).opening;
  }).sort((a,b)=>cards[b].polishLevel-cards[a].polishLevel)[0];
  if(id)targets.push(id);
 }
 if(!targets.length)return;
 const fixed=id=>cards[id].temporary||targets.includes(id);
 const free=hand.filter(id=>!fixed(id)),waiting=targets.filter(id=>!hand.includes(id));
 const needs=slots=>slots.filter(s=>!fixed(s.cardInstanceId)).length;
 const witness=trace.witnessSlots;
 if(!witness.every(s=>hand.includes(s.cardInstanceId))||free.length-needs(witness)<waiting.length){
  const registry=registryForVersion(run);
  const shortest=ids=>findPlayableSentences(ids,cards,{perFrame:4,maxCards:hand.length,registry})
   .filter(w=>needs(w.slots)<=free.length)
   .sort((a,b)=>needs(a.slots)-needs(b.slots))[0];
  let chosen=shortest(hand);
  if(!chosen||free.length-needs(chosen.slots)<waiting.length){
   // A shorter witness can be outside the opening hand. Never move a protected
   // temporary card or change the order of future stage supplies to get it.
   const alternate=shortest([...hand,...draw.filter(id=>!cards[id].temporary)]);
   if(alternate&&(!chosen||needs(alternate.slots)<needs(chosen.slots)))chosen=alternate;
  }
  if(chosen){
   const ids=chosen.slots.map(t=>t.cardInstanceId);
   const spare=free.filter(id=>!ids.includes(id));
   for(const missing of ids.filter(id=>!hand.includes(id))){
    const outgoing=spare.pop();
    hand[hand.indexOf(outgoing)]=missing;
    draw[draw.indexOf(missing)]=outgoing;
   }
   trace.witnessSlots=chosen.slots;trace.frameId=chosen.frameId;trace.guaranteed=true;
   trace.reason=null;
  }
 }
 const protectedIds=new Set(trace.witnessSlots.map(s=>s.cardInstanceId));
 const replaceable=hand.filter(id=>!fixed(id)&&!protectedIds.has(id));
 const priority=[];
 trace.operations=targets.map(id=>{
  let replacedId=null;
  if(!hand.includes(id)){
   replacedId=replaceable.pop();
   if(!replacedId&&id===targets[0])replacedId=targets.find(other=>other!==id&&hand.includes(other));
   if(replacedId){
    const i=draw.indexOf(id);
    if(i<0)throw Error('Missing guaranteed operation');
    hand[hand.indexOf(replacedId)]=id;draw[i]=replacedId;
   }else priority.push(id);
  }
  return {id,replacedId:replacedId??null,guaranteed:hand.includes(id),
   reason:hand.includes(id)?null:'REQUIRED_HAND_AND_WITNESS'};
 });
 if(priority.length){
  const ordinary=draw.filter(id=>!cards[id].temporary&&!priority.includes(id));
  const rest=[...priority,...ordinary];
  for(let i=0;i<draw.length;i++)if(!cards[draw[i]].temporary)draw[i]=rest.shift();
 }
 if(trace.guaranteed&&!trace.witnessSlots.every(slot=>hand.includes(slot.cardInstanceId)))
  throw Error('Operation displaced opening sentence');
}
