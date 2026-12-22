// Linguistic evidence only. The scorer owns all amounts, floors and rounding.
// A trial never touches the editor, RNG or inventory. Insertions are unowned
// grammatical slots (null), used only to prove a reading, never to score one.
import {parseSupportedClause} from './parser.js';

const id=t=>t.cardInstanceId;
const word=t=>t?.surface.toLowerCase();
const pos=(t,p)=>t?.lex.pos===p;
const verb=t=>pos(t,'VERB')&&t.forms.some(f=>f.grammaticalFeatures.tense);
const subject=t=>pos(t,'PRONOUN')&&t.forms.some(f=>f.grammaticalFeatures.case==='NOMINATIVE');
const finite=t=>verb(t)&&t.forms.some(f=>['PRESENT','PAST','FUTURE'].includes(f.grammaticalFeatures.tense));
const accepts=(t,frame)=>t?.senses.some(s=>s.frameBindings.some(b=>b.frameId===frame&&b.runtimeReady));
const joins=t=>['and','but','or','because','if','that','when'].includes(word(t));
const move=(arr,i,to)=>{const a=arr.slice();a.splice(to,0,...a.splice(i,1));return a;};
const omit=(arr,i)=>arr.filter((_,k)=>k!==i);
const sentence=ts=>{
 const s=ts.map(t=>t.surface).join(' ');
 return s.charAt(0).toUpperCase()+s.slice(1)+'.';
};
const complete=a=>a?.status==='VALID'||a?.status==='VALID_WITH_ISSUES';
const mark=(code,t,messageKo,more={})=>({code,cardIds:[id(t)],position:t.position,messageKo,...more});
const rateOrder=['FULL','MINOR','LOCAL','FRAGMENT','ZERO'];
const severity=list=>{
 const n=list.reduce((v,i)=>v+(i.level==='FRAGMENT'?3:i.level==='LOCAL'?2:1),0);
 return rateOrder[Math.min(3,n)];
};

function attribute(a,tokens,extra,removed){
 const nodes=new Map(a.nodes.map(n=>[n.id,n]));
 const markers=new Set(a.resolvedTokenRoles.filter(r=>['CLAUSE_CONNECTOR','CLAUSE_MARKER','RELATIVE_CONNECTOR','NOMINAL_MARKER'].includes(r.role)).map(r=>r.cardInstanceId));
 const owners=new Map(),rows=[];
 for(const c of [...a.clauses].sort((x,y)=>(x.level??0)-(y.level??0))){
  const ids=nodes.get(c.nodeId)?.cardIds??[];
  const row={id:c.id,role:c.role,parentId:c.parentClauseId??null,finiteCardId:c.finiteVerbCardIds?.[0]??null,cardIds:[],causeIds:[]};
  rows.push(row);
  for(const cid of ids)owners.set(cid,row);
 }
 if(extra){
  rows.push(extra);
  for(const cid of extra.members)owners.set(cid,extra);
  delete extra.members;
 }
 const main=rows.find(r=>r.id===a.mainClauseId)??rows[0];
 for(const t of tokens){
  if(markers.has(id(t))||removed.has(id(t)))continue;
  (owners.get(id(t))??main)?.cardIds.push(id(t));
 }
 const seen=new Map();
 for(const problem of a.issues){
  if(problem.punctuation)continue;
  const target=problem.cardIds.at(-1),index=tokens.findIndex(t=>id(t)===target);
  const position=problem.position??index;
  const row=owners.get(problem.anchorId)??owners.get(target)??main;
  const causeId=[row?.id,problem.code,problem.anchorId??row?.finiteCardId,problem.gap??problem.cardIds.join('|')].join(':');
  if(seen.has(causeId))continue;
  seen.set(causeId,{...problem,position,displayPosition:position+1,kind:problem.code,causeId,clauseId:row?.id??null});
  row?.causeIds.push(causeId);
 }
 a.issues=[...seen.values(),...a.issues.filter(i=>i.punctuation)].map((x,i)=>({...x,id:x.id??'credit.issue.'+i}));
 for(const row of rows){
  row.grade=severity(row.causeIds.map(key=>seen.get(key)));
  if(row.grade==='FULL'&&!row.parentId&&['MAIN','COORDINATE'].includes(row.role)){
   const clause=a.clauses.find(c=>c.id===row.id);
   const ids=nodes.get(clause?.nodeId)?.cardIds;
   if(ids?.length&&ids.length<tokens.length&&ids.every(cid=>!removed.has(cid))&&
      !a.issues.some(i=>i.cardIds.some(cid=>ids.includes(cid))))row.floorCardIds=ids;
  }
 }
 for(const row of rows){
  if(row.floorCardIds&&rows.some(other=>other.grade!=='FULL'&&other.cardIds.some(cid=>row.floorCardIds.includes(cid))))delete row.floorCardIds;
 }
 return rows;
}

