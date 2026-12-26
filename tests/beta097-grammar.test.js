import assert from 'node:assert/strict';
import {test} from 'node:test';
import {gradingRegistry as registry,grading095,makeToken} from '../src/data/language/index.js';
import {analyzeSentence,snapshotFromText} from '../src/engine/grammar/index.js';
import {libraryTargetEvidence} from '../src/engine/libraryEvidence.js';
import {skyShieldReleaseHits} from '../src/engine/skyShield.js';
import {buildRuneEvidence} from '../src/engine/runeEvidence.js';
import {RunController} from '../src/game/runController.js';
import {newProfile} from '../src/services/localStore.js';
import {GUIDED_VERSION} from '../src/game/guidedTutorial.js';

const fixture=text=>snapshotFromText(text,{registry});
function check(text,grade='FULL'){
 const snapshot=fixture(text),before=structuredClone(snapshot);
 const a=analyzeSentence(snapshot,registry);
 assert.deepEqual(snapshot,before);
 assert.equal(a.credit?.grade,grade,text+' '+JSON.stringify([a.issues,a.diagnostics]));
 const ids=snapshot.orderedTokens.map(t=>t.cardInstanceId);
 assert.deepEqual(a.coverage.consumedCardIds,ids,text);
 if(grade==='FULL'){
  assert.deepEqual(a.issues,[],text);
  assert.deepEqual(a.excludedCardIds,[],text);
  assert.deepEqual(new Set(a.resolvedTokenRoles.map(r=>r.cardInstanceId)),new Set(ids),text);
  assert.equal(a.diagnostics.recoveryTrials,0,text);
 }else if(grade==='ZERO')assert.equal(a.status,'INVALID_CORE',text);
 else assert.equal(a.status,'VALID_WITH_ISSUES',text);
 return a;
}
const hits=(a,tag)=>a.grammarHits.filter(h=>h.tag===tag&&h.validity==='VALID'&&h.bonusEligible!==false);

test('097 · only independent commands receive an implicit controller',()=>{
 for(const text of ['When you have time, write a story','Run to school because he needs help',
  'If she likes books, read this story carefully','Read the book that she gave you if you have time',
  'Try again and you will do well','If he comes home, help him','Go home and do your homework',
  'Take the book and read it']){
  const a=check(text),main=a.clauses.find(c=>c.id===a.mainClauseId);
  assert.equal(main.mood,'IMPERATIVE',text);
  assert.equal(main.subjectNodeId,null);
  assert.equal(main.implicitSubject.physical,false);
  assert.ok(a.nodes.every(n=>n.cardIds.every(id=>a.coverage.consumedCardIds.includes(id))));
  assert.equal(hits(a,'LINK.CLAUSE').length,1);
  assert.ok(skyShieldReleaseHits(a).length);
  assert.ok(buildRuneEvidence(a)['rune.clauseLink'].eligible);
  assert.deepEqual(a.corridorStructures,[]);
 }
 for(const text of ['If he run, come home','Help she when you see her'])check(text,'MINOR');
 for(const text of ['If you are ready, give him','When she runs, he','If she runs, writes a story',
  'Help him because work at school'])check(text,'ZERO');
 // THAT may itself be a demonstrative subject in a bare content clause.
 // It still requires agreement, never a free imperative in that clause.
 const demonstrative=check('I know that go home','MINOR');
 assert.deepEqual(demonstrative.credit.examples,['I know that goes home.']);
 assert.equal(demonstrative.clauses.some(c=>c.mood==='IMPERATIVE'),false);
 for(const text of ['He will read a story and go home','They read and write stories']){
  const a=check(text);
  assert.equal(hits(a,'LINK.PHRASE').length,1);
  assert.deepEqual(skyShieldReleaseHits(a),[]);
 }
});

