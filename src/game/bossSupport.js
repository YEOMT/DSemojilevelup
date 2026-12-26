import {aidRecord,aidSources,buildBossPaths} from './bossPaths.js';
import {submissionRegistry} from '../data/language/index.js';
import {hasFairness} from '../data/betaPolicy.js';

const goals={
 12:['PAST','PRESENT','FUTURE'],27:['CRYSTAL0','CRYSTAL1','CRYSTAL2','CRYSTAL3','CRYSTAL4'],
 37:['RELATIVE','SUBJECT','OBJECT'],42:['NOMINAL'],47:['COUNTERFACTUAL','ACTIVE','PASSIVE','PARTICIPIAL'],
 48:['TASK0','TASK1'],49:['TASK0','TASK1']
};
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const check=ok=>{if(!ok)throw Error('전투 지원 빙정의 지급·소비 기록이 일치하지 않습니다.');};
export function canSupport(run){
 const c=run.combat;
 return run.status==='BATTLE'&&c?.phase==='EDIT'&&c.enemyState.hp>0&&c.turnsRemaining>0&&
  !!goals[run.progress.battleNumber]&&hasFairness(submissionRegistry(run).gradingPolicy);
}

// An uncalled support is held outside the seeded draw, discard and hand.
// A returned/removed card is just a normal battle-only WORD in a live pile.
export function supportReserve(c){
 if(!c.aidReceipts)return [];
 const inPlay=new Set([...c.handIds,...c.drawIds,...c.discardIds,...c.shatteredTemporaryIds,...c.sentenceSlots.map(s=>s.cardInstanceId)]);
 return c.temporaryCardIds.filter(id=>aidSources.has(c.temporaryCardMeta[id]?.source)&&!inPlay.has(id));
}
function stillNeeded(c,id){
 const {goal}=c.temporaryCardMeta[id],m=c.enemyState.bossMechanic;
 if(m.threads&&goal in m.threads)return !m.threads[goal];
 if(m.id==='DUAL_RELATIVE_SEAL')return !m.unlocked&&!m.roleEvidence?.[goal];
 if(m.id==='FROST_CRYSTAL_LOCK')return m.crystalsRemaining>0;
 if(m.id==='FINALE_SURFACE')return goal==='TASK'+m.taskCursor;
 if(m.id==='FINALE_DEEP')return !!m.activeTask&&goal==='TASK'+m.completedRuneSeals;
 return true;
}
export function callableSupport(c){
 const reserve=supportReserve(c);
 return [...reserve.filter(id=>stillNeeded(c,id)),...[...c.drawIds,...c.discardIds].filter(id=>{
  const src=c.temporaryCardMeta?.[id]?.source;
  return src==='FINALE_SURFACE_FROST'||aidSources.has(src)&&stillNeeded(c,id);
 })];
}

// An old save can already be on the last turn. Only expose existing
// physical constituents of a verified rescue, never an extra copy or turn.
export function recovery(run,plan){
 const c=run.combat;
 if(!c?.aidReceipts?.some(r=>r.recovery))return null;
 const paths=(plan??buildBossPaths(run)).paths,m=c.enemyState.bossMechanic;
 const required=m.layersRemaining??(m.phases?m.phases.length-m.activePhase:
  m.threads&&!paths.some(p=>p.goal==='BOTH')?Object.values(m.threads).filter(x=>!x).length:1);
 const possible=paths.length>0&&c.turnsRemaining>=required;
 const slots=paths[0]?.slots??[];
 const ids=slots.map(s=>s.cardInstanceId).filter(id=>c.drawIds.includes(id)||c.discardIds.includes(id));
 return {ids,possible};
}
export function ensureBossSupport(run,{restoring=false}={}){
 if(!canSupport(run))return;
 const c=run.combat,plan=buildBossPaths(run);
 const rescue=restoring&&!c.aidReceipts&&!hasFairness(run.contentManifest.gradingPolicy)&&
  (c.turnsRemaining===1||c.turnsRemaining<plan.paths.filter(p=>p.goal!=='BOTH').length);
 for(const entry of plan.grants){
  const {id,meta,card}=aidRecord(run,entry);
  check(!run.cardInstances[id]&&run.contentManifest.cardDefIds.includes(card.cardDefId));
  (c.aidReceipts??=[]).push({...entry,id,turn:c.turnIndex,...(rescue?{recovery:true}:{})});
  (c.temporaryCardIds??=[]).push(id);
  (c.temporaryCardMeta??={})[id]=meta;
  c.shatteredTemporaryIds??=[];
  run.cardInstances[id]=card;
  if(c.clauseThreadCardBaseline)c.clauseThreadCardBaseline[id]=structuredClone(card);
 }
 return plan;
}

