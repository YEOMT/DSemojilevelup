// Linguistic evidence only. The scorer owns all amounts, floors and rounding.
// A trial never touches the editor, RNG or inventory. Insertions are unowned
// grammatical slots (null), used only to prove a reading, never to score one.
import {hasGrammar097,hasGrammar098,hasPropositions} from '../../data/betaPolicy.js';
import {formsForCard} from '../../data/language/index.js';
import {incompleteFeedback,parallelFeedback} from './correction.js';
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
const sentence=(ts,comma=null)=>{
 const s=ts.map((t,i)=>t.surface+(i+1===comma?',':'')).join(' ');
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
   if(ids?.length&&ids.length<tokens.length&&ids.every(cid=>cid!=null&&!removed.has(cid))&&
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
 const remap=(list,p)=>list.filter(t=>t.position<p.gapIndex).length;
 const example=list=>sentence(list,hasGrammar097(registry.gradingPolicy)&&punctuation.length?remap(list,punctuation[0]):null);
 function parse(list){
  if(!list.length||list.length>24)return;
  const key=JSON.stringify(list.map(t=>[t.position,t.selectionId]));
  if(cache.has(key))return cache.get(key);
  if(count>=32){limited=true;return;}
  count++;
  const marks=punctuation.map(p=>({...p,gapIndex:remap(list,p)}));
  try{
   const result=parseSupportedClause(list.map((t,i)=>({...t,position:i})),registry,{punctuation:marks});
   cache.set(key,result);
   return result;
  }catch(error){if(error.code!=='ENGINE_LIMIT')throw error;limited=true;}
 }
 function form(surface,at,original,tense){
  const f=registry.forms.find(v=>v.runtimeReady&&word(v)===surface&&(!tense||v.grammaticalFeatures.tense===tense)&&(!original||original.lexemeId===v.lexemeId||original.lex.id===v.lexemeId));
  if(!f)return;
  const lex=registry.lexemeById[f.lexemeId],senses=lex.senseIds.map(k=>registry.senseById[k]).filter(Boolean);
  const forms=lex.formIds.map(k=>registry.formById[k]).filter(v=>v.runtimeReady&&word(v)===surface&&(!tense||v.id===f.id));
  return {position:at,lex,lexemeId:lex.id,sense:senses.find(s=>s.id.endsWith('.sense.basic'))??senses[0],senses,forms,surface:f.surface,selectionId:f.id,cardInstanceId:original?.cardInstanceId??null,cardDefId:original?.cardDefId??registry.cards.find(c=>c.lexemeId===lex.id)?.id};
 }
 function superlative(t){
  const f=t.lex.formIds.map(k=>registry.formById[k]).find(f=>f.runtimeReady&&f.grammaticalFeatures.degree==='SUPERLATIVE');
  return f&&form(word(f),t.position,t);
 }
 function insert(at,surface){
  const slot=form(surface,at-.5);
  return slot&&[...tokens.slice(0,at),slot,...tokens.slice(at)];
 }
 return {registry,parse,form,insert,superlative,example,attempts:()=>count,limited:()=>limited};
}

// One noun edit can resolve both number checks. Verify against the same
// subject and finite head. Never collapse errors just because they co-occur.
function nounFeedback(a,ts,trial){
 const handled=new Set();
 for(const issue of a.issues){
  if(issue.code==='ARTICLE_FORM'){
   const at=ts.findIndex(t=>id(t)===issue.cardIds[0]);
   if(at<0)continue;
   const expected=word(ts[at])==='a'?'an':'a';
   Object.assign(issue,{position:at,cardIds:[id(ts[at])],expected,
    messageKo:(at+1)+'번째 '+ts[at].surface+' → '+expected+' · 바로 뒤 단어의 첫소리에 맞춰 보세요.'});
  }
  if(issue.code!=='DETERMINER_NUMBER_AGREEMENT')continue;
  const nounId=issue.cardIds.at(-1),at=ts.findIndex(t=>id(t)===nounId);
  const noun=ts[at];
  if(!pos(noun,'NOUN')||!noun.forms.some(f=>f.grammaticalFeatures.number==='PLURAL'))continue;
  const singular=trial.form(noun.lex.lemma,at,noun);
  if(!singular)continue;
  const fixed=ts.slice();fixed[at]=singular;
  const proof=trial.parse(fixed);
  if(!complete(proof)||proof.mainFrameId!==a.mainFrameId)continue;
  const agreement=a.issues.find(i=>i.code==='SUBJECT_VERB_AGREEMENT'&&i.subjectId===nounId);
  const others=a.issues.filter(i=>i!==issue&&i!==agreement);
  if(proof.issues.length!==others.length||!others.every(i=>proof.issues.some(p=>p.causeId===i.causeId)))continue;
  if(agreement)handled.add(agreement);
  Object.assign(issue,{cardIds:[nounId],position:at,expected:singular.surface,
   messageKo:(at+1)+'번째 '+noun.surface+' → '+singular.surface+' · 앞의 한정사에 맞춰 단수로 써 보세요.'});
 }
 a.issues=a.issues.filter(i=>!handled.has(i));
}

// A corrected example has to pass the same parser without any recovery.
function corrections(a,ts,trial){
 const edits=[];
 for(const issue of a.issues){
  if(issue.punctuation)continue;
  const t=ts[issue.position];if(!t)return [];
  const expected=issue.expected??issue.messageKo.match(/→ ([a-zA-Z]+)/)?.[1]?.toLowerCase();
  if(issue.code==='FINITE_PAST_REQUIRED')continue;
  if(hasGrammar097(trial.registry.gradingPolicy)&&issue.code==='EMBEDDED_QUESTION_ORDER'&&issue.cardIds.length===2){
   const at=ts.findIndex(x=>id(x)===issue.cardIds[0]);
   if(at<0||at>=t.position||t.position>=issue.subjectEnd)continue;
   // Remove interrogative DO from the example, transferring its tense
   // and agreement to the lexical verb. Only a clean reparse is shown.
   const aux=ts[at],lexical=ts[issue.subjectEnd];
   if(aux.lex.lemma==='do'&&verb(lexical)){
    const tense=aux.forms.find(f=>['PRESENT','PAST'].includes(f.grammaticalFeatures.tense))?.grammaticalFeatures;
    const form=tense&&lexical.lex.formIds.map(key=>trial.registry.formById[key]).find(f=>f.runtimeReady&&
     f.grammaticalFeatures.tense===tense.tense&&(tense.tense==='PAST'||f.grammaticalFeatures.person===tense.person));
    const replacement=form&&trial.form(word(form),lexical.position,lexical,tense.tense);
    if(replacement){
     edits.push({at:lexical.position,replacement},{at,remove:true});
     issue.messageKo=`간접의문문에서는 조동사 ${aux.surface}를 빼고 주어 뒤에 ${replacement.surface}를 써요.`;
     continue;
    }
   }
   edits.push({at,after:issue.subjectEnd-1});
   continue;
  }
  if(['SUPERLATIVE_FORM_OR_DETERMINER','DOUBLE_COMPARISON_MARKING'].includes(issue.code)&&
     word(ts[t.position-1])==='most'&&word(ts[t.position-2])==='the'){
   const fixed=ts.slice();
   const replacement=trial.superlative(t);
   if(replacement){
    fixed.splice(t.position-1,2,replacement);
    if(trial.parse(fixed)?.status==='VALID'){
     issue.messageKo='most '+t.surface+' → '+replacement.surface+' · 이 단어는 최상급 형태를 선택하세요.';
     return [sentence(fixed)];
    }
   }
  }
  if(issue.code==='DETERMINER_REQUIRED'){
   const at=issue.phraseStart?ts.findIndex(w=>id(w)===issue.phraseStart):ts.indexOf(t);
   if(at<0)continue;
   for(const article of ['a','an','the']){
    const candidate=trial.insert(at,article);
    if(!candidate)continue;
    const res=trial.parse(candidate);
    if(complete(res)&&!res.issues.some(i=>['ARTICLE_FORM','DETERMINER_REQUIRED'].includes(i.code)&&
       (i.cardIds.includes(id(t))||i.cardIds.includes(null)))){
     issue.gap=at;issue.expected=article;
     issue.messageKo=ts[at].surface+' 앞에 '+article+(article==='an'?'을':'를')+' 넣어 보세요.';
     edits.push({at,add:candidate[at]});break;
    }
   }
  }else if(expected){
   const replacement=trial.form(expected,t.position,t,issue.requiredTense);
   if(replacement){edits.push({at:t.position,replacement});issue.expected=replacement.surface;}
  }
 }
 if(!edits.length)return [];
 const changed=ts.slice();
 for(const {at,add,replacement,after,remove} of edits.sort((a,b)=>b.at-a.at)){
  if(remove)changed.splice(at,1);
  else if(after!==undefined)changed.splice(after,0,...changed.splice(at,1));
  else if(add)changed.splice(at,0,add);else changed[at]=replacement;
 }
 return trial.parse(changed)?.status==='VALID'?[trial.example(changed)]:[];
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

// Consecutive copies of the same adjunct cannot farm length, modifier or
// polish bonuses. Keep licensed intensifiers and repetitions across clauses.
function repeatedAdjuncts(ts,raw,trial){
 const spans=new Map();
 for(const h of raw.grammarHits){
  const i=ts.findIndex(t=>id(t)===h.cardIds[0]);
  if(i<0)continue;
  if(h.tag==='PHRASE.PP'||h.tag==='MODIFIER.ADVERB'&&h.cardIds.length===1&&
      !ts[i].senses.some(s=>s.adverbPolicy?.degree)){
   if(h.cardIds.every((cid,k)=>ts[i+k]&&id(ts[i+k])===cid))spans.set(i,h.cardIds.length);
  }
 }
 const removed=new Set(),issues=[];
 for(const [i,n] of spans){
  if(spans.get(i+n)!==n||removed.has(id(ts[i])))continue;
  const duplicate=[];
  for(let j=i+n;spans.get(j)===n;j+=n){
   const span=ts.slice(j,j+n);
   if(!span.every((t,k)=>word(ts[i+k])===word(t)))break;
   duplicate.push(...span.map(id));
  }
  if(!duplicate.length)continue;
  for(const cid of duplicate)removed.add(cid);
  issues.push(mark('EXTRA_WORD',ts[i+n],'같은 꾸밈말이 이어져요. 한 번만 써 보세요.',
    {cardIds:duplicate,anchorId:id(ts[i])}));
 }
 if(!removed.size)return;
 const kept=ts.filter(t=>!removed.has(id(t))),base=trial.parse(kept);
 if(complete(base)&&base.mainFrameId===raw.mainFrameId&&base.issues.length===raw.issues.length&&
    base.issues.every(e=>raw.issues.some(r=>r.causeId===e.causeId)))
  return {base,issues,removed:[...removed],ceiling:kept.map(id),examples:base.status==='VALID'?[sentence(kept)]:[]};
}

// Remove one identifiable extra card only when the rest already forms a
// sentence. A second identical word can have a different role (e.g. had had).
function intrusion(ts,raw,trial){
 if(!ts.some(finite))return;
 const modal=raw.issues.some(i=>i.code==='MODAL_BASE_REQUIRED');
 const bare=raw.issues.some(i=>i.code==='CAUSATIVE_BASE_REQUIRED');
 for(let i=1;i<ts.length;i++){
  const t=ts[i],same=word(t)===word(ts[i-1]);
  const strayTo=(modal||bare)&&word(t)==='to'&&verb(ts[i+1]);
  const degree=raw.status==='INVALID_CORE'&&verb(ts[i-1])&&t.sense.adverbPolicy?.degree&&
   !t.sense.adverbPolicy.positions.includes('PRE_VERB')&&pos(ts[i+1],'NOUN')&&!ts[i+1].forms.some(f=>f.allowedRoleCandidates.includes('ADJECTIVE'));
  if(!same&&!strayTo&&!degree)continue;
  const kept=omit(ts,i),base=trial.parse(kept);
  if(base?.status!=='VALID'||!base.resolvedTokenRoles.some(r=>r.role==='SUBJECT'))continue;
  if(strayTo&&!(modal&&['can','will'].includes(ts[i-1].lex.lemma)||bare&&
    base.clauses.some(c=>c.internalFrameId==='frame.svoc.bare')))continue;
  const doubleTo=hasPropositions(trial.registry.gradingPolicy)&&same&&word(t)==='to'&&
   base.resolvedTokenRoles.some(r=>r.cardInstanceId===id(ts[i-1])&&r.role==='INFINITIVE_CONNECTOR');
  const message=doubleTo?'부정사의 to가 겹쳤어요. 두 번째 to를 빼세요.':degree?'명사 바로 앞에서 이 부사가 꾸밀 말을 찾기 어려워요. 빼고 읽어 보세요.':
   modal?'조동사 다음에는 to 없이 동사원형을 써요.':
   bare?'사역동사 뒤의 목적격보어에는 to 없이 동사원형을 써요.':
   t.surface+' 카드가 이어서 두 번 나왔어요. 한 장을 빼 보세요.';
  const code=doubleTo?'DUPLICATE_INFINITIVE_TO':modal?'MODAL_BASE_REQUIRED':bare?'CAUSATIVE_BASE_REQUIRED':'EXTRA_WORD';
  return {base,interruption:word(t)==='to'?i:null,issues:[mark(code,t,message,{anchorId:id(ts[i-1])})],
   removed:[id(t)],ceiling:kept.map(id),examples:[sentence(kept)]};
 }
}

// Prove an omitted finite BE with the registered predicate, including
// locatives and progressives. Use the proof only to partition the real cards.
// A fabricated finite verb must never become a frame, tense or boss witness.
function missingBe(ts,trial){
 const candidates=[];
 for(let i=1;i<ts.length;i++){
  const head=ts[i-1],next=ts[i];
  if(!subject(head)&&!pos(head,'NOUN'))continue;
  // Article-led nominal groups can stand alone as a caption (a dog
  // with a friend). Do not turn that attachment into a free predicate.
  if(pos(head,'NOUN')&&['a','an','the'].includes(word(ts[i-2]))&&
     (pos(next,'DETERMINER')||['with','in','at','on'].includes(word(next))))continue;
  const progressive=next.forms.some(f=>f.grammaticalFeatures.tense==='PRESENT_PARTICIPLE');
  if(!(progressive||pos(next,'ADJECTIVE')||pos(next,'DETERMINER')||
      pos(next,'ADVERB')&&pos(ts[i+1],'ADJECTIVE')||subject(head)&&pos(next,'NOUN')||
      ['in','at','on','with','home'].includes(word(next))))continue;
  if(i>1&&!joins(ts[i-2])&&!pos(head,'NOUN')&&!accepts(ts[i-2],'frame.svo.content'))continue;
  const f=head.forms[0].grammaticalFeatures;
  const be=f.person===1&&f.number==='SINGULAR'?'am':f.number==='PLURAL'||f.person===2?'are':'is';
  const added=trial.form(be,i-.5);
  if(added)candidates.push({i,head,next,be,added});
 }
 const pairs=candidates.length===2&&ts.some(joins)?[candidates]:[];
 for(const edits of [...candidates.slice(0,6).map(g=>[g]),...pairs]){
  const fixed=ts.slice();
  for(const {i,added} of [...edits].reverse())fixed.splice(i,0,added);
  const proof=trial.parse(fixed);
  if(!complete(proof))continue;
  const incidental=[];
  if(proof.status!=='VALID'){
   // The other error must be independently located and one edit must
   // verify the whole reading. Never invent a missing content word.
   if(edits.length!==1||proof.issues.length!==1)continue;
   const [e]=proof.issues,at=ts.findIndex(t=>id(t)===e.cardIds.at(-1));
   if(at<0)continue;
   const j=fixed.indexOf(ts[at]);
   if(e.code==='DETERMINER_REQUIRED'&&subject(edits[0].head)&&
      ts[at].senses.some(s=>s.referent==='PERSON')&&e.phraseStart===id(edits[0].next)){
    for(const article of ['a','an']){
     const corrected=fixed.slice(),gap=edits[0].i;
     corrected.splice(gap+1,0,trial.form(article,gap-.25));
     if(trial.parse(corrected)?.status!=='VALID')continue;
     fixed.splice(0,fixed.length,...corrected);
     incidental.push(mark(e.code,ts[at],'사람 한 명을 나타내는 명사 앞에 관사 '+article+(article==='an'?'을':'를')+' 넣어 보세요.',{gap,expected:article}));
     break;
    }
   }else if(e.code==='SUBJECT_VERB_AGREEMENT'){
    const form=trial.form(e.expected,at,ts[at]);
    if(!form)continue;
    fixed[j]=form;
    if(trial.parse(fixed)?.status==='VALID')incidental.push(mark(e.code,ts[at],
     (at+1)+'번째 '+ts[at].surface+' → '+form.surface+' · 주어에 맞는 형태를 써요.',{expected:form.surface}));
   }
   if(!incidental.length)continue;
  }
  const nodes=new Map(proof.nodes.map(n=>[n.id,n.cardIds]));
  const missing=proof.clauses.filter(c=>proof.verbPhrases.some(v=>v.clauseId===c.id&&
    v.finiteIndex!=null&&fixed[v.finiteIndex].cardInstanceId===null));
  if(missing.length!==edits.length||!edits.every(({head})=>missing.some(c=>
    nodes.get(c.subjectNodeId)?.includes(id(head))&&(
     c.frameId?.startsWith('frame.svc')||c.internalFrameId==='frame.beLocative'||
     proof.grammarHits.some(h=>h.tag==='TIME.PROGRESSIVE'&&h.cardIds.includes(null)&&h.cardIds.includes(c.verbCardId))))))continue;
  // Without a predicate, repeating the very same nominal head on both
  // sides is not enough evidence of a subject/complement relation.
  if(missing.some(c=>c.frameId==='frame.svc.np'&&edits.some(({head})=>
    nodes.get(c.subjectNodeId)?.includes(id(head))&&ts.some(t=>
      nodes.get(c.subjectComplementNodeId)?.includes(id(t))&&t.lex.id===head.lex.id))))continue;
  const markers=proof.resolvedTokenRoles.filter(r=>['CLAUSE_CONNECTOR','NOMINAL_MARKER','CLAUSE_MARKER'].includes(r.role)).map(r=>r.cardInstanceId);
  const issues=edits.map(({i,head,next,be})=>mark('MISSING_COPULA',next,
    head.surface+' 뒤에 '+be+' 동사를 넣어 보세요.',{level:'LOCAL',gap:i,expected:be}));
  issues.push(...incidental);
  // Retain the original main clause only if it also parses on its own.
  const boundary=ts.findIndex(t=>markers.includes(id(t)));
  if(missing.length===1&&proof.clauses.length===2&&boundary>0&&
     missing[0].id!==proof.mainClauseId&&['and','but','or','because','when'].includes(word(ts[boundary]))){
   const left=trial.parse(ts.slice(0,boundary));
   if(left?.status==='VALID'&&left.clauses.length===1)return {base:left,issues,
    extra:{id:'clause.tail',parentId:null,role:missing[0].role,finiteCardId:null,
      members:ts.slice(boundary+1).map(id),cardIds:[],causeIds:[]},
    removed:markers,examples:[sentence(fixed)]};
  }
  return {creditPartition:proof,issues,removed:markers,examples:[sentence(fixed)]};
 }
}

// A condition or time clause can establish a command context.
// With a preposed clause, the student's comma must delimit that same clause.
// The trial changes one selectable form, retaining every physical card.
function commandForm(ts,trial,punctuation){
 const {registry}=trial;
 const marker=t=>['if','when'].includes(t?.lex.lemma);
 const preposed=marker(ts[0]),start=preposed?punctuation[0]?.gapIndex:0;
 if(preposed&&(!start||start>=ts.length)||!preposed&&(punctuation.length||!ts.some(marker)))return;
 if(!verb(ts[start])&&!pos(ts[start],'ADVERB'))return;
 const head=ts.slice(start).find(verb);
 if(!head||registry.formById[head.selectionId]?.lexemeId!==head.lex.id)return;
 const plain=formsForCard(head.cardDefId,{registry}).find(f=>f.lexemeId===head.lex.id&&
  word(f)===head.lex.lemma&&['BASE','PRESENT'].includes(f.grammaticalFeatures.tense));
 if(!plain||plain.id===head.selectionId)return;
 const fixed=ts.slice(),cid=id(head);
 fixed[head.position]={...head,selectionId:plain.id,surface:plain.surface,forms:[plain]};
 const proof=trial.parse(fixed);
 if(proof?.status!=='VALID'||proof.issues.length||proof.coverage.unlicensedCardIds.length)return;
 const root=proof.nodes.find(n=>n.id===proof.rootNodeId);
 if(root?.type!=='ADVERBIAL_CONNECTION'||root.linkRole!=='ADVERBIAL_CLAUSE')return;
 const connector=ts.find(t=>id(t)===root.connector);
 const main=proof.clauses.find(c=>c.id===proof.mainClauseId);
 const vp=proof.verbPhrases.find(v=>v.clauseId===main?.id&&v.verbCardIds?.[0]===cid);
 if(!marker(connector)||main?.mood!=='IMPERATIVE'||!vp||
    proof.nodes.find(n=>n.id===main.nodeId)?.cardIds[0]!==id(ts[start])||
    !proof.clauses.some(c=>c.parentClauseId===main.id&&c.role==='ADVERBIAL'&&c.finite))return;

 // Keep the real arguments and the unaffected clause. The corrected head
 // cannot supply a frame, link, tense or rune witness in the submission.
 const problem=mark('IMPERATIVE_BASE_REQUIRED',head,head.surface===plain.surface?
  `철자는 같아요. 명령문에서는 ${head.surface} 카드의 원형을 선택하세요.`:
  `명령문에서는 동사원형을 써요. ${head.surface} → ${plain.surface}`,
  {id:'issue.0',expected:plain.surface,expectedFormId:plain.id});
 const base={...proof,
  clauses:proof.clauses.map(c=>c===main?{...c,implicitSubject:{...c.implicitSubject,verified:false}}:c),
  verbPhrases:proof.verbPhrases.map(v=>v===vp?{...v,chainWellFormed:false,issueIds:[problem.id]}:v),
  grammarHits:proof.grammarHits.filter(h=>!h.cardIds.includes(cid)),
  evidenceMarks:proof.evidenceMarks.filter(h=>!h.cardIds.includes(cid))};
 return {base,issues:[problem],examples:[trial.example(fixed)],praiseKo:connector.surface+'절을 잘 만들었어요.'};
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
 if(trial.registry.gapPrepositions){
  // Confirm the open PP in a proof, then retain only the independent
  // physical matrix. No invented connector, PP or relative bonus.
  const v=ts.at(-1),prep=trial.registry.gapPrepositions[v.lex.lemma];
  if(pos(v,'PRONOUN')&&v.forms.some(f=>f.allowedRoleCandidates.includes('NP_OBJECT'))&&
     ts.at(-2)?.forms.some(f=>f.allowedRoleCandidates.includes('PREPOSITION'))){
   const kept=ts.slice(0,-1),proof=parse(kept);
   const pp=proof?.nodes?.find(n=>n.type==='PP'&&n.gapRole==='PREPOSITION_OBJECT'&&n.cardIds.includes(id(kept.at(-1))));
   const rel=pp&&proof.nodes.find(n=>n.type==='RELATIVE_CLAUSE'&&n.antecedentCardId===pp.antecedentCardId);
   if(proof?.status==='VALID'&&rel){
    const base=parse(kept.slice(0,ts.findIndex(t=>id(t)===rel.cardIds[0])));
    if(complete(base))return {base,creditPartition:proof,removed:[id(v)],
     issues:[mark('DUPLICATE_OBJECT',v,'앞의 명사를 가리킨다면 전치사 뒤의 '+v.surface+'을 빼세요.',{anchorId:id(kept.at(-1))})],
     examples:[sentence(kept)]};
   }
  }
  if(prep&&verb(v)){
   const fixed=insert(ts.length,prep),proof=fixed&&parse(fixed);
   const pp=proof?.nodes?.find(n=>n.type==='PP'&&n.gapRole==='PREPOSITION_OBJECT'&&n.cardIds.includes(null));
   const rel=proof?.nodes?.find(n=>n.type==='RELATIVE_CLAUSE'&&n.cardIds.includes(null));
   if(complete(proof)&&rel&&pp&&rel.antecedentCardId===pp.antecedentCardId){
    const cut=ts.findIndex(t=>id(t)===rel.cardIds[0]),base=parse(ts.slice(0,cut));
    if(complete(base)&&base.mainFrameId===proof.mainFrameId&&proof.issues.length===base.issues.length){
     const hint=v.lex.lemma==='dream'?'목표로 삼아 꿈꾼다는 뜻이라면 dream of를 써요.':'무엇에 관해 생각한다는 뜻이라면 think of를 써요.';
     const problem=mark('MISSING_GOVERNED_PREPOSITION',v,hint,{gap:ts.length,expected:prep,level:'LOCAL'});
     return {base,issues:[problem],creditPartition:proof,removed:rel.cardIds.filter(Boolean),
      examples:proof.status==='VALID'?[sentence(fixed)]:[]};
    }
   }
  }
 }
 const be=missingBe(ts,trial);
 if(be)return be;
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
 // A same-spelling participle is a recoverable form choice only if the
 // selected verb, as finite past, completes the whole sentence. A trial
 // can partition credit but cannot supply a tense, frame or boss hit.
 for(const t of ts){
  if(!verb(t)||finite(t)||!t.forms.some(f=>f.grammaticalFeatures.tense==='PAST_PARTICIPLE'))continue;
  const past=trial.form(word(t),t.position,t,'PAST');
  if(!past)continue;
  const fixed=ts.slice();fixed[t.position]=past;
  const proof=parse(fixed);
  if(proof?.status!=='VALID'||!proof.clauses.some(c=>c.finiteVerbCardIds?.includes(id(t))))continue;
  const prompt=(t.position+1)+'번째 '+t.surface+' · 철자는 같아요. 형태에서 과거형을 선택하세요.';
  const issues=[mark('FINITE_PAST_REQUIRED',t,prompt,{expected:t.surface,level:'MINOR'})];
  const markers=proof.resolvedTokenRoles.filter(r=>r.role==='CLAUSE_CONNECTOR').map(r=>r.cardInstanceId);
  if(leftOK&&t.position>boundary&&markers.includes(id(ts[boundary]))&&proof.clauses.length===2)
   return {base:left,extra:row(part.map(id)),removed:markers,issues};
  return {creditPartition:proof,issues,removed:markers};
 }
 if(leftOK){
  const incompleteAux=subjectOK&&(part.length===headIndex+2||
    part.length===headIndex+3&&v?.lex.lemma==='be'&&['a','an','the'].includes(word(part.at(-1))))&&
    ['be','can','will'].includes(v?.lex.lemma)
    &&v.forms.some(f=>['PRESENT','PAST','MODAL','FUTURE'].includes(f.grammaticalFeatures.tense));
  if(!part.length||part.length===1&&subject(lead)||incompleteAux){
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
  if(!complete(verified))continue;
  const agreement=verified.issues.filter(e=>e.code==='SUBJECT_VERB_AGREEMENT'&&e.cardIds[0]===id(head));
  if(verified.issues.length!==agreement.length||agreement.length>1)continue;
  if(direction&&!verified.grammarHits.some(h=>h.tag==='PHRASE.PP'&&h.cardIds.includes(null)))continue;
  if(infinitive&&!verified.grammarHits.some(h=>h.tag==='CLAUSE.INFINITIVE'&&h.cardIds.includes(null)))continue;
  const issue=mark(direction?'MISSING_DIRECTION_TO':'MISSING_INFINITIVE_TO',next,
   (direction?'그곳으로 갔다는 뜻이라면 ':'')+next.surface+' 앞에 to를 넣어 보세요.',
   {gap:i+1,anchorId:id(head),expected:'to',level:direction?'MINOR':'LOCAL'});
  const corrected=fixed.slice();
  if(agreement.length){
   const change=trial.form(agreement[0].expected,i,head);
   if(!change)continue;
   corrected[i]=change;
   if(parse(corrected)?.status!=='VALID')continue;
  }
  // Keep time and frame facts only if the original head stands independently.
  const base=parse(ts.slice(0,i+1));
  if(direction&&trial.registry.gapPrepositions&&complete(base)&&base.issues.length===agreement.length&&
     base.verbPhrases.some(v=>v.lexicalVerbCardId===id(head)||v.cardIds?.includes(id(head))))
   return {base,creditPartition:verified,issues:[issue],examples:[sentence(corrected)]};
  if(direction&&complete(base)&&base.mainFrameId==='frame.sv'&&base.issues.length===agreement.length)
   return {base,issues:[issue],examples:[sentence(corrected)]};
  if(infinitive&&start<=i&&(!prefix.length||leftOK))return {base:leftOK?left:null,
   removed:leftOK?[id(ts[boundary])]:[],extra:row(part.map(id),id(head)),issues:[issue,...agreement],examples:[sentence(corrected)]};
 }
 // A final verb can move across one intact object or complement. Verify
 // both arguments in the new tree so subject/object swaps cannot qualify.
 if(subjectOK&&finite(part.at(-1))&&ts.length-gap>=2&&(start===0||leftOK)&&
    (word(v)==='to'||pos(v,'DETERMINER')||pos(v,'NOUN')||pos(v,'ADJECTIVE')||
     v.forms.some(f=>f.allowedRoleCandidates.includes('NP_OBJECT')))){
  const fixed=move(ts,ts.length-1,gap),base=parse(fixed);
  const clause=base?.clauses?.find(c=>c.verbCardId===id(part.at(-1)));
  const members=nodeId=>base?.nodes.find(n=>n.id===nodeId)?.cardIds??[];
  const argument=members(clause?.objectNodeId??clause?.subjectComplementNodeId);
  if(base?.status==='VALID'&&members(clause?.subjectNodeId).includes(id(nominal))&&
     (word(v)==='to'&&base.grammarHits.some(h=>h.tag==='PHRASE.PP'&&h.cardIds.includes(id(v)))||
      argument.length===ts.length-gap-1&&ts.slice(gap,-1).every(t=>argument.includes(id(t))))){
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
   const i=ts.length-1,t=ts[i];
   if(verb(t)||pos(t,'PRONOUN')||pos(t,'FUNCTION')||pos(t,'PREPOSITION'))return;
   const kept=omit(ts,i),base=parse(kept);
   if(base?.status!=='VALID'||!base.resolvedTokenRoles.some(r=>r.role==='SUBJECT'))return;
   return {base,issues:[mark('EXTRA_WORD',t,t.surface+'의 연결을 확인하거나 이 카드를 빼 보세요.')],
    removed:[id(t)],ceiling:kept.map(id),examples:[sentence(kept)]};
 }
}

// A deletion proof can establish clause boundaries, but a structure
// crossing the removed marker is not an unassisted goal or rune witness.
function markInterrupted(a,issue,tokens){
 const adjacent=tokens.slice(issue.position-1,issue.position+2).filter(t=>t.position!==issue.position).map(id);
 const spans=row=>adjacent.every(cid=>row.cardIds.includes(cid));
 for(const row of [...(a.relativeClauses??[]),...(a.nominalStructures??[])])if(spans(row)){
  row.validity='RECOVERED';row.bonusEligible=false;row.ownIssueIds.push(issue.id);
 }
 for(const row of a.nonfinitePhrases??[])if(spans(row))row.issueIds.push(issue.id);
 for(const h of a.grammarHits)if((h.tag.startsWith('CLAUSE.')||h.tag==='LINK.CLAUSE')&&spans(h)){
  h.validity='RECOVERED';h.bonusEligible=false;
 }
}

export function gradeSubmission(base,tokens,registry,punctuation){
 if(!complete(base)&&base.status!=='INVALID_CORE'&&!['cap.svoc','cap.svoo'].includes(base.diagnostics?.capabilityId))return base;
 const trial=trials(tokens,registry,punctuation);
 const current=hasGrammar098(registry.gradingPolicy);
 const a={...base};
 const proposal=(complete(base)&&repeatedAdjuncts(tokens,base,trial))||
    (current&&['INVALID_CORE','VALID_WITH_ISSUES'].includes(base.status)&&commandForm(tokens,trial,punctuation))||
    (base.status!=='VALID'&&intrusion(tokens,base,trial))||
    (base.status!=='VALID'&&objectInfinitiveGap(tokens,base,trial))||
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
 if(current&&zero)incompleteFeedback(a,tokens,punctuation);
 for(const cid of a.coverage.unlicensedCardIds)excluded.add(cid);
 if(zero)for(const t of tokens)excluded.add(id(t));
 if(!zero)nounFeedback(a,tokens,trial);
 // Do not export any nodes, tags or synthetic tokens from a repair proof.
 const projection=proposal?.creditPartition;
 const attribution=projection?{...projection,issues:a.issues}:a;
 const clauses=attribute(attribution,tokens,extra,excluded);
 a.issues=attribution.issues;
 if(hasPropositions(registry.gradingPolicy)&&proposal?.interruption!=null)
  markInterrupted(a,a.issues.find(i=>i.position===proposal.interruption),tokens);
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
 if(zero&&!current){
  const demo=[trial.form('i',0),trial.form('run',1)];
  if(demo.every(Boolean)&&trial.parse(demo)?.status==='VALID')examples=[sentence(demo)];
 }
 const grade=zero?'ZERO':rateOrder[Math.max(0,...clauses.map(c=>rateOrder.indexOf(c.grade)))];
 const parallel=current&&!zero&&a.issues.length?parallelFeedback(a,tokens,clauses):null;
 const praiseKo=proposal?.praiseKo??parallel??(zero?(current?'':'누가 무엇을 하는지부터 만들어 볼까요?'):
  grade==='FULL'?'문장 구조가 완성됐어요.':
  clauses.length>1&&clauses[0].grade==='FULL'&&grade==='FRAGMENT'?
   sentence(tokens.filter(t=>!excluded.has(id(t)))).slice(0,-1)+'까지 인정했어요.':
  clauses.length>1&&clauses[0].grade==='FULL'?'첫 번째 절은 잘 만들었어요.':
  grade==='FRAGMENT'?'주어와 동사를 찾았어요.':
  a.issues[0]?.code==='MISPLACED_ADVERB'?'주어와 동사가 잘 맞아요.':'문장의 뜻을 파악할 수 있어요.');
 if(clauses.length===2&&clauses[0].grade==='FULL'&&clauses[1].role==='COORDINATE'&&clauses[1].grade!=='FRAGMENT'){
  for(const issue of a.issues)if(issue.clauseId===clauses[1].id)issue.messageKo='두 번째 절에서 '+issue.messageKo;
 }
 a.excludedCardIds=[...excluded];
 a.coverage={consumedCardIds:tokens.map(id),issueAffectedCardIds:[...new Set(a.issues.flatMap(i=>i.cardIds))],unlicensedCardIds:a.excludedCardIds};
 a.credit={policy:registry.gradingPolicy,grade,clauses,examples,praiseKo,excludedCardIds:a.excludedCardIds,
  ...(ceiling?{ceilingCardIds:ceiling}:{})};
 a.diagnostics={...a.diagnostics,recoveryTrials:trial.attempts()};
 if(proposal||parallel)a.messageKo=a.issues[0].messageKo;
 if(zero)a.messageKo=a.issues[0]?.messageKo??praiseKo;
 return a;
}