test('097 · parallel questions share an object slot and retain two independent witnesses',()=>{
 for(const [text,finite] of [
  ['We remember where he is and when he went home',true],
  ['We know what he bought and who helped him',true],
  ['She knows where the teacher works and what the students need',true],
  ['We know what to read and where to work',false],
  ['She shows us where to go and what to buy',false],
  ['He will teach students when to go and what to do',false]
 ]){
  const a=check(text),[left,right]=a.embeddedQuestions;
  assert.equal(a.embeddedQuestions.length,2);
  assert.equal(left.parentClauseId,a.mainClauseId);
  assert.equal(right.parentClauseId,a.mainClauseId);
  assert.equal(left.finite,finite);
  assert.equal(right.finite,finite);
  assert.equal(left.range[1]+1,right.range[0]);
  assert.equal(libraryTargetEvidence(a).length,2);
  assert.equal(hits(a,'LINK.CLAUSE').length,Number(finite));
  assert.equal(buildRuneEvidence(a)['rune.clauseLink'].eligible,finite);
  assert.equal(a.clauses.filter(c=>c.finite).length,finite?3:1);
  if(a.mainFrameId==='frame.svoo'){
   const main=a.clauses.find(c=>c.id===a.mainClauseId);
   assert.ok(main.indirectObjectNodeId);
   assert.equal(a.nodes.find(n=>n.id===main.directObjectNodeId).type,'COORDINATED_CONTENT');
  }
 }
 for(const text of ['He knows when they work and what she need','We know what to write and where to works']){
  const a=check(text,'MINOR');
  assert.equal(libraryTargetEvidence(a).length,1);
  assert.equal(libraryTargetEvidence(a)[0].nodeId,a.embeddedQuestions[0].nodeId);
 }
 for(const text of ['We know what they need and where she','He knows when to go and where to',
  'I know where he lives and what he needs it'])check(text,'ZERO');
});

test('097 · subject WH, direct questions and inverted embedded questions retain distinct roles',()=>{
 for(const text of ['They remember who was ready','We know what is in the book',
  'He knows who was given a gift','We know who is reading the book']){
  const a=check(text);
  assert.equal(a.embeddedQuestions[0].whRole,'SUBJECT');
  assert.equal(libraryTargetEvidence(a).length,1);
 }
 assert.equal(check('Who is she?').questionClauses[0].kind,'DIRECT_WH');
 for(const [text,example] of [
  ['She knows who were they','She knows who they were.'],
  ['We know who are you','We know who you are.'],
  ['He knows what was it','He knows what it was.'],
  ['We know what was he reading','We know what he was reading.'],
  ['We know where is the teacher','We know where the teacher is.']
 ]){
  const a=check(text,'MINOR'),[e]=a.issues;
  assert.equal(a.issues.length,1);
  assert.equal(e.code,'EMBEDDED_QUESTION_ORDER');
  assert.deepEqual(e.cardIds,['fixture.3','fixture.'+e.position]);
  assert.deepEqual(a.coverage.issueAffectedCardIds,e.cardIds);
  assert.match(e.messageKo,/간접의문문에서는 .+ 앞에 놓아요/);
  assert.deepEqual(a.credit.examples,[example]);
  assert.deepEqual(libraryTargetEvidence(a),[]);
  assert.deepEqual(skyShieldReleaseHits(a),[]);
  assert.equal(buildRuneEvidence(a)['rune.progressive'].eligible,false);
 }
 for(const text of ['They know who he','He knows where was'])check(text,'ZERO');
 assert.deepEqual(check('We know who does he help','MINOR').credit.examples,['We know who he helps.']);
 assert.deepEqual(check('I know where did he go','MINOR').credit.examples,['I know where he went.']);
});

