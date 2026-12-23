import {freezePreBeta} from './helpers/pre-beta.js';
import {replayPreCredit} from './helpers/historicalReceipt.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {registryForVersion,registryForReceipt,makeToken} from '../src/data/language/index.js';
import {analyzeSentence,snapshotFromText} from '../src/engine/grammar/index.js';
import {matchFinaleTask} from '../src/game/finaleTasks.js';
import {skyShieldEvent} from '../src/engine/skyShield.js';
import {RunController} from '../src/game/runController.js';
import {newProfile,validateRunState} from '../src/services/localStore.js';
import {assignPiles,checked} from './helpers/waterways-state.js';

const policy={vocabularyPolicy:'vocabulary.0.19.0',contentManifest:{causativeBarePolicy:true,languagePolish024:true}};
const previous=registryForVersion(policy);
const registry=registryForVersion({...policy,contentManifest:{...policy.contentManifest,languageClassroom243:true}});
function snapshot(text,useAdverb=false,view=registry){
 const s=snapshotFromText(text,{registry:view});
 return !useAdverb?s:{...s,orderedTokens:s.orderedTokens.map((t,i)=>t.surface==='better'
  ?makeToken(t.cardInstanceId,'card.well','form.well.comparative',i,view):t)};
}
const analyze=(text,view=registry)=>analyzeSentence(snapshot(text,false,view),view);
function attack(text,{adverb=false,legacy=false}={}){
 const profile={...newProfile('Classroom'),guidedTutorialCompletedVersion:'0.2.1',firstRuneIntroSeen:true};
 const c=new RunController({profile});
 checked(c,{type:'NEW_RUN',config:{seed:'qa.classroom'}});
 checked(c,{type:'START_BATTLE'});
 const state=c.getState();
 assert.equal(state.contentManifest.languageClassroom243,true);
 freezePreBeta(state);
 delete state.contentManifest.languageLink244; // Exercise the original, frozen 0.24.3 registry.
 if(legacy)delete state.contentManifest.languageClassroom243;
 const view=registryForVersion(state),snap=snapshot(text,adverb,view);
 assert.equal(view,legacy?previous:registry);
 const ids=snap.orderedTokens.map(({cardDefId},i)=>{
  const instanceId='qa.word.'+i;
  state.cardInstances[instanceId]={instanceId,cardDefId,polishLevel:0,specialEffectId:null};
  state.activeCardIds.push(instanceId);
  return instanceId;
 });
 state.eligibility.runOwnUnlocks=['pack.clauseLink','pack.infinitive','pack.comparison','pack.time.past','pack.time.progressive','pack.time.perfect'];
 state.runes.orderedInstanceIds=['qa.rune'];
 state.runes.instances={'qa.rune':{instanceId:'qa.rune',runeId:'rune.svo',level:1}};
 c._state=state;
 const split=Math.max(0,ids.length-state.combat.rulesSnapshot.handLimit);
 assignPiles(c,{hand:ids.slice(split),sentence:ids.slice(0,split).map(cardInstanceId=>({cardInstanceId,selection:null}))});
 ids.forEach((cardId,i)=>{
  if(i>=split)checked(c,{type:'ADD_CARD',cardId});
  checked(c,{type:'SET_FORM',cardId,formId:snap.orderedTokens[i].selectionId});
 });
 replayPreCredit(c,view);
 const result=checked(c,{type:'SUBMIT',commandId:'classroom.submit'}).resolution;
 assert.equal(c.getState().combat.turnsRemaining,state.combat.turnsRemaining-1);
 assert.equal(c.dispatch({type:'SUBMIT',commandId:'classroom.submit'}).ok,false);
 checked(c,{type:'FINISH_PRESENTATION',attackId:result.attackId});
 const saved=JSON.parse(JSON.stringify(c.getState()));
 assert.ok(validateRunState(saved,view));
 const receipt=new RunController({profile:c.getProfile(),initialState:saved}).getState().stats.history[0];
 assert.equal(registryForReceipt(saved,receipt),view);
 assert.equal(receipt.finalPower,result.finalPower);
 assert.deepEqual(receipt.analysis.issues,result.analysis.issues);
 return {result,ids};
}

