// Bind feedback to the chosen constituent, not to every card with the same
// surface. The original cause ID still identifies the grammatical relation.
export function correction(tokens,registry,issue,indices,context={}){
 const i=indices.at(-1),t=tokens[i];
 if(!t)return issue;
 const head=tokens[indices[0]],previous=tokens[i-1];
 const forms=t.lex.formIds.map(id=>registry.formById[id]).filter(f=>f?.runtimeReady);
 const formFor=test=>forms.find(f=>test(f.grammaticalFeatures))?.surface;
 const span=(from,to)=>tokens.slice(from,to).map(w=>w.surface).join(' ');
 const point=(form,reason)=>form?{...issue,cardIds:[t.cardInstanceId],position:i,
  ...(registry.gradingPolicy&&issue.code==='SUBJECT_VERB_AGREEMENT'?{expected:form,subjectId:head.cardInstanceId}:{}),
  messageKo:`${i+1}번째 ${t.surface} → ${form} · ${reason}`}:issue;
 switch(issue.code){
 case 'EMBEDDED_QUESTION_ORDER':
  return {...issue,position:i,subjectEnd:context.end,
   messageKo:`간접의문문에서는 ${span(context.start,context.end)}를 ${head.surface} 앞에 놓아요.`};
 case 'SUBJECT_VERB_AGREEMENT':{
  const {person,number}=context.features??{};
  const third=person===3&&number==='SINGULAR';
  const subject=context.end>context.start?span(context.start,context.end):head?.surface;
  const past=t.forms.some(f=>f.grammaticalFeatures.tense==='PAST');
  const target=t.lex.lemma==='be'?
   (past?(number==='SINGULAR'&&person!==2?'was':'were'):third?'is':number==='SINGULAR'&&person===1?'am':'are')
   :formFor(f=>f.tense==='PRESENT'&&(third?f.person===3:f.number==='NON_3_SINGULAR'));
  return point(target,`이 절의 주어 ${subject}에 맞는 ${past?'과거':'현재'}형을 써요.`);
 }
 case 'GERUND_REQUIRED':{
  const ing=forms.find(f=>f.grammaticalFeatures.tense==='PRESENT_PARTICIPLE')?.surface;
  if(!registry.betaPolicy||!ing||head?.surface!=='to')return issue;
  return {...issue,position:indices[0],messageKo:`${span(indices[0],i+1)} → ${ing} · 전치사 뒤에는 동명사를 써요.`};
 }
 case 'PRONOUN_CASE':{
  const subject=context.role==='SUBJECT';
  const target=forms.find(f=>f.allowedRoleCandidates.includes(subject?'NP_SUBJECT':'NP_OBJECT'))?.surface;
  return point(target,subject?'주어 자리에는 주격을 써요.':`${previous?.surface??'동사'} 뒤에는 목적격을 써요.`);
 }
 case 'INFINITIVE_BASE_REQUIRED':
  return point(t.lex.lemma,'to부정사에는 동사원형을 써요.');
 case 'AUXILIARY_FORM_REQUIRED':{
  const tense=context.required;
  const aux=indices.length>1?head:previous;
  const label={PRESENT_PARTICIPLE:'현재분사',PAST_PARTICIPLE:'과거분사'}[tense];
  if(label){
     const expected=formFor(f=>f.tense===tense);
     const result=point(expected,`${aux.surface} 뒤에는 ${label}를 써요.`);
     if(registry.gradingPolicy&&expected===t.surface){
      return {...result,expected,requiredTense:tense,
       messageKo:`${i+1}번째 ${t.surface} · 철자는 같아요. 형태에서 ${label}${tense==='PAST_PARTICIPLE'?'(p.p.)':''}를 선택하세요.`};
     }
     return result;
    }
  if(context.ellipsis)return point('삭제',`비교하는 동작이 같으면 ${aux.surface}까지만 써도 돼요. 반복하려면 동사원형 ${t.lex.lemma} 형태를 써요.`);
  const governor=context.role==='HAVE_TO'?aux.surface+' to':aux.surface;
  return point(t.lex.lemma,`${governor} 뒤에는 동사원형을 써요.`);
 }
 case 'DUPLICATE_OBJECT':{
  const antecedent=context.objectGap?span(context.objectGap.start,context.objectGap.end):head?.surface;
  return point('삭제',`앞에 나온 ${antecedent} 부분이 ${tokens[indices[1]].surface}의 목적어예요. 뒤의 ${t.surface} 카드를 빼세요.`);
 }
 default:return issue;
 }
}

