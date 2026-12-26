import {registryForVersion,registryForReceipt} from '../data/language/index.js';
import {GRADING_095,hasGrammar097} from '../data/betaPolicy.js';
import {analyzeSentence} from './grammar/index.js';
const okStatus=a=>['VALID','VALID_WITH_ISSUES'].includes(a?.status);
const digest=row=>{let h=2166136261;for(const c of JSON.stringify(row)){h=Math.imul(h^c.charCodeAt(0),16777619);}return (h>>>0).toString(16).padStart(8,'0');};
/** Extract from the selected analysis graph, before applying a battle policy. */
function relativeRows(analysis,submittedCards=[]){
 if(!okStatus(analysis)||!['0.8.0','0.9.0','0.10.0','0.10.1','0.10.2','0.11.0','0.12.0','0.12.1','0.14.0'].includes(analysis.grammarVersion))return [];
 const physical=new Set(submittedCards.map(c=>c.instanceId)),covered=new Set(analysis.coverage?.consumedCardIds??[]);
 if(physical.size!==submittedCards.length||physical.size!==covered.size||[...covered].some(id=>!physical.has(id)))return [];
 const selected=new Set();
 function visit(id){
  const node=analysis.nodes?.find(n=>n.id===id);
  if(!node||selected.has(id))return;
  selected.add(id);
  for(const child of node.children??[])visit(child);
 }
 visit(analysis.rootNodeId);
 return (analysis.relativeClauses??[]).filter(r=>{
  const node=analysis.nodes.find(n=>n.id===r.nodeId),clause=analysis.clauses.find(c=>c.id===r.childClauseId);
  if(!selected.has(r.nodeId)||!selected.has(r.antecedentNodeId)||!['SUBJECT','OBJECT'].includes(r.relativeRole)||
    r.relativeRole==='SUBJECT'&&!physical.has(r.markerCardId))return false;
  return r.kind==='RELATIVE_PRONOUN'&&r.bonusEligible===true&&r.validity==='VALID'&&r.ownIssueIds?.length===0&&r.finiteVerbCardIds?.length>0&&node?.type==='RELATIVE_CLAUSE'&&node.children.includes(clause?.nodeId)&&clause.finite===true&&r.cardIds.every(id=>physical.has(id)&&covered.has(id))&&physical.has(r.antecedentHeadCardId)&&r.finiteVerbCardIds.every(id=>r.cardIds.includes(id))&&analysis.grammarHits.some(h=>h.relativeClauseId===r.id&&h.scopeNodeId===r.nodeId&&h.tag===`CLAUSE.RELATIVE.${r.relativeRole}`&&h.validity==='VALID'&&h.bonusEligible===true);
 });
}

export function relativeSealPair(analysis,submittedCards=[]){
 const rows=relativeRows(analysis,submittedCards);
 for(const s of rows.filter(r=>r.relativeRole==='SUBJECT'))for(const o of rows.filter(r=>r.relativeRole==='OBJECT'))if(s.nodeId!==o.nodeId&&s.childClauseId!==o.childClauseId&&s.rootSentenceId===o.rootSentenceId)return {sentenceId:s.rootSentenceId,subjectRelativeId:s.id,objectRelativeId:o.id,subjectEvidenceDigest:digest(s),objectEvidenceDigest:digest(o)};
 return null;
}
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);

function accumulate(analysis,submittedCards,enemy,attackId,evidence){
 for(const row of relativeRows(analysis,submittedCards)){
  const role=row.relativeRole;
  if(evidence[role])continue;
  const other=evidence[role==='SUBJECT'?'OBJECT':'SUBJECT'];
  if(other?.attackId===attackId&&(other.nodeId===row.nodeId||other.clauseId===row.childClauseId||
    other.sentenceId!==row.rootSentenceId||other.relativeId===row.id))continue;
  evidence[role]={battleId:enemy.id,attackId,role,gradingPolicy:analysis.credit.policy,
   sentenceId:row.rootSentenceId,nodeId:row.nodeId,clauseId:row.childClauseId,relativeId:row.id,
   antecedentHeadCardId:row.antecedentHeadCardId,cardIds:[...row.cardIds],evidenceDigest:digest(row)};
 }
 return accumulatedWitness(evidence);
}

function accumulatedWitness({SUBJECT:s,OBJECT:o}){
 if(!s||!o)return null;
 // Relative node indices start at zero in each independent submission.
 return {subjectAttackId:s.attackId,objectAttackId:o.attackId,subjectRelativeId:s.relativeId,
  objectRelativeId:o.relativeId,subjectEvidenceDigest:s.evidenceDigest,objectEvidenceDigest:o.evidenceDigest};
}