// 37 interpretation witnesses. All are submitted as real physical cards in an assigned battle.
const rows=[
 ['What did you have to read?',({aux,subject,vp,wh})=>[aux,subject,vp.lexicalIndex,wh],['DO+HAVE_TO',2,5,'OBJECT']],
 ['What does he have to buy?',({aux,subject,vp,wh})=>[aux,subject,vp.lexicalIndex,wh],['DO+HAVE_TO',2,5,'OBJECT']],
 ['She has had to do her homework',({aux,vp,tags})=>[aux,vp.lexicalIndex,tags('TIME.PERFECT')],['PERFECT+HAVE_TO',4,1]],
 ['What do you want to read?',({gap})=>gap,['OBJECT','OBJECT',0,2]],
 ['What does she want to be?',({gap,wh})=>[wh,...gap],['COMPLEMENT','OBJECT','COMPLEMENT',0,2]],
 ['I know what they need to buy',({a,gap})=>[a.embeddedQuestions[0].inverted,...gap],[false,'OBJECT','OBJECT',2,3]],
 ['What I want to do is to help people',({a,nominal})=>[nominal,...a.nonfinitePhrases.map(n=>n.function)],['NOMINAL_WHAT','OBJECT','SUBJECT_COMPLEMENT']],
 ['I know what to do',({a,shield})=>[a.embeddedQuestions[0].finite,shield],[false,false]],
 ['He tried his best',({roles})=>roles.slice(-2),['DETERMINER','OBJECT']],
 ['She does her best',({roles})=>roles.slice(-2),['DETERMINER','OBJECT']],
 ['She can do well',({roles,vp})=>[vp.lexicalIndex,roles.at(-1)],[2,'ADVERB']],
 ['Read this book and answer the question',({main,roles,shield})=>[main.mood,roles[2],roles[6],shield],['IMPERATIVE','OBJECT','OBJECT',false]],
 ['Be kind and help your friends',({main,roles})=>[main.mood,roles[1],roles[5]],['IMPERATIVE','COMPLEMENT','OBJECT']],
 ['I think that she is kind and that he is honest',({a,shield})=>[a.clauses.filter(c=>c.finite).length,a.nominalStructures.length,shield],[3,2,true]],
 ['The story is too difficult for her to read',({gap,roles,a})=>[...gap,roles[6],a.relativeClauses.length],['DEGREE_COMPLEMENT','DIRECT_OBJECT',1,6,'PP_OBJECT',0]],
 ['It is easy for him to read the book',({nominal,roles})=>[nominal,roles.at(-1)],['EXTRAPOSED_SUBJECT_TO','OBJECT']],
 ['What is she going to make?',({vp,subject,wh})=>[vp.futureMarker,vp.lexicalIndex,subject,wh],['GOING_TO',5,2,'OBJECT']],
 ['I am going to school',({vp,roles})=>[vp.futureMarker,roles[3]],[null,'PREPOSITION']],
 ['I am going to be a teacher',({vp,tags})=>[vp.futureMarker,tags('TIME.PROGRESSIVE')],['GOING_TO',0]],
 ['What time do they go to school?',({wh,span})=>[wh,span],['ADVERBIAL',2]],
 ['What kind of book do you like?',({wh,span})=>[wh,span],['OBJECT',4]],
 ['Which do you like better?',({wh,roles})=>[wh,roles.at(-1)],['OBJECT','ADVERB']],
 ['Who did she give the book to?',({wh,roles})=>[wh,roles.at(-1)],['PREPOSITION_OBJECT','PREPOSITION']],
 ['What do you think?',({subject,aux,vp})=>[subject,aux,vp.lexicalIndex],[2,'DO',3]],
 ['What do they think of the game?',({subject,wh,roles})=>[subject,wh,roles.at(-1)],[2,'OBJECT','PP_OBJECT']],
 ['She is better at music than he is',({roles,tags})=>[roles[3],roles.at(-1),tags('COMPARISON.COMPARATIVE')],['PREPOSITION','FINITE_VERB',1]],
 ['She is older than I',({roles})=>roles.at(-1),'SUBJECT'],
 ['She is older than me',({roles})=>roles.at(-1),'OBJECT'],
 ['What is it like?',({wh,roles,subject})=>[wh,roles.at(-1),subject],['PREPOSITION_OBJECT','PREPOSITION',2]],
 ['What does he like?',({wh,roles})=>[wh,roles.at(-1)],['OBJECT','FINITE_VERB']],
 ['It was time for school',({roles})=>roles.slice(-3),['COMPLEMENT','PREPOSITION','PP_OBJECT']],
 ['It is time to go',({gap})=>gap[0],'NOUN_MODIFIER'],
 ['The student that likes music is my friend',({rel,shield})=>[rel.relativeRole,shield],['SUBJECT',true]],
 ['I like the book that he wrote',({rel,shield})=>[rel.relativeRole,rel.markerOmitted,shield],['OBJECT',false,true]],
 ['I like the book he wrote',({rel,shield})=>[rel.relativeRole,rel.markerOmitted,shield],['OBJECT',true,true]],
 ['I like that book',({roles,shield})=>[roles[2],shield],['DETERMINER',false]],
 ['I read and write books',({shield,tags})=>[shield,tags('LINK.PHRASE')],[false,1]],
];
for(const [text,select,expected]of rows)test('243 / '+text,()=>{
 const {result:r,ids}=attack(text,{adverb:text.includes('Which')});
 const a=r.analysis;
 assert.equal(r.status,'VALID');
 assert.deepEqual(a.issues,[]);
 assert.equal(r.scoreTimeline.filter(e=>e.phase==='ACCURACY').length,0);
 assert.deepEqual(r.scoreTimeline.filter(e=>e.phase==='CARD_BASE').map(e=>e.sourceId),ids);
 assert.ok(r.actualHpLoss>0);
 const index=id=>ids.indexOf(a.nodes.find(n=>n.id===id)?.headCardId);
 const roles=ids.map(id=>a.resolvedTokenRoles.find(r=>r.cardInstanceId===id)?.role);
 const vp=a.verbPhrases[0],main=a.clauses.find(c=>c.id===a.mainClauseId),n=a.nonfinitePhrases[0],q=a.questionClauses[0];
 const shield=skyShieldEvent(a,100,{active:true});
 assert.equal(new Set(shield.evidenceRefs).size,shield.evidenceRefs.length);
 assert.deepEqual(select({a,roles,vp,main,shield:!shield.bossStateAfter.active,
  aux:vp.auxiliaries.map(x=>x.role).join('+'),subject:index(main.subjectNodeId),wh:q?.whRole,span:q?.whCardIds.length,
  gap:n&&[n.function,n.gapRole,index(n.antecedentNodeId),index(n.controllerNodeId)],
  rel:a.relativeClauses[0],nominal:a.nominalStructures[0]?.kind,tags:tag=>a.grammarHits.filter(h=>h.tag===tag).length
 }),expected);
});

