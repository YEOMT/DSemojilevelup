import {vocabulary019Registry} from '../data/language/index.js';
import {hasGrammar097} from '../data/betaPolicy.js';
import {SKY_SHIELD_BLOCK,SKY_SHIELD_BREAK} from '../data/stage4.js';

// These original campaigns persist LINK.CLAUSE receipt labels and highlights.
export const usesLegacySkyRules=analysis=>['0.4.0','0.5.0'].includes(analysis.grammarVersion);

// Walk only the selected parse tree. An auxiliary, a second tag for a
// content clause or a second verb in one VP isn't another clause.
export function skyShieldReleaseHits(analysis, submittedCards) {
 if(!['VALID','VALID_WITH_ISSUES'].includes(analysis?.status))return [];
 const links=(analysis.grammarHits??[]).filter(h=>h.tag==='LINK.CLAUSE'&&h.connectorRole==='CLAUSE'&&['VALID','RECOVERED'].includes(h.validity));
 if(usesLegacySkyRules(analysis))return links.filter(h=>h.connectorCardIds?.length);
 const ids=submittedCards&&new Set(submittedCards.map(c=>c.instanceId));
 const consumed=new Set(analysis.coverage?.consumedCardIds);
 const excluded=new Set([...(analysis.excludedCardIds??[]),...(analysis.coverage?.unlicensedCardIds??[])]);
 const physical=id=>consumed.has(id)&&!excluded.has(id)&&(!ids||ids.has(id));
 const nodes=new Map(analysis.nodes?.map(n=>[n.id,n]));
 const selected=new Set();
 function visit(id){
  const n=nodes.get(id);
  if(!n||selected.has(id))return;
  selected.add(id);
  for(const child of n.children??[])visit(child);
 }
 visit(analysis.rootNodeId);
 const predicates=new Map(),used=new Set();
 for(const c of analysis.clauses??[]){
  const node=nodes.get(c.nodeId);
  // Commands have an actual predicate but no overt finite subject or
  // tense. Do not promote infinitives, participles or a second VP to peers.
  const command=hasGrammar097(analysis.credit?.policy)&&['MAIN','COORDINATE'].includes(c.role)&&
   c.mood==='IMPERATIVE'&&c.implicitSubject?.verified===true&&c.implicitSubject.physical===false&&
   c.implicitSubject.lemma==='you'&&!c.subjectNodeId;
  if(!(c.finite||command)||!selected.has(c.nodeId)||node.clauseId!==c.id||!node.cardIds.every(physical))continue;
  const vp=analysis.verbPhrases?.find(v=>v.clauseId===c.id&&selected.has(v.nodeId)&&
   node.cardIds.includes(v.lexicalVerbCardId)&&(command?v.mood==='IMPERATIVE'&&v.lexicalVerbCardId===c.verbCardId:
    c.finiteVerbCardIds.includes(v.finiteCardId)&&node.cardIds.includes(v.finiteCardId)));
  const head=command?vp?.lexicalVerbCardId:vp?.finiteCardId;
  if(!head||used.has(head))continue;
  used.add(head);
  predicates.set(c.id,{...c,head:vp.lexicalVerbCardId});
 }
 const main=predicates.get(analysis.mainClauseId);
 if(!main)return [];
 const connected=new Set([main.id]),hits=[];
 for(const c of predicates.values()){
  const parent=predicates.get(c.parentClauseId??main.id);
  if(c===main||!parent||!connected.has(parent.id)||connected.has(c.id))continue;
  const link=links.find(h=>selected.has(h.linkNodeId)&&h.clauseIds.includes(c.id)&&h.cardIds.every(physical));
  let basis=link,markers=link?.connectorCardIds;
  if(c.role==='RELATIVE'){
   const rel=analysis.relativeClauses?.find(r=>r.childClauseId===c.id&&r.parentClauseId===parent.id&&
    selected.has(r.nodeId)&&r.validity==='VALID'&&!r.ownIssueIds.length&&physical(r.antecedentHeadCardId));
   if(!rel)continue;
   basis=analysis.grammarHits.find(h=>h.relativeClauseId===rel.id&&h.scopeNodeId===rel.nodeId)??rel;
   markers=rel.markerCardId?[rel.markerCardId]:[rel.antecedentHeadCardId,c.head];
  }else if(!link){
   basis=analysis.nominalStructures?.find(n=>selected.has(n.nodeId)&&n.clauseIds.includes(c.id)&&
    n.validity==='VALID'&&!n.ownIssueIds.length&&n.cardIds.every(physical));
   if(!basis)continue;
   markers=basis.markerCardId?[basis.markerCardId]:[];
  }
  const cardIds=markers?.length?markers:[parent.head,c.head];
  if(!cardIds.every(physical))continue;
  connected.add(c.id);
  if(!hits.some(h=>h.id===basis.id))hits.push({id:basis.id,cardIds});
 }
 return hits;
}
// A physical FUNCTION on the selected tree is a boss-only witness.
// It never enters skyShieldReleaseHits, shared by the region and grammar bonuses.
export function functionWitness(analysis,cards){
 if(!['VALID','VALID_WITH_ISSUES'].includes(analysis?.status))return null;
 const coverage=analysis.coverage,used=new Set(coverage?.consumedCardIds);
 const excluded=new Set([...(analysis.excludedCardIds??[]),...(coverage?.unlicensedCardIds??[]),
  ...(coverage?.issueAffectedCardIds??[]),...(analysis.credit?.excludedCardIds??[])]);
 // A misplaced subject and verb are the two feedback targets, but their
 // question marker cannot independently release the easier shield.
 if(hasGrammar097(analysis.credit?.policy)){
  for(const q of analysis.embeddedQuestions??[])if(q.inverted)excluded.add(q.markerCardId);
  for(const node of analysis.nodes)if(node.type==='COORDINATED_CONTENT'&&
    analysis.embeddedQuestions?.some(q=>q.inverted&&node.children.includes(q.nodeId)))excluded.add(node.connector);
 }
 const nodes=new Map(analysis.nodes.map(n=>[n.id,n])),seen=new Set();
 function visit(id){
  const n=nodes.get(id);
  if(!n||seen.has(id))return;
  seen.add(id);
  for(const child of n.children??[])visit(child);
 }
 visit(analysis.rootNodeId);
 if(!analysis.clauses?.some(c=>c.id===analysis.mainClauseId&&seen.has(c.nodeId)))return null;
 for(const card of cards){
  const id=card.instanceId,def=vocabulary019Registry.cardById[card.cardDefId];
  if(!used.has(id)||excluded.has(id)||vocabulary019Registry.lexemeById[def?.lexemeId]?.pos!=='FUNCTION')continue;
  if([...seen].some(k=>nodes.get(k).cardIds?.includes(id)))return id;
 }
 return null;
}
export function skyShieldEvent(analysis,score,boss,hits=skyShieldReleaseHits(analysis),cards=[]){
 const extra=score>0&&!hits.length&&boss.release==='validFunctionCardOrExistingClause'&&functionWitness(analysis,cards);
 const releases=!!extra||hits.length>0&&(!boss.release||score>0),after=structuredClone(boss);if(releases)after.active=false;
 const legacy=usesLegacySkyRules(analysis);
 const labelKo=extra?'연결어 사용 · 보호막 해제':legacy
  ? (releases?'절이 이어지며 보호막이 깨집니다!':'보호막에 피해가 반감되었습니다. 접속사로 절을 이어 보호막을 깨 보세요.')
  : (releases?SKY_SHIELD_BREAK:SKY_SHIELD_BLOCK);
 const highlightCardIds=extra?[extra]:[...new Set(hits.flatMap(h=>legacy?h.connectorCardIds:h.cardIds))];
 return {phase:'BOSS',sourceType:'BOSS',sourceId:releases?'boss.skyShield.release':'boss.skyShield.reduce',labelKo,operation:releases?'SET':'MULTIPLY',operand:releases?score:{num:1,den:2},evidenceRefs:extra?[extra]:hits.map(h=>h.id),highlightCardIds,bossStateBefore:structuredClone(boss),bossStateAfter:after};
}
export function validateSkyShield(enemy){const b=enemy.bossMechanic;if(!b||b.id!=='CLAUSE_LINK_SHIELD'||typeof b.active!=='boolean'||b.multiplier?.num!==1||b.multiplier?.den!==2)throw Error('연결 보호막 정의가 잘못되었습니다.');return true;}
