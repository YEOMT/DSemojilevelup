import assert from 'node:assert/strict';
import {test} from 'node:test';
import {gradingRegistry as registry,grading097,makeToken} from '../src/data/language/index.js';
import {analyzeSentence,snapshotFromText} from '../src/engine/grammar/index.js';
import {learningRecord} from '../src/engine/learningRecords.js';
import {skyShieldReleaseHits} from '../src/engine/skyShield.js';
import {buildRuneEvidence} from '../src/engine/runeEvidence.js';
import {attack} from './helpers/attack098.js';

const snapshot=(text,prefix='copy')=>snapshotFromText(text,{registry,prefix,sentenceId:'command-test'});
const analyze=text=>analyzeSentence(snapshot(text),registry);
const code='IMPERATIVE_BASE_REQUIRED';

test('098 · a single selectable command form proves the entire original card sequence',()=>{
 for(const [text,index,example] of [
  ['If you are tired, went home',4,'If you are tired, go home.'],
  ['When he has finished, takes her home',4,'When he has finished, take her home.'],
  ['Writes the answer when the teacher is ready',0,'Write the answer when the teacher is ready.'],
  ['Quickly goes home if she is ready',1,'Quickly go home if she is ready.'],
  ['If she is tired, is careful',4,'If she is tired, be careful.'],
  ['If we know the answer, writes it',5,'If we know the answer, write it.'],
  ['If they read books, goes home',4,'If they read books, go home.'],
  ['When you finish, shows the book that she gave you',3,'When you finish, show the book that she gave you.']
 ])for(const prefix of ['first','second']){
  const input=snapshot(text,prefix),before=structuredClone(input);
  const a=analyzeSentence(input,registry);
  assert.deepEqual(input,before);
  assert.equal(a.status,'VALID_WITH_ISSUES',text);
  assert.equal(a.credit.grade,'MINOR',text);
  assert.deepEqual(a.credit.examples,[example]);
  assert.deepEqual(a.issues.map(i=>i.code),[code]);
  const [issue]=a.issues,head=input.orderedTokens[index];
  assert.equal(issue.displayPosition,index+1);
  assert.equal(issue.clauseId,a.mainClauseId);
  assert.deepEqual(issue.cardIds,[head.cardInstanceId]);
  assert.deepEqual(a.coverage.issueAffectedCardIds,issue.cardIds);
  assert.deepEqual(a.coverage.consumedCardIds,input.orderedTokens.map(t=>t.cardInstanceId));
  assert.deepEqual(a.excludedCardIds,[]);
  assert.ok(a.relativeClauses.every(r=>r.rootSentenceId===input.sentenceId));
  assert.ok(issue.messageKo.includes(head.surface+' → '+issue.expected));
  const corrected=structuredClone(input);
  corrected.orderedTokens[index]=makeToken(head.cardInstanceId,head.cardDefId,issue.expectedFormId,index,registry);
  const full=analyzeSentence(corrected,registry);
  assert.equal(full.credit.grade,'FULL',example);
  assert.deepEqual(full.issues,[]);
  assert.equal(full.diagnostics.recoveryTrials,0);
  assert.equal(skyShieldReleaseHits(full).length>0,true);
  assert.deepEqual(skyShieldReleaseHits(a),[]);
  assert.equal(buildRuneEvidence(a)['rune.clauseLink'].eligible,false);
  assert.ok(a.grammarHits.every(h=>!h.cardIds.includes(head.cardInstanceId)));
  assert.equal(a.verbPhrases.find(v=>v.clauseId===a.mainClauseId).chainWellFormed,false);
 }
});

test('098 · same-spelling forms keep the submitted tense and historical judgement',()=>{
 const input=snapshot('If she is ready, read a book');
 const i=input.punctuation[0].gapIndex,head=input.orderedTokens[i];
 input.orderedTokens[i]=makeToken(head.cardInstanceId,head.cardDefId,'form.read.past',i,registry);
 const a=analyzeSentence(input,registry);
 assert.equal(a.credit.grade,'MINOR');
 assert.equal(a.issues[0].expectedFormId,'form.read.present');
 assert.match(a.issues[0].messageKo,/철자는 같아요/);
 assert.equal(buildRuneEvidence(a)['rune.past'].eligible,false);
 assert.equal(input.orderedTokens[i].selectionId,'form.read.past');
 assert.equal(analyzeSentence(input,grading097).credit.grade,'ZERO');
 const past=snapshot('If you are tired, went home');
 assert.equal(analyzeSentence(past,grading097).credit.grade,'ZERO');
 assert.equal(analyzeSentence(past,registry).credit.grade,'MINOR');
});

