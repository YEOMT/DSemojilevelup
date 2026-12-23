import {freezePreBeta} from './helpers/pre-beta.js';
import {replayPreCredit} from './helpers/historicalReceipt.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {registryForVersion,registryForReceipt,formsForCard,makeToken} from '../src/data/language/index.js';
import {analyzeSentence,snapshotFromText} from '../src/engine/grammar/index.js';
import {RunController} from '../src/game/runController.js';
import {newProfile,validateRunState} from '../src/services/localStore.js';
import {assignPiles,checked} from './helpers/waterways-state.js';

const policy={vocabularyPolicy:'vocabulary.0.19.0',contentManifest:{causativeBarePolicy:true,languagePolish024:true}};
const registry=registryForVersion(policy);
const previous=registryForVersion({...policy,contentManifest:{causativeBarePolicy:true}});
const analyze=(text,reg=registry)=>analyzeSentence(snapshotFromText(text,{registry:reg}),reg);
const rows=file=>readFileSync(new URL('./fixtures/grammar024/'+file,import.meta.url),'utf8').trim().split(/\r?\n/).map(s=>s.split('|')[1]);

// The ambiguous surface better can come from GOOD (adjective) or WELL (adverb).
// Select the latter explicitly as a player can, without changing the text parser.
function adverbReading(snap){
 const orderedTokens=snap.orderedTokens.map((t,i)=>t.surface==='better'
  ?makeToken(t.cardInstanceId,'card.well','form.well.comparative',i,registry):t);
 return {...snap,orderedTokens};
}

test('024 / supplied candidates cover every real card, including the explicit WELL reading',()=>{
 const examples=rows('cases');
 assert.equal(examples.length,2414);
 for(const [i,text] of examples.entries()){
  const label='P'+String(i+1).padStart(4,'0')+' '+text;
  let snap=snapshotFromText(text,{registry});
  if(i===344){
   assert.equal(snap.orderedTokens[4].selectionId,'form.good.comparative');
   assert.equal(analyzeSentence(snap,registry).status,'UNSUPPORTED');
   snap=adverbReading(snap);
  }
  const a=analyzeSentence(snap,registry);
  assert.equal(a.status,'VALID',label);
  assert.equal(a.issues.length,0,label);
  assert.deepEqual(a.excludedCardIds,[],label);
  assert.deepEqual(a.coverage.consumedCardIds,snap.orderedTokens.map(t=>t.cardInstanceId),label);
  assert.equal(new Set(a.resolvedTokenRoles.map(r=>r.cardInstanceId)).size,snap.orderedTokens.length,label);
  assert.ok(a.diagnostics.workUnits<=a.diagnostics.limits.work&&a.diagnostics.candidateCount<=a.diagnostics.limits.candidates,label);
 }
});

test('024 / 37 supplied controls retain recovery for local errors and reject broken cores',()=>{
 const expected={
  SUBJECT_VERB_AGREEMENT:[1,2,18,25,35], AUXILIARY_FORM_REQUIRED:[3,5,6,16,20,22,23,24,31],
  DETERMINER_NUMBER_AGREEMENT:[12,37], DETERMINER_REQUIRED:[21], INFINITIVE_BASE_REQUIRED:[27,36],
  DOUBLE_COMPARISON_MARKING:[32]
 };
 const controls=rows('controls');
 assert.equal(controls.length,37);
 for(const [i,text] of controls.entries()){
  const a=analyze(text),issue=Object.keys(expected).find(k=>expected[k].includes(i+1));
  assert.equal(a.status,issue?'VALID_WITH_ISSUES':'INVALID_CORE',text);
  if(issue)assert.deepEqual(a.issues.map(x=>x.code),[issue],text);
 }
});

