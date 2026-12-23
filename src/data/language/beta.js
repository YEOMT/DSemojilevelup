// Extend the registered grammar and grades once. The historical registry remains immutable.
import {WORD_RARITY_BASES} from '../wordPolishPolicy.js';
import {BETA_POLICY,GRADING_POLICY,GRADING_092} from '../betaPolicy.js';

// A proposition is an argument of a particular sense. In particular, the
// recipient of show precedes the proposition, never a second direct object.
const propositions = {
  show:{recipient:true,example:'We showed them that the game was easy.'},
  accept:{example:'We accept that he can help.'},
  find:{example:'They found that it was hard.'},
  see:{example:'We can see that he needs help.'},
  dream:{example:'I dreamed that I could run.'},
};
// The card inventory contains what/who/where/when/which, but no how.
const questions=['remember','discover','notice','find','teach'];
const durationOrTransfer={
  read:{dativePreposition:'to',audience:true},
  take:{durationOnly:true}
};
export function installGradingLanguage(base) {
  const verbEntries=base.lexemes.filter(l=>l.pos==='VERB');
  const additions=new Map();
  const accompaniments=[];
  for(const lexeme of verbEntries){
    const {lemma,senseIds}=lexeme;
    const bindings=senseIds.flatMap(id=>base.senseById[id].frameBindings);
    // An accompanying participant or instrument is a freely attached
    // adjunct of an otherwise saturated active SV/SVO, not a substitute
    // for a missing object. Copulas and auxiliaries alone do not qualify.
    if(bindings.some(b=>b.runtimeReady&&['frame.sv','frame.svo'].includes(b.frameId)&&!b.interrogativeObject))
      accompaniments.push(lemma);
    if(propositions[lemma]||questions.includes(lemma)||durationOrTransfer[lemma]||bindings.some(b=>b.requiresThat)){
      const basic=senseIds.find(id=>base.senseById[id].frameBindings.some(b=>b.runtimeReady&&b.frameId==='frame.svo'))??senseIds[0];
      additions.set(basic,lemma);
    }
  }
  const senses=base.senses.map(s=>{
    const lemma=additions.get(s.id);
    if(!lemma)return s;
    const prop=propositions[lemma];
    const frameBindings=s.frameBindings.map(b=>{
      if(b.frameId==='frame.svoo'&&prop?.recipient)return {...b,recipientContent:true};
      if(b.requiresThat)return {...b,requiresThat:false};
      return b;
    });
    const add=(frameId,extra={})=>frameBindings.push({frameId,
      requiredCapabilityIds:base.frameById[frameId].requiredCapabilityIds,runtimeReady:true,...extra});
    if(prop)add('frame.svo.content');
    if(questions.includes(lemma))add('frame.svo.wh');
    if(lemma==='teach')add('frame.svoo.wh');
    if(durationOrTransfer[lemma])add('frame.svoo',durationOrTransfer[lemma]);
    return {...s,frameBindings};
  });
  const index=rows=>Object.fromEntries(rows.map(r=>[r.id,r]));
  const senseById=index(senses);
  const lexemes=base.lexemes.map(l=>{
    if(l.lemma==='school')return {...l,usageNoteKo:'학교생활을 뜻할 때는 관사 없이 주어나 like·enjoy·finish의 목적어로 쓸 수 있어요. at/in/to school도 가능해요.'};
    if(l.lemma==='today')return {...l,usageNoteKo:l.usageNoteKo+' 오늘이라는 날을 가리키는 주어로도 쓸 수 있어요.'};
    if(l.lemma==='nice')return {...l,usageNoteKo:l.usageNoteKo+' 가주어 it과 함께 to부정사를 쓸 수 있어요.'};
    if(l.pos!=='VERB')return l;
    if(l.lemma==='go')return {...l,usageNoteKo:l.usageNoteKo+' go old school은 옛 방식으로 한다는 뜻이에요. 옛 학교에 갔다면 They went to the old school.'};
    const prop=propositions[l.lemma];
    if(!l.senseIds.some(id=>additions.has(id)))return l;
    const frameIds=[...new Set([...l.frameIds,...l.senseIds.flatMap(id=>senseById[id].frameBindings.filter(b=>b.runtimeReady).map(b=>b.frameId))])];
    let note=l.usageNoteKo;
    if(prop)note+=' 목적어에 that절을 쓸 수 있어요.'+(prop.recipient?' 받는 사람 다음에도 쓸 수 있어요.':'')+' '+prop.example;
    if(questions.includes(l.lemma))note+=' 의문사로 시작하는 간접 질문도 받을 수 있어요.';
    if(l.lemma==='read')note='현재 지원: 1·3·4형식. 소리 내어 읽어 줄 때 I read her a story.';
    if(l.lemma==='take')note='3형식으로 물건을 가져가거나 사진을 찍는다고 말해요. 걸리는 시간을 말할 때는 4형식도 써요. It takes me time to read.';
    if(l.lemma==='teach')note+=' 받는 사람 뒤에도 쓸 수 있어요. She taught us what to read.';
    return {...l,frameIds,usageNoteKo:note};
  });
  return {...base,gradingPolicy:'grading.091.v1',senses,senseById,lexemes,lexemeById:index(lexemes),
    strandedAdjuncts:{...base.strandedAdjuncts,with:accompaniments},
    goalMotionVerbs:['go','come','run'],
    // School as an activity, distinct from an individual school building.
    institutionalObjects:{school:['like','enjoy','finish']},
    timeSubjects:['today'],
    extrapositionPredicates:{...base.extrapositionPredicates,nice:['TO','FOR_TO','OF_TO']},
    toComplementNouns:['answer','solution','attitude','gift','change','duty','help'],
    audienceNouns:['family'],mannerExpressions:{go:[['old','school']]},ellipsisVerbs:['want','try','need']};
}