export function validateDualRelativeSeal(enemy){
 const b=enemy?.bossMechanic,integer=n=>Number.isSafeInteger(n)&&n>=0,fail=()=>{throw Error('Invalid dual relative seal');};
 if(b?.id!=='DUAL_RELATIVE_SEAL'||typeof b.unlocked!=='boolean'||!integer(b.totalPreventedDamage)||!Array.isArray(b.appliedAttackIds)||b.appliedAttackIds.some(id=>typeof id!=='string'||!id)||new Set(b.appliedAttackIds).size!==b.appliedAttackIds.length||!integer(enemy.hp)||!b.unlocked&&enemy.hp<1)fail();
 if('subjectDone'in b||'objectDone'in b)fail();
 if(b.roleEvidence!==undefined){
  if(!b.roleEvidence||Array.isArray(b.roleEvidence)||typeof b.roleEvidence!=='object')fail();
  for(const [key,r] of Object.entries(b.roleEvidence)){
   if(!['SUBJECT','OBJECT'].includes(key)||r.role!==key||!b.appliedAttackIds.includes(r.attackId)||
      r.battleId!==enemy.id||!r.gradingPolicy||!r.antecedentHeadCardId||!r.cardIds?.length||!r.relativeId||!r.evidenceDigest)fail();
  }
  const witness=accumulatedWitness(b.roleEvidence);
  if(!!witness!==b.unlocked||!same(witness,b.unlockWitness))fail();
  if(witness){
   const ids=[witness.subjectAttackId,witness.objectAttackId];
   if(b.unlockedByAttackId!==b.appliedAttackIds.findLast(id=>ids.includes(id))||
      ids[0]===ids[1]&&witness.subjectRelativeId===witness.objectRelativeId)fail();
  }else if(b.unlockedByAttackId!==null)fail();
  return true;
 }
 if(!b.unlocked){if(b.unlockedByAttackId!==null||b.unlockWitness!==null)fail();}
 else if(!b.appliedAttackIds.includes(b.unlockedByAttackId)||!b.unlockWitness?.sentenceId||!b.unlockWitness.subjectRelativeId||!b.unlockWitness.objectRelativeId||b.unlockWitness.subjectRelativeId===b.unlockWitness.objectRelativeId||!b.unlockWitness.subjectEvidenceDigest||!b.unlockWitness.objectEvidenceDigest)fail();
 return true;
}
export function resolveDualRelativeSeal(analysis,power,enemy,{attackId,submittedCards=[]}={}){
 validateDualRelativeSeal(enemy);
 if(!Number.isSafeInteger(power)||power<0||typeof attackId!=='string'||!attackId)throw Error('Invalid relative seal attack');
 const after=structuredClone(enemy.bossMechanic);
 if(after.appliedAttackIds.includes(attackId))return {bossStateAfter:after,enemyHpAfter:enemy.hp,actualHpLoss:0,preventedDamage:0,overkill:0,replayed:true,unlockedNow:false};
 const witness=power<=0||after.unlocked?null:after.roleEvidence?
  accumulate(analysis,submittedCards,enemy,attackId,after.roleEvidence):relativeSealPair(analysis,submittedCards);
 const unlockedNow=!!witness;
 if(unlockedNow)Object.assign(after,{unlocked:true,unlockedByAttackId:attackId,unlockWitness:witness});
 after.appliedAttackIds.push(attackId);
 const effective=okStatus(analysis)?power:0,enemyHpAfter=Math.max(after.unlocked?0:1,enemy.hp-effective),actualHpLoss=enemy.hp-enemyHpAfter;
 const preventedDamage=after.unlocked?0:Math.max(0,effective-actualHpLoss);after.totalPreventedDamage+=preventedDamage;
 return {bossStateAfter:after,enemyHpAfter,actualHpLoss,preventedDamage,overkill:after.unlocked?Math.max(0,effective-enemy.hp):0,replayed:false,unlockedNow};
}
/** Keep the unlocking submission independently of rolling UI history. No live-deck lookup. */
export function relativeSealReceipt(resolution){
 return {...Object.fromEntries(['attackId','runId','battleId','sentenceSnapshot','cardScoringSnapshot','preBossScore','enemyHpBefore','enemyHpAfter','bossStateBefore','bossStateAfter'].map(k=>[k,structuredClone(resolution[k])])),grammarPatchVersion:resolution.analysis.grammarPatchVersion,...(resolution.analysis.adjectiveModifierPolicy?{adjectiveModifierPolicy:resolution.analysis.adjectiveModifierPolicy}:{})};
}
// A battle lasts at most eight turns. The rolling twelve-attack history
// therefore contains all first-role submissions, even when not yet unlocked.
function replayAccumulation(run,b,fail){
 const {enemyState:e}=run.combat;
 let m={id:b.id,unlocked:false,unlockedByAttackId:null,unlockWitness:null,
  appliedAttackIds:[],totalPreventedDamage:0,relativeRoles:b.relativeRoles,roleEvidence:{}};
 const attacks=run.stats.history.filter(a=>a.battleId===e.id&&a.relativeSealResult).reverse();
 if(!same(attacks.map(a=>a.attackId),b.appliedAttackIds))fail();
 for(const a of attacks){
  const cards=a.cardScoringSnapshot,tokens=a.sentenceSnapshot.orderedTokens;
  // One role may already be sealed by a 095 attack when a resumed
  // expedition submits the other under 097. Verify each original policy.
  const policy=a.sentenceSnapshot.gradingPolicy;
  const upgraded=run.gradingPolicy===GRADING_095&&hasGrammar097(policy);
  if(a.runId!==run.runId||!a.attackId.startsWith(run.runId+':battle.37:attack.')||
     (policy!==run.gradingPolicy&&!upgraded)||a.analysis?.credit?.policy!==policy||cards.length!==tokens.length||
     cards.some((card,i)=>card.instanceId!==tokens[i].cardInstanceId||card.cardDefId!==tokens[i].cardDefId)||
     !same(m,a.bossStateBefore))fail();
  const analysis=analyzeSentence(a.sentenceSnapshot,registryForReceipt(run,a));
  const result=resolveDualRelativeSeal(analysis,a.preBossScore,{id:e.id,hp:a.enemyHpBefore,bossMechanic:m},
   {attackId:a.attackId,submittedCards:cards});
  if(result.enemyHpAfter!==a.enemyHpAfter||!same(result.bossStateAfter,a.bossStateAfter))fail();
  m=result.bossStateAfter;
 }
 if(!same(m,b))fail();
}