// Independent near neighbours: changes of actor, tense, objects, embedding
// and pressure on the boundary between a recovery and a complete reading.
const groups=[
 ['shared objects',['I think that he buys and reads books','She likes and protects the students','They can help and teach children'],['She can buy and reads books','They buy and protect']],
 ['obligation',['She has to give him a book','They had to be kind','I know that he has to buy a gift'],['He has to do','They had to bought a gift']],
 ['questions',['Can my friends write a book?','What will the teacher show?','What is the teacher reading?'],['What does she likes?','Where can they goes?']],
 ['embedded questions',['I know what to show','He knows what to do','I want to know whether to work'],['We know what to went','I know where does she work']],
 ['governed prepositions',['She looks at a gift','They looked for the book','I feel like reading a book'],['She looks at','I look like know']],
 ['nominal clauses',['That she likes the book is clear','The problem is whether you can run','They were sad that I came'],['He is ready that they play','That they go is']],
 ['comparison',['They are older than she is','The student runs as fast as I do','I have more books than he does'],['They run as fast as I am','He is older than she are']],
 ['experience and emphasis',['The students have been to the park','He did buy the book','I do see him'],['She do know me','They have been went']],
 ['complements',['She likes to read and to work','What a good story!','She wants the book clean'],['I am ready for book','I want him happy happy']],
 ['imperatives',['Help my teacher!','Give her the book!','Make my friend happy!'],['Given her the book!','Be a students!']],
 ['causative and dative',['I was made to work','She made him a gift','I made a gift to help him','He made me work','I give him to you'],['She made the students to work','They make her to read a story']],
];
for(const [group,normal,errors] of groups)test('024 / '+group,()=>{
 for(const text of normal)assert.equal(analyze(text).status,'VALID',text);
 for(const text of errors)assert.ok(['INVALID_CORE','VALID_WITH_ISSUES'].includes(analyze(text).status),text);
});

test('024 / structural roles and evidence stay scoped to the submitted constituents',()=>{
 const shared=analyze('He will buy and read books');
 assert.equal(shared.mainFrameId,'frame.svo');
 assert.equal(shared.clauses[0].finite,true);
 assert.equal(shared.verbPhrases.length,2);
 assert.equal(shared.resolvedTokenRoles.filter(r=>r.role==='OBJECT').length,1);
 assert.equal(shared.grammarHits.filter(h=>h.tag==='TIME.FUTURE_WILL').length,1);
 assert.equal(analyze('I buy books and read stories').resolvedTokenRoles.filter(r=>r.role==='OBJECT').length,2);
 const obligation=analyze('He has to work');
 assert.equal(obligation.verbPhrases[0].auxiliaries[0].role,'HAVE_TO');
 assert.ok(!obligation.grammarHits.some(h=>['TIME.PERFECT','CLAUSE.INFINITIVE'].includes(h.tag)));
 assert.ok(analyze('I have done my homework').grammarHits.some(h=>h.tag==='TIME.PERFECT'));
 assert.ok(analyze('I have homework to do').nonfinitePhrases.some(n=>n.function==='NOUN_MODIFIER'));
 assert.equal(analyze('What is this?').questionClauses[0].whRole,'COMPLEMENT');
 assert.equal(analyze('What time is it?').questionClauses[0].whCardIds.length,2);
 assert.ok(analyze('What is the teacher reading?').grammarHits.some(h=>h.tag==='TIME.PROGRESSIVE'));
 assert.equal(analyze('What does he read?').questionClauses[0].whRole,'OBJECT');
 assert.ok(analyze('What does he read?').clauses[0].objectNodeId);
 assert.equal(analyze('Who reads books?').questionClauses[0].whRole,'SUBJECT');
 assert.equal(analyze('I know what to do').embeddedQuestions[0].finite,false);
 assert.equal(analyze('I know what to do').clauses.length,2);
 assert.equal(analyze('I know what it is').embeddedQuestions[0].whRole,'COMPLEMENT');
 assert.equal(analyze('I like a teacher').mainFrameId,'frame.svo');
 assert.equal(analyze('I look like a teacher').resolvedTokenRoles[2].role,'PREPOSITION');
 assert.ok(analyze('I feel like running').grammarHits.some(h=>h.tag==='CLAUSE.GERUND'));
 for(const [text,role] of [['That he is honest is clear','SUBJECT'],['The question is whether he can come','COMPLEMENT'],['I am happy that you came','ADJECTIVE_COMPLEMENT']])
  assert.equal(analyze(text).nominalStructures[0].externalRole,role,text);
 assert.equal(analyze('He made me work').mainFrameId,'frame.svoc');
 assert.equal(analyze('He made me a gift').mainFrameId,'frame.svoo');
 assert.equal(analyze('I made a gift to help him').mainFrameId,'frame.svo');
 assert.equal(analyze('What a beautiful day!').verbPhrases.length,0);
 assert.equal(analyze('What a beautiful day!').clauses[0].verbCardId,null);
 assert.equal(analyze('I like to read and to write').nonfinitePhrases.length,2);
 assert.equal(analyze('I want my room clean').mainFrameId,'frame.svoc');
});

