import test from 'node:test';
import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {analyzeSentence,snapshotFromText} from '../src/engine/grammar/index.js';
import {grading095,grading097,registryForVersion,makeToken} from '../src/data/language/index.js';
import {start,choose} from './helpers/grammar0244.js';

// Each entry names a registered binding and an independent, constructible example.
// No English strings or external QA files from this test are used by the app.
const byLemma={
 be:{'svc.adj':'I am kind','svc.np':'We are students',beLocative:'We are at school'},
 have:{svo:'We have a plan','svoc.bare':'I have him work','svoc.ing':'I have them running','svoc.pp':'I have the room cleaned'},
 do:{svo:'I do my homework',sv:'We do well'},
 go:{sv:'She goes home'},
 come:{sv:'We come to school'},
 run:{sv:'They ran to the park'},
 live:{sv:'We live with him'},
 work:{sv:'We work at home'},
 play:{svo:'They play a game',sv:'We play'},
 eat:{sv:'We eat at home',svo:'They eat food'},
 read:{sv:'I read',svo:'We read stories',svoo:'We read the children a story','svo.content':'We read that he was happy'},
 like:{svo:'I like games','svoc.to':'We like them to play','svo.to':'I like to help','svo.gerund':'She likes reading','svoc.pp':'We like the room cleaned','svo.content':'I like that they play games'},
 want:{svo:'We want a game','svoc.adj':'We want the room clean','svoc.to':'We want him to run','svo.to':'They want to help','svoc.pp':'They want the room cleaned'},
 need:{svo:'I need a friend','svoc.to':'We need him to help','svo.to':'We need to help','svo.gerund':'The room needs cleaning','svoc.pp':'We need the room cleaned'},
 make:{svo:'We make a plan',svoo:'We make him a gift','svoc.adj':'They make him happy','svoc.np':'We made him a teacher','svoc.bare':'We make her smile'},
 give:{svo:'I give a gift to her',svoo:'They gave the child a book'},
 see:{svo:'We see a cat','svo.content':'She sees that it is important','svoc.bare':'I see him smile','svoc.ing':'I see him running','svoc.pp':'I see the book taken','svo.wh':'They see who came'},
 help:{sv:'She helps',svo:'We help her','svoc.to':'We help him to run','svoc.bare':'They help me run','svo.to':'We help to clean the room','svo.bare':'I help clean the room'},
 feel:{'svc.adj':'We feel good','svc.np':'They feel like students',svo:'I feel the change','svoc.bare':'I feel him run','svoc.ing':'They feel the game changing','svo.content':'I feel that he is happy'},
 become:{'svc.adj':'We became happy','svc.np':'I became a teacher'},
 look:{'svc.adj':'You look happy',sv:'We look at the book','svc.np':'We look like students'},
 take:{svo:'They take a picture',svoo:'It takes me time to work'},
 keep:{svo:'They keep the book','svoc.adj':'We keep him happy','svoc.np':'They keep him a student','svoc.ing':'We keep him working','svoc.pp':'I keep the room cleaned','svo.gerund':'I keep reading'},
 find:{svo:'She found the book','svo.content':'We found that it was possible','svo.wh':'They found where he lived','svoc.adj':'We find the book interesting','svoc.np':'I find him a good teacher','svoc.ing':'I found the dog running','svoc.pp':'We found the room cleaned'},
 show:{svo:'We show the book to the teacher',svoo:'They show him a gift','svo.content':'We show that books are important','svo.wh':'I show what I know','svoo.wh':'I show him where to go'},
 create:{svo:'We create a game'},
 improve:{svo:'We improve our skills',sv:'My skills improve'},
 develop:{sv:'The child develops',svo:'We develop a plan'},
 change:{sv:'The game changed',svo:'They change the game'},
 send:{svo:'We send the book to him',svoo:'I send them books'},
 will:{modal:'She will smile'},
 think:{sv:'We think','svo.content':'We think she can help','svoc.adj':'I think it important',svo:'What do they think?'},
 know:{sv:'She knows',svo:'They know the answer','svo.content':'I know you can work','svo.wh':'I know where he works'},
 say:{svo:'They say it','svo.content':'They say that she likes games','svo.wh':'We say what we know'},
 enjoy:{svo:'We enjoy the game','svo.gerund':'They enjoy reading books'},
 finish:{svo:'We finish our homework','svo.gerund':'We finish writing a story'},
 can:{modal:'They can help'},
 watch:{svo:'She watches the game','svoc.bare':'I watch you play','svoc.ing':'She watches us playing'},
 notice:{svo:'I notice the change','svoc.bare':'I notice him smile','svoc.ing':'We noticed him running','svo.content':'We noticed that it was important','svo.wh':'I noticed where he worked'},
 allow:{svo:'I allow it','svoc.to':'We allow them to work'},
 try:{svo:'We try the game','svo.to':'I try to read','svo.gerund':'They tried running',sv:'We try'},
 remember:{svo:'We remember the book','svo.to':'I remember to smile','svo.gerund':'We remember reading the book','svo.content':'We remember that it was important','svo.wh':'We remember who came'},
 plan:{svo:'They plan a game','svo.to':'They plan to help'},
 smile:{sv:'We smile at them'},
 write:{sv:'They write',svo:'I wrote a book',svoo:'We wrote her a story'},
 solve:{svo:'We solve the problem'},
 visit:{svo:'We visit the park'},
 protect:{svo:'They protect the child'},
 discover:{svo:'They discover a book','svo.content':'I discovered that they worked','svo.wh':'I discovered where they work'},
 answer:{sv:'We answer',svo:'We answer the question'},
 buy:{svo:'We buy a gift for her',svoo:'We buy her a book'},
 meet:{sv:'We meet',svo:'We meet him'},
 teach:{sv:'They teach',svo:'I teach students',svoo:'We teach him music','svoc.to':'We teach him to read','svo.wh':'They teach where to go','svoo.wh':'They teach him what to read','svo.content':'They teach that books are important'},
 bring:{svo:'We bring the book to her',svoo:'We bring him the gift'},
 lend:{svo:'They lend a book to him',svoo:'They lend him the book'},
 invite:{svo:'We invite the teacher','svoc.to':'We invite them to play'},
 accept:{svo:'We accept the gift','svo.content':'We accept that he can help'},
 admire:{svo:'We admire him'},
 reject:{svo:'We reject the plan'},
 reduce:{svo:'We reduce the time'},
 achieve:{svo:'They achieve their goal'},
 expect:{svo:'We expect a change','svo.to':'I expect to work','svo.content':'We expect that he will help','svoc.to':'We expect him to help'},
 clean:{svo:'We clean the room'},
 dream:{sv:'They dream',svo:'I dreamed a bad dream','svo.content':'I dreamed that you could help'},
 picture:{svo:'We picture our home'},
};