// Keep the original receipt registry immutable. A cognate is a constraint
// on the object head, never a general licence for a transitive reading.
export function finalGrading(base,index){
 const senses=base.senses.map(s=>s.id!=='lex.dream.verb.sense.basic'?s:{...s,
  frameBindings:[...s.frameBindings,{frameId:'frame.svo',runtimeReady:true,
   requiredCapabilityIds:base.frameById['frame.svo'].requiredCapabilityIds,objectLexeme:'lex.dream.noun'}]});
 const lexemes=base.lexemes.map(l=>l.id!=='lex.dream.verb'?l:{...l,frameIds:[...new Set([...l.frameIds,'frame.svo'])],
  usageNoteKo:'꿈을 꾸다는 dream 또는 dream a dream, 무언가를 꿈꾸다는 dream of + 명사·동명사로 써요. 꿈의 내용은 that절로 나타낼 수 있어요.'});
 return {...base,gradingPolicy:GRADING_092,senses,senseById:index(senses),lexemes,lexemeById:index(lexemes),
  clauseBridgeSenses:[...base.clauseBridgeSenses,'lex.say.verb.sense.basic','lex.know.verb.sense.basic'],
  gapPrepositions:{dream:'of',think:'of'}};
}

// A proposition is licensed by a meaning, not by transitivity alone.
// In particular, FEEL + object + bare/ING retains its perception sense.
const judgementSenses={
 feel:{glossKo:'~라고 느끼다',note:'생각이나 느낌의 내용은 feel + (that) + 주어 + 동사로 나타내요.'},
 read:{glossKo:'~라고 읽다',note:'글에서 읽은 내용은 read + (that) + 주어 + 동사로 나타내요.'},
 like:{glossKo:'~라는 점이 좋다',note:'좋아하는 점은 like + that + 주어 + 동사로 나타낼 수 있어요.',requiresThat:true},
 teach:{glossKo:'~라고 가르치다',note:'가르치는 내용은 teach + (사람) + that + 주어 + 동사로 나타내요.',requiresThat:true}
};
export function propositionGrading(base,index){
 const frameId='frame.svo.content';
 const senses=base.senses.map(s=>!base.lexemeById['lex.teach.verb'].senseIds.includes(s.id)?s:{...s,
  frameBindings:s.frameBindings.map(b=>b.frameId==='frame.svoo'?{...b,recipientContent:true,requiresThat:true}:b)});
 const lexemes=base.lexemes.map(l=>{
  const entry=l.pos==='VERB'&&judgementSenses[l.lemma];
  if(!entry)return l;
  const sense={...base.senseById[l.senseIds[0]],id:l.id+'.sense.proposition',glossKo:entry.glossKo,
   frameBindings:[{frameId,runtimeReady:true,requiresThat:!!entry.requiresThat,
    requiredCapabilityIds:base.frameById[frameId].requiredCapabilityIds}]};
  senses.push(sense);
  return {...l,senseIds:[...l.senseIds,sense.id],frameIds:[...l.frameIds,frameId],usageNoteKo:l.usageNoteKo+' '+entry.note};
 });
 return {...base,gradingPolicy:GRADING_POLICY,senses,senseById:index(senses),lexemes,lexemeById:index(lexemes)};
}

