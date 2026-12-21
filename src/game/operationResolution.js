import {isBeta} from '../data/betaPolicy.js';
import {isTurnSealed} from './turnHandSeal.js';
import {cardDefinition} from '../data/cardCatalog.js';
import {registryForVersion} from '../data/language/index.js';
import {drawCards} from './deck.js';
import {randomInt} from './rng.js';

export const operationLifetime=card=>card?.temporary?'BATTLE':'PERMANENT';
export function exchangeCosts(run,sourceId){
 return run.combat.handIds.filter(id=>{
  const card=run.cardInstances[id];
  return id!==sourceId&&card&&!card.temporary&&!isTurnSealed(run,id)&&
   cardDefinition(card,run)?.cardKind!=='OBSTACLE';
 });
}
export function operationTargetIds(piles,cards,version,spec){
 const ids=spec.sourcePile==='DISCARD'?piles.discardIds:spec.sourcePile==='DRAW_OR_DISCARD'?[...piles.drawIds,...piles.discardIds]:piles.drawIds;
 const language=registryForVersion(version);
 return ids.filter(id=>{
  const def=cardDefinition(cards[id],version);if(!def)return false;
  if(spec.filterId==='ALL')return true;
  if((def.cardKind??'WORD')!=='WORD')return false;
  const lex=language.lexemeById[def.lexemeId];
  if(isBeta(version)&&!['WORD','CONNECTOR'].includes(spec.filterId)){
   const allowed=spec.filterId==='NOUN_PRONOUN'?['NOUN','PRONOUN']:[spec.filterId];
   return [def.lexemeId,...def.secondaryLexemeIds??[]].some(key=>{
    const usage=language.lexemeById[key];
    return usage.formIds.some(id=>{
     const f=language.formById[id];
     return f.runtimeReady&&(allowed.includes(usage.pos)||
       spec.filterId==='PREPOSITION'&&usage.pos==='FUNCTION'&&f.allowedRoleCandidates?.includes('PREPOSITION'));
    });
   });
  }
  switch(spec.filterId){case 'WORD':return true;case 'NOUN_PRONOUN':return ['NOUN','PRONOUN'].includes(lex.pos);case 'VERB':return lex.pos==='VERB';case 'ADJECTIVE':return lex.pos==='ADJECTIVE';case 'CONNECTOR':return ['and','but','or','because','when','if','that'].includes(lex.lemma);default:throw Error('Unknown operation filter');}
 });
}
export function operationPileSnapshot(c,rng){return Object.fromEntries([...['handIds','drawIds','discardIds','exhaustedIds','shatteredTemporaryIds'].map(k=>[k,[...(c[k]??[])]]),['rng',structuredClone(rng)]]);}
/** Deterministic movement replay shared by the live proposal and receipt validator. */
export function resolveOperationMovement(piles,cards,version,spec,sourceId,targetCardId,handLimit,stream,costCardId=null){
 const targets=operationTargetIds(piles,cards,version,spec).filter(id=>id!==sourceId);
 const count=Math.min(spec.requestedCount,targets.length,Math.max(0,handLimit-(piles.handIds.length-1-(spec.extraCost??0))));
 const direct=spec.selectionMode==='DIRECT';
 const chosen=Array.isArray(targetCardId)?targetCardId:[targetCardId];
 if(!piles.handIds.includes(sourceId)||count<1||direct&&(
    chosen.length!==count||new Set(chosen).size!==count||chosen.some(id=>!targets.includes(id))))
  throw Error('가져올 단어와 장수를 다시 확인하세요.');
 if(spec.extraCost){
  const cost=cards[costCardId];
  if(costCardId===sourceId||!piles.handIds.includes(costCardId)||!cost||cost.temporary||
    cardDefinition(cost,version)?.cardKind==='OBSTACLE')throw Error('다른 손패 1장이 필요합니다.');
  piles.handIds=piles.handIds.filter(id=>id!==costCardId);
  piles.discardIds.unshift(costCardId);
 }else if(costCardId!==null)throw Error('Unexpected operation cost');
 piles.handIds=piles.handIds.filter(id=>id!==sourceId);
 let drawnCardIds;
 switch(spec.selectionMode){
  case 'DRAW':drawnCardIds=drawCards(piles,count,handLimit,stream);break;
  case 'DIRECT':{
   const pile=spec.sourcePile==='DISCARD'?'discardIds':'drawIds';
   drawnCardIds=[...chosen];
   piles[pile]=piles[pile].filter(id=>!chosen.includes(id));
   piles.handIds.push(...drawnCardIds);
   break;
  }
  case 'ORDERED':drawnCardIds=targets.slice(0,count);piles.drawIds=piles.drawIds.filter(id=>!drawnCardIds.includes(id));piles.handIds.push(...drawnCardIds);break;
  case 'RANDOM':{const available=[...targets];drawnCardIds=[];for(let i=0;i<count;i++)drawnCardIds.push(available.splice(randomInt(stream,available.length),1)[0]);piles.discardIds=piles.discardIds.filter(id=>!drawnCardIds.includes(id));piles.handIds.push(...drawnCardIds);break;}
  default:throw Error('Unknown operation selection');
 }
 if(drawnCardIds.length!==count||drawnCardIds.includes(sourceId))throw Error('Operation transfer mismatch');
 // Source is absent during draws/reshuffle/recycle, and enters its destination only now.
 if(spec.afterUseDestination==='DISCARD')piles.discardIds.unshift(sourceId);
 else if(spec.afterUseDestination==='EXHAUSTED')piles.exhaustedIds.push(sourceId);
 else throw Error('Unknown operation destination');
 return drawnCardIds;
}
