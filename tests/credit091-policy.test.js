import {replayPreCredit} from './helpers/historicalReceipt.js';
import test from 'node:test';
import {useLegacyBossRules} from './helpers/pre-beta.js';
import assert from 'node:assert/strict';
import {choose,start,submit} from './helpers/grammar0244.js';
import {GRADING_POLICY} from '../src/data/betaPolicy.js';
import {registryForVersion} from '../src/data/language/index.js';
import {analyzeSentence,snapshotFromText} from '../src/engine/grammar/index.js';
import {validateRunState} from '../src/services/localStore.js';
import {skyShieldReleaseHits} from '../src/engine/skyShield.js';

function previous(){
 const c=start(),run=c.getState();
 useLegacyBossRules(run);delete run.gradingPolicy;
 delete run.contentManifest.gradingPolicy;
 c._state=run;
 // Replay the pre-credit resolver only for this historical control. Actual
 // restores (including 0.90.0) now grade the next attack under 092.
 replayPreCredit(c,registryForVersion(run));
 return c;
}
test('091 • previous beta receipt and progression stay on the original policy',()=>{
 for(const phrase of ['She run','I am happy because','I like music']){
  const old=submit(phrase,previous()),now=submit(phrase);
  const saved=structuredClone(old.saved);
  assert.equal(saved.gradingPolicy,undefined);
  assert.equal(now.saved.gradingPolicy,GRADING_POLICY);
  assert.ok(validateRunState(saved,registryForVersion(saved)));
  assert.deepEqual(saved,old.saved);
  assert.equal(old.r.analysis.credit,undefined);
  if(phrase==='I like music')assert.equal(now.r.finalPower,old.r.finalPower);
  else assert.ok(now.r.finalPower>old.r.finalPower);
  if(phrase.endsWith('because')){
   assert.equal(old.r.finalPower,0);
   assert.equal(now.r.analysis.credit.grade,'FRAGMENT');
   assert.equal(now.r.preRuneScore,submit('I am happy').r.preRuneScore);
   assert.equal(skyShieldReleaseHits(now.r.analysis).length,0);
  }
 }
});
test('091 • unsupported and failed attempts preserve the editor, RNG, turn and command ID',()=>{
 const {before,r}=submit('She run');
 const registry=registryForVersion(before);
 const unknown=analyzeSentence(snapshotFromText('I like the library',{registry}),registry);
 assert.equal(unknown.status,'UNSUPPORTED');
 const deep=analyzeSentence(snapshotFromText('I know that '.repeat(7)+'they play games',{registry}),registry);
 assert.equal(deep.status,'UNSUPPORTED');
 for(const attempt of [()=>unknown,()=>deep,()=>{throw Error('unavailable');}]){
  const c=start();
  c._state=structuredClone(before);
  const p=structuredClone(c.profile);
  c.analyzer=attempt;
  const command={type:'SUBMIT',commandId:'check244'};
  assert.equal(c.dispatch(command).ok,false);
  assert.deepEqual(c.getState(),before);
  assert.deepEqual(c.profile,p);
  c.analyzer=analyzeSentence;
  const retry=c.dispatch(command);
  assert.equal(retry.ok,true);
  assert.equal(retry.resolution.finalPower,r.finalPower);
  assert.equal(c.dispatch(command).ok,false);
  assert.equal(c.getState().combat.turnsRemaining,before.combat.turnsRemaining-1);
 }
});
test('091 • forged causes, amounts, policy, cards or duplicate records do not load',()=>{
 const {saved}=submit('We play really games');
 for(const mutate of [
  (s,r)=>r.analysis.credit.grade='FULL',
  (s,r)=>r.analysis.issues[0].position++,
  (s,r)=>r.preRuneScore++,
  (s,r)=>r.cardScoringSnapshot.pop(),
  (s,r)=>r.sentenceSnapshot.orderedTokens[0].surface='They',
  (s,r)=>s.stats.history.push(structuredClone(r)),
  s=>delete s.contentManifest.gradingPolicy,
  s=>delete s.gradingPolicy
 ]){
  const state=structuredClone(saved);
  mutate(state,state.stats.history[0]);
  assert.throws(()=>validateRunState(state,registryForVersion(state)));
 }
});
test('091 • independent minimal edits, original physical error indices, alternatives reparse',()=>{
 for(const [input,grade,at,code] of [
  ['The student happy','LOCAL',2,'MISSING_COPULA'],
  ['The students happy','LOCAL',2,'MISSING_COPULA'],
  ['We read always books','MINOR',2,'MISPLACED_ADVERB'],
  ['They watch often games','MINOR',2,'MISPLACED_ADVERB'],
  ['The student to school went','LOCAL',4,'VERB_ORDER'],
  ['They went school','MINOR',2,'MISSING_DIRECTION_TO'],
  ['He wants play games','LOCAL',2,'MISSING_INFINITIVE_TO'],
  ['I expect him come','LOCAL',3,'MISSING_INFINITIVE_TO'],
  ['I invite him play','LOCAL',3,'MISSING_INFINITIVE_TO'],
  ['She teaches us read','LOCAL',3,'MISSING_INFINITIVE_TO'],
  ['I like books and she a student','LOCAL',5,'MISSING_COPULA'],
  ['I like books books','MINOR',3,'EXTRA_WORD'],
  ['She gives me','FRAGMENT',2,'UNFINISHED_CLAUSE']
 ]){
  const {r,ids}=submit(input),a=r.analysis;
  assert.equal(a.credit.grade,grade,input);
  assert.equal(a.issues.length,1,input);
  assert.equal(a.issues[0].code,code);
  assert.equal(a.issues[0].displayPosition,at+1);
  assert.ok(a.issues[0].cardIds.includes(ids[at]));
  assert.ok(a.issues[0].messageKo);
  assert.ok(r.preRuneScore>0);
  if(grade!=='FRAGMENT')assert.ok(a.credit.examples.length>0,input);
  for(const example of a.credit.examples)assert.equal(choose(example).analysis.status,'VALID',example);
  if(code==='MISSING_INFINITIVE_TO')assert.equal(a.grammarHits.some(h=>['CLAUSE.INFINITIVE','FRAME.SVOC'].includes(h.tag)),false);
  for(const hit of a.grammarHits)assert.ok(hit.cardIds.every(cid=>ids.includes(cid)));
 }
 assert.deepEqual(choose('I have dream').analysis.credit.examples,['I have a dream.','I have dreamed.']);
 const two=submit('She run and he like books').r.analysis;
 assert.deepEqual(two.credit.clauses.map(c=>c.grade),['MINOR','MINOR']);
 assert.equal(new Set(two.issues.map(i=>i.causeId)).size,2);
});
test('091 • preserve licensed modifiers and block piles of unconnected cards',()=>{
 for(const phrase of ['The answer to the question came','She often reads books','We like really good books','They went to an old school','They went old school']){
  assert.equal(choose(phrase).analysis.credit.grade,'FULL',phrase);
 }
 for(const phrase of ['A good book','To the and','I run a the','I like books she','I am a']){
  const {r}=submit(phrase);
  assert.equal(r.analysis.credit.grade,'ZERO',phrase);
  assert.equal(r.finalPower,0);
  assert.equal(r.scoreTimeline.length,0);
 }
});
