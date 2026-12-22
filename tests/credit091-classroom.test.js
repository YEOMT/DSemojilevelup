import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {registryForVersion,makeToken} from '../src/data/language/index.js';
import {analyzeSentence} from '../src/engine/grammar/index.js';
import {choose,submit,start} from './helpers/grammar0244.js';
import {skyShieldReleaseHits} from '../src/engine/skyShield.js';

test('091 initial adverb modifies an imperative without supplying a subject or a tense',()=>{
 for(const text of ['Always run','Always be kind','Quickly read the book','Always help your friends','Always give me a book']){
  const {r,ids}=submit(text),a=r.analysis,main=a.clauses.find(c=>c.role==='MAIN');
  assert.equal(a.credit.grade,'FULL',text);
  assert.equal(main.mood,'IMPERATIVE');
  assert.equal(main.subjectNodeId,null);
  assert.equal(main.finite,false);
  assert.deepEqual(a.grammarHits.find(h=>h.tag==='MODIFIER.ADVERB').cardIds,[ids[0]]);
  assert.ok(!a.grammarHits.some(h=>h.tag.startsWith('TIME.')));
 }
 for(const text of ['Always runs','Very run','Always I run'])assert.equal(submit(text).r.finalPower,0,text);
});

test('091 a coordinated predicate may reuse BE inside a perfect chain, never its perfect bonus',()=>{
 const {r}=submit('Cats have been nice and you are too');
 assert.equal(r.analysis.credit.grade,'FULL');
 assert.equal(r.analysis.grammarHits.filter(h=>h.tag==='TIME.PERFECT').length,1);
 assert.ok(r.analysis.grammarHits.some(h=>h.tag==='LINK.CLAUSE'));
 for(const text of ['I have eaten and you are too','I have seen you and they are too'])assert.equal(submit(text).r.finalPower,0,text);
});

test('091 distinguish a same-spelling participle from the selected past form',()=>{
 const {snapshot}=choose('I have liked you');
 const registry=registryForVersion(start().getState());
 const t=snapshot.orderedTokens[2];
 snapshot.orderedTokens[2]=makeToken(t.cardInstanceId,t.cardDefId,'form.like.past',2,registry);
 const a=analyzeSentence(snapshot,registry);
 assert.equal(a.issues.length,1);
 assert.equal(a.issues[0].position,2);
 assert.match(a.issues[0].messageKo,/과거분사/);
 assert.doesNotMatch(a.issues[0].messageKo,/liked\s*→\s*liked/);
 assert.equal(a.credit.grade,'MINOR');
});

test('091 beneficiary PP requires an object, including its real pronoun case',()=>{
 for(const text of ['This book is for you','The gift was for her','The gifts are for my friend']){
  const {r}=submit(text);
  assert.equal(r.analysis.credit.grade,'FULL',text);
  assert.equal(r.analysis.mainFrameId,'frame.svc.np');
  assert.ok(r.analysis.grammarHits.some(h=>h.tag==='PHRASE.PP'));
 }
 const {r}=submit('This book is for he');
 assert.deepEqual(r.analysis.credit.examples,['This book is for him.']);
 assert.equal(r.analysis.credit.grade,'MINOR');
 assert.equal(submit('She is for').r.finalPower,0);
});

test('091 predicative superlative with a determiner and no following noun',()=>{
 for(const text of ['The family will be the happiest','I am the best','She is the most beautiful','The students who ran were the fastest']){
  const {r}=submit(text);
  assert.equal(r.analysis.credit.grade,'FULL',text);
  assert.equal(r.scoreTimeline.filter(e=>e.sourceId==='COMPARISON.SUPERLATIVE').length,1,text);
 }
 for(const text of ['She is the most happy','She is the most happiest']){
  const {r}=submit(text);
  assert.equal(r.analysis.credit.grade,'MINOR');
  assert.deepEqual(r.analysis.credit.examples,['She is the happiest.']);
  assert.equal(r.scoreTimeline.filter(e=>e.phase==='ACCURACY').length,1);
  assert.ok(!r.scoreTimeline.some(e=>e.sourceId==='COMPARISON.SUPERLATIVE'));
 }
 assert.equal(submit('She is the happy').r.finalPower,0);
});

test('091 same-spelling PP in a finite past slot protects the independent peer without supplying tense',()=>{
 const registry=registryForVersion(start().getState());
 for(const text of ['She liked games','I run and she liked music','She liked music and I run']){
  const {snapshot}=choose(text);
  const t=snapshot.orderedTokens.find(w=>w.surface==='liked');
  snapshot.orderedTokens[t.position]=makeToken(t.cardInstanceId,t.cardDefId,'form.like.pp',t.position,registry);
  const a=analyzeSentence(snapshot,registry);
  assert.equal(a.credit.grade,'MINOR',text);
  assert.equal(a.issues.length,1);
  assert.equal(a.issues[0].position,t.position);
  assert.match(a.issues[0].messageKo,/과거형/);
  assert.equal(a.credit.clauses.filter(c=>c.grade==='FULL').length,Number(text.includes('and')));
  assert.ok(!a.grammarHits.some(h=>h.tag==='TIME.PAST'));
 }
});

