import {hasFairness,hasPropositions,hasGrammar095,hasGrammar097} from '../../data/betaPolicy.js';
import {addClausePunctuationEvidence} from './clausePunctuationEvidence.js';
import {addCorridorEvidence} from './corridorEvidence.js';
import {emberEvidence} from './emberEvidence.js';
/** Serialize the parser's constituent tree. No token insertion, state, unlocks or arithmetic. */
export function skyEvidence(best,{tokens,registry,candidateCount,workUnits,limits,punctuation=[]}){
 const corridor=registry.version==='0.10.0',library=corridor||registry.version==='0.9.0',waterways=library||registry.version==='0.8.0',ember=waterways||registry.version==='0.7.0',polish061=ember||registry.version==='0.6.1';
 const snow=ember||registry.validationScope==='snow.0.6',desert=snow||registry.validationScope==='desert.0.5';
 const ids=(start,end)=>tokens.slice(start,end).map(t=>t.cardInstanceId),at=i=>tokens[i]?.cardInstanceId??null;
 const issues=[...new Map(best.issues.filter(i=>!i.punctuation).map(i=>[i.causeId,i])).values()].map((i,n)=>({...i,id:`issue.${n}`}));
 const invalidMarkers=snow?(best.tree.hits??[]).filter(h=>/^(COMPARISON|DEGREE)\./.test(h.tag)&&h.bonusEligible===false).flatMap(h=>h.markerCardIds??[]):[];
 const unlicensed=[...new Set([...invalidMarkers,...issues.filter(i=>i.code==='INVALID_ADVERB_TARGET').flatMap(i=>i.cardIds)])],recovered=issues.length>0;
 const nodes=[],clauses=[],vpRows=[],sourceNodes=new Map(),clauseSources=new Map(),nonfiniteSources=[];
 const mainVerb=best.verbIndex;
 function walk(node,parentId=null,parentClauseId=null,level=0,inheritedRole='MAIN'){
  if(node.end===node.start)return null;
  const id=`node.${nodes.length}`,connector=node.connectorIndex===undefined?null:at(node.connectorIndex);
  const record={id,type:node.kind,cardIds:node.cardIndices?node.cardIndices.map(at):ids(node.start,node.end),headCardId:at(node.head),scopeNodeId:parentId,connector,grammaticalRole:node.npRole??null,children:[],...(node.linkRole?{linkRole:node.linkRole}:{}),...(node.features?{grammaticalFeatures:node.features}:{}),...(node.gapRole?{gapRole:node.gapRole,antecedentCardId:at(node.antecedentHead)}:{})};
  nodes.push(record);sourceNodes.set(node,id);let clauseId=parentClauseId,nextLevel=level;
  if(node.nonfinite)nonfiniteSources.push({node:record,source:node});
  if(node.clauseData&&!node.adjunct){const c=node.clauseData,isMain=c.verbIndex===mainVerb&&!clauses.some(x=>x.id==='clause.main');clauseId=isMain?'clause.main':`clause.${clauses.length}`;
   const clause={id:clauseId,nodeId:id,parentClauseId,level,role:isMain?'MAIN':node.clauseRole&&node.clauseRole!=='MAIN'?node.clauseRole:inheritedRole,frameId:c.frameId,internalFrameId:c.internalFrame,...(c.mood?{mood:c.mood,implicitSubject:c.implicitSubject}:{}),verbCardId:c.mood==='EXCLAMATIVE'?null:at(c.verbIndex),subjectNodeId:null,objectNodeId:null,indirectObjectNodeId:null,directObjectNodeId:null};clauses.push(clause);clauseSources.set(clause,c);record.clauseId=clauseId;nextLevel=level+1;
  }
  if(node.verbPhrase)vpRows.push({node:record,vp:node.verbPhrase,clauseId});
  if(node.kind==='PARTICIPIAL_CONNECTION'){
   const matrix=node.children[1],before=clauses.length,matrixId=walk(matrix,id,clauseId,nextLevel,inheritedRole),matrixClause=clauses[before];
   record.children=[walk(node.children[0],id,matrixClause.id,matrixClause.level+1,'ADJUNCT'),matrixId].filter(Boolean);
  }else if(node.kind==='ADVERBIAL_CONNECTION'){
   const dependent=node.children.find(c=>c.clauseRole==='ADVERBIAL'),matrix=node.children.find(c=>c!==dependent&&c.kind!=='CONNECTOR'),before=clauses.length,matrixId=walk(matrix,id,clauseId,nextLevel,node.childClauseRole??inheritedRole),matrixClause=clauses[before];
   record.children=node.children.map(child=>child===matrix?matrixId:walk(child,id,child===dependent?matrixClause.id:clauseId,child===dependent?matrixClause.level+1:nextLevel,node.childClauseRole??inheritedRole)).filter(Boolean);
  }else record.children=(node.children??[]).map(child=>walk(child,id,clauseId,nextLevel,node.childClauseRole??inheritedRole)).filter(Boolean);return id;
 }
 const rootNodeId=walk(best.tree),main=clauses.find(c=>c.id==='clause.main');
 const argumentNode=(p,role)=>p?(sourceNodes.get(p)??nodes.find(n=>n.grammaticalRole===(role??p.npRole)&&n.headCardId===at(p.head)&&n.cardIds.length===p.end-p.start)?.id??null):null;
 for(const [c,source]of clauseSources){c.subjectNodeId=source.mood==='IMPERATIVE'?null:argumentNode(source.subject);c.objectNodeId=source.frameId==='frame.svo'?argumentNode(source.complement,'OBJECT'):desert&&source.frameId==='frame.svoc'?argumentNode(source.complement?.object):null;c.indirectObjectNodeId=argumentNode(source.complement?.indirectObject);c.directObjectNodeId=argumentNode(source.complement?.directObject);if(desert){c.subjectComplementNodeId=source.frameId.startsWith('frame.svc')?argumentNode(source.complement):null;c.objectComplementNodeId=source.frameId==='frame.svoc'?argumentNode(source.complement?.complement):null;const finite=n=>n.verbPhrase?.finiteIndex!=null||registry.languagePolish024&&n.kind==='VP_COORDINATION'&&n.children.some(finite);
   c.finite=source.chunks.some(finite);}}
 if(registry.languageLink244)for(const [clause,source] of clauseSources){
  // The moved object belongs to the child, even when its card is in the
  // parent question. A zero-length GAP has no physical node of its own.
  if(source.complement?.kind==='GAP'&&source.complement.gapRole==='OBJECT'){
   clause.objectNodeId=nodes.find(n=>n.headCardId===at(source.complement.antecedentHead)&&n.grammaticalRole==='OBJECT')?.id??clause.objectNodeId;
  }
 }
 if(!main)throw Error('Missing primary clause evidence');
 const rawHits=best.tree.hits??[],uniqueHits=[...new Map(rawHits.map(h=>[h.evidenceKey,h])).values()];
 const validity=cardIds=>issues.some(i=>i.cardIds.some(id=>cardIds.includes(id)))?'RECOVERED':'VALID';
 const grammarHits=[{id:'hit.mainFrame',tag:registry.frameById[best.internalFrame].tag,frameId:best.frameId,internalFrameId:best.internalFrame,comboImplemented:registry.frameById[best.internalFrame].comboImplemented!==false,scope:'MAIN_CLAUSE',scopeNodeId:main.nodeId,cardIds:nodes.find(n=>n.id===main.nodeId).cardIds.filter(id=>!unlicensed.includes(id)),headCardId:at(mainVerb),validity:recovered?'RECOVERED':'VALID',evidenceKey:'MAIN_CLAUSE:FRAME'},
 ...uniqueHits.map((h,i)=>{const node=nodes.find(n=>n.cardIds.length===h.cardIds.length&&n.cardIds.every((id,i)=>id===h.cardIds[i])&&(!h.linkRole||n.linkRole===h.linkRole)&&(!desert||!h.interpretation||n.type==='NONFINITE_PHRASE'));return {...h,id:`hit.structure.${i}`,scope:h.tag==='LINK.CLAUSE'?'CLAUSE':'PHRASE',scopeNodeId:node?.id??rootNodeId,linkNodeId:h.linkRole?node?.id:null,...(h.linkRole?{connectedNodeIds:h.linkRole==='CONTENT_CLAUSE'?[node?.scopeNodeId,...(node?.children??[])].filter(Boolean):(node?.children??[]).filter(id=>nodes.find(n=>n.id===id)?.type!=='CONNECTOR'),clauseIds:clauses.filter(c=>h.cardIds.some(id=>nodes.find(n=>n.id===c.nodeId)?.cardIds.includes(id))).map(c=>c.id)}:{}),validity:desert&&h.interpretation?h.validity:validity(h.cardIds)};})];
 if(snow)for(const h of grammarHits)if(/^(COMPARISON|DEGREE|QUANTIFIER|ADVERB)\./.test(h.tag)){const owner=clauses.filter(c=>h.cardIds.every(id=>nodes.find(n=>n.id===c.nodeId)?.cardIds.includes(id))).sort((a,b)=>b.level-a.level)[0];h.parentClauseId=owner?.id??'clause.main';h.markerCardIds??=[];h.range=[tokens.findIndex(t=>t.cardInstanceId===h.cardIds[0]),tokens.findIndex(t=>t.cardInstanceId===h.cardIds.at(-1))+1];}
 const verbPhrases=vpRows.map(({node,vp,clauseId},i)=>({id:`vp.${i}`,clauseId,nodeId:node.id,cardIds:node.cardIds,range:[vp.start,vp.end],finiteCardId:vp.finiteIndex===null?null:at(vp.finiteIndex),lexicalVerbCardId:at(vp.lexicalIndex),...(ember?{voice:vp.voice,sourceFrameId:vp.sourceFrameId,sourceVerbSenseId:vp.sourceSenseId}:{}),...(polish061?{finiteIndex:vp.finiteIndex,lexicalIndex:vp.lexicalIndex,verbCardIds:vp.verbIndices.map(at),interveningAdverbCardIds:vp.interveningAdverbIndices.map(at)}:{}),auxiliaries:vp.auxiliaries.map(a=>({cardInstanceId:at(a.index),role:a.role})),tenseFamily:vp.tenseFamily,aspects:vp.aspects,futureMarker:vp.futureMarker,...(corridor?{modal:vp.modal}:{}),chainWellFormed:vp.chainWellFormed,temporalEvidenceEligible:!vp.ellipsis&&vp.finiteIndex!==null&&vp.chainWellFormed,issueIds:issues.filter(x=>(polish061?['AUXILIARY_FORM_REQUIRED',...(registry.languageClassroom243?['INFINITIVE_BASE_REQUIRED']:[]),'ASPECT_USAGE','BE_FORM_REQUIRED','SUBJECT_VERB_AGREEMENT']:['AUXILIARY_FORM_REQUIRED','ASPECT_USAGE']).includes(x.code)&&x.cardIds.some(id=>node.cardIds.includes(id))).map(x=>x.id)}));
 for(const [i,{vp}] of vpRows.entries()){
  const row=verbPhrases[i];
  if(vp.mood==='MANDATIVE'){
   row.mood='MANDATIVE';
   row.temporalEvidenceEligible=false;
  }
  const order=issues.find(e=>e.code==='EMBEDDED_QUESTION_ORDER'&&e.cardIds[0]===row.finiteCardId);
  if(order){
   row.issueIds.push(order.id);
   row.temporalEvidenceEligible=false;
  }
 }
 for(const c of clauses){const vps=verbPhrases.filter(v=>v.clauseId===c.id);c.finiteVerbCardIds=vps.map(v=>v.finiteCardId).filter(Boolean);c.temporalEvidenceIds=vps.filter(v=>v.temporalEvidenceEligible).map(v=>v.id);if(desert)c.finite=c.finiteVerbCardIds.length>0;}
 for(const vp of verbPhrases.filter(v=>v.temporalEvidenceEligible))for(const tag of [...(vp.tenseFamily==='PAST'?['TIME.PAST']:[]),...vp.aspects.filter(a=>a!=='PROGRESSIVE'||!issues.some(i=>i.code==='ASPECT_USAGE'&&i.cardIds.includes(vp.lexicalVerbCardId))).map(a=>`TIME.${a}`),...(vp.futureMarker==='WILL'?['TIME.FUTURE_WILL']:[])])grammarHits.push({id:`hit.${vp.id}.${tag}`,tag,scope:'CLAUSE',scopeNodeId:vp.nodeId,cardIds:vp.cardIds,validity:'VALID',evidenceKey:`${tag}:${vp.id}`});
 for(const vp of verbPhrases)if(clauses.find(c=>c.id===vp.clauseId)?.mood==='IMPERATIVE')vp.mood='IMPERATIVE';
 const roles=[...new Map((best.tree.roles??[]).map(r=>[r.cardInstanceId,r])).values()];
 for(const c of clauses)if(c.mood==='IMPERATIVE'&&(hasGrammar097(registry.gradingPolicy)||c===main)){
  const r=roles.find(r=>r.cardInstanceId===c.verbCardId);
  if(r){r.role='FINITE_VERB';r.labelKo='동사 V · 명령문';}
 }
 const structures=[];
 const binding=tokens[mainVerb].senses.flatMap(s=>s.frameBindings).find(b=>b.frameId==='frame.svoo'&&b.runtimeReady);
 const pp=best.internalFrame==='frame.svo'&&binding?best.suffix?.children.find(p=>p.kind==='PP'&&p.preposition===binding.dativePreposition):null;
 if(pp)structures.push({kind:'DATIVE_ALTERNATION',preposition:pp.preposition,schoolFrameId:'frame.svo',objectNodeId:argumentNode(best.complement),recipientCardIds:ids(pp.start+1,pp.end),ppCardIds:ids(pp.start,pp.end)});
 const nonfinitePhrases=nonfiniteSources.map(({node,source},i)=>{const n=source.nonfinite,ancestor=head=>head===null?null:nodes.find(x=>x.id!==node.id&&x.headCardId===at(head)&&['NP','NONFINITE_PHRASE'].includes(x.type))?.id??null;
  const row={id:`nonfinite.${i}`,nodeId:node.id,formKind:n.formKind,interpretation:n.interpretation,function:n.function,headCardId:node.headCardId,cardIds:node.cardIds,parentNodeId:node.scopeNodeId,issueIds:issues.filter(x=>x.cardIds.some(id=>node.cardIds.includes(id))).map(x=>x.id),controllerNodeId:ancestor(n.controllerHead),gapRole:n.gapRole,antecedentNodeId:ancestor(n.antecedentHead),...(polish061&&n.governorHead!==undefined?{governorNodeId:nodes.find(x=>x.type==='AP'&&x.headCardId===at(n.governorHead)&&x.cardIds.includes(node.headCardId))?.id??null}:{})};Object.assign(node,{formKind:row.formKind,interpretation:row.interpretation,function:row.function});return row;});
 // Resolve the empty argument on the lower predicate, without duplicating
 // the fronted phrase in the tree or adding another scoring event.
 if(registry.languageClassroom243)for(const p of nonfinitePhrases){
  const c=clauses.find(c=>c.nodeId===p.nodeId);
  if(!c||!p.antecedentNodeId)continue;
  if(p.gapRole==='COMPLEMENT')c.subjectComplementNodeId=p.antecedentNodeId;
  if(p.gapRole==='OBJECT'||p.gapRole==='DIRECT_OBJECT'){
   if(c.frameId==='frame.svoo')c.directObjectNodeId=p.antecedentNodeId;
   else if(c.frameId==='frame.svo'&&!c.objectNodeId)c.objectNodeId=p.antecedentNodeId;
  }
 }
 const relativeClauses=[];
 if(waterways)for(const [source,nodeId]of sourceNodes){if(!source.relative)continue;const r=source.relative,node=nodes.find(n=>n.id===nodeId),child=clauses.find(c=>c.nodeId===node.children[0]),parent=clauses.find(c=>c.nodeId===node.scopeNodeId)||clauses.filter(c=>nodes.find(n=>n.id===c.nodeId)?.cardIds.includes(at(source.start))&&c.id!==child?.id).sort((a,b)=>b.level-a.level)[0];
  const ownIssueIds=issues.filter(i=>r.ownIssues.some(x=>x.causeId===i.causeId)).map(i=>i.id),vp=verbPhrases.filter(v=>v.clauseId===child?.id);
  // The relative's finite head and the verb selecting its missing object
  // can be different. Keep the actor as the finite verb's real object.
  const lower=hasPropositions(registry.gradingPolicy)&&r.objectRole==='DIRECT_OBJECT'&&nonfinitePhrases.find(p=>
   p.gapRole==='OBJECT'&&p.antecedentNodeId===(argumentNode(r.antecedent)??node.scopeNodeId)&&node.cardIds.includes(p.headCardId));
  const row={id:'relative.'+relativeClauses.length,nodeId,childClauseId:child?.id??null,parentClauseId:child?.parentClauseId??parent?.id??null,rootSentenceId:'sentence',antecedentNodeId:argumentNode(r.antecedent)??node.scopeNodeId,antecedentHeadCardId:at(source.antecedentHead),markerCardId:r.markerIndex===null?null:at(r.markerIndex),markerLemma:r.markerLemma,markerOmitted:r.markerOmitted,kind:r.adverbKind?'RELATIVE_ADVERB':'RELATIVE_PRONOUN',relativeRole:r.relativeRole,objectRole:r.objectRole,adverbKind:r.adverbKind,predicateHeadCardId:at(source.head),finiteVerbCardIds:vp.map(v=>v.finiteCardId).filter(Boolean),gapGovernorNodeId:lower?.nodeId??vp[0]?.nodeId??child?.nodeId,cardIds:node.cardIds,markerCardIds:r.markerIndex===null?[]:[at(r.markerIndex)],range:[source.start,source.end],ownEssentialCardIds:[at(source.antecedentHead),...vp.flatMap(v=>v.cardIds),...(r.markerIndex===null?[]:[at(r.markerIndex)])],ownIssueIds,validity:ownIssueIds.length?'RECOVERED':'VALID',bonusEligible:ownIssueIds.length===0&&vp.some(v=>v.finiteCardId)};relativeClauses.push(row);grammarHits.push({id:'hit.'+row.id,tag:'CLAUSE.RELATIVE.'+row.relativeRole,scope:'CLAUSE',scopeNodeId:nodeId,relativeClauseId:row.id,cardIds:row.cardIds,headCardId:row.predicateHeadCardId,validity:row.validity,bonusEligible:row.bonusEligible,comboImplemented:true,evidenceKey:'RELATIVE:'+nodeId});
 }
 const questionClauses=[],embeddedQuestions=[];
 if(waterways)for(const [source,nodeId]of sourceNodes)if(source.question){const q=source.question,c=clauses.find(c=>c.nodeId===nodeId);const row={id:'question.'+(questionClauses.length+embeddedQuestions.length),nodeId,clauseId:c?.id??null,parentClauseId:c?.parentClauseId??null,kind:q.kind,whRole:q.whRole,markerCardId:q.markerIndex===null?null:at(q.markerIndex),whCardIds:q.whIndices.map(at),subjectNodeId:c?.subjectNodeId??null,predicateHeadCardId:at(source.head),cardIds:ids(source.start,source.end),range:[source.start,source.end],inverted:q.inverted,finite:!q.nonfinite};(q.kind.startsWith('EMBEDDED')?embeddedQuestions:questionClauses).push(row);}
 const nominalStructures=[];
 if(library)for(const [source,nodeId]of sourceNodes){
  const nominal=source.nominal??(source.linkRole==='CONTENT_CLAUSE'?{kind:'NOMINAL_THAT',externalRole:'OBJECT',markerIndex:source.connectorIndex??null}:source.question?.kind==='EMBEDDED_WH'?{kind:'NOMINAL_QUESTION',externalRole:'OBJECT',markerIndex:source.question.markerIndex}:hasFairness(registry.gradingPolicy)&&source.question?.kind==='EMBEDDED_WH_TO'?{kind:'EMBEDDED_WH_INFINITIVE',externalRole:'OBJECT',markerIndex:source.question.markerIndex,gapRole:source.question.whRole}:null);
  if(!nominal)continue;
  const node=nodes.find(n=>n.id===nodeId),cardIds=[...new Set([...node.cardIds,...[nominal.dummyIndex,nominal.finiteIndex].filter(x=>x!==undefined).map(at)])];
  // The nominal head may also be the outer subject's agreement anchor. Only
  // errors owned by this constituent invalidate it; extraposition additionally
  // owns its dummy subject and finite be, which are outside the AP node.
  const localCauses=new Set((source.issues??[]).map(i=>i.causeId));
  const extrapositionAnchors=[nominal.dummyIndex,nominal.finiteIndex].filter(x=>x!==undefined).map(at);
  const ownIssueIds=issues.filter(i=>localCauses.has(i.causeId)||i.cardIds.some(id=>extrapositionAnchors.includes(id))).map(i=>i.id);
  const childClauses=clauses.filter(c=>node.cardIds.includes(c.verbCardId));
  nominalStructures.push({id:'nominal.'+nominalStructures.length,nodeId,kind:nominal.kind,externalRole:nominal.externalRole,cardIds,range:[source.start,source.end],markerCardId:nominal.markerIndex==null?null:at(nominal.markerIndex),dummySubjectCardId:nominal.dummyIndex===undefined?null:at(nominal.dummyIndex),contentCardIds:nominal.contentStart===undefined?node.cardIds:ids(nominal.contentStart,source.end),gapRole:nominal.gapRole??null,...(nominal.actorRange?{actorCardIds:ids(...nominal.actorRange),actorHeadCardId:at(nominal.actorHead),actorMarkerCardId:at(nominal.actorMarkerIndex),actorRelation:nominal.actorRelation,adjectiveCardId:at(nominal.adjectiveIndex)}:{}),clauseIds:childClauses.map(c=>c.id),ownIssueIds,validity:ownIssueIds.length?'RECOVERED':'VALID'});
 }
 const formUses=ember?emberEvidence({tokens,nodes,clauses,clauseSources,vpRows,nonfiniteSources,grammarHits,issues,sourceNodes}):null;
 const result={...(library?{nominalStructures}:{}),...(waterways?{relativeClauses,questionClauses,embeddedQuestions}:{}),...(ember?{formUses}:{}),status:recovered?'VALID_WITH_ISSUES':'VALID',rootNodeId,mainClauseId:'clause.main',mainScoreClauseId:'clause.main',primaryScoringClauseId:'clause.main',mainFrameId:best.frameId,nodes,clauses,structures,...(desert?{nonfinitePhrases}:{}),resolvedTokenRoles:roles,grammarHits,issues,verbPhrases,evidenceMarks:grammarHits.map(h=>({evidenceKey:h.evidenceKey,cardIds:h.cardIds})),ambiguities:candidateCount>1?[{type:'EQUIVALENT_FULL_COVERAGE_ANALYSES',candidateCount,normalizedTo:best.frameId,selectionPolicy:'fewest-issues/outer-coordination/registered-content/fixed-school-frame',noteKo:'같은 카드를 모두 설명하는 문법 분석 중 고정된 구조 우선순위를 사용합니다.'}]:[],coverage:{consumedCardIds:tokens.map(t=>t.cardInstanceId),issueAffectedCardIds:[...new Set(issues.flatMap(i=>i.cardIds))],unlicensedCardIds:unlicensed},diagnostics:{workUnits,candidateCount,limits},messageKo:recovered?'문장 구조 확인':'완전한 문장!'};
 const analyzed=corridor?addCorridorEvidence(result,tokens,hasGrammar095(registry.gradingPolicy)):result;
 return registry.participialAdjunctPolicy?addClausePunctuationEvidence(analyzed,{tokens,sourceNodes,best,punctuation,r2:hasFairness(registry.gradingPolicy)}):analyzed;
}