test('243 / one argument cannot be consumed twice, order and missing object stay distinct',()=>{
 for(const text of ['What do you want to do it?','I know what he wants to read it','I like the book that he read it','The story is easy for me to read it']){
  const {result:r}=attack(text);
  assert.equal(r.status,'INVALID_CORE',text);
  assert.deepEqual(r.analysis.issues.map(i=>i.code),['DUPLICATE_OBJECT'],text);
  assert.equal(r.finalPower,0);
  assert.equal(r.feedbackKo,r.analysis.messageKo);
 }
 assert.equal(analyze('I know what does he like').issues[0].code,'EMBEDDED_QUESTION_ORDER');
 assert.equal(analyze('Do you have to?').issues[0].code,'INCOMPLETE_INFINITIVE');
 const fragment=attack('The book that I read').result;
 assert.equal(fragment.analysis.issues[0].code,'MISSING_MAIN_PREDICATE');
 assert.match(fragment.feedbackKo,/주절의 동사/);
 assert.equal(analyze('The book that I read is good').status,'VALID');
 assert.equal(analyze('I need').issues[0].code,'MISSING_REQUIRED_COMPLEMENT');
 assert.equal(analyze('It is book for him').issues[0].code,'DETERMINER_REQUIRED');
 assert.ok(!analyze('He had to go').grammarHits.some(h=>h.tag==='TIME.PERFECT'));
 assert.equal(skyShieldEvent(analyze('I know where to go'),100,{active:true}).bossStateAfter.active,true);
});
test('243 / agreement and auxiliary diagnostics retain one deduction per cause',()=>{
 const {result:r}=attack('What do you think?');
 assert.equal(r.scoreTimeline.filter(e=>e.phase==='CARD_BASE').at(-1).after,50);
 assert.equal(r.scoreTimeline.filter(e=>e.sourceId==='rune.svo').length,1);
 for(const [text,count]of [['Does he has to go?',1],['Does he has to runs?',2],['I think that she are kind and that he are honest',2]]){
  const {result}=attack(text),issues=result.analysis.issues;
  assert.equal(issues.length,count,text);
  assert.equal(new Set(issues.map(i=>i.causeId)).size,count);
  assert.equal(result.scoreTimeline.filter(e=>e.phase==='ACCURACY').length,count);
 }
 const {result:old}=attack('What do you think?',{legacy:true});
 assert.equal(old.status,'VALID_WITH_ISSUES');
 assert.equal(old.analysis.issues.length,2);
});
test('243 / fresh combinations use independent words, inflections and embedded predicates',()=>{
 const cases=[
  ['Do you have to write a book?','Do you had to write a book?','AUXILIARY_FORM_REQUIRED'],
  ['He has had to write the book','He has had to wrote the book','AUXILIARY_FORM_REQUIRED'],
  ['I know what you like to write','I know what you like to wrote','INFINITIVE_BASE_REQUIRED'],
  ['We have to try our best','We have to tried our best','AUXILIARY_FORM_REQUIRED'],
  ['Come and see your teacher','Come and sees your teacher','AUXILIARY_FORM_REQUIRED'],
  ['I know that my friend is strong and that your friend is kind','I know that my friend is strong and that your friend are kind','SUBJECT_VERB_AGREEMENT'],
  ['The book is too difficult for them to read','The book is too difficult for they to read','PRONOUN_CASE'],
  ['What are your friends going to write?','What are your friends going to writes?','INFINITIVE_BASE_REQUIRED'],
  ['Who did you give this book to?','Who did you gave this book to?','AUXILIARY_FORM_REQUIRED'],
  ['What does he think of your teacher?','What does he thinks of your teacher?','AUXILIARY_FORM_REQUIRED'],
  ['I am better at music than your teacher is','I am better at music than your teacher are','SUBJECT_VERB_AGREEMENT'],
  ['What was your friend like?','What were your friend like?','SUBJECT_VERB_AGREEMENT'],
  ['It is time to write a book','It are time to write a book','SUBJECT_VERB_AGREEMENT'],
 ];
 for(const [valid,error,code]of cases){
  assert.equal(analyze(valid).status,'VALID',valid);
  const a=analyze(error);
  assert.equal(a.status,'VALID_WITH_ISSUES',error);
  assert.deepEqual(a.issues.map(i=>i.code),[code],error);
 }
});
test('243 / direct inversion, ambiguous nouns and a single deep dependency',()=>{
 const {result}=attack('What did you thinks of the picture?');
 assert.equal(result.status,'VALID_WITH_ISSUES');
 assert.deepEqual(result.analysis.issues.map(i=>i.code),['AUXILIARY_FORM_REQUIRED']);
 assert.equal(result.scoreTimeline.filter(e=>e.phase==='ACCURACY').length,1);
 for(const t of ['Which answer do you like?','Which plan do you like?']){
  const a=analyze(t);
  assert.equal(a.status,'VALID');
  assert.equal(a.questionClauses[0].whCardIds.length,2);
 }
 const a=analyze('What do you want to try to buy?');
 assert.equal(a.status,'VALID');
 const [outer,inner]=a.nonfinitePhrases;
 assert.equal(outer.gapRole,null);
 assert.equal(inner.gapRole,'OBJECT');
 assert.equal(a.clauses.find(c=>c.nodeId===outer.nodeId).objectNodeId,inner.nodeId);
 assert.equal(a.clauses.find(c=>c.nodeId===inner.nodeId).objectNodeId,inner.antecedentNodeId);
 assert.equal(analyze('It is time to write a book').nonfinitePhrases[0].gapRole,null);
});
test('243 / prospective BE does not pass simple tense tasks or award WILL',()=>{
 const task=target=>({type:'TENSE',target});
 for(const text of ['I am going to read a book','She was going to write a book']){
  const a=analyze(text);
  assert.equal(a.status,'VALID');
  for(const t of ['PRESENT_SIMPLE','PAST_SIMPLE','FUTURE_WILL'])assert.equal(matchFinaleTask(task(t),a),null);
 }
 assert.ok(matchFinaleTask(task('PRESENT_SIMPLE'),analyze('I read a book')));
 assert.ok(matchFinaleTask(task('FUTURE_WILL'),analyze('I will read a book')));
});
test('243 / 24 real repeated tokens remain bounded and deterministic',()=>{
 const text='I read '+'the book and '.repeat(7)+'write';
 const first=analyze(text);
 assert.equal(snapshot(text).orderedTokens.length,24);
 assert.deepEqual(analyze(text),first);
 assert.ok(first.diagnostics.limit||first.diagnostics.workUnits<=90000);
});
test('243 / existing 2414 candidates and 37 controls under new policy',()=>{
 const lines=file=>readFileSync(new URL('./fixtures/grammar024/'+file,import.meta.url),'utf8').trim().split(/\r?\n/).map(l=>l.split('|')[1]);
 const cases=lines('cases'),controls=lines('controls');
 assert.equal(cases.length,2414);assert.equal(controls.length,37);
 for(const [i,text]of cases.entries()){
  const snap=snapshot(text,i===344),a=analyzeSentence(snap,registry);
  assert.equal(a.status,'VALID',text);
  assert.deepEqual(a.coverage.consumedCardIds,snap.orderedTokens.map(t=>t.cardInstanceId));
  assert.equal(new Set(a.grammarHits.map(h=>h.evidenceKey)).size,a.grammarHits.length,text);
 }
 for(const text of controls){
  const a=analyze(text);
  assert.equal(a.status,analyze(text,previous).status,text);
  assert.ok(a.issues.length,text);
 }
});
