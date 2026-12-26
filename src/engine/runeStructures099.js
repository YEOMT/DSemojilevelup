import {libraryTargetEvidence} from './libraryEvidence.js';

// Reuse the selected passive VP for the rune and region target. Do not
// add a VOICE hit to the grammar arithmetic or boss mechanics.
export function passiveInfinitiveEvidence(analysis){
 if(!['VALID','VALID_WITH_ISSUES'].includes(analysis?.status))return [];
 const used=contributingWords(analysis);
 const rows=[];
 for(const vp of analysis.verbPhrases??[]){
  if(vp.voice!=='PASSIVE'||vp.finiteCardId||!clean(vp)||!vp.cardIds.every(id=>used.has(id)))continue;
  const aux=vp.auxiliaries?.find(x=>x.role==='PASSIVE'&&vp.cardIds.includes(x.cardInstanceId));
  const pp=analysis.formUses?.find(x=>x.function==='PASSIVE'&&x.resolvedMorphology==='PP'&&
    x.formCardId===vp.lexicalVerbCardId&&x.validity==='VALID'&&x.phraseCardIds.includes(aux?.cardInstanceId));
  if(!aux||!pp)continue;
  const to=analysis.nonfinitePhrases?.find(x=>x.interpretation==='INFINITIVE'&&!x.issueIds.length&&
   vp.cardIds.every(id=>x.cardIds.includes(id))&&analysis.clauses.some(c=>c.id===vp.clauseId&&c.nodeId===x.nodeId));
  const hit=analysis.grammarHits?.find(h=>h.tag==='CLAUSE.INFINITIVE'&&h.validity==='VALID'&&
   h.bonusEligible!==false&&h.scopeNodeId===to?.nodeId&&h.cardIds.every(id=>used.has(id)));
  if(hit)rows.push({id:'passive.'+vp.id,cardIds:[...vp.cardIds],scopeNodeId:vp.nodeId,tag:'VOICE.PASSIVE',validity:'VALID'});
 }
 return rows;
}

const clean=v=>v?.chainWellFormed&&!v.issueIds?.length;
const unique=xs=>[...new Set(xs)];

function contributingWords(a){
 const ids=new Set(a.coverage?.consumedCardIds);
 for(const excluded of [a.coverage?.unlicensedCardIds,a.excludedCardIds,a.credit?.excludedCardIds]){
  for(const id of excluded??[])ids.delete(id);
 }
 return ids;
}

function decision(reason,rows,count=rows.length?1:0){
 return {eligible:count>0,reason:count?reason:'NO_ELIGIBLE_STRUCTURE',count,
  evidenceRefs:unique(rows.map(x=>x.id)),cardIds:unique(rows.flatMap(x=>x.cardIds))};
}