const rows=readFileSync(new URL('./fixtures/student091.txt',import.meta.url),'utf8')
 .trim().split(/\r?\n/).map(line=>line.split('|'));

for(const grade of ['FULL','MINOR','LOCAL','FRAGMENT','ZERO']){
 test('091 student submissions • '+grade+' through the editor, settlement and save reload',()=>{
  const cases=rows.filter(([target])=>target===grade);
  assert.ok(cases.length);
  for(const [,text,at,example] of cases){
   const {r,ids}=submit(text),a=r.analysis;
   assert.equal(a.credit.grade,grade,text);
   const losses=r.scoreTimeline.filter(e=>e.phase==='ACCURACY');
   assert.equal(r.finalPower>0,grade!=='ZERO',text);
   assert.equal(losses.length,Number(grade!=='ZERO'&&r.preRuneScore<r.credit.base),text);
   if(grade==='ZERO'){
    assert.equal(r.scoreTimeline.length,0,text);
    assert.equal(r.actualHpLoss,0,text);
    continue;
   }
   assert.ok(a.grammarHits.every(h=>h.cardIds.every(id=>ids.includes(id))),text);
   if(grade==='FULL')assert.deepEqual(a.issues,[],text);
   if(at){
    assert.deepEqual(a.issues.map(i=>i.position).sort((a,b)=>a-b),at.split(',').map(Number),text);
    assert.equal(new Set(a.issues.map(i=>i.causeId)).size,a.issues.length,text);
    for(const i of a.issues){
     assert.ok(i.cardIds.includes(ids[i.position]),text);
     assert.equal(i.displayPosition,i.position+1,text);
    }
    assert.ok(a.credit.examples.includes(example+'.'),text);
    assert.equal(choose(example).analysis.credit.grade,'FULL',example);
   }
   if(losses.length){
    assert.equal(losses[0].causeIds.length,a.issues.length,text);
    assert.equal(losses[0].after,r.preRuneScore,text);
   }
  }
 });
}

test('091 one number edit repairs the subject, not an unrelated verb or another clause',()=>{
 for(const [noun,plural] of [['dog','dogs'],['student','students'],['child','children'],['friend','friends']]){
  for(const [verb,complement] of [['plays','games'],['is','honest'],['likes','music'],['was','at home']]){
   const wrong='This '+plural+' '+verb+' '+complement;
   const {r,ids}=submit(wrong);
   assert.equal(r.credit.grade,'MINOR',wrong);
   assert.equal(r.preRuneScore,Math.floor(r.credit.base*0.8));
   assert.deepEqual(r.analysis.issues.map(i=>i.cardIds),[[ids[1]]],wrong);
   assert.deepEqual(r.analysis.credit.examples,['This '+noun+' '+verb+' '+complement+'.']);
   const mixed=choose(wrong+' and he like games').analysis;
   assert.deepEqual(mixed.credit.clauses.map(c=>c.grade),['MINOR','MINOR'],wrong);
   assert.equal(mixed.issues.length,2);
  }
 }
});

test('091 preserve the intact peer, do not manufacture a tense or unlock a shield with a missing BE',()=>{
 const clean=submit('I like music').r;
 for(const text of ['He sad and I like music','I like music and he sad','I like music and he reading a book']){
  const {r}=submit(text);
  assert.equal(r.credit.floor,clean.preRuneScore,text);
  assert.ok(r.preRuneScore>=clean.preRuneScore,text);
  assert.equal(skyShieldReleaseHits(r.analysis).length,0,text);
  assert.ok(!r.analysis.grammarHits.some(h=>['LINK.CLAUSE','TIME.PROGRESSIVE','FRAME.SVC'].includes(h.tag)));
 }
 const {r}=submit('He has finished a book and I have too');
 assert.equal(r.analysis.grammarHits.filter(h=>h.tag==='TIME.PERFECT').length,1);
 assert.equal(skyShieldReleaseHits(r.analysis).length,1);
 assert.equal(submit('I like music and he is').r.preRuneScore,clean.preRuneScore);
});

test('091 deterministic permutations of function words, lone noun phrases and pronouns earn no points',()=>{
 for(const subject of ['I','she','they','we'])for(const article of ['a','the','an'])for(const prep of ['with','in','for','at']){
  for(const s of [[subject,article,prep,article],[article,prep,article,subject],[prep,subject,article,prep]]){
   const text=s.join(' ');
   assert.equal(choose(text).analysis.credit.grade,'ZERO',text);
  }
 }
});