// Keep the archived 179-reading audit reproducible with its own policy.
const registry=grading097;
const verbs=registry.lexemes.filter(l=>l.runtimeReady&&l.pos==='VERB');
const parse=text=>analyzeSentence(snapshotFromText(text,{registry}),registry);
const bindings=(l,language=registry)=>l.senseIds.flatMap(id=>language.senseById[id].frameBindings).filter(b=>b.runtimeReady);
const auxiliary={can:'We can runs',will:'I will works'};
const extensionFields=['현재','과거','진행','완료','조동사 결합','수동','명령','의문','주격 관계절','동사구 병렬'];
// Optional audit probes describe engine coverage. An unlicensed passive or a
// stative progressive is not an expected positive. Keep such cells distinct
// from unsupported constructions and from the primary assertions below.
function extensions(verb,frames){
 const key=verb.lemma;
 const record=(sentence,tag)=>{
  const automatic=parse(sentence);
  const a=automatic.status==='VALID'?automatic:choose(sentence,registry).analysis;
  const tags=a.grammarHits?.map(h=>h.tag)??[];
  const result=a.status==='VALID'&&(!tag||tags.includes(tag))?
   (a===automatic?'지원':'형태 선택 시 지원 · 기본 해석 '+automatic.status):
   a.status==='UNSUPPORTED'&&a.diagnostics?.capabilityId==='cap.unregistered.lexeme'?'카드 풀 제약':
   '미지원·검토 '+(a.issues?.[0]?.code??a.status);
  return result+' · '+sentence+' · '+tags.join('/');
 };
 if(auxiliary[key]){
  return extensionFields.map(field=>field==='조동사 결합'?record(frames.modal):field==='주격 관계절'?
   record('The student who '+key+' help is happy','CLAUSE.RELATIVE.SUBJECT'):'해당 없음');
 }
 const form=tense=>verb.formIds.map(id=>registry.formById[id]).find(f=>f.grammaticalFeatures.tense===tense)?.surface;
 const pp=form('PAST_PARTICIPLE'),ing=form('PRESENT_PARTICIPLE');
 const sample=Object.values(frames)[0], head=parse(sample).clauses[0].verbCardId;
 const rest=sample.split(' ').slice(Number(head.split('.').at(-1))+1).join(' ');
 const vp=v=>[v,rest].filter(Boolean).join(' ');
 const active=vp(key),now=key==='be'?'are':key;
 const passive=bindings(verb).some(b=>b.frameId==='frame.svo'&&b.passiveAlternatives?.length);
 const third=key==='be'?'is':verb.formIds.map(id=>registry.formById[id]).find(f=>f.id.endsWith('.third'))?.surface;
 return [
  record('We '+vp(now)),
  record((key==='be'||key==='read'?'She ':'We ')+vp(form('PAST')),'TIME.PAST'),
  ['know','want','like','need','be','have'].includes(key)?'해당 없음 · 상태 용법':record('We are '+vp(ing),'TIME.PROGRESSIVE'),
  record('We have '+vp(pp),'TIME.PERFECT'),
  record('We can '+active),
  passive?record('It was '+pp,'VOICE.PASSIVE'):'해당 없음 · 3형식 수동 미등록',
  record(active[0].toUpperCase()+active.slice(1)),
  record(key==='be'?'Are they '+rest+'?':'Do they '+active+'?'),
  record('The student who '+vp(third)+' is happy','CLAUSE.RELATIVE.SUBJECT'),
  record('We '+vp(now)+' and smile'),
 ];
}
function wrongAgreement(l){
 if(auxiliary[l.lemma])return auxiliary[l.lemma];
 const forms=l.formIds.map(id=>registry.formById[id]);
 const third=forms.find(f=>f.id.endsWith('.third'))?.surface??'is';
 const sample=Object.values(byLemma[l.lemma])[0];
 const analysis=parse(sample);
 const verb=analysis.clauses[0].verbCardId;
 const rest=sample.split(' ').slice(Number(verb.split('.').at(-1))+1).join(' ');
 return ('We can '+third+' '+rest).trim();
}