test('097 · mandative agreement stays inside the licensed that predicate',()=>{
 for(const text of ['It was important that the teacher give me a book','It is really necessary that she read books',
  'It is important that he be given a book','It is necessary that he be a teacher']){
  const a=check(text);
  assert.equal(a.verbPhrases.filter(v=>v.mood==='MANDATIVE'&&v.chainWellFormed).length,1);
  assert.equal(libraryTargetEvidence(a)[0].kind,'EXTRAPOSED_SUBJECT_THAT');
 }
 check('It is important that she helps students');
 assert.equal(hits(check('It is important that he will have time'),'TIME.FUTURE_WILL').length,1);
 assert.equal(hits(check('It is necessary that they have read the book'),'TIME.PERFECT').length,1);
 assert.equal(hits(check('It is necessary that she be reading a story'),'CLAUSE.GERUND').length,0);
 for(const text of ['It is clear that she be honest','It is necessary that her help him',
  'I know that she go home','She be a teacher'])assert.deepEqual(libraryTargetEvidence(check(text,'MINOR')),[]);
 for(const text of ['It is important that she give him','It is necessary that he be','It is important that go home'])check(text,'ZERO');
});

test('097 · the two comparative ranges require a real comma and two licensed predicates',()=>{
 for(const text of ['The more she works, the more he reads','The more they read, the happier they are',
  'The faster you run, the better you feel','The more carefully he reads, the more he knows',
  'The more she works, the more she will know','The more books I read, the more I know',
  'The more she reads, the more she remembers']){
  const a=check(text),[link]=hits(a,'LINK.CLAUSE');
  assert.equal(link.linkRole,'CORRELATIVE_COMPARISON');
  assert.equal(link.clauseIds.length,2);
  assert.equal(hits(a,'COMPARISON.COMPARATIVE').length,1);
  assert.equal(a.clauses.filter(c=>c.finite).length,2);
  assert.deepEqual(libraryTargetEvidence(a),[]);
 }
 for(const text of ['The more she run, the more he smiles','The more he reads, the more I likes books'])
  assert.equal(hits(check(text,'MINOR'),'COMPARISON.COMPARATIVE').length,0);
 assert.deepEqual(check('The more she run, the more he smiles','MINOR').credit.examples,
  ['The more she runs, the more he smiles.']);
 for(const text of ['The more she reads the more I know','The more they work, the more I',
  'The more we read, the more she gives him','The more books, the more I know',
  'The more we, read the more he knows','The more books I read them, the more I know'])check(text,'ZERO');
 assert.equal(hits(check('They need more friends'),'COMPARISON.COMPARATIVE').length,0);
 for(const text of ['I have a better plan than you','She has a better book than I do']){
  const a=check(text);
  assert.equal(hits(a,'COMPARISON.COMPARATIVE').length,1);
  assert.equal(hits(a,'LINK.CLAUSE').length,0);
 }
});

test('097 · older policy and explicitly fixed homographs remain distinct',()=>{
 for(const [text,grade] of [
  ['If you are happy, smile','ZERO'],['I know who he is and where he lives','ZERO'],
  ['I know who is he','FULL'],['It is necessary that he be honest','MINOR'],
  ['The more I read, the more I know','ZERO']
 ])assert.equal(analyzeSentence(fixture(text),grading095).credit.grade,grade);
 const s=fixture('If you are ready, read a book');
 const i=s.punctuation[0].gapIndex;
 s.orderedTokens[i]=makeToken(s.orderedTokens[i].cardInstanceId,'card.read','form.read.past',i,registry);
 assert.equal(analyzeSentence(s,registry).credit.grade,'ZERO');
 assert.equal(s.orderedTokens[i].selectionId,'form.read.past');
});

