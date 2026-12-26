import assert from 'node:assert/strict';
import {test} from 'node:test';
import {gradingRegistry as registry,grading097} from '../src/data/language/index.js';
import {analyzeSentence,snapshotFromText} from '../src/engine/grammar/index.js';
import {libraryTargetEvidence} from '../src/engine/libraryEvidence.js';
import {buildRuneEvidence} from '../src/engine/runeEvidence.js';
import {skyShieldReleaseHits} from '../src/engine/skyShield.js';
import {attack} from './helpers/attack098.js';

function check(text,grade='FULL',prefix='card'){
 const snapshot=snapshotFromText(text,{registry,prefix}),before=structuredClone(snapshot);
 const a=analyzeSentence(snapshot,registry);
 assert.deepEqual(snapshot,before);
 assert.equal(a.credit?.grade,grade,text+' '+JSON.stringify([a.issues,a.diagnostics]));
 assert.equal(a.status,grade==='FULL'?'VALID':grade==='ZERO'?'INVALID_CORE':'VALID_WITH_ISSUES',text);
 if(grade==='ZERO'){
  assert.deepEqual(libraryTargetEvidence(a),[]);
  assert.deepEqual(skyShieldReleaseHits(a),[]);
  return a;
 }
 const ids=before.orderedTokens.map(t=>t.cardInstanceId);
 assert.deepEqual(a.coverage.consumedCardIds,ids);
 assert.deepEqual(a.excludedCardIds,[]);
 assert.deepEqual(a.resolvedTokenRoles.map(r=>r.cardInstanceId).sort(),[...ids].sort());
 assert.equal(a.issues.length,grade==='FULL'?0:1);
 if(grade==='FULL')assert.equal(a.diagnostics.recoveryTrials,0);
 return a;
}
const node=(a,id)=>a.nodes.find(n=>n.id===id);
const eligible=(a,id)=>buildRuneEvidence(a)['rune.'+id].eligible;
const main=a=>a.clauses.find(c=>c.id===a.mainClauseId);
function peers(a,finite){
 const rows=a.nominalStructures;
 assert.equal(rows.length,finite.length);
 assert.equal(new Set(rows.map(n=>n.nodeId)).size,rows.length);
 for(const [i,n] of rows.entries()){
  const clause=a.clauses.find(c=>c.id===n.clauseIds[0]);
  assert.equal(clause.parentClauseId,a.mainClauseId);
  assert.equal(clause.finite,finite[i]);
  assert.equal(n.markerCardId,n.cardIds[0]);
  assert.deepEqual(n.cardIds,a.coverage.consumedCardIds.slice(...n.range));
  assert.deepEqual(n.cardIds,node(a,n.nodeId).cardIds);
  assert.equal(n.externalRole,a.mainFrameId==='frame.svoo'?'DIRECT_OBJECT':'OBJECT');
  if(i)assert.equal(rows[i-1].range[1]+1,n.range[0]);
 }
 return rows;
}

test('098 MIX · the selected verb licenses each argument and owns its recipient only once',()=>{
 for(const [text,finite] of [
  ['She discovered where to read and when he worked',[false,true]],
  ['We remember which book the child wants and where to find it',[true,false]],
  ['Our teacher showed us where to go and what we could do',[false,true]],
  ['She teaches him who wrote the story and what to read',[true,false]]
 ]){
  const a=check(text),rows=peers(a,finite);
  assert.deepEqual(libraryTargetEvidence(a),rows);
  assert.equal(eligible(a,'clauseLink'),false);
  assert.equal(eligible(a,'infinitive'),true);
  assert.equal(a.relativeClauses.length,0);
  if(a.mainFrameId==='frame.svoo'){
   const c=main(a);
   assert.equal(node(a,c.directObjectNodeId).type,'COORDINATED_CONTENT');
   assert.equal(node(a,c.indirectObjectNodeId).grammaticalRole,'INDIRECT_OBJECT');
   assert.equal(a.resolvedTokenRoles.filter(t=>t.role==='INDIRECT_OBJECT').length,1);
  }
 }
 const a=check('I know what to give him and what he needs'),[lower]=a.embeddedQuestions;
 const clause=a.clauses.find(c=>c.id===lower.clauseId);
 assert.deepEqual(node(a,clause.directObjectNodeId).cardIds,lower.whCardIds);
 assert.deepEqual(node(a,clause.indirectObjectNodeId).cardIds,['card.5']);
 assert.equal(check('I know what he wants and where to find it').resolvedTokenRoles.at(-1).role,'OBJECT');
 for(const text of ['I know what he wants and where to find','I know what he wants and when to give him',
  'I like who she is and where she lives','I visit whether she is happy and what she likes'])check(text,'ZERO');
});