test('024 / real punctuation, repeated copies and the 24-word ceiling',()=>{
 const sentence='Seeing you, I have to buy and read the good books in the school with my friends because they have to read the books';
 const snap=snapshotFromText(sentence,{registry}),a=analyzeSentence(snap,registry);
 assert.equal(new Set(snap.orderedTokens.map(t=>t.cardInstanceId)).size,24);
 assert.equal(a.status,'VALID');
 assert.equal(a.participialAdjuncts.length,1);
 assert.ok(a.diagnostics.workUnits<=90000&&a.diagnostics.candidateCount<=128);
 assert.equal(analyze(sentence+' today').diagnostics.limit,'MAX_TOKENS');
});

function physical(text,rune,legacy=false,useAdverb=true){
 const profile={...newProfile('QA024'),guidedTutorialCompletedVersion:'0.2.1',firstRuneIntroSeen:true};
 const c=new RunController({profile});
 checked(c,{type:'NEW_RUN',config:{seed:'qa.024.physical'}});
 checked(c,{type:'START_BATTLE'});
 const s=c.getState();
 assert.equal(s.contentManifest.languagePolish024,true);
 if(legacy){freezePreBeta(s);delete s.contentManifest.languagePolish024;}
 const view=registryForVersion(s);
 let snap=snapshotFromText(text,{registry:view});
 if(useAdverb&&text.includes('better'))snap=adverbReading(snap);
 // The fixture gives the player registered physical copies, never a score,
 // a parsed sentence or a fake resolution. Forms go through the Controller.
 const ids=snap.orderedTokens.map((t,i)=>{
  assert.ok(formsForCard(t.cardDefId,{registry:view}).some(f=>f.id===t.selectionId),text);
  const instanceId='qa.word.'+i;
  s.cardInstances[instanceId]={instanceId,cardDefId:t.cardDefId,polishLevel:0,specialEffectId:null};
  s.activeCardIds.push(instanceId);
  return instanceId;
 });
 s.eligibility.runOwnUnlocks=['pack.clauseLink','pack.svoo','pack.svoc.basic','pack.infinitive','pack.gerund','pack.comparison','pack.time.past','pack.time.progressive','pack.time.perfect'];
 s.runes.orderedInstanceIds=['qa.rune'];
 s.runes.instances={'qa.rune':{instanceId:'qa.rune',runeId:rune,level:1}};
 c._state=s;
 const split=Math.max(0,ids.length-s.combat.rulesSnapshot.handLimit);
 assignPiles(c,{hand:ids.slice(split),sentence:ids.slice(0,split).map(cardInstanceId=>({cardInstanceId,selection:null}))});
 ids.forEach((cardId,i)=>{
  if(i>=split)checked(c,{type:'ADD_CARD',cardId});
  checked(c,{type:'SET_FORM',cardId,formId:snap.orderedTokens[i].selectionId});
 });
 const edited=c.getState();
 assert.equal(validateRunState(edited,view),true);
 return {c:new RunController({profile:c.getProfile(),initialState:JSON.parse(JSON.stringify(edited))}),view,ids,snap};
}

