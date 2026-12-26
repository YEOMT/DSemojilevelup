import {bossRulesFor} from '../data/bossPolicy.js';
import {safeSeals,sphinxChoices} from './sealSafety.js';
import {applyFinaleHandSeal,isFinaleHandSealed,validateFinaleHandSeal} from './finaleCards.js';
import {cardKind} from '../data/cardCatalog.js';
import {pick} from './rng.js';

const mechanicFor=run=>run?.combat?.enemyState?.bossMechanic;
const turnKey=run=>`${run.combat.enemyState.id}:${run.combat.turnIndex}`;
/** Read only; a completed encounter never leaves an active placement restriction. */
export function isTurnSealed(run,cardId){
 if(isFinaleHandSealed(run,cardId))return true;
 const m=mechanicFor(run);
 return ['0.5.0','0.5.1','0.6.0','0.6.1','0.7.0','0.8.0','0.8.1','0.9.0','0.10.0','0.10.1','0.10.2','0.11.0','0.12.0','0.12.1','0.14.0'].includes(run?.version)&&run.status==='BATTLE'&&run.combat.enemyState.hp>0&&m?.id==='TURN_HAND_SEAL'&&m.sealedForTurnIndex===run.combat.turnIndex&&(m.sealedCardIds??[m.sealedCardId]).includes(cardId);
}
/** One proposal at the actual post-draw turn boundary; no UI/effect callback may call it. */
export function applyTurnHandSeal(run){
 if(run.combat?.enemyState?.bossMechanic?.id==='FINALE_DEEP')return applyFinaleHandSeal(run);
 const c=run.combat,m=mechanicFor(run);
 if(!['0.5.0','0.5.1','0.6.0','0.6.1','0.7.0','0.8.0','0.8.1','0.9.0','0.10.0','0.10.1','0.10.2','0.11.0','0.12.0','0.12.1','0.14.0'].includes(run.version)||m?.id!=='TURN_HAND_SEAL')return null;
 if(m.lastAppliedTurnKey===turnKey(run))return m;
 if(run.progress.stageId!=='stage.05'||run.progress.battleNumber!==22||c.enemyState.hp<=0||c.turnsRemaining<=0)throw Error('Seal outside a live Sphinx turn');
 const previousSealedCardId=m.sealedCardId??null;
 const available=run.activeCardIds.filter(id=>c.handIds.includes(id)&&cardKind(run.cardInstances[id],run)==='WORD');
 if(bossRulesFor(run.config,22)?.safeSealsMax===2){
  const previousSealedCardIds=m.sealedCardIds??[];
  const candidateGroups=sphinxChoices(run,available,previousSealedCardIds);
  const rng=run.rng.encounter,encounterCursorBefore=rng.cursor,encounterStateBefore=rng.state;
  const sealedCardIds=candidateGroups.length?pick(rng,candidateGroups):[];
  const entry={turnIndex:c.turnIndex,turnKey:turnKey(run),availableIds:available,candidateGroups,
   selectedCardIds:[...sealedCardIds],encounterStateBefore,encounterCursorBefore,encounterCursorAfter:rng.cursor};
  const history=[...(m.history??[]),entry];
  c.enemyState.bossMechanic={id:m.id,sealedCardIds:[...sealedCardIds],previousSealedCardIds,
   sealedForTurnIndex:c.turnIndex,sealSequence:history.length,lastAppliedTurnKey:entry.turnKey,history};
  return c.enemyState.bossMechanic;
 }
 let candidateIds=available;
 if(candidateIds.length>1)candidateIds=candidateIds.filter(id=>id!==previousSealedCardId);
 if(run.contentManifest?.vocabularyPolicy){
  const allowed=available.filter(id=>safeSeals(run,available,[id])[0]===id);
  candidateIds=candidateIds.filter(id=>allowed.includes(id));
  if(!candidateIds.length&&allowed.includes(previousSealedCardId))candidateIds=[previousSealedCardId];
 }
 const encounterCursorBefore=run.rng.encounter.cursor,sealedCardId=candidateIds.length?pick(run.rng.encounter,candidateIds):null;
 const history=[...(m.history??[]),{turnIndex:c.turnIndex,selectedCardId:sealedCardId,candidateIds,encounterCursorBefore,encounterCursorAfter:run.rng.encounter.cursor}];
 if(history.length>c.rulesSnapshot.turnLimit)throw Error('Seal history exceeds battle turns');
 c.enemyState.bossMechanic={id:'TURN_HAND_SEAL',sealedCardId,sealedForTurnIndex:c.turnIndex,previousSealedCardId,sealSequence:history.length,lastAppliedTurnKey:turnKey(run),history};
 return c.enemyState.bossMechanic;
}
/** The seal is an ID restriction, never a sixth card pile. DISCARD/DRAW are legal locations. */
export function validateTurnHandSeal(run,{verifyChoices=false}={}){
 validateFinaleHandSeal(run);
 const c=run.combat,m=mechanicFor(run);if(!c)return true;
 const sphinx=['0.5.0','0.5.1','0.6.0','0.6.1','0.7.0','0.8.0','0.8.1','0.9.0','0.10.0','0.10.1','0.10.2','0.11.0','0.12.0','0.12.1','0.14.0'].includes(run.version)&&run.progress.stageId==='stage.05'&&run.progress.battleNumber===22&&c.enemyState.id==='battle.05.05';
 const fail=()=>{throw Error('스핑크스의 턴별 봉인 기록이 잘못되었습니다.');};
 if(!sphinx){if(m?.id==='TURN_HAND_SEAL')fail();return true;}
 if(m?.id!=='TURN_HAND_SEAL'||!Array.isArray(m.history)||m.history.length!==c.turnIndex||m.sealSequence!==c.turnIndex||m.sealedForTurnIndex!==c.turnIndex||m.lastAppliedTurnKey!==turnKey(run)||m.history.length>c.rulesSnapshot.turnLimit)fail();
 // A resolved post-battle removal may retire a formerly sealed/candidate WORD; it is no longer active.
 const removedId=c.settled&&run.reward?.resolved&&run.reward.resolution?.kind==='REMOVE'?run.reward.resolution.cardInstanceId:null;
 const ownedWord=id=>id===removedId||typeof id==='string'&&run.activeCardIds.includes(id)&&run.cardInstances[id]&&cardKind(run.cardInstances[id],run)==='WORD';
 if(bossRulesFor(run.config,22)?.safeSealsMax===2){
  const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
  if('sealedCardId' in m||'previousSealedCardId' in m)fail();
  let previous=[],stream;
  for(const [i,e] of m.history.entries()){
   const hand=e.availableIds,options=e.candidateGroups;
   if(e.turnIndex!==i+1||e.turnKey!==c.enemyState.id+':'+(i+1)||!Array.isArray(hand)||
      hand.length>c.rulesSnapshot.handLimit||!hand.every(ownedWord)||new Set(hand).size!==hand.length||!Array.isArray(options))fail();
   const order=hand.filter(id=>id!==removedId).map(id=>run.activeCardIds.indexOf(id));
   if(order.some((n,j)=>j>0&&n<=order[j-1]))fail();
   if(verifyChoices&&!c.settled&&!same(options,sphinxChoices(run,hand,previous)))fail();
   if(options.some(g=>!Array.isArray(g)||![1,2].includes(g.length)||g.length!==options[0].length||
      g.some((id,j)=>!hand.includes(id)||j&&hand.indexOf(id)<=hand.indexOf(g[j-1])))||
      new Set(options.map(g=>JSON.stringify(g))).size!==options.length)fail();
   stream??={cursor:e.encounterCursorBefore,state:e.encounterStateBefore};
   if(stream.state!==e.encounterStateBefore||stream.cursor!==e.encounterCursorBefore)fail();
   const selected=options.length?pick(stream,options):[];
   if(!same(selected,e.selectedCardIds)||stream.cursor!==e.encounterCursorAfter)fail();
   previous=selected;
  }
  if(!same(m.sealedCardIds,previous)||!same(m.previousSealedCardIds,m.history.at(-2)?.selectedCardIds??[])||
     stream.cursor!==run.rng.encounter.cursor||stream.state!==run.rng.encounter.state||
     c.sentenceSlots.some(slot=>previous.includes(slot.cardInstanceId)))fail();
  return true;
 }
 if('sealedCardIds' in m||'previousSealedCardIds' in m)fail();
 let previous=null,cursor=null;
 for(const [i,e]of m.history.entries()){
  if(e.turnIndex!==i+1||!Array.isArray(e.candidateIds)||new Set(e.candidateIds).size!==e.candidateIds.length||e.candidateIds.some(id=>!ownedWord(id)))fail();
  const order=e.candidateIds.filter(id=>id!==removedId).map(id=>run.activeCardIds.indexOf(id));if(order.some((n,j)=>j>0&&n<=order[j-1]))fail();
  if(e.candidateIds.length?(!ownedWord(e.selectedCardId)||!e.candidateIds.includes(e.selectedCardId)):e.selectedCardId!==null)fail();
  if(!Number.isSafeInteger(e.encounterCursorBefore)||e.encounterCursorBefore<0||e.encounterCursorAfter!==e.encounterCursorBefore+(e.candidateIds.length?1:0)||cursor!==null&&cursor!==e.encounterCursorBefore)fail();
  if(e.candidateIds.length>1&&e.candidateIds.includes(previous))fail();
  previous=e.selectedCardId;cursor=e.encounterCursorAfter;
 }
 if(m.sealedCardId!==previous||m.previousSealedCardId!==(m.history.at(-2)?.selectedCardId??null)||cursor!==run.rng.encounter.cursor)fail();
 if(m.sealedCardId!==null&&(!ownedWord(m.sealedCardId)||c.sentenceSlots.some(slot=>slot.cardInstanceId===m.sealedCardId)))fail();
 return true;
}