function trials(tokens,registry,punctuation){
 const cache=new Map();
 let count=0,limited=false;
 function parse(list){
  if(!list.length||list.length>24)return;
  const key=JSON.stringify(list.map(t=>[t.position,t.selectionId]));
  if(cache.has(key))return cache.get(key);
  if(count>=32){limited=true;return;}
  count++;
  const marks=punctuation.map(p=>({...p,gapIndex:list.filter(t=>t.position<p.gapIndex).length}));
  try{
   const result=parseSupportedClause(list.map((t,i)=>({...t,position:i})),registry,{punctuation:marks});
   cache.set(key,result);
   return result;
  }catch(error){if(error.code!=='ENGINE_LIMIT')throw error;limited=true;}
 }
 function form(surface,at,original){
  const f=registry.forms.find(v=>v.runtimeReady&&word(v)===surface&&(!original||original.lexemeId===v.lexemeId||original.lex.id===v.lexemeId));
  if(!f)return;
  const lex=registry.lexemeById[f.lexemeId],senses=lex.senseIds.map(k=>registry.senseById[k]).filter(Boolean);
  const forms=lex.formIds.map(k=>registry.formById[k]).filter(v=>v.runtimeReady&&word(v)===surface);
  return {position:at,lex,lexemeId:lex.id,sense:senses.find(s=>s.id.endsWith('.sense.basic'))??senses[0],senses,forms,surface:f.surface,selectionId:f.id,cardInstanceId:original?.cardInstanceId??null,cardDefId:original?.cardDefId??registry.cards.find(c=>c.lexemeId===lex.id)?.id};
 }
 function insert(at,surface){
  const slot=form(surface,at-.5);
  return slot&&[...tokens.slice(0,at),slot,...tokens.slice(at)];
 }
 return {parse,form,insert,attempts:()=>count,limited:()=>limited};
}

// A corrected example has to pass the same parser without any recovery.
function corrections(a,ts,trial){
 const edits=[];
 for(const issue of a.issues){
  if(issue.punctuation)continue;
  const t=ts[issue.position];if(!t)return [];
  let expected=issue.messageKo.match(/→ ([a-zA-Z]+)/)?.[1]?.toLowerCase();
  if(issue.code==='ARTICLE_FORM')expected=word(t)==='a'?'an':'a';
  if(issue.code==='DETERMINER_REQUIRED'){
   const at=ts.indexOf(t);
   for(const article of ['a','an','the']){
    const candidate=trial.insert(at,article);
    if(!candidate)continue;
    const res=trial.parse(candidate);
    if(complete(res)&&!res.issues.some(i=>['ARTICLE_FORM','DETERMINER_REQUIRED'].includes(i.code))){
     issue.gap=at;issue.expected=article;
     issue.messageKo=t.surface+' 앞에 '+article+'를 넣어 보세요.';
     edits.push({at,add:candidate[at]});break;
    }
   }
  }else if(expected){
   const replacement=trial.form(expected,t.position,t);
   if(replacement){edits.push({at:t.position,replacement});issue.expected=replacement.surface;}
  }
 }
 if(!edits.length)return [];
 const changed=ts.slice();
 for(const {at,add,replacement} of edits.sort((a,b)=>b.at-a.at)){
  if(add)changed.splice(at,0,add);else changed[at]=replacement;
 }
 return trial.parse(changed)?.status==='VALID'?[sentence(changed)]:[];
}