const attacks=[
 ['I think that you show and feel purposes','svo','svo'],
 ['I have to do my homework','svo','svo'],
 ['Can you help me?','svo','svo'],
 ['I know what to do','svo','svo'],
 ['I look at him','sv','sv'],
 ['I feel like running','svc.np','svc'],
 ['That he is honest is clear','svc.adj','svc'],
 ['He runs as fast as I do','sv','sv'],
 ['I like this book better than that book','svo','svo'],
 ['He has been to the park','sv','presentPerfect'],
 ['I did see him','svo','past'],
 ['I like to read and to write','svo','svo'],
 ['What a beautiful day!','exclamation',null],
 ['I want my room clean','svoc','svoc'],
 ['Give me a book!','svoo','svoo'],
 ['I made a gift to help him','svo','svo'],
 ['He made me work','svoc','svoc']
];
for(const [text,frame,rune] of attacks)test('024 / physical submission and receipt: '+text,t=>{
 const runeId='rune.'+(rune??'sv');
 const {c,view,ids,snap}=physical(text,runeId);
 const before=c.getState(),command={type:'SUBMIT',commandId:'qa.024.submit'};
 const r=checked(c,command).resolution,after=c.getState();
 assert.equal(r.status,'VALID');
 assert.equal(r.analysis.mainFrameId,'frame.'+frame);
 assert.deepEqual(r.sentenceSnapshot.orderedTokens.map(t=>t.selectionId),snap.orderedTokens.map(t=>t.selectionId));
 assert.deepEqual(r.scoreTimeline.filter(e=>e.phase==='CARD_BASE').map(e=>e.sourceId),ids);
 assert.equal(r.scoreTimeline.some(e=>e.sourceId===runeId),Boolean(rune));
 assert.ok(r.finalPower>0);
 assert.equal(r.actualHpLoss,Math.min(before.combat.enemyState.hp,r.finalPower));
 assert.equal(after.combat.turnsRemaining,before.combat.turnsRemaining-1);
 assert.equal(c.dispatch(command).ok,false);
 assert.deepEqual(c.getState(),after);
 checked(c,{type:'FINISH_PRESENTATION',attackId:r.attackId});
 const saved=JSON.parse(JSON.stringify(c.getState()));
 assert.equal(validateRunState(saved,view),true);
 const restored=new RunController({profile:c.getProfile(),initialState:saved}).getState(),receipt=restored.stats.history[0];
 assert.equal(receipt.attackId,r.attackId);
 assert.equal(receipt.finalPower,r.finalPower);
 assert.equal(receipt.analysis.mainFrameId,r.analysis.mainFrameId);
 assert.equal(registryForReceipt(restored,receipt),view);
 assert.deepEqual(receipt.sentenceSnapshot,JSON.parse(JSON.stringify(r.sentenceSnapshot)));
 t.diagnostic('power='+r.finalPower+' hpLoss='+r.actualHpLoss+' rune='+rune);
});

test('024 / prior saves retain old grammar and valid and invalid receipts',()=>{
 for(const text of ['I have to do my homework','I think that you show and feel purposes','He made me to go']){
  const {c,view}=physical(text,'rune.svo',true);
  assert.equal(view,previous);
  replayPreCredit(c,view);
  const r=checked(c,{type:'SUBMIT'}).resolution;
  assert.equal(r.status,text.startsWith('He')?'VALID':'INVALID_CORE');
  const loaded=new RunController({profile:c.getProfile(),initialState:JSON.parse(JSON.stringify(c.getState()))}).getState();
  const receipt=loaded.stats.history[0];
  assert.equal(registryForReceipt(loaded,receipt),previous);
  assert.equal(receipt.finalPower,r.finalPower);
  assert.equal(receipt.analysis.status,r.status);
 }
});

test('024 / limits and unsupported structures leave the same editable cards and turns',()=>{
 for(const text of ['I '+'want to '.repeat(7)+'run','I like this book better than that book']){
  const {c}=physical(text,'rune.sv',false,false);
  const before=c.getState();
  const r=c.dispatch({type:'SUBMIT'});
  assert.equal(r.ok,false);
  assert.match(r.message,text.includes('better')?/문법 범위/:/분석 한도/);
  assert.deepEqual(c.getState(),before);
 }
});