test('098 · no command rescue without context, a valid boundary and all arguments',()=>{
 for(const text of ['Goes home','If he is ready, give','When you see my friend, helps the',
  'If they are ready, gives him','Helps the if she is happy','If you are tired goes home',
  'If you are, tired goes home','Goes, home if you are tired','If she are ready, helps him',
  'Comes home because she is happy','If you are ready, goes home and the']){
  const a=analyze(text);
  assert.equal(a.credit.grade,'ZERO',text);
  assert.deepEqual(a.credit.examples,[]);
  assert.ok(a.issues.every(i=>i.code!==code));
 }
 assert.match(analyze('If he is ready, give').issues[0].messageKo,/give 뒤에 목적어/);
 assert.deepEqual(analyze('When you see my friend, helps the').issues[0].cardIds,['copy.6']);
 assert.equal(analyze('He go home').issues[0].code,'SUBJECT_VERB_AGREEMENT');
 assert.equal(analyze('He goes home if you are tired').credit.grade,'FULL');
});

test('098 · feedback names the affected question and preserves valid peers',()=>{
 const r=attack(2,42,'I know who she is and where she live and what she likes');
 const record=learningRecord(r),[issue]=record.issues;
 assert.match(issue.messageKo,/두 번째 부분.*she.*lives/);
 assert.deepEqual(issue.cardIds,['fixture.8']);
 assert.match(record.credit.praiseKo,/첫 번째, 세 번째/);
 assert.deepEqual(record.credit.clauses.map(c=>c.parallelIndex),[undefined,1,2,3]);
 assert.deepEqual(record.credit.examples,['I know who she is and where she lives and what she likes.']);
 const region=r.scoreTimeline.find(e=>e.phase==='REGION');
 assert.deepEqual(region.highlightCardIds,record.credit.clauses.filter(c=>[1,3].includes(c.parallelIndex)).flatMap(c=>c.cardIds));
 assert.match(analyze('They know whether the students is ready and who can help').issues[0].messageKo,/첫 번째 부분.*the students.*are/);
 assert.match(analyze('I know when to go and what she need').issues[0].messageKo,/두 번째 부분.*needs/);
 const missing=analyze('I know what he wants and where to');
 assert.equal(missing.credit.grade,'ZERO');
 assert.deepEqual(missing.issues[0].cardIds,['copy.6','copy.7']);
 assert.match(missing.issues[0].messageKo,/where to 뒤에.*동사원형/);
 assert.deepEqual(missing.credit.examples,[]);
});

for(const d of [1,2])test('098 · D'+d+' command feedback and battle evidence use the submitted form',()=>{
 const options={seed:'command-'+d,prefix:'battle'+d};
 const partial=attack(d,17,'If she is tired, takes her home',options);
 const record=learningRecord(partial),ts=record.sentenceSnapshot.orderedTokens;
 assert.ok(partial.actualHpLoss>0);
 assert.equal(ts[4].selectionId,'form.take.third');
 assert.equal(ts[5].selectionId,'form.she.object');
 assert.deepEqual(partial.analysis.resolvedTokenRoles.slice(-2).map(r=>r.role),['OBJECT','ADVERB']);
 assert.deepEqual(record.credit.examples,['If she is tired, take her home.']);
 const loss=partial.scoreTimeline.filter(e=>e.phase==='ACCURACY');
 assert.equal(loss.length,1);
 assert.equal(loss[0].sourceId,code);
 assert.deepEqual(loss[0].highlightCardIds,[ts[4].cardInstanceId]);
 assert.equal(loss[0].reasonKo,record.issues[0].messageKo);
 assert.equal(partial.bossStateAfter.active,d===2);
 assert.ok(!partial.scoreTimeline.some(e=>e.phase==='REGION'||e.sourceId==='COMPLETE_SENTENCE'));
 const full=attack(d,17,'If she is tired, take her home',options);
 assert.equal(full.bossStateAfter.active,false);
 assert.equal(full.scoreTimeline.filter(e=>e.phase==='REGION').length,1);
 assert.ok(full.finalPower>partial.finalPower);
 const invalid=attack(d,17,'When you see my friend, helps the',{...options,expectedZero:true});
 assert.equal(invalid.actualHpLoss,0);
 assert.deepEqual(invalid.scoreTimeline,[]);
 const thread=attack(d,47,'If she is ready, gives him a book',options);
 assert.deepEqual(thread.clauseThreadResult.unlockedThreads,[]);
});