// Prefer one missing infinitive marker over a second, defective finite
// clause when an overt object belongs to a licensed object + TO predicate.
// The trial justifies the gap, never an SVOC or infinitive multiplier.
function objectInfinitiveGap(ts,raw,trial){
 if(!raw.issues.some(i=>i.code==='OBJECT_TO_REQUIRED'||i.code==='PRONOUN_CASE'))return;
 if(ts.some(joins))return;
 for(let i=3;i<ts.length;i++){
  const predicate=ts[i],object=ts[i-1];
  if(!verb(predicate)||word(predicate)!==predicate.lex.lemma||
      !pos(object,'NOUN')&&!(pos(object,'PRONOUN')&&object.forms.some(f=>f.grammaticalFeatures.case==='OBJECTIVE')))continue;
  const fixed=trial.insert(i,'to'),proof=fixed&&trial.parse(fixed);
  if(proof?.status!=='VALID'||proof.mainFrameId!=='frame.svoc'||
     !proof.grammarHits.some(h=>h.tag==='CLAUSE.INFINITIVE'&&h.cardIds.includes(null)&&h.cardIds.includes(id(predicate))))continue;
  const head=proof.clauses.find(c=>c.id===proof.mainClauseId)?.verbCardId;
  if(!head)continue;
  return {extra:{id:'clause.main',parentId:null,role:'MAIN',finiteCardId:head,members:ts.map(id),cardIds:[],causeIds:[]},
   issues:[mark('MISSING_INFINITIVE_TO',predicate,predicate.surface+' 앞에 to를 넣어 보세요.',
      {gap:i,anchorId:head,expected:'to',level:'LOCAL'})],examples:[sentence(fixed)]};
 }
}