function withoutAid(c,set){
 const keep=id=>!set.has(id);
 const result={...c};
 for(const k of ['temporaryCardIds','shatteredTemporaryIds'])result[k]=c[k].filter(keep);
 result.temporaryCardMeta=Object.fromEntries(Object.entries(c.temporaryCardMeta).filter(([id])=>keep(id)));
 if(!c.frostSupplyTrace&&!c.finaleDustTrace){
  check(!result.temporaryCardIds.length&&!result.shatteredTemporaryIds.length&&!Object.keys(result.temporaryCardMeta).length);
  for(const k of ['temporaryCardIds','temporaryCardMeta','shatteredTemporaryIds'])delete result[k];
 }
 delete result.aidReceipts;
 return result;
}

// Verify the new partition separately and present the original sources and
// original receipts, unchanged, to each historical validator.
export function withoutVerifiedSupport(run){
 const c=run.combat;
 if(!c?.aidReceipts)return run;
 const keys=goals[run.progress.battleNumber],ids=new Set();
 check(keys&&Array.isArray(c.aidReceipts)&&c.aidReceipts.length&&run.status==='BATTLE');
 const cards={...run.cardInstances};
 for(const [i,r] of c.aidReceipts.entries()){
  const {id,card,meta}=aidRecord(run,r);
  if(['SUBJECT','OBJECT'].includes(r.goal))check(!!c.enemyState.bossMechanic?.roleEvidence);
  if(r.goal.startsWith('CRYSTAL'))check(Number(r.goal.slice(7))<c.enemyState.bossMechanic?.crystalsMax);
  if(r.recovery!==undefined)check(r.recovery===true&&!hasFairness(run.contentManifest.gradingPolicy)&&r.turn===c.aidReceipts[0].turn);
  check(r.ordinal===i&&r.id===id&&Number.isInteger(r.turn)&&r.turn>0&&r.turn<=c.turnIndex&&keys.includes(r.goal)&&
   r.crystal===(r.key==='twice'&&run.progress.battleNumber===27)&&c.temporaryCardIds.includes(id)&&!run.activeCardIds.includes(id)&&
   !c.exhaustedIds?.includes(id)&&same(meta,c.temporaryCardMeta[id])&&same(cards[id],card)&&!ids.has(id));
  ids.add(id);delete cards[id];
 }
 const consumed=[];
 const history=run.stats.history.map(a=>{
  if(a.battleId!==c.enemyState.id)return a;
  const used=a.consumedTemporaryCardIds??[];
  for(const id of used)if(ids.has(id)){
   check(a.sentenceSnapshot.orderedTokens.some(t=>t.cardInstanceId===id&&t.cardDefId===c.temporaryCardMeta[id].cardDefId));
   consumed.push(id);
  }
  return {...a,consumedTemporaryCardIds:used.filter(id=>!ids.has(id))};
 });
 check(new Set(consumed).size===consumed.length&&same(consumed.sort(),c.shatteredTemporaryIds.filter(id=>ids.has(id)).sort()));
 return {...run,combat:withoutAid(c,ids),cardInstances:cards,stats:{...run.stats,history}};
}
export function cleanupSupport(run){
 const c=run.combat;
 if(!c?.aidReceipts)return;
 const removed=new Set(c.aidReceipts.map(r=>r.id));
 c.aidCleanup=c.aidReceipts;
 const rest=withoutAid(c,removed);
 for(const k of ['aidReceipts','temporaryCardIds','temporaryCardMeta','shatteredTemporaryIds'])delete c[k];
 Object.assign(c,rest);
 for(const key of ['handIds','drawIds','discardIds'])c[key]=c[key].filter(id=>!removed.has(id));
 c.sentenceSlots=c.sentenceSlots.filter(s=>!removed.has(s.cardInstanceId));
 for(const id of removed)delete run.cardInstances[id];
}