test('098 POLAR · finite whether, alternatives and WH infinitives keep their own clauses',()=>{
 for(const [text,finite] of [
  ['They remember whether she came and whether he brought the book',[true,true]],
  ['We know whether to go and when they will come',[false,true]],
  ['He knows what to bring and whether she can come',[false,true]],
  ['We know whether to read or write and where to go',[false,false]],
  ['We know whether he is ready or whether she is happy',[true,true]]
 ]){
  const a=check(text);
  assert.deepEqual(libraryTargetEvidence(a),peers(a,finite));
  assert.equal(eligible(a,'clauseLink'),finite.every(Boolean));
 }
 assert.deepEqual(libraryTargetEvidence(check('I know whether he is ready or she is happy')).map(n=>n.kind),['NOMINAL_WHETHER']);
 assert.deepEqual(libraryTargetEvidence(check('We know if he can help')).map(n=>n.kind),['NOMINAL_IF']);
 for(const text of ['I know whether he is ready and whether the','I know whether she needs help and whether he give',
  'I know whether the and who is ready','I know who can help and whether to the'])check(text,'ZERO');
});

test('098 SERIES · clause, VP and NP coordinators use their own constituent boundaries',()=>{
 for(const [text,finite] of [
  ['I know who he is and where he lives',[true,true]],
  ['They know what to bring and where to go and when to come home',[false,false,false]],
  ['I know what the teacher and the students need and where to find it and who can help',[true,false,true]],
  ['I know where they read and write books and what she likes and when to visit them',[true,true,false]],
  ['I know who he is and where he lives and when he works and what he likes',[true,true,true,true]],
  ['I know what she wants and when to meet her and whether she is ready and who will help us',[true,false,true,true]]
 ]){
  const a=check(text);
  assert.deepEqual(libraryTargetEvidence(a),peers(a,finite));
  assert.equal(a.clauses.filter(c=>c.finite).length,1+finite.filter(Boolean).length);
  assert.equal(a.nodes.filter(n=>n.type==='COORDINATED_CONTENT').length,finite.length-1);
  assert.equal(a.resolvedTokenRoles.filter(t=>t.role.endsWith('CONNECTOR')&&t.role!=='INFINITIVE_CONNECTOR').length,
   text.split(' and ').length-1);
 }
});

test('098 SERIES · only the damaged peer loses nominal evidence, even at either edge',()=>{
 for(const [text,broken,issue] of [
  ['I know what she need and whether he is ready and when to go',0,'SUBJECT_VERB_AGREEMENT'],
  ['I know who she is and where she live and what she likes',1,'SUBJECT_VERB_AGREEMENT'],
  ['I know what she needs and whether he is ready and when she work',2,'SUBJECT_VERB_AGREEMENT'],
  ['I know who is ready and whether she need help and when he will come',1,'SUBJECT_VERB_AGREEMENT'],
  ['I remember when she came and where did he go and what they want',1,'EMBEDDED_QUESTION_ORDER'],
  ['I know whether she needs help and whether is he ready',1,'EMBEDDED_QUESTION_ORDER'],
  ['I know where is she and when to visit her',0,'EMBEDDED_QUESTION_ORDER'],
  ['I know what he wants and where to finds it',1,'INFINITIVE_BASE_REQUIRED'],
  ['I know where she lives and when to visit she',1,'PRONOUN_CASE']
 ]){
  const a=check(text,'MINOR'),[error]=a.issues;
  assert.equal(error.code,issue);
  const rows=a.nominalStructures;
  assert.equal(rows.length,text.split(' and ').length);
  assert.ok(error.cardIds.every(id=>rows[broken].cardIds.includes(id)));
  assert.deepEqual(rows.map(n=>n.ownIssueIds),rows.map((_,i)=>i===broken?[error.id]:[]));
  assert.deepEqual(libraryTargetEvidence(a),rows.filter((_,i)=>i!==broken));
 }
});

test('098 SERIES · the final peer is mandatory at the 24-card boundary',()=>{
 const start='The teachers will know who came and who ran and who came and who ran and who came and who ran and who ';
 const full=check(start+'came');
 assert.equal(full.coverage.consumedCardIds.length,24);
 assert.deepEqual(libraryTargetEvidence(full),peers(full,Array(7).fill(true)));
 assert.equal(full.nominalStructures.at(-1).range[1],24);
 assert.ok(full.diagnostics.workUnits<full.diagnostics.limits.work);
 assert.equal(libraryTargetEvidence(check(start+'help','MINOR')).length,6);
 check(start+'the','ZERO');
 const over=analyzeSentence(snapshotFromText(start+'came today',{registry}),registry);
 assert.equal(over.status,'UNSUPPORTED');
 assert.equal(over.diagnostics.limit,'MAX_TOKENS');
 for(const text of ['I know where to and what he likes and who he is','I know who he is and whether the and what he likes',
  'I know where she lives and when to and what he needs','I know who she is and where she lives and what he',
  'I know who she is and what she likes it and when she works'])check(text,'ZERO');
 const missing=check('I know what he needs and who he is and where to','ZERO');
 assert.equal(missing.issues[0].code,'INCOMPLETE_INFINITIVE');
 assert.deepEqual(missing.issues[0].cardIds,['card.10','card.11']);
});

