import assert from 'node:assert/strict';
import {test} from 'node:test';
import {gradingRegistry as registry,makeToken,submissionRegistry} from '../src/data/language/index.js';
import {GRADING_094} from '../src/data/betaPolicy.js';
import {analyzeSentence,snapshotFromText} from '../src/engine/grammar/index.js';
import {corridorScoreEvidence} from '../src/engine/grammar/corridorEvidence.js';
import {clauseThreadEvidence} from '../src/engine/clauseThreads.js';
import {libraryTargetEvidence} from '../src/engine/libraryEvidence.js';

const fixture=text=>snapshotFromText(text,{registry});
function check(input,grade='FULL'){
 const snapshot=typeof input==='string'?fixture(input):input;
 const a=analyzeSentence(snapshot,registry);
 const text=snapshot.orderedTokens.map(t=>t.surface).join(' ');
 assert.ok(a.credit,text+JSON.stringify(a.diagnostics));
 if(grade==='NOT_FULL')assert.notEqual(a.credit.grade,'FULL',text);
 else assert.equal(a.credit.grade,grade,text);
 if(grade==='FULL'){
  assert.deepEqual(a.issues,[],text);
  assert.equal(a.diagnostics.recoveryTrials,0);
  assert.deepEqual(a.coverage.consumedCardIds,snapshot.orderedTokens.map(t=>t.cardInstanceId));
 }
 return a;
}
const hits=(a,tag)=>a.grammarHits.filter(h=>h.tag===tag&&h.validity==='VALID'&&h.bonusEligible!==false);
const thread=a=>clauseThreadEvidence(a).COUNTERFACTUAL;