const grades = { 'card.make':'RARE', 'card.to':'RARE', 'card.like':'UNCOMMON',
  'card.know':'UNCOMMON', 'card.twice':'UNCOMMON' };
export function betaLanguage(base, index) {
  const lexemeId = 'lex.like.preposition', formId = 'form.like.preposition';
  const senseId = lexemeId + '.sense.basic', glossKo = '~처럼, ~와 같은';
  const form = {...base.formById['form.with.base'], id:formId, formId, lexemeId, surface:'like', labelKo:'전치사'};
  const auto = {...base.formById['form.like.present'], id:'form.like.auto', formId:'form.like.auto',labelKo:'자동'};
  const forms = [auto, ...base.forms.map(f => f.id === 'form.like.present' ? {...f,labelKo:'동사 원형/현재'} : f), form];
  const lexemes = [...base.lexemes.map(l => l.id === 'lex.like.verb'
    ? {...l, defaultFormId:auto.id, formIds:[auto.id,...l.formIds]} : l),
    {...base.lexemeById['lex.with.preposition'], id:lexemeId, lemma:'like', glossKo,
      secondaryOnly:true, morphologyId:'morph.like.preposition', senseIds:[senseId], defaultFormId:formId,
      formIds:[formId], usageNoteKo:'회화에서 feel/look like 뒤에 절이 오면 ~인 것 같다는 뜻입니다.'}];
  const senses = [...base.senses, {...base.senseById['lex.with.preposition.sense.basic'], id:senseId, lexemeId, glossKo}];
  const cards = base.cards.map(c => grades[c.id] ? {...c, rarity:grades[c.id], baseScore:WORD_RARITY_BASES[grades[c.id]],
    ...(c.id==='card.like'?{secondaryLexemeIds:[lexemeId],dualUsage:{label:'동·전',description:'좋아하다 / ~처럼, ~와 같은',examples:['I like music.','He is like me.']}}:{})} : c);
  const morphologies = [...base.morphologies.map(m=>m.lexemeId==='lex.like.verb'?{...m,formIds:[auto.id,...m.formIds]}:m),
    {id:'morph.like.preposition',lexemeId,formIds:[formId]}];
  return {...base,morphologies,morphologyById:index(morphologies), betaPolicy:BETA_POLICY, cards, cardDefinitions:cards, cardById:index(cards),
    forms, formById:index(forms), lexemes, lexemeById:index(lexemes), senses, senseById:index(senses),
    strandedAdjuncts:{with:['play','work','live','go','come','run','walk','read','write','make','study','eat','sleep','watch','travel','dance','talk','draw','do','learn','practice','help','visit','clean','open','sing','buy','build','solve','cook','meet','stay','smile']}};
}
