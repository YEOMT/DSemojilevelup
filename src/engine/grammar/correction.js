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