for(const text of [
 'If they had seen a student who needed help, she would have sent a gift',
 'If he had known we were happy, he would have helped us',
 'If I had seen the student that they helped, I would have given her a book',
 'If she were a student, she would be buying books',
 'If you were a teacher, we could be writing stories'
])test('095 preserves the physical condition and result in both orders · '+text,()=>{
 const s=fixture(text),k=s.punctuation[0].gapIndex;
 const reversed=[...s.orderedTokens.slice(k),...s.orderedTokens.slice(0,k)];
 const post={...s,punctuation:[],orderedTokens:reversed.map((t,position)=>({...t,position}))};
 const [first,last]=[check(s),check(post)];
 const progressive=text.includes(' were a ');
 for(const a of [first,last]){
  assert.ok(thread(a));
  assert.equal(hits(a,progressive?'CORRIDOR.UNREAL_PRESENT':'CORRIDOR.UNREAL_PAST').length,1);
  assert.equal(hits(a,'TIME.PROGRESSIVE').length,Number(progressive));
  assert.equal(hits(a,'CLAUSE.GERUND').length,0);
  const pair=a.verbPhrases.filter(v=>v.mood==='COUNTERFACTUAL');
  assert.equal(pair.length,2);
  assert.ok(pair.every(v=>v.tenseFamily===null));
 }
 assert.equal(first.mainFrameId,last.mainFrameId);
 assert.deepEqual(thread(first).highlightCardIds.sort(),thread(last).highlightCardIds.sort());
});
test('095 only a licensed condition and a matching result allow inversion',()=>{
 for(const [text,kind] of [
  ['Were she happy, she would be reading stories','UNREAL_PRESENT'],
  ['Had the students seen a dog, they could have helped it','UNREAL_PAST']
 ]){
  const a=check(text),rows=hits(a,'CORRIDOR.'+kind);
  assert.equal(rows.length,1);
  assert.equal(rows[0].connectorCardId,null);
  assert.equal(hits(corridorScoreEvidence(a),'LINK.CLAUSE').length,0);
  assert.deepEqual(a.questionClauses,[]);
  assert.ok(thread(a));
 }
 for(const text of ['Were the students happy?','Had they seen a gift?','She would be reading stories',
  'They had seen a dog','If he runs, she will help him'])assert.equal(thread(check(text)),undefined);
 for(const text of ['Had they saw him, they would have known him','Had he time, she would have seen him',
  'If you were a teacher, we could be wrote stories','They run, we run','If she had known,']){
  assert.equal(thread(check(text,'NOT_FULL')),undefined);
 }
});
test('095 a fixed past cannot serve as the participle of an inverted perfect',()=>{
 const s=fixture('Had they helped him, we would have seen him');
 const original=s.orderedTokens[2];
 s.orderedTokens[2]=makeToken(original.cardInstanceId,'card.help','form.help.pp',2,registry);
 assert.ok(thread(check(s)));
 s.orderedTokens[2]=makeToken(original.cardInstanceId,'card.help','form.help.past',2,registry);
 assert.equal(thread(check(s,'MINOR')),undefined);
});
test('095 duration selects a person and an elapsed-time NP',()=>{
 for(const text of ['It took my happy friend days to write a story','It takes the teachers a day',
  'It will take her days to see the students','It took a student time']){
  const a=check(text);
  assert.equal(a.mainFrameId,'frame.svoo');
  const roles=a.nodes.filter(n=>['INDIRECT_OBJECT','DIRECT_OBJECT'].includes(n.grammaticalRole));
  assert.equal(roles.length,2);
  assert.notEqual(roles[0].headCardId,roles[1].headCardId);
 }
 for(const text of ['It took my friend a days to write a story','It took us day to run'])
  check(text,'MINOR');
 for(const text of ['It took a book days','It took him a gift','It took my a day','She took me a day'])
  check(text,'NOT_FULL');
 assert.equal(check('They take the dog to school').mainFrameId,'frame.svo');
});
test('095 one WH constituent governs one preposition in its own infinitive',()=>{
 for(const text of ['We remember who to lend the story to','They know who to bring a gift to']){
  const a=check(text),[wh]=a.embeddedQuestions;
  const gaps=a.nodes.filter(n=>n.type==='PP'&&n.gapRole==='PREPOSITION_OBJECT');
  assert.equal(gaps.length,1);
  assert.equal(gaps[0].antecedentCardId,wh.markerCardId);
  assert.equal(wh.finite,false);
  assert.equal(wh.whRole,'PREPOSITION_OBJECT');
  assert.equal(libraryTargetEvidence(a).length,1);
  assert.equal(hits(a,'LINK.CLAUSE').length,0);
 }
 for(const text of ['They know who to bring a gift to him','They know who to bring a gift for',
  'They know who to lend them the book to','They know who to lend a book to to']){
  assert.equal(libraryTargetEvidence(check(text,'NOT_FULL')).length,0);
 }
 assert.equal(check('We know what to show her').embeddedQuestions[0].whRole,'OBJECT');
});
test('095 quantity is distinct from an adjective superlative and a bare quantifier',()=>{
 const tag='COMPARISON.SUPERLATIVE';
 for(const text of ['Dogs have the most friends','We need the most money','The most books were seen']){
  const h=hits(check(text),tag);
  assert.equal(h.length,1);
  assert.ok(h[0].quantity);
  assert.equal(h[0].markerCardIds.length,1);
 }
 assert.equal(hits(check('They like the most important student'),tag)[0].quantity,undefined);
 for(const text of ['They need more friends','They need most books'])assert.equal(hits(check(text),tag).length,0);
 assert.equal(hits(check('They need the most book','MINOR'),tag).length,0);
});
test('095 applies new readings only to new submissions',()=>{
 const old=submissionRegistry({version:'0.14.0',betaPolicy:registry.betaPolicy,
  vocabularyPolicy:registry.vocabularyPolicy,contentManifest:{...registry,causativeBarePolicy:true}},GRADING_094);
 assert.equal(old.gradingPolicy,GRADING_094);
 for(const text of ['They have the most friends','It took us days to see the teacher']){
  const s=fixture(text);
  check(s);
  assert.notEqual(analyzeSentence(s,old).credit?.grade,'FULL');
 }
})