test('0.9.6 • all 178 earlier readings remain in their original registry',()=>{
 const previous=grading095.lexemes.filter(l=>l.runtimeReady&&l.pos==='VERB');
 let total=0;
 for(const l of previous){
  const active=new Set(l.senseIds.flatMap(id=>grading095.senseById[id].frameBindings)
   .filter(b=>b.runtimeReady).map(b=>b.frameId.slice(6)));
  if(auxiliary[l.lemma])active.add('modal');
  const expected=new Set(Object.keys(byLemma[l.lemma]));
  if(l.lemma==='try')expected.delete('sv'); // New submission policy only.
  assert.deepEqual(active,expected,l.id);
  total+=active.size;
 }
 assert.equal(total,178);
});

test('0.9.8 • all 179 earlier verb readings plus intransitive finish',()=>{
 const current=registryForVersion(start().getState());
 assert.equal(current.gradingPolicy,'grading.098.v1');
 const activeVerbs=current.lexemes.filter(l=>l.runtimeReady&&l.pos==='VERB');
 assert.equal(activeVerbs.length,65);
 let total=0;
 for(const l of activeVerbs){
  const frames=l.lemma==='finish'?{...byLemma.finish,sv:'The students have finished'}:byLemma[l.lemma];
  const active=new Set(bindings(l,current).map(b=>b.frameId.slice(6)));
  if(auxiliary[l.lemma])active.add('modal');
  assert.deepEqual(active,new Set(Object.keys(frames)),l.id);
  for(const [frame,sentence] of Object.entries(frames)){
   const a=analyzeSentence(snapshotFromText(sentence,{registry:current}),current);
   assert.equal(a.status,'VALID',sentence);
   assert.equal(a.credit.grade,'FULL',sentence);
   assert.deepEqual(a.issues,[],sentence);
   if(frame==='modal')assert.ok(a.verbPhrases.some(v=>v.auxiliaries.length),sentence);
   else assert.equal(a.clauses.find(c=>c.id===a.mainClauseId).internalFrameId,'frame.'+frame,sentence);
   total++;
  }
  const negative=wrongAgreement(l);
  const a=analyzeSentence(snapshotFromText(negative,{registry:current}),current);
  assert.ok(['VALID_WITH_ISSUES','INVALID_CORE'].includes(a.status)&&a.issues.length,negative);
 }
 assert.equal(total,180);
});