// Connect the two direct constituents of each real LINK, not its transitive
// clauseIds (which can include a relative or infinitive nested in a noun).
// Finite nominal children also connect to their governor without a LINK hit.
function linkedClauses(a,hits,nominals,nodes,used){
 const clauses=a.clauses??[],heads=new Map(),edges=[];
 for(const c of clauses){
  const command=c.mood==='IMPERATIVE'&&c.implicitSubject?.verified&&!c.implicitSubject.physical;
  if(!command&&!(c.finite&&(c.subjectNodeId||c.role==='RELATIVE')))continue;
  const vp=a.verbPhrases.find(v=>v.clauseId===c.id&&used.has(v.lexicalVerbCardId)&&
   (command?v.mood==='IMPERATIVE'&&clean(v):c.finiteVerbCardIds.includes(v.finiteCardId)&&used.has(v.finiteCardId)));
  if(vp)heads.set(c.id,vp.lexicalVerbCardId);
 }
 function endpoint(id){
  const node=nodes.get(id);
  if(!node)return null;
  if(heads.has(node.clauseId))return node.clauseId;
  // A COORDINATION node denotes its first principal clause. Its own
  // edges connect later peers. Never flatten a constituent's descendants.
  for(const child of node.children){
   const peer=endpoint(child);
   if(peer)return peer;
  }
  return null;
 }
 function connect(x,y,source,markers){
  if(!heads.has(x)||!heads.has(y)||x===y||!markers.every(id=>used.has(id)))return;
  edges.push({x,y,id:source.id,cardIds:[heads.get(x),...markers,heads.get(y)]});
 }
 for(const h of hits)if(h.tag==='LINK.CLAUSE'&&h.connectedNodeIds?.length>=2){
  const [x,y]=h.connectedNodeIds.map(endpoint);
  connect(x,y,h,h.connectorCardIds??[]);
 }
 for(const m of nominals)for(const id of m.clauseIds){
  const c=clauses.find(cl=>cl.id===id);
  if(!c||m.clauseIds.includes(c.parentClauseId))continue;
  connect(c.parentClauseId,c.id,m,m.markerCardId?[m.markerCardId]:[]);
 }
 const components=[];
 for(const e of edges){
  const linked=components.filter(s=>s.has(e.x)||s.has(e.y));
  const group=linked[0]??new Set();
  if(!linked.length)components.push(group);
  if(linked.length>1){
   for(const id of linked[1])group.add(id);
   components.splice(components.indexOf(linked[1]),1);
  }
  group.add(e.x).add(e.y);
 }
 const group=components.sort((x,y)=>y.size-x.size)[0]??new Set();
 return {...decision('LINKED_CLAUSES',edges.filter(e=>group.has(e.x)),group.size),clauseIds:[...group]};
}

// Physical head, selected role and a real modifier or adjective phrase must
// agree. The same AP can occur as its own parent in a coordinated AP.
function modifiers(a,hits,kind,used){
 const rows=new Map(),roles=new Map((a.resolvedTokenRoles??[]).map(r=>[r.cardInstanceId,r]));
 const blocked=new Set((a.issues??[]).filter(i=>!i.punctuation).flatMap(i=>i.cardIds));
 // A recovered copula can still have a well-formed AP node. Award the new
 // adjective bonus only for words owned by independently intact clauses.
 if(kind==='ADJECTIVE')for(const c of a.credit?.clauses??[]){
  if(c.grade!=='FULL')for(const id of c.cardIds)blocked.add(id);
 }
 function mark(id,source){
  const r=roles.get(id);
  if(!r||!used.has(id)||blocked.has(id)||rows.has(id))return;
  if(r.selectedPos&&r.selectedPos!==kind)return;
  if(r.role!==kind&&!(kind==='ADJECTIVE'&&r.role==='COMPLEMENT'))return;
  rows.set(id,{id:source.id,cardIds:[id]});
 }
 for(const h of hits)if(h.tag==='MODIFIER.'+kind){
  for(const id of h.modifierCardIds??[h.headCardId])mark(id,h);
 }
 if(kind==='ADJECTIVE')for(const ap of a.nodes??[])if(ap.type==='AP')mark(ap.headCardId,ap);
 const ordered=[...used].filter(id=>rows.has(id)).map(id=>rows.get(id));
 return {...decision(kind,ordered,ordered.length),matches:ordered};
}