export function validateRelativeSealReceipt(run){
 const c=run.combat,b=c?.enemyState.bossMechanic,r=c?.relativeSealUnlockReceipt,fail=()=>{throw Error('Invalid relative seal unlock receipt');};
 if(b?.id!=='DUAL_RELATIVE_SEAL'){if(r!==undefined)fail();return true;}
 validateDualRelativeSeal(c.enemyState);
 if(b.roleEvidence)replayAccumulation(run,b,fail);
 if(!b.unlocked){if(r!==undefined)fail();return true;}
 if(!r||r.runId!==run.runId||r.battleId!==c.enemyState.id||r.attackId!==b.unlockedByAttackId||r.sentenceSnapshot?.languageVersion!==(['0.9.0','0.10.0','0.10.1','0.10.2','0.11.0','0.12.0','0.12.1','0.14.0'].includes(run.version)?(registryForVersion(run).languagePolicyVersion??registryForVersion(run).version):'0.8.0')||r.preBossScore<=0||r.bossStateBefore?.unlocked!==false||r.bossStateAfter?.unlocked!==true)fail();
 const tokens=r.sentenceSnapshot.orderedTokens;
 if(!Array.isArray(r.cardScoringSnapshot)||r.cardScoringSnapshot.length!==tokens.length||r.cardScoringSnapshot.some((x,i)=>x.instanceId!==tokens[i].cardInstanceId||x.cardDefId!==tokens[i].cardDefId))fail();
 if(['0.9.0','0.10.0','0.10.1','0.10.2','0.11.0','0.12.0','0.12.1','0.14.0'].includes(run.version)?r.grammarPatchVersion!==registryForVersion(run).version:run.version==='0.8.1'&&r.grammarPatchVersion!=='0.8.1'||r.grammarPatchVersion!==undefined&&r.grammarPatchVersion!=='0.8.1')fail();
 const analysis=analyzeSentence(r.sentenceSnapshot,registryForReceipt(['0.9.0','0.10.0','0.10.1','0.10.2','0.11.0','0.12.0','0.12.1','0.14.0'].includes(run.version)?run:'0.8.0',r),{historicalReceipt:r.grammarPatchVersion===undefined});
 const result=resolveDualRelativeSeal(analysis,r.preBossScore,{id:r.battleId,hp:r.enemyHpBefore,bossMechanic:r.bossStateBefore},{attackId:r.attackId,submittedCards:r.cardScoringSnapshot});
 if(!result.unlockedNow||result.enemyHpAfter!==r.enemyHpAfter||JSON.stringify(result.bossStateAfter)!==JSON.stringify(r.bossStateAfter)||JSON.stringify(result.bossStateAfter.unlockWitness)!==JSON.stringify(b.unlockWitness))fail();
 return true;
}
