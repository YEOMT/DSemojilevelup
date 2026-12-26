import {bossRulesFor} from '../data/bossPolicy.js';
import {submissionRegistry} from '../data/language/index.js';

export function hasOpenSvoo(card,registry){
  const def=registry.cardById[card?.cardDefId];
  return !!def?.runtimeReady&&[def.lexemeId,...(def.secondaryLexemeIds??[])].some(id=>{
    const lex=registry.lexemeById[id];
    return lex?.pos==='VERB'&&lex.runtimeReady&&lex.senseIds.some(sid=>
      registry.senseById[sid].frameBindings.some(b=>b.runtimeReady&&b.frameId==='frame.svoo'));
  });
}

// Run once after the normal shuffle, sentence guarantee and polished operations.
export function applyHarborOpening(run,piles){
  if(run.progress.battleNumber!==7||!bossRulesFor(run.config,7)?.openingVerbSwapMax)return;
  const {openingTrace:trace,handIds,drawIds}=piles;
  if(trace.harborSwap||!run.eligibility.runOwnUnlocks.includes('pack.svoo'))return;
  const registry=submissionRegistry(run),cards=run.cardInstances;
  const eligible=id=>hasOpenSvoo(cards[id],registry);
  if(handIds.some(eligible))return;
  const protectedIds=new Set([
    ...trace.witnessSlots.map(s=>s.cardInstanceId),
    ...(trace.beWitnessSlots??[]).map(s=>s.cardInstanceId),
    ...(trace.operations??[]).map(o=>o.id)
  ]);
  const free=id=>!cards[id].temporary&&!cards[id].specialEffectId&&!protectedIds.has(id);
  const handIndex=handIds.findLastIndex(free),drawIndex=drawIds.findIndex(id=>free(id)&&eligible(id));
  if(handIndex<0||drawIndex<0)return;
  const outgoingId=handIds[handIndex],incomingId=drawIds[drawIndex];
  trace.harborSwap={incomingId,outgoingId,handIndex,drawIndex};
  handIds[handIndex]=incomingId;
  drawIds[drawIndex]=outgoingId;
}