test('098 THAT · each licensed predicate retains its own mood, voice and scope',()=>{
 for(const [text,count] of [
  ['It is important that she be ready and he be careful',2],
  ['It is very important that he help me and that she help you',2],
  ['It will be necessary that my teacher come and that the children be ready',2],
  ['It is necessary that he help her and that she go home and that the teacher be ready',3],
  ['It is important that the teacher is ready and that the students are careful',0]
 ]){
  const a=check(text),heads=a.verbPhrases.filter(v=>v.mood==='MANDATIVE');
  assert.equal(heads.length,count,text);
  assert.ok(heads.every(v=>v.chainWellFormed&&!v.temporalEvidenceEligible));
  assert.deepEqual(libraryTargetEvidence(a).map(n=>n.kind),['EXTRAPOSED_SUBJECT_THAT']);
  assert.equal(a.relativeClauses.length,0);
 }
 const passive=check('It was important that he be given a book and that she know what they need');
 assert.deepEqual(passive.verbPhrases.filter(v=>v.mood==='MANDATIVE').map(v=>v.voice),['PASSIVE','ACTIVE']);
 assert.deepEqual(libraryTargetEvidence(passive).map(n=>n.kind),['EXTRAPOSED_SUBJECT_THAT','NOMINAL_QUESTION']);
 for(const text of ['It is important that she be ready and that he think that she need a book',
  'It is important that she be ready and that the child who need help be careful',
  'It is important that she be ready and that he help me if she need a book',
  'It is important that she be ready and that he know what she need']){
  const a=check(text,'MINOR');
  assert.equal(a.issues[0].code,'SUBJECT_VERB_AGREEMENT');
  assert.equal(a.verbPhrases.filter(v=>v.mood==='MANDATIVE').length,2);
 }
 for(const text of ['It is clear that she need a book','He be kind'])
  assert.ok(check(text,'MINOR').verbPhrases.every(v=>!v.mood));
 for(const text of ['It is important that he help me and that she give me the',
  'It is necessary that the child be and that the teacher','It is important that she be ready and that'])check(text,'ZERO');
});

test('098 · established 097 results are replayable, fresh card copies preserve grades and structure',()=>{
 for(const text of ['I know what I need and where to go','I know whether he is ready and whether she is happy',
  'I know what to read and when to read and where to read','It is important that he be careful and that she be honest']){
  const prior=analyzeSentence(snapshotFromText(text,{registry:grading097}),grading097);
  assert.equal(prior.credit.grade,'ZERO');
  const a=check(text),b=check(text,'FULL','copy');
  assert.notEqual(a.inputFingerprint,b.inputFingerprint);
  assert.deepEqual(a.resolvedTokenRoles.map(t=>t.role),b.resolvedTokenRoles.map(t=>t.role));
  assert.deepEqual(a.nominalStructures.map(n=>[n.kind,n.range]),b.nominalStructures.map(n=>[n.kind,n.range]));
 }
});

for(const d of [1,2]){
 const submit=(battle,text)=>attack(d,battle,text,{seed:'parallel-'+d,prefix:'peer.'+d});
 const region=r=>r.scoreTimeline.filter(e=>e.phase==='REGION');
 test('098 · D'+d+' #17 and #37 distinguish finite links, WH markers and relative seals',()=>{
  const phrases=submit(17,'I know what to read and where to work and when to go');
  assert.equal(phrases.bossStateAfter.active,d===2);
  assert.equal(phrases.runeEvidence['rune.clauseLink'].eligible,false);
  assert.deepEqual(region(phrases),[]);
  const finite=submit(17,'We remember whether she came and who helped him');
  assert.equal(finite.bossStateAfter.active,false);
  assert.equal(finite.runeEvidence['rune.clauseLink'].eligible,true);
  assert.equal(region(finite).length,1);
  for(const text of ['I know who will come and which book to read and what they need',
   'It is necessary that he go home and that she help him']){
   const result=submit(37,text);
   assert.equal(result.bossStateAfter.unlocked,false);
   assert.deepEqual(result.bossStateAfter.roleEvidence??{},{});
   assert.deepEqual(result.analysis.relativeClauses,[]);
   assert.equal(result.runeEvidence['rune.relative'].eligible,false);
   assert.deepEqual(region(result),[]);
  }
 });
 test('098 · D'+d+' #42 region and regeneration consume the same successful peers once',()=>{
  for(const [text,valid] of [
   ['I know who she is and where she live and what she likes',[0,2]],
   ['I know where is she and when to visit her',[1]],
   ['They know whether the students is ready and who can help',[1]],
   ['I know who is he and where is she',[]],
   ['She remembers what he likes and when he comes and whether they need help',[0,1,2]]
  ]){
   const r=submit(42,text),receipt=r.turnEndReceipt,refs=valid.map(i=>r.analysis.nominalStructures[i].id);
   assert.ok(r.actualHpLoss>0);
   assert.equal(region(r).length,Number(valid.length>0));
   assert.deepEqual(region(r)[0]?.evidenceRefs??[],refs);
   assert.deepEqual(receipt.evidenceIds,refs);
   assert.equal(receipt.suppressed,!receipt.killed&&valid.length>0);
   assert.equal(receipt.actualHeal>0,!receipt.killed&&!valid.length);
  }
 });
}