function recover(ts,raw,trial){
 const {parse,insert}=trial;
 // Remove misplaced modifiers only from the *evidence* projection. Require
 // a licensed attachment as well as a complete predicate without the modifier.
 const moves=[];
 for(let i=1;i<ts.length;i++){
  const t=ts[i],prev=ts[i-1];
  if(pos(t,'ADVERB')&&verb(prev)&&ts[i+1]&&!joins(ts[i+1])&&!verb(ts[i+1])||
     pos(t,'ADVERB')&&verb(prev)&&pos(ts[i+1],'VERB')&&ts[i+1].forms.some(f=>f.allowedRoleCandidates.includes('NOUN_HEAD'))){
   moves.push({i,type:'ADVERB'});
  }else if(pos(t,'ADJECTIVE')&&pos(prev,'NOUN')&&(!ts[i+1]||joins(ts[i+1])))moves.push({i,type:'ADJECTIVE'});
 }
 if(moves.length&&moves.length<=6){
  const misplaced=new Set(moves.map(m=>id(ts[m.i])));
  const fixed=ts.slice();
  for(const {i} of moves)[fixed[i-1],fixed[i]]=[ts[i],ts[i-1]];
  const proposed=parse(fixed);
  if(complete(proposed)&&moves.every(({i,type})=>proposed.resolvedTokenRoles.some(r=>r.cardInstanceId===id(ts[i])&&r.role===type))){
   const stripped=ts.filter(t=>!misplaced.has(id(t))),base=parse(stripped);
   if(complete(base)&&base.mainFrameId===proposed.mainFrameId){
    const issues=moves.map(({i,type})=>mark('MISPLACED_'+type,ts[i],
     ts[i].surface+'를 '+ts[i-1].surface+' 앞으로 옮겨 보세요.',{anchorId:id(ts[i-1]),gap:i-1,expected:ts[i].surface}));
    return {base,issues,removed:[...misplaced],ceiling:stripped.map(id),examples:proposed.status==='VALID'?[sentence(fixed)]:[]};
   }
  }
 }
 if(raw.status==='UNSUPPORTED')return;
 const duplicate=raw.issues.find(i=>i.code==='DUPLICATE_OBJECT'&&i.cardIds.length===1);
 if(duplicate){
  const removed=duplicate.cardIds;
  const rest=ts.filter(t=>!removed.includes(id(t))),base=parse(rest);
  if(base?.status==='VALID')return {base,issues:[duplicate],removed,ceiling:rest.map(id),examples:[sentence(rest)]};
 }
 // Independent clause boundaries must be explicit. Never salvage a scoring
 // subsequence from the middle of an arbitrary fragment.
 const boundary=ts.findLastIndex((t,i)=>i>0&&['and','but','or','because'].includes(word(t)));
 const start=boundary+1,part=ts.slice(start),prefix=ts.slice(0,Math.max(0,boundary));
 const left=prefix.length?parse(prefix):null;
 const leftOK=complete(left);
 const lead=part[0];
 // A noun phrase can be the subject too. Confirm its boundary in the
 // reparse, without turning a lone NP or two adjacent nouns into a sentence.
 let headIndex=0;
 if(!subject(lead)){
  if(pos(lead,'DETERMINER'))headIndex++;
  while(pos(part[headIndex],'ADJECTIVE'))headIndex++;
 }
 const nominal=part[headIndex],subjectOK=subject(lead)||pos(nominal,'NOUN');
 const gap=start+headIndex+1,v=ts[gap];
 const row=(members,finiteCardId=null)=>({id:leftOK?'clause.tail':'clause.main',parentId:null,role:leftOK?'COORDINATE':'MAIN',finiteCardId,members,cardIds:[],causeIds:[]});
 if(start===0||leftOK){
  if(subjectOK&&v&&!ts.slice(gap).some(verb)&&
    (pos(v,'ADJECTIVE')||pos(v,'DETERMINER')||pos(v,'ADVERB')&&pos(ts[gap+1],'ADJECTIVE')||subject(lead)&&pos(v,'NOUN'))){
   const f=nominal.forms[0].grammaticalFeatures;
   const be=f.person===1&&f.number==='SINGULAR'?'am':f.number==='PLURAL'||f.person===2?'are':'is';
   const fixed=insert(gap,be);
   const proof=fixed&&parse(fixed);
   if(proof?.status==='VALID'&&proof.clauses.some(c=>c.verbCardId===null&&c.frameId?.startsWith('frame.svc'))){
    return {base:leftOK?left:null,extra:row(part.map(id)),removed:leftOK?[id(ts[boundary])]:[],
     issues:[mark('MISSING_COPULA',v,nominal.surface+' 뒤에 '+be+' 동사를 넣어 상태를 설명해 보세요.',{level:'LOCAL',gap,expected:be})],examples:[sentence(fixed)]};
   }
  }
  if(leftOK&&(!part.length||part.length===1&&subject(lead))){
   const marker=ts[boundary];
   return {base:left,extra:row([id(marker),...part.map(id)]),removed:ts.slice(boundary).map(id),ceiling:prefix.map(id),
    issues:[mark('UNFINISHED_CLAUSE',marker,marker.surface+' 뒤에 '+(lead?lead.surface+'의 행동이나 상태를':'문장을')+' 이어 보세요.',{level:'FRAGMENT'})],
    examples:left.status==='VALID'?[sentence(prefix)]:[]};
  }
 }
 // Only registered direction predicates and selected infinitival complements.
 for(let i=1;i<ts.length-1;i++){
  const head=ts[i],next=ts[i+1];
  if(!verb(head))continue;
  const direction=['go','come','run','walk','travel','move','return'].includes(head.lex.lemma)&&
   (pos(next,'DETERMINER')||pos(next,'NOUN')||pos(next,'ADJECTIVE'));
  const infinitive=accepts(head,'frame.svo.to')&&verb(next)&&word(next)===next.lex.lemma;
  if(!direction&&!infinitive)continue;
  const fixed=insert(i+1,'to'),verified=fixed&&parse(fixed);
  if(verified?.status!=='VALID')continue;
  if(direction&&!verified.grammarHits.some(h=>h.tag==='PHRASE.PP'&&h.cardIds.includes(null)))continue;
  if(infinitive&&!verified.grammarHits.some(h=>h.tag==='CLAUSE.INFINITIVE'&&h.cardIds.includes(null)))continue;
  const issue=mark(direction?'MISSING_DIRECTION_TO':'MISSING_INFINITIVE_TO',next,
   (direction?'그곳으로 갔다는 뜻이라면 ':'')+next.surface+' 앞에 to를 넣어 보세요.',
   {gap:i+1,anchorId:id(head),expected:'to',level:direction?'MINOR':'LOCAL'});
  // Keep time and frame facts only if the original head stands independently.
  const base=parse(ts.slice(0,i+1));
  if(direction&&base?.status==='VALID'&&base.mainFrameId==='frame.sv')
   return {base,issues:[issue],examples:[sentence(fixed)]};
  if(infinitive&&start<=i&&(!prefix.length||leftOK))return {base:leftOK?left:null,
   removed:leftOK?[id(ts[boundary])]:[],extra:row(part.map(id),id(head)),issues:[issue],examples:[sentence(fixed)]};
 }
 if(subjectOK&&word(v)==='to'&&finite(part.at(-1))&&ts.length-gap>=3&&(start===0||leftOK)){
  const fixed=move(ts,ts.length-1,gap),base=parse(fixed);
  if(base?.status==='VALID'&&base.grammarHits.some(h=>h.tag==='PHRASE.PP'&&h.cardIds.includes(id(v)))){
   return {base,issues:[mark('VERB_ORDER',part.at(-1),part.at(-1).surface+'를 '+nominal.surface+' 뒤로 옮겨 보세요.',
    {level:'LOCAL',gap})],examples:[sentence(fixed)]};
  }
 }
 const recipientOnly=raw.issues.some(i=>i.code==='RECIPIENT_THEME_REQUIRED')&&
    ts.length===gap+2&&pos(ts.at(-1),'PRONOUN')&&ts.at(-1).forms.some(f=>f.grammaticalFeatures.case==='OBJECTIVE');
 if((start===0||leftOK)&&subjectOK&&finite(v)&&
    (accepts(v,'frame.svo')||accepts(v,'frame.svoo'))&&
    (recipientOnly||ts.length===gap+1&&raw.issues.some(i=>i.code==='MISSING_REQUIRED_COMPLEMENT'))){
  return {base:leftOK?left:null,extra:row(part.map(id),id(v)),removed:leftOK?[id(ts[boundary])]:[],
   issues:[mark('UNFINISHED_CLAUSE',ts.at(-1),recipientOnly?'누구에게 무엇을 주는지 대상을 이어 보세요.':v.surface+' 뒤에 동작의 대상을 이어 보세요.',{level:'FRAGMENT'})]};
 }
 // A single isolated intrusion, never a replacement predicate or subject.
 if(ts.length>=3&&ts.length<=14&&ts.some(finite)&&!ts.some(joins)){
  for(const i of [...new Set([ts.length-1,...ts.map((t,j)=>j&&word(t)===word(ts[j-1])?j:-1).filter(j=>j>0)])]){
   const t=ts[i];
   if(verb(t)||pos(t,'PRONOUN')||pos(t,'FUNCTION')||pos(t,'PREPOSITION'))continue;
   const kept=omit(ts,i),base=parse(kept);
   if(base?.status!=='VALID'||!base.resolvedTokenRoles.some(r=>r.role==='SUBJECT'))continue;
   return {base,issues:[mark('EXTRA_WORD',t,t.surface+'의 연결을 확인하거나 이 카드를 빼 보세요.')],
    removed:[id(t)],ceiling:kept.map(id),examples:[sentence(kept)]};
  }
 }
}