test('0.9.1 • runtime primary bindings per lexical verb and auxiliaries',()=>{
 assert.equal(registry.gradingPolicy,'grading.097.v1');
 assert.equal(verbs.length,65);
 const columns=['lemma','lexemeId','1·2형식','3·4형식','내용절·의문','준동사','5형식','조동사','대조문','대조 판정','실행 문장','비고',...extensionFields];
 const matrix=[columns];
 const audit=[['카드 ID','어휘 ID','활용형 ID 및 표면형','의미 ID','뜻','문형','허용 결합·제약','출처','정상 예문','결과','동사별 형태 대조','결과','진단']];
 const source='src/data/language · sense.frameBindings';
 const forms=new Set();
 let total=0;
 for(const l of verbs){
  const frames=byLemma[l.lemma];
  const active=new Set(bindings(l).map(b=>b.frameId.slice(6)));
  if(auxiliary[l.lemma])active.add('modal');
  assert.deepEqual(new Set(Object.keys(frames)),active,l.id);
  const probes=[];
  for(const [frame,sentence] of Object.entries(frames)){
   const a=parse(sentence),main=a.clauses?.find(c=>c.id===a.mainClauseId);
   assert.equal(a.status,'VALID',sentence+' '+JSON.stringify(a.issues));
   if(frame==='modal')assert.ok(a.verbPhrases.some(v=>v.auxiliaries.length),sentence);
   else assert.equal(main.internalFrameId,'frame.'+frame,sentence);
   assert.equal(a.issues.length,0,sentence);
   probes.push(frame+' → '+sentence);total++;
  }
  const negative=wrongAgreement(l),a=parse(negative);
  assert.ok(['VALID_WITH_ISSUES','INVALID_CORE'].includes(a.status)&&a.issues.length,negative+' '+a.status);
  if(process.argv.includes('--audit093')||process.argv.includes('--audit097')){
   const def=registry.cards.find(c=>c.lexemeId===l.id||c.secondaryLexemeIds?.includes(l.id));
   const choices=l.formIds.map(formId=>{
    const t=makeToken('audit',def.id,formId,0,registry);
    assert.ok(t.allowedFormCandidates.includes(formId),formId);
    forms.add(formId);
    return formId+'='+t.surface;
   });
   for(const senseId of l.senseIds){
    const sense=registry.senseById[senseId];
    const rows=sense.frameBindings.filter(b=>b.runtimeReady);
    if(auxiliary[l.lemma])rows.push({frameId:'frame.modal'});
    for(const b of rows){
     const key=b.frameId.slice(6);
     const positive=b.requiredPreposition==='for'&&key==='sv'?'We look for a book':frames[key];
     const result=parse(positive);
     assert.equal(result.status,'VALID',positive);
     if(key!=='modal')assert.equal(result.clauses.find(c=>c.id===result.mainClauseId).internalFrameId,b.frameId);
     const restrictions=['construction','requiredPreposition','dativePreposition','requiresThat','recipientContent',
      'durationOnly','audience','objectLexeme','governedLike','performanceAdverb','nonfiniteObjectGap']
      .filter(k=>b[k]).map(k=>k+'='+b[k]);
     audit.push([def.id,l.id,choices.join(' | '),senseId,sense.glossKo??l.glossKo,b.frameId,
      [key,...restrictions].join(' · '),key==='modal'?'verbPhrase.auxiliaries':source,positive,result.credit.grade,
      negative,a.credit.grade,a.issues.map(i=>i.code).join('|')]);
    }
   }
  }
  const matches=pattern=>[...active].filter(f=>pattern.test(f)).join(' + ')||'N/A';
  matrix.push([l.lemma,l.id,matches(/^(sv|svc\..+|beLocative)$/),matches(/^svoo?$/),matches(/\.(content|wh)$/),matches(/^svo\.(gerund|to|bare)$/),matches(/^svoc\./),matches(/^modal$/),negative,a.status,probes.join(' / '),notes[l.lemma]||'등록 문형 검사']);
  if(process.argv.includes('--write-table'))matrix.at(-1).push(...extensions(l,frames));
 }
 assert.equal(total,179); // 178 historical readings and intransitive try
 if(process.argv.includes('--audit093')||process.argv.includes('--audit097')){
  console.log('verbs',verbs.length,'forms',forms.size,'bindings including alternate prepositions',audit.length-1);
  const csv=audit.map(row=>row.map(x=>'"'+x.replaceAll('"','""')+'"').join(',')).join('\n')+'\n';
  writeFileSync(new URL(process.argv.includes('--audit097')?'../docs/beta097/verbs.csv':'../docs/beta093/verbs.csv',import.meta.url),csv);
 }
 if(process.argv.includes('--write-table')){
  const csv=matrix.map(row=>row.map(x=>'"'+x.replaceAll('"','""')+'"').join(',')).join('\n')+'\n';
  writeFileSync(new URL('../docs/credit091/verbs.csv',import.meta.url),csv);
 }
});