export function structuralEvidence(a,hits,prior){
 const used=contributingWords(a);
 const nodes=new Map((a.nodes??[]).map(n=>[n.id,n]));
 const valid=hits.filter(h=>h.validity==='VALID'&&h.cardIds.every(id=>used.has(id)));
 const tag=t=>valid.filter(h=>h.tag===t);
 const selected=name=>valid.filter(h=>prior['rune.'+name].evidenceRefs.includes(h.id));
 const nominals=libraryTargetEvidence(a).filter(n=>n.cardIds.every(id=>used.has(id))&&
  ['NOMINAL_IF','NOMINAL_WHAT','NOMINAL_QUESTION','NOMINAL_THAT','NOMINAL_WHETHER','EXTRAPOSED_SUBJECT_THAT'].includes(n.kind)&&
  n.clauseIds?.some(id=>a.clauses.some(c=>c.id===id&&c.finite&&c.subjectNodeId)));
 const relative=valid.filter(h=>h.tag.startsWith('CLAUSE.RELATIVE.')&&a.relativeClauses?.some(r=>
  r.id===h.relativeClauseId&&r.nodeId===h.scopeNodeId&&r.validity==='VALID'&&!r.ownIssueIds.length&&
  nodes.has(r.antecedentNodeId)&&used.has(r.antecedentHeadCardId)));
 const main=a.clauses?.find(c=>c.id===a.mainClauseId);
 const adjuncts=[];
 for(const h of valid.filter(x=>x.tag.startsWith('CLAUSE.PARTICIPIAL.'))){
  const row=a.participialAdjuncts.find(r=>r.id===h.participialAdjunctId&&r.nodeId===h.scopeNodeId);
  if(main?.subjectNodeId&&row?.validity==='VALID'&&row.bonusEligible&&row.mainClauseId===main.id&&
    row.controllerSubjectNodeId===main.subjectNodeId&&row.commaBoundary?.gapIndex===row.adjunctWordRange[1]&&
    ['ING','PP'].includes(row.participleForm)&&row.wordCardIds.includes(row.participleCardId))
   adjuncts.push({id:h.id,cardIds:row.wordCardIds});
 }
 const corridor=h=>a.corridorStructures?.find(r=>r.id===h.corridorEvidenceId&&r.validity==='VALID');
 const unreal=valid.filter(h=>['CORRIDOR.UNREAL_PRESENT','CORRIDOR.UNREAL_PAST'].includes(h.tag)&&
  corridor(h)?.conditionClauseId&&corridor(h)?.resultClauseId);
 const dependent=new Set(unreal.flatMap(h=>corridor(h).verbPhraseIds));
 const pastPerfect=tag('CORRIDOR.PAST_PERFECT').filter(h=>corridor(h)?.verbPhraseIds.some(id=>
  !dependent.has(id)&&a.verbPhrases.some(v=>v.id===id&&clean(v)&&v.finiteCardId&&v.aspects.includes('PERFECT')&&v.mood!=='COUNTERFACTUAL')));
 const presentPerfect=selected('presentPerfect');
 const passive=[...selected('passive'),...(hits.length?passiveInfinitiveEvidence(a):[])];
 const families={
  perfect:[...presentPerfect,...pastPerfect],passive,infinitive:selected('infinitive'),gerund:selected('gerund'),
  relative,nominal:nominals,participleAdjunct:adjuncts,unreal,comparison:valid.filter(h=>h.tag.startsWith('COMPARISON.')),
  causativePerception:valid.filter(h=>h.tag.startsWith('CONSTRUCTION.'))
 };
 const keys=Object.keys(families).filter(k=>families[k].length);
 const pink=decision('DISTINCT_GRAMMAR_FAMILIES',Object.values(families).flat(),keys.length);
 const familyCards=Object.fromEntries(keys.map(key=>[key,unique(families[key].flatMap(row=>row.cardIds))]));
 return {...prior,
  'rune.adverbs':modifiers(a,hits,'ADVERB',used),
  'rune.roseQuartz':modifiers(a,hits,'ADJECTIVE',used),
  'rune.clauseLink':linkedClauses(a,hits,nominals,nodes,used),
  'rune.passive':decision('PASSIVE_VP',passive),
  'rune.relative':decision('RELATIVE_CLAUSE',relative),
  'rune.unrealPresent':decision('UNREAL_OR_PAST_PERFECT_OR_ADJUNCT',[...unreal,...pastPerfect,...adjuncts]),
  'rune.moonstone':{...decision('PARTICIPIAL_ADJUNCT',adjuncts),mainCardIds:nodes.get(main?.nodeId)?.cardIds??[]},
  'rune.pinkDiamond':{...pink,eligible:keys.length>=2,reason:keys.length>=2?pink.reason:'INSUFFICIENT_FAMILIES',
   families:keys,familyCards,familyRefs:Object.fromEntries(keys.map(k=>[k,families[k].map(row=>row.id)]))}
 };
}