export function gradeSubmission(base,tokens,registry,punctuation){
 if(!complete(base)&&base.status!=='INVALID_CORE'&&base.diagnostics?.capabilityId!=='cap.svoc')return base;
 const trial=trials(tokens,registry,punctuation);
 const a={...base};
 const proposal=(base.status!=='VALID'&&objectInfinitiveGap(tokens,base,trial))||
    (complete(base)?null:recover(tokens,base,trial));
 let extra,examples=[],ceiling;
 const excluded=new Set();
 if(proposal){
  const {base:structure,issues,removed=[]}=proposal;
  if(structure)Object.assign(a,structure);
  else Object.assign(a,{mainFrameId:null,mainClauseId:null,rootNodeId:null,nodes:[],clauses:[],grammarHits:[],resolvedTokenRoles:[],verbPhrases:[],coverage:{unlicensedCardIds:[]}});
  a.issues=[...(structure?.issues??[]),...issues];
  a.status='VALID_WITH_ISSUES';
  extra=proposal.extra;examples=proposal.examples??[];ceiling=proposal.ceiling;
  for(const cid of removed)excluded.add(cid);
 }else if(a.status==='UNSUPPORTED')return a;
 else if(a.status==='INVALID_CORE'&&trial.limited()){
  return {...base,status:'UNSUPPORTED',messageKo:'분석 한도에 도달했어요. 문장을 짧게 나누어 보세요.',
   diagnostics:{limit:'RECOVERY',recoveryTrials:trial.attempts()}};
 }
 const zero=a.status==='INVALID_CORE';
 for(const cid of a.coverage.unlicensedCardIds)excluded.add(cid);
 if(zero)for(const t of tokens)excluded.add(id(t));
 const clauses=attribute(a,tokens,extra,excluded);
 if(!zero&&a.issues.length&&!examples.length)examples=corrections(a,tokens,trial);
 // A noun/verb homograph after HAVE can support either a missing article
 // or a missing participle. Keep the original choices and show both readings.
 if(a.issues.length===1&&a.issues[0].code==='AUXILIARY_FORM_REQUIRED'){
  const issue=a.issues[0],i=issue.position,t=tokens[i];
  if(tokens[i-1]?.lex.lemma==='have'&&t?.forms.some(f=>registry.lexemeById[f.lexemeId].pos==='NOUN')){
   for(const article of ['a','an']){
    const alt=trial.insert(i,article);
    if(alt&&trial.parse(alt)?.status==='VALID'){
     examples=[sentence(alt),...examples].slice(0,2);
     issue.messageKo='가지고 있다는 뜻이면 '+t.surface+' 앞에 '+article+'를 넣어요. 경험을 말하려면 과거분사를 써요.';
     issue.alternative=true;break;
    }
   }
  }
 }
 if(zero){
  const demo=[trial.form('i',0),trial.form('run',1)];
  if(demo.every(Boolean)&&trial.parse(demo)?.status==='VALID')examples=[sentence(demo)];
 }
 const grade=zero?'ZERO':rateOrder[Math.max(0,...clauses.map(c=>rateOrder.indexOf(c.grade)))];
 const praiseKo=zero?'누가 무엇을 하는지부터 만들어 볼까요?':
  grade==='FULL'?'문장 구조가 완성됐어요.':
  clauses.length>1&&clauses[0].grade==='FULL'&&grade==='FRAGMENT'?
   sentence(tokens.filter(t=>!excluded.has(id(t)))).slice(0,-1)+'까지 인정했어요.':
  clauses.length>1&&clauses[0].grade==='FULL'?'첫 번째 절은 잘 만들었어요.':
  grade==='FRAGMENT'?'주어와 동사를 찾았어요.':
  a.issues[0]?.code==='MISPLACED_ADVERB'?'주어와 동사가 잘 맞아요.':'문장의 뜻을 파악할 수 있어요.';
 if(clauses.length===2&&clauses[0].grade==='FULL'&&clauses[1].role==='COORDINATE'&&clauses[1].grade!=='FRAGMENT'){
  for(const issue of a.issues)if(issue.clauseId===clauses[1].id)issue.messageKo='두 번째 절에서 '+issue.messageKo;
 }
 a.excludedCardIds=[...excluded];
 a.coverage={consumedCardIds:tokens.map(id),issueAffectedCardIds:[...new Set(a.issues.flatMap(i=>i.cardIds))],unlicensedCardIds:a.excludedCardIds};
 a.credit={policy:registry.gradingPolicy,grade,clauses,examples,praiseKo,excludedCardIds:a.excludedCardIds,
  ...(ceiling?{ceilingCardIds:ceiling}:{})};
 a.diagnostics={...a.diagnostics,recoveryTrials:trial.attempts()};
 if(proposal)a.messageKo=a.issues[0].messageKo;
 if(zero)a.messageKo=a.issues[0]?.messageKo??praiseKo;
 return a;
}