const notes={
 be:'본동사와 수동·진행 보조 용법 구분',
 do:'단독 자동사 예는 well 필요',
 go:'방식 관용어와 장소 전치사 구별',
 have:'소유·완료·의무·사역 구별',
 read:'수신자는 듣는 대상. 동형 표면형의 역할은 문맥에서 결정',
 see:'지각과 that절 분리. 단순 원형 보어를 내용절로 중복 산입하지 않음',
 teach:'받는 사람 + 의문사 + to 포함. how는 카드 없음',
 like:'전치사와 동사 고정·자동 검사는 별도',
 show:'내용절은 직접목적어, 받는 사람은 간접목적어',
 make:'사람을 가리키는 역할 명사와 건네는 물건 구별',
 take:'시간 소요 4형식은 비인칭 it과 목적격·time 조합으로 제한',
 look:'이전 저장·기록 호환. 현재 신규 공급 제외, at과 for 추가 검증',
 think:'svo는 의문사 목적어 한정',
 reject:'명사구 목적어. I reject reading books는 분사 수식과 중의적이어서 일반 동명사 문형으로 확장하지 않음',
};

test('0.9.1 • participant roles, content objects, and complements stay distinct',()=>{
 for(const [sentence,required,absent] of [
  ['We have shown the teacher that books are important',['FRAME.SVOO','LINK.CLAUSE','TIME.PERFECT'],'CLAUSE.RELATIVE.OBJECT'],
  ['She shows him they can run',['FRAME.SVOO','LINK.CLAUSE'],'CLAUSE.RELATIVE.OBJECT'],
  ['They showed us the book that she likes',['FRAME.SVOO','CLAUSE.RELATIVE.OBJECT'],'LINK.CLAUSE'],
  ['I see you run',['FRAME.SVOC','CONSTRUCTION.PERCEPTION'],'LINK.CLAUSE'],
  ['We made her a teacher',['FRAME.SVOC'],'FRAME.SVOO'],
  ['We made her a book',['FRAME.SVOO'],'FRAME.SVOC'],
  ['They teach us what to read',['FRAME.SVOO','CLAUSE.INFINITIVE']],
  ['We will go old school',['FRAME.SV','TIME.FUTURE_WILL'],'FRAME.SVO'],
  ['Who did you read the book with?',['FRAME.SVO','PHRASE.PP'],'FRAME.SVOO'],
  ['Who do they want to be like?',['FRAME.SVO','PHRASE.PP','CLAUSE.INFINITIVE']],
  ['We look at the teacher',['FRAME.SV','PHRASE.PP']],
  ['We look for a book',['FRAME.SV','PHRASE.PP']],
  ['The solution to the problem came',['FRAME.SV','PHRASE.PP','TIME.PAST']],
  ['The student went to school',['FRAME.SV','PHRASE.PP','TIME.PAST']],
  ['She read books',['TIME.PAST','FRAME.SVO']],
  ['I read books',['FRAME.SVO'],'TIME.PAST'],
  ['I have read books',['TIME.PERFECT','FRAME.SVO'],'TIME.PAST']
 ]){
  const a=parse(sentence);
  assert.equal(a.status,'VALID',sentence);
  const tags=a.grammarHits.map(h=>h.tag);
  for(const tag of required)assert.ok(tags.includes(tag),sentence+' '+tag);
  if(absent)assert.ok(!tags.includes(absent),sentence+' '+absent);
 }
});