// Assigned battle fixture. Supply one physical copy at a time, leaving
// form selection, punctuation, scoring, enemy HP and settlement to the game.
function attack(difficulty,battleNumber,text){
 const c=new RunController({profile:{...newProfile('Grammar QA'),guidedTutorialCompletedVersion:GUIDED_VERSION,
  firstRuneIntroSeen:true,storyClearCount:1,difficulty2Unlocked:true,finalClearIds:['qa.final']}});
 function send(type,options={}){
  const result=c.dispatch({type,...options});
  assert.ok(result.ok,text+' '+type+' '+result.message);
  return result;
 }
 send('NEW_RUN',{config:{seed:'grammar-policy-097',difficulty,qaFixture:true,vocabularyMode:'FREE'}});
 const state=c.getState();
 assert.equal(state.config.difficulty,difficulty);
 state.progress={battleNumber,stageId:({17:'stage.04',42:'stage.09',47:'stage.10'})[battleNumber],
  roundIndex:4,contentBoundary:null};
 state.eligibility.runOwnUnlocks=['pack.corridor','pack.clauseLink','pack.svoo','pack.comparison'];
 // #47 records its card baseline at battle start, before the first hand.
 const {orderedTokens,punctuation}=fixture(text);
 for(const {cardInstanceId,cardDefId} of orderedTokens){
  state.cardInstances[cardInstanceId]={instanceId:cardInstanceId,cardDefId,polishLevel:0,specialEffectId:null};
  state.activeCardIds.push(cardInstanceId);
 }
 c._beginBattle(state);
 c._state=state;
 state.combat.drawIds.push(...state.combat.handIds.splice(0));
 for(const {cardInstanceId:cardId,selectionId:formId} of orderedTokens){
  const {drawIds,handIds}=c._state.combat,at=drawIds.indexOf(cardId);
  assert.notEqual(at,-1);
  handIds.push(...drawIds.splice(at,1));
  send('ADD_CARD',{cardId});
  send('SET_FORM',{cardId,formId});
 }
 if(punctuation.length)send('SET_COMMA',{afterCardInstanceId:orderedTokens[punctuation[0].gapIndex-1].cardInstanceId});
 const r=send('SUBMIT').resolution;
 const slots=tokens=>tokens.map(t=>[t.cardInstanceId,t.selectionId]);
 assert.deepEqual(slots(r.sentenceSnapshot.orderedTokens),slots(orderedTokens));
 assert.deepEqual(r.sentenceSnapshot.punctuation,punctuation);
 assert.ok(r.finalPower>0,text);
 assert.equal(c.dispatch({type:'SUBMIT'}).ok,false);
 send('FINISH_PRESENTATION',{attackId:r.attackId});
 assert.equal(c.dispatch({type:'FINISH_PRESENTATION',attackId:r.attackId}).ok,false);
 return r;
}

const region=r=>r.scoreTimeline.filter(e=>e.phase==='REGION');
for(const d of [1,2]){
 test('097 · D'+d+' #17 real clause link versus one function card',()=>{
  const a=attack(d,17,'If he comes home, help him');
  assert.equal(a.bossStateAfter.active,false);
  assert.equal(region(a).length,1);
  assert.equal(a.runeEvidence['rune.clauseLink'].eligible,true);
  const b=attack(d,17,'Go to school');
  assert.equal(b.bossStateAfter.active,d===2);
  assert.deepEqual(region(b),[]);
  assert.equal(b.runeEvidence['rune.clauseLink'].eligible,false);
  const inverted=attack(d,17,'We know who is she');
  assert.equal(inverted.bossStateAfter.active,true);
  assert.deepEqual(region(inverted),[]);
 });
 test('097 · D'+d+' #42 only valid nominal structures suppress healing',()=>{
  for(const [sentence,count] of [
   ['I know who he is',1],['I know who is he',0],
   ['We know who is she and what he bought',1],['We know what he bought and who helped him',2],
   ['The more she works, the more he reads',0]
  ]){
   const r=attack(d,42,sentence);
   assert.equal(region(r).length,Number(count>0));
   assert.equal(r.turnEndReceipt.suppressed,count>0);
   assert.equal(r.turnEndReceipt.evidenceIds.length,count);
   if(count)assert.deepEqual(region(r)[0].evidenceRefs,r.turnEndReceipt.evidenceIds);
   else assert.ok(r.turnEndReceipt.actualHeal>0);
  }
 });
 test('097 · D'+d+' #47 imperative IF cannot release a counterfactual thread',()=>{
  const valid=attack(d,47,'If she were happy, she would give him a book');
  assert.deepEqual(valid.clauseThreadResult.unlockedThreads,['COUNTERFACTUAL']);
  assert.equal(region(valid).length,1);
  const command=attack(d,47,'If she is happy, give him a book');
  assert.deepEqual(command.clauseThreadResult.unlockedThreads,[]);
  assert.deepEqual(region(command),[]);
 });
}