// A missing word has no card of its own. Point to the actual unfinished
// constituent, without inventing a noun, verb, or punctuation in its place.
export function incompleteFeedback(analysis,tokens,punctuation){
 const issue=analysis.issues[0];
 if(!issue)return;
 if(issue.code==='INCOMPLETE_INFINITIVE'){
  const span=tokens.filter(t=>issue.cardIds.includes(t.cardInstanceId)).map(t=>t.surface).join(' ');
  issue.messageKo=`${span} 뒤에 할 일을 나타내는 동사원형이 필요해요.`;
  return;
 }
 if(!['CORE_WORD_ORDER','MISSING_REQUIRED_COMPLEMENT','MISSING_FINITE_VERB'].includes(issue.code))return;
 const point=(t,messageKo)=>Object.assign(issue,{cardIds:[t.cardInstanceId],position:t.position,messageKo});
 const det=tokens.find(t=>t.forms.every(f=>f.allowedRoleCandidates.length===1&&f.allowedRoleCandidates[0]==='DETERMINER')&&
   (t===tokens.at(-1)||tokens[t.position+1].forms.some(f=>f.allowedRoleCandidates.includes('CONJUNCTION'))));
 if(det)return point(det,`${det.surface} 뒤에 명사를 넣어 명사구를 완성해 보세요.`);
 const head=tokens[punctuation[0]?.gapIndex];
 if(head&&head===tokens.at(-1)&&head.lex.pos==='VERB'&&['when','if'].includes(tokens[0].lex.lemma)){
  const frames=head.senses.flatMap(s=>s.frameBindings.filter(b=>b.runtimeReady));
  if(frames.length&&frames.every(b=>b.frameId.startsWith('frame.svo')))
   point(head,`${head.surface} 뒤에 목적어를 넣어 동작의 대상을 알려 주세요.`);
 }
}

// Flatten only the selected content coordination, never an AND in an NP
// or a nested question. Ordinals refer to peers, not the matrix clause.
export function parallelFeedback(analysis,tokens,clauses){
 const nodes=new Map(analysis.nodes.map(n=>[n.id,n]));
 const group=n=>n?.type==='COORDINATED_CONTENT';
 const members=n=>group(n)?n.children.flatMap(id=>members(nodes.get(id))):n.type==='CONNECTOR'?[]:[n];
 const ordinal=i=>['첫','두','세','네','다섯','여섯','일곱','여덟'][i]??String(i+1);
 const surface=ids=>tokens.filter(t=>ids.includes(t.cardInstanceId)).map(t=>t.surface).join(' ');
 for(const node of analysis.nodes){
  if(!group(node)||group(nodes.get(node.scopeNodeId)))continue;
  const peers=members(node);
  if(!analysis.issues.some(i=>i.cardIds.some(id=>node.cardIds.includes(id))))continue;
  const accepted=[];
  for(const [index,peer] of peers.entries()){
   const label=ordinal(index)+' 번째';
   const clause=clauses.find(c=>c.id===(peer.clauseId??nodes.get(peer.children[0])?.clauseId));
   if(clause)clause.parallelIndex=index+1;
   const local=analysis.issues.filter(i=>i.cardIds.some(id=>peer.cardIds.includes(id)));
   if(!local.length)accepted.push(label);
   for(const issue of local){
    if(issue.code==='SUBJECT_VERB_AGREEMENT'&&issue.expected){
     const owner=analysis.clauses.find(c=>c.id===issue.clauseId);
     const subject=surface(nodes.get(owner?.subjectNodeId)?.cardIds??[issue.subjectId]);
     if(subject){
      issue.messageKo=`${label} 부분의 주어 ${subject}에 맞춰 바꿔요. ${surface(issue.cardIds)} → ${issue.expected}`;
      continue;
     }
    }
    issue.messageKo=`${label} 부분 · ${issue.messageKo}`;
   }
  }
  return accepted.length?`${accepted.join(', ')} 부분을 잘 만들었어요.`:'연결한 각 부분을 확인해 보세요.';
 }
}