test('0.9.1 • no overfilling gaps, invented recipients, or generic ellipsis',()=>{
 for(const [sentence,error,creditCode] of [
  ['I say him that he runs','MISSING_REQUIRED_COMPLEMENT'],
  ['They enjoy to run','GERUND_REQUIRED'],
  ['I allow him read','OBJECT_TO_REQUIRED','MISSING_INFINITIVE_TO'],
  ['I like the book that you read it','DUPLICATE_OBJECT'],
  ['Who did you read the book with them?','DUPLICATE_OBJECT'],
  ['Who do you want to be like her?','CORE_WORD_ORDER'],
  ['I want to','INCOMPLETE_INFINITIVE'],
  ['The student to the park ran','VERB_ORDER'],
  ['They went a new school','MISSING_DIRECTION_TO']
 ]){
  const a=parse(sentence);
  assert.notEqual(a.status,'VALID',sentence);
  // Distinguish the raw valency rejection from the single validated gap
  // reported after the credit layer proves the correction.
  const raw=creditCode?analyzeSentence(snapshotFromText(sentence,{registry}),registry,{skipCredit:true}):a;
  assert.ok(raw.issues.some(i=>i.code===error),sentence+' '+JSON.stringify(raw.issues));
  if(creditCode){
   assert.equal(a.credit.grade,'LOCAL');
   assert.deepEqual(a.issues.map(i=>[i.code,i.gap]),[[creditCode,3]]);
   assert.deepEqual(a.credit.examples,['I allow him to read.']);
   assert.equal(a.grammarHits.some(h=>h.tag==='FRAME.SVOC'),false);
  }
 }
});

test('0.9.1 • a nested clause limit has evidence, bare repetition does not',()=>{
 const prefix='I know that '.repeat(7);
 const a=parse(prefix+'they play games');
 assert.equal(a.status,'UNSUPPORTED');
 assert.equal(a.diagnostics.limit,'CONTENT_DEPTH');
 assert.equal(parse(prefix+'books books').status,'INVALID_CORE');
});
